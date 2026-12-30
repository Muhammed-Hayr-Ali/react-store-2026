/**
 * بطاقة رف (اسم المنتج + سعر البيع + باركود/SKU اختياري) لطابعة Xprinter XP-P802A.
 * ترسم كصورة عالية التباين لأن الخطوط الحرارية الداخلية لا تعرض العربية دائماً بشكل مثالي.
 */

export interface LabelData {
  name: string
  price: string
  currency: "SYP" | "USD"
  barcode?: string | null
  sku?: string | null
  storeName?: string
}

/** 576 نقطة = 72mm (منطقة الطباعة الفعلية لورق 80mm في XP-P802A). */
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

  if (
    lines.length === maxLines &&
    ctx.measureText(text).width > maxWidth * maxLines
  ) {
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

  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.roundRect(6, 6, WIDTH - 12, canvas.height - 12, 16)
  ctx.stroke()

  let y = PADDING

  if (storeName?.trim()) {
    ctx.fillStyle = "#000000"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.direction = "rtl"
    ctx.font = `600 22px ${FONT}`
    ctx.fillText(storeName.trim(), WIDTH / 2, y + 14, innerWidth - 20)
    y += storeHeaderHeight + 12
  }

  ctx.fillStyle = "#000000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, y + i * 52 + 26, innerWidth - 24)
  })
  y += nameBlockHeight + 10

  if (codeText) {
    ctx.font = `600 22px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.direction = "ltr"
    ctx.fillText(codeText, WIDTH / 2, y + 14, innerWidth - 24)
    y += codeHeight + 10
  }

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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

/**
 * يفتح نافذة معاينة صغيرة فيها زر طباعة مباشر (ويستدعي الطباعة أو يتركها بزر واحد).
 */
export function openLabelPrintWindow(
  label: LabelData,
  options?: { autoPrint?: boolean }
): void {
  const canvas = drawLabel(label)
  const dataUrl = canvas.toDataURL("image/png")
  const title = escapeHtml(label.name || "Shelf Label")
  const autoPrintScript = options?.autoPrint
    ? "window.addEventListener('load', () => setTimeout(() => window.print(), 150));"
    : ""

  const win = window.open("", "_blank", "popup=yes,width=420,height=560")
  if (!win) return

  win.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <style>
      @page { size: 80mm auto; margin: 0; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 16px;
        background: #f4f4f5;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .card {
        background: #fff;
        padding: 12px;
        border-radius: 14px;
        box-shadow: 0 6px 24px rgba(0,0,0,.08);
        max-width: 360px;
        width: 100%;
      }
      img {
        display: block;
        width: 100%;
        height: auto;
      }
      .actions {
        display: flex;
        gap: 8px;
        width: 100%;
        max-width: 360px;
      }
      button {
        flex: 1;
        height: 42px;
        border: 0;
        border-radius: 999px;
        background: #111827;
        color: #fff;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      button.secondary {
        flex: 0 0 auto;
        padding: 0 16px;
        background: #fff;
        color: #111827;
        border: 1px solid #d4d4d8;
      }
      @media print {
        body { padding: 0; background: #fff; }
        .card { padding: 0; box-shadow: none; border-radius: 0; max-width: none; }
        .actions { display: none; }
      }
    </style>
  </head>
  <body>
    <div class="card">
      <img src="${dataUrl}" alt="${title}" />
    </div>
    <div class="actions">
      <button type="button" onclick="window.print()">طباعة</button>
      <button type="button" class="secondary" onclick="window.close()">إغلاق</button>
    </div>
    <script>${autoPrintScript}</script>
  </body>
</html>`)
  win.document.close()
  win.focus()
}

export async function shareLabelImage(label: LabelData): Promise<void> {
  const canvas = drawLabel(label)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png", 1)
  )
  if (!blob) return

  const safeName = (label.barcode || label.sku || "shelf-label").trim()
  const file = new File([blob], `${safeName}.png`, { type: "image/png" })

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title: label.name })
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
    }
  }
}

/** التوافق مع الاستدعاء الحالي في mobile-pos.tsx: يفتح النافذة الصغيرة وفيها زر طباعة. */
export function printLabel(label: LabelData): void {
  openLabelPrintWindow(label, { autoPrint: false })
}