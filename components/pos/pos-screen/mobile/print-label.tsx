/**
 * بطاقة (اسم المنتج + سعر البيع بالليرة السورية + سعر قبل الخصم مشطوب إن وجد)
 * لطابعة Xprinter XP-P802A. ترسم كصورة لأن خطوط الطابعة الداخلية لا تعرض العربية
 * بشكل موثوق، ثم ترسل بأوامر ESC/POS عبر تطبيق RawBT على أندرويد.
 */

export interface LabelData {
  name: string
  price: string
  compareAtPrice?: string | null
  currency: "SYP" | "USD"
  barcode?: string | null
  sku?: string | null
  storeName?: string
  /** تحويل السعر إلى الليرة السورية (مثلاً من useMoney() أو usePricing()) */
  toSypLabel?: (amount: number, currency: "SYP" | "USD") => string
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
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }

    lines.push(current)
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
          lines.push(chunk)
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

function formatSypText(
  rawAmount: string | null | undefined,
  currency: "SYP" | "USD",
  toSypLabel?: (amount: number, currency: "SYP" | "USD") => string
): string | null {
  if (rawAmount == null || rawAmount.trim() === "") return null
  const num = Number(rawAmount)
  if (!Number.isFinite(num) || num <= 0) return null

  if (toSypLabel) {
    return toSypLabel(num, currency)
  }

  return `${Math.round(num).toLocaleString("en-US")} ل.س`
}

export function drawLabel({
  name,
  price,
  compareAtPrice,
  currency,
  barcode,
  sku,
  storeName,
  toSypLabel,
}: LabelData): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) throw new Error("Canvas is not supported")

  const innerWidth = WIDTH - PADDING * 2 - 20
  const codeText = (barcode || sku || "").trim()

  const headerHeight = storeName?.trim() ? 24 : 0
  const nameFont = `700 36px ${FONT}`
  ctx.font = nameFont
  const nameLines = wrapText(ctx, name, innerWidth, 2)
  const nameHeight = Math.max(1, nameLines.length) * 44
  const codeHeight = codeText ? 24 : 0

  const currentPriceText =
    formatSypText(price, currency, toSypLabel) ?? "0 ل.س"
  const compareText = formatSypText(compareAtPrice, currency, toSypLabel)
  const hasCompare = Boolean(compareText)

  const priceBoxHeight = hasCompare ? 76 : 80
  const gapBeforePriceBox = 14

  canvas.width = WIDTH
  canvas.height =
    PADDING * 2 +
    (headerHeight ? headerHeight + 6 : 0) +
    nameHeight +
    (codeHeight ? codeHeight + 6 : 0) +
    gapBeforePriceBox +
    priceBoxHeight +
    8

  // خلفية بيضاء نقية بعد ضبط الأبعاد
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // مربع خارجي أوسع مع هوامش داخلية مريحة
  ctx.strokeStyle = "#000"
  ctx.lineWidth = 3
  ctx.strokeRect(6, 6, WIDTH - 12, canvas.height - 12)

  let y = PADDING + 4

  if (storeName?.trim()) {
    ctx.fillStyle = "#000"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.direction = "rtl"
    ctx.font = `600 20px ${FONT}`
    ctx.fillText(storeName.trim(), WIDTH / 2, y + 11, innerWidth)
    y += headerHeight + 6
  }

  // اسم المنتج
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, y + i * 44 + 22, innerWidth)
  })
  y += nameHeight + 6

  // باركود أو SKU اختياري
  if (codeText) {
    ctx.font = `600 20px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.direction = "ltr"
    ctx.fillText(codeText, WIDTH / 2, y + 11, innerWidth)
    y += codeHeight + 6
  }

  // مربع مستقل حول السعر (بدون خط فاصل أسفل الاسم)
  const boxX = PADDING + 6
  const boxY = y + gapBeforePriceBox - 4
  const boxW = WIDTH - (PADDING + 6) * 2
  const boxH = priceBoxHeight

  ctx.strokeStyle = "#000"
  ctx.lineWidth = 2.5
  ctx.strokeRect(boxX, boxY, boxW, boxH)

  // السعر الحالي بالليرة السورية + سعر قبل الخصم مشطوب إن وجد داخل المربع
  const centerY = boxY + boxH / 2
  const boxInnerWidth = boxW - 28
  ctx.fillStyle = "#000"
  ctx.textBaseline = "middle"

  if (hasCompare && compareText) {
    ctx.font = `900 54px ${FONT}`
    ctx.direction = "rtl"
    ctx.textAlign = "right"
    const priceX = boxX + boxW - 16
    ctx.fillText(currentPriceText, priceX, centerY, boxInnerWidth * 0.65)

    const strikeFont = `600 28px ${FONT}`
    ctx.font = strikeFont
    ctx.textAlign = "left"
    const strikeX = boxX + 16
    const strikeWidth = Math.min(
      ctx.measureText(compareText).width,
      boxInnerWidth * 0.32
    )
    ctx.fillText(compareText, strikeX, centerY, boxInnerWidth * 0.32)

    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(strikeX - 2, centerY)
    ctx.lineTo(strikeX + strikeWidth + 2, centerY)
    ctx.stroke()
  } else {
    ctx.font = `900 60px ${FONT}`
    ctx.direction = "rtl"
    ctx.textAlign = "center"
    ctx.fillText(currentPriceText, WIDTH / 2, centerY, boxInnerWidth)
  }

  return canvas
}

/** تحويل الصورة إلى أمر GS v 0 (صورة نقطية أبيض وأسود). */
function toEscPos(canvas: HTMLCanvasElement): Uint8Array {
  const { width, height } = canvas
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height)
  const rowBytes = Math.ceil(width / 8)
  const bytes: number[] = [0x1b, 0x40]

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

  bytes.push(0x1b, 0x64, 0x03)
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