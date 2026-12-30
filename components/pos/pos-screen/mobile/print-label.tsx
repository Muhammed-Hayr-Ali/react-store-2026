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

  const innerWidth = WIDTH - PADDING * 2 - 12
  const codeText = (barcode || sku || "").trim()

  const headerHeight = storeName?.trim() ? 20 : 0
  const nameFont = `700 36px ${FONT}`
  ctx.font = nameFont
  const nameLines = wrapText(ctx, name, innerWidth, 2)
  const nameHeight = Math.max(1, nameLines.length) * 40
  const codeHeight = codeText ? 20 : 0

  const currentPriceText =
    formatSypText(price, currency, toSypLabel) ?? "0 ل.س"
  const compareText = formatSypText(compareAtPrice, currency, toSypLabel)
  const hasCompare = Boolean(compareText)

  const priceBoxHeight = hasCompare ? 66 : 70
  const gapBeforePriceBox = 6

  canvas.width = WIDTH
  canvas.height =
    PADDING * 2 +
    (headerHeight ? headerHeight + 3 : 0) +
    nameHeight +
    (codeHeight ? codeHeight + 3 : 0) +
    gapBeforePriceBox +
    priceBoxHeight

  // خلفية بيضاء نقية بعد ضبط الأبعاد
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // إطار خارجي قريب من الحواف لتقليل الفراغ العلوي والسفلي
  ctx.strokeStyle = "#000"
  ctx.lineWidth = 2.5
  ctx.strokeRect(2, 2, WIDTH - 4, canvas.height - 4)

  let y = PADDING

  if (storeName?.trim()) {
    ctx.fillStyle = "#000"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.direction = "rtl"
    ctx.font = `600 18px ${FONT}`
    ctx.fillText(storeName.trim(), WIDTH / 2, y + 10, innerWidth)
    y += headerHeight + 3
  }

  // اسم المنتج
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, y + i * 40 + 20, innerWidth)
  })
  y += nameHeight + 3

  // باركود أو SKU اختياري
  if (codeText) {
    ctx.font = `600 18px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.direction = "ltr"
    ctx.fillText(codeText, WIDTH / 2, y + 10, innerWidth)
    y += codeHeight + 3
  }

  const boxX = PADDING
  const boxY = y + gapBeforePriceBox
  const boxW = WIDTH - PADDING * 2
  const boxH = priceBoxHeight
  const centerY = boxY + boxH / 2

  ctx.fillStyle = "#000"
  ctx.strokeStyle = "#000"
  ctx.textBaseline = "middle"

  if (hasCompare && compareText) {
    // عرض السعر المشطوب على اليسار، وإحاطة السعر الرئيسي بإطار مفتوح من جهة الخصم
    const compareZoneW = Math.round(boxW * 0.34)
    const splitX = boxX + compareZoneW

    ctx.font = `600 28px ${FONT}`
    ctx.direction = "rtl"
    ctx.textAlign = "center"
    const compareCenterX = boxX + compareZoneW / 2
    ctx.fillText(compareText, compareCenterX, centerY, compareZoneW - 14)

    const strikeW = Math.min(
      ctx.measureText(compareText).width,
      compareZoneW - 18
    )
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(compareCenterX - strikeW / 2, centerY)
    ctx.lineTo(compareCenterX + strikeW / 2, centerY)
    ctx.stroke()

    // خط يمتد من العمود الجانبي (splitX) فوق السعر الرئيسي وينزل للخط السفلي
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(splitX, boxY + boxH)
    ctx.lineTo(splitX, boxY)
    ctx.lineTo(boxX + boxW, boxY)
    ctx.lineTo(boxX + boxW, boxY + boxH)
    ctx.lineTo(splitX, boxY + boxH)
    ctx.stroke()

    ctx.font = `900 52px ${FONT}`
    ctx.direction = "rtl"
    ctx.textAlign = "center"
    ctx.fillText(
      currentPriceText,
      splitX + (boxX + boxW - splitX) / 2,
      centerY,
      boxW - compareZoneW - 18
    )
  } else {
    // بدون خصم: مربع كامل حول السعر الرئيسي فقط
    ctx.lineWidth = 2.5
    ctx.strokeRect(boxX, boxY, boxW, boxH)

    ctx.font = `900 58px ${FONT}`
    ctx.direction = "rtl"
    ctx.textAlign = "center"
    ctx.fillText(currentPriceText, WIDTH / 2, centerY, boxW - 24)
  }

  return canvas
}