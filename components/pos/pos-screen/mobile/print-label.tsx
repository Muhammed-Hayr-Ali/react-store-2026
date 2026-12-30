/**
 * بطاقة رف احترافية لطابعة Xprinter XP-P802A (عرض 80mm = 576px).
 * ترسم البطاقة بدقة عالية ثم ترسلها مباشرة لتطبيق Xprinter الرسمي عبر مشاركة الملفات
 * أو عبر نافذة الطباعة القياسية في المتصفح.
 */

export interface LabelData {
  name: string
  price: string
  currency: "SYP" | "USD"
  barcode?: string | null
  sku?: string | null
  storeName?: string
}

/** 576 نقطة = 72mm (منطقة الطباعة الفعلية لورق 80mm في XP-P802A) */
const WIDTH = 576
const PADDING = 22
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = word
      if (lines.length === maxLines) break
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current)
  }

  if (lines.length === maxLines && ctx.measureText(text).width > maxWidth * maxLines) {
    const last = lines[maxLines - 1].replace(/…+$/, "")
    lines[maxLines - 1] = `${last}…`
  }

  return lines
}

export function drawLabel({
  name,
  price,
  currency,
  barcode,
  sku,
  storeName,
}: LabelData): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) throw new Error("Canvas is not supported")

  const innerWidth = WIDTH - PADDING * 2
  const codeText = (barcode || sku || "").trim()

  const storeHeaderHeight = storeName?.trim() ? 32 : 0
  const nameFont = `700 40px ${FONT}`
  ctx.font = nameFont
  const nameLines = wrapText(ctx, name, innerWidth - 24, 3)
  const nameBlockHeight = Math.max(1, nameLines.length) * 52
  const codeHeight = codeText ? 30 : 0
  const priceBoxHeight = 114

  canvas.width = WIDTH
  canvas.height =
    PADDING * 2 +
    (storeHeaderHeight ? storeHeaderHeight + 12 : 0) +
    nameBlockHeight +
    (codeHeight ? codeHeight + 12 : 0) +
    16 +
    priceBoxHeight

  // خلفية بيضاء نقية للطباعة الحرارية
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // إطار خارجي أنيق بزوايا دائرية خفيفة
  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(6, 6, WIDTH - 12, canvas.height - 12, 16)
  ctx.stroke()

  let y = PADDING

  // اسم المتجر (اختياري)
  if (storeName?.trim()) {
    ctx.fillStyle = "#000000"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.direction = "rtl"
    ctx.font = `600 22px ${FONT}`
    ctx.fillText(storeName.trim(), WIDTH / 2, y + 14, innerWidth - 20)
    y += storeHeaderHeight + 12
  }

  // اسم المنتج
  ctx.fillStyle = "#000000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, y + i * 52 + 26, innerWidth - 24)
  })
  y += nameBlockHeight + 10

  // الباركود أو SKU
  if (codeText) {
    ctx.font = `600 22px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.direction = "ltr"
    ctx.fillText(codeText, WIDTH / 2, y + 14, innerWidth - 24)
    y += codeHeight + 10
  }

  // صندوق السعر السفلي (خلفية داكنة بنص أبيض عالي التباين للطابعات الحرارية)
  const boxX = PADDING
  const boxY = y + 4
  const boxW = innerWidth
  const boxH = priceBoxHeight - 8

  ctx.fillStyle = "#000000"
  ctx.beginPath()
  ctx.roundRect(boxX, boxY, boxW, boxH, 14)
  ctx.fill()

  const amount = (Number(price) || 0).toLocaleString("en-US")
  const priceText = currency === "USD" ? `$${amount}` : `${amount} ل.س`

  ctx.fillStyle = "#ffffff"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `900 74px ${FONT}`
  ctx.direction = currency === "USD" ? "ltr" : "rtl"
  ctx.fillText(priceText, WIDTH / 2, boxY + boxH / 2 + 2, boxW - 24)

  return canvas
}

/**
 * إرسال البطاقة كصورة PNG عالية الدقة لتطبيق Xprinter الرسمي على أندرويد
 * (عبر نظام مشاركة الملفات)، مع بديل الطباعة القياسية للمتصفح.
 */
export async function printLabel(label: LabelData): Promise<void> {
  const canvas = drawLabel(label)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png", 1)
  )
  if (!blob) return

  const safeName =
    label.barcode?.trim() ||
    label.sku?.trim() ||
    "shelf-label"
  const file = new File([blob], `${safeName}.png`, { type: "image/png" })

  // 1. على أندرويد: يفتح قائمة المشاركة لاختيار تطبيق Xprinter الرسمي مباشرة
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: label.name,
      })
      return
    } catch (err) {
      // إذا ألغى المستخدم المشاركة يدوياً نتوقف بصمت
      if (err instanceof DOMException && err.name === "AbortError") return
    }
  }

  // 2. بديل: فتح نافذة الطباعة القياسية (تعمل مباشرة إذا كان تعريف Xprinter مثبتاً على أندرويد أو ويندوز)
  const dataUrl = canvas.toDataURL("image/png")
  const printWindow = window.open("", "_blank", "width=420,height=600")
  if (printWindow) {
    printWindow.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${label.name}</title>
    <style>
      @page { size: 80mm auto; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; text-align: center; }
      img { width: 72mm; max-width: 100%; height: auto; display: block; margin: 0 auto; }
    </style>
  </head>
  <body>
    <img src="${dataUrl}" onload="window.focus(); window.print(); window.close();" />
  </body>
</html>`)
    printWindow.document.close()
    return
  }

  // 3. ملاذ أخير: تنزيل الصورة لطباعتها من التطبيق
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${safeName}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}