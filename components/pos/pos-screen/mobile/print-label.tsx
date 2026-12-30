/**
 * بطاقة (اسم المنتج + سعر البيع + باركود اختياري) لطابعة Xprinter XP-P802A.
 * ترسم كصورة لأن خطوط الطابعة الداخلية لا تعرض العربية بشكل موثوق،
 * ثم ترسل بأوامر ESC/POS عبر تطبيق RawBT على أندرويد.
 */

export interface LabelData {
  name: string
  price: string
  currency: "SYP" | "USD"
  barcode?: string | null
  sku?: string | null
  storeName?: string
}

/** 576 نقطة = 72mm (ورق 80mm). لورق 58mm استخدم 384. */
const WIDTH = 576
const PADDING = 20
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"
const MAX_INTENT_BASE64_CHARS = 90_000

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

  const pushLine = (value: string) => {
    if (lines.length < maxLines) {
      lines.push(value)
    }
  }

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }

    pushLine(current)
    if (lines.length === maxLines) {
      current = ""
      break
    }

    if (ctx.measureText(word).width <= maxWidth) {
      current = word
    } else {
      let chunk = ""
      for (const ch of word) {
        const nextChunk = chunk + ch
        if (ctx.measureText(nextChunk).width > maxWidth && chunk) {
          pushLine(chunk)
          chunk = ch
          if (lines.length === maxLines) break
        } else {
          chunk = nextChunk
        }
      }
      current = lines.length < maxLines ? chunk : ""
    }
  }

  if (current && lines.length < maxLines) {
    pushLine(current)
  }

  if (lines.length === maxLines && words.length > 0) {
    const lastIdx = maxLines - 1
    if (!lines[lastIdx].endsWith("…") && ctx.measureText(text).width > maxWidth * maxLines) {
      lines[lastIdx] = `${lines[lastIdx].replace(/…+$/, "")}…`
    }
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

  const maxWidth = WIDTH - PADDING * 2
  const codeText = (barcode || sku || "").trim()

  const headerHeight = storeName?.trim() ? 34 : 0
  const nameFont = `700 42px ${FONT}`
  ctx.font = nameFont
  const nameLines = wrapText(ctx, name, maxWidth, 3)
  const nameHeight = Math.max(1, nameLines.length) * 54
  const codeHeight = codeText ? 34 : 0
  const priceBlockHeight = 108

  canvas.width = WIDTH
  canvas.height =
    PADDING * 2 +
    headerHeight +
    (headerHeight ? 10 : 0) +
    nameHeight +
    14 +
    (codeHeight ? codeHeight + 10 : 0) +
    priceBlockHeight

  // خلفية بيضاء نقية بعد ضبط الأبعاد
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  let y = PADDING

  if (storeName?.trim()) {
    ctx.fillStyle = "#000"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.direction = "rtl"
    ctx.font = `600 24px ${FONT}`
    ctx.fillText(storeName.trim(), WIDTH / 2, y + 16, maxWidth)
    y += headerHeight + 10
  }

  // اسم المنتج
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, y + i * 54 + 27, maxWidth)
  })
  y += nameHeight + 10

  // باركود أو رمز SKU اختياري
  if (codeText) {
    ctx.font = `600 24px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.direction = "ltr"
    ctx.fillText(codeText, WIDTH / 2, y + 16, maxWidth)
    y += codeHeight + 10
  }

  // خط فاصل أنيق بين البيانات والسعر
  ctx.strokeStyle = "#000"
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(PADDING + 24, y + 4)
  ctx.lineTo(WIDTH - PADDING - 24, y + 4)
  ctx.stroke()
  y += 18

  // السعر البارز
  const amount = (Number(price) || 0).toLocaleString("en-US")
  const priceText = currency === "USD" ? `$${amount}` : `${amount} ل.س`
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `900 78px ${FONT}`
  ctx.direction = currency === "USD" ? "ltr" : "rtl"
  ctx.fillText(priceText, WIDTH / 2, y + 44, maxWidth)

  return canvas
}

/** تحويل الصورة إلى أمر GS v 0 (صورة نقطية أبيض وأسود). */
function toEscPos(canvas: HTMLCanvasElement): Uint8Array {
  const { width, height } = canvas
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height)
  const rowBytes = Math.ceil(width / 8)
  const bytes: number[] = [0x1b, 0x40] // تهيئة الطابعة

  for (let top = 0; top < height; top += 128) {
    const rows = Math.min(128, height - top)
    bytes.push(0x1d, 0x76, 0x30, 0x00)
    bytes.push(rowBytes & 0xff, rowBytes >> 8, rows & 0xff, rows >> 8)

    for (let y = top; y < top + rows; y += 1) {
      for (let xByte = 0; xByte < rowBytes; xByte += 1) {
        let value = 0
        for (let bit = 0; bit < 8; bit += 1) {
          const x = xByte * 8 + bit
          if (x < width && data[(y * width + x) * 4] < 165) {
            value |= 0x80 >> bit
          }
        }
        bytes.push(value)
      }
    }
  }

  bytes.push(0x1b, 0x64, 0x04) // تقديم الورق 4 أسطر للقص اليدوي
  return Uint8Array.from(bytes)
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  let binary = ""
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

async function fallbackShareOrDownloadLabel(
  canvas: HTMLCanvasElement,
  fileName: string
): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  )
  if (!blob) return

  const file = new File([blob], fileName, { type: "image/png" })
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({ files: [file], title: fileName })
    return
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/** يجب استدعاؤها مباشرة من ضغطة زر، وإلا قد يمنع المتصفح فتح RawBT. */
export function printLabel(label: LabelData): void {
  const canvas = drawLabel(label)
  const bytes = toEscPos(canvas)
  const base64 = bytesToBase64(bytes)

  const isAndroid =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)

  if (isAndroid && base64.length <= MAX_INTENT_BASE64_CHARS) {
    window.location.href = `intent:base64,${base64}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`
    return
  }

  void fallbackShareOrDownloadLabel(canvas, "shelf-label.png")
}