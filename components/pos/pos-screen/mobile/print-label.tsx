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
const PADDING = 14
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"
const MAX_INTENT_BASE64_CHARS = 90_000

interface SplitPrice {
  amountText: string
  unitText: string
}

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

function splitPriceAndUnit(formatted: string): SplitPrice {
  const trimmed = formatted.trim()
  const spaced = trimmed.match(/^(.*?)[\s\u00a0]+([^\s\u00a0]+)$/)
  if (spaced) {
    return { amountText: spaced[1], unitText: spaced[2] }
  }
  const suffix = trimmed.match(/^([0-9.,\u0660-\u0669]+)(.+)$/)
  if (suffix) {
    return { amountText: suffix[1], unitText: suffix[2].trim() }
  }
  return { amountText: trimmed, unitText: "" }
}

function drawPriceCenteredWithSmallUnit(
  ctx: CanvasRenderingContext2D,
  formatted: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  amountSizePx: number,
  unitSizePx: number,
  weight: 900 | 700 = 900
): void {
  const { amountText, unitText } = splitPriceAndUnit(formatted)
  const gap = unitText ? 10 : 0

  ctx.save()
  ctx.fillStyle = "#000"
  ctx.textBaseline = "middle"
  ctx.textAlign = "left"
  ctx.direction = "ltr"

  ctx.font = `700 ${unitSizePx}px ${FONT}`
  const unitW = unitText ? ctx.measureText(unitText).width : 0

  ctx.font = `${weight} ${amountSizePx}px ${FONT}`
  const rawAmountW = ctx.measureText(amountText).width
  const availableAmountW = Math.max(40, maxWidth - unitW - gap)
  const scale = rawAmountW > availableAmountW ? availableAmountW / rawAmountW : 1
  const amountW = rawAmountW * scale

  const totalW = amountW + gap + unitW
  const startX = centerX - totalW / 2

  ctx.fillText(amountText, startX, centerY, availableAmountW)

  if (unitText) {
    ctx.font = `700 ${unitSizePx}px ${FONT}`
    const unitY = centerY + Math.round((amountSizePx * scale - unitSizePx) * 0.22)
    ctx.fillText(unitText, startX + amountW + gap, unitY)
  }

  ctx.restore()
}

function drawStrikethroughCompareLine(
  ctx: CanvasRenderingContext2D,
  compareText: string,
  centerX: number,
  centerY: number,
  maxWidth: number
): void {
  const label = `قبل ${compareText}`
  ctx.save()
  ctx.fillStyle = "#000"
  ctx.strokeStyle = "#000"
  ctx.font = `600 24px ${FONT}`
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"

  const textW = Math.min(ctx.measureText(label).width, maxWidth)
  ctx.fillText(label, centerX, centerY, maxWidth)

  const strikeStart = centerX - textW / 2 - 4
  const strikeEnd = centerX + textW / 2 + 4
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(strikeStart, centerY)
  ctx.lineTo(strikeEnd, centerY)
  ctx.stroke()
  ctx.restore()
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

  const innerWidth = WIDTH - PADDING * 2 - 16
  const codeText = (barcode || sku || "").trim()

  const headerHeight = storeName?.trim() ? 22 : 0
  const nameFont = `700 36px ${FONT}`
  ctx.font = nameFont
  const nameLines = wrapText(ctx, name, innerWidth, 2)
  const nameHeight = Math.max(1, nameLines.length) * 42
  const codeHeight = codeText ? 22 : 0

  const currentPriceText =
    formatSypText(price, currency, toSypLabel) ?? "0 ل.س"
  const compareText = formatSypText(compareAtPrice, currency, toSypLabel)
  const hasCompare = Boolean(compareText)

  const compareRowHeight = hasCompare ? 34 : 0
  const priceBoxHeight = 76
  const gapBeforePriceBox = 8

  canvas.width = WIDTH
  canvas.height =
    PADDING * 2 +
    (headerHeight ? headerHeight + 4 : 0) +
    nameHeight +
    (codeHeight ? codeHeight + 4 : 0) +
    gapBeforePriceBox +
    compareRowHeight +
    priceBoxHeight

  // خلفية بيضاء نقية بعد ضبط الأبعاد
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // إطار خارجي مع هوامش داخلية مريحة
  ctx.strokeStyle = "#000"
  ctx.lineWidth = 3
  ctx.strokeRect(3, 3, WIDTH - 6, canvas.height - 6)

  let y = PADDING

  if (storeName?.trim()) {
    ctx.fillStyle = "#000"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.direction = "rtl"
    ctx.font = `600 19px ${FONT}`
    ctx.fillText(storeName.trim(), WIDTH / 2, y + 10, innerWidth)
    y += headerHeight + 4
  }

  // اسم المنتج
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, y + i * 42 + 21, innerWidth)
  })
  y += nameHeight + 4

  // باركود أو SKU اختياري
  if (codeText) {
    ctx.font = `600 19px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.direction = "ltr"
    ctx.fillText(codeText, WIDTH / 2, y + 10, innerWidth)
    y += codeHeight + 4
  }

  y += gapBeforePriceBox

  // مكان مخصص ومستقل للسعر القديم المشطوب فوق مربع السعر الحالي
  if (hasCompare && compareText) {
    drawStrikethroughCompareLine(
      ctx,
      compareText,
      WIDTH / 2,
      y + compareRowHeight / 2 - 2,
      innerWidth
    )
    y += compareRowHeight
  }

  // مربع مستقل حول السعر الحالي (بدون خط فاصل أسفل الاسم)
  const boxX = PADDING + 4
  const boxW = WIDTH - (PADDING + 4) * 2

  ctx.strokeStyle = "#000"
  ctx.lineWidth = 2.5
  ctx.strokeRect(boxX, y, boxW, priceBoxHeight)

  drawPriceCenteredWithSmallUnit(
    ctx,
    currentPriceText,
    WIDTH / 2,
    y + priceBoxHeight / 2 + 1,
    boxW - 24,
    60,
    24,
    900
  )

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

  bytes.push(0x1b, 0x64, 0x02)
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