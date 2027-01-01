/**
 * بطاقة (اسم المنتج + سعر البيع بالليرة السورية + سعر قبل الخصم مشطوب إن وجد)
 * لطابعة Xprinter XP-P802A. ترسم كصورة لأن خطوط الطابعة الداخلية لا تعرض العربية
 * بشكل موثوق. ترسل بأوامر ESC/POS مباشرة عبر البلوتوث (Web Serial) دون نافذة
 * معاينة، وعند عدم الدعم أو فشل الاتصال تفتح نافذة طباعة أندرويد.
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
/** المسافة داخل الإطار تحت مربع السعر (بالنقاط)، لتساوي المسافة العلوية. */
const FRAME_BOTTOM_GAP = 14
/** ورق أبيض تحت الإطار. 8 نقاط = 1mm، زدها أو أنقصها لضبط الهامش السفلي. */
const PAPER_BOTTOM_MARGIN = 32
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"
/** دقة الطابعة 203dpi أي 8 نقاط لكل ملم. */
const DOTS_PER_MM = 8
const PRINT_ROOT_ID = "pos-label-print-root"
/** أقل مهلة قبل إغلاق الاتصال، وتزيد مع حجم المطبوع. */
const MIN_CLOSE_DELAY_MS = 800
const BYTES_PER_MS = 20

/** الأجزاء المستخدمة من Web Serial (غير موجودة في أنواع TypeScript الافتراضية). */
interface BtSerialPort {
  readonly writable: WritableStream<Uint8Array> | null
  getInfo(): { bluetoothServiceClassId?: number | string }
  open(options: { baudRate: number }): Promise<void>
  close(): Promise<void>
}

interface BtSerial {
  getPorts(): Promise<BtSerialPort[]>
  requestPort(): Promise<BtSerialPort>
}

interface SplitPrice {
  amountText: string
  unitText: string
}

export function wrapText(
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

  // رمز العملة على اليسار ثم المبلغ
  const amountX = startX + unitW + gap
  ctx.fillText(amountText, amountX, centerY, availableAmountW)

  if (unitText) {
    ctx.font = `700 ${unitSizePx}px ${FONT}`
    const unitY = centerY + Math.round((amountSizePx * scale - unitSizePx) * 0.22)
    ctx.fillText(unitText, startX, unitY)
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
    PADDING +
    (headerHeight ? headerHeight + 4 : 0) +
    nameHeight +
    4 +
    (codeHeight ? codeHeight + 4 : 0) +
    gapBeforePriceBox +
    compareRowHeight +
    priceBoxHeight +
    FRAME_BOTTOM_GAP +
    3 +
    PAPER_BOTTOM_MARGIN

  // خلفية بيضاء نقية بعد ضبط الأبعاد
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // إطار خارجي مع هوامش داخلية مريحة
  ctx.strokeStyle = "#000"
  ctx.lineWidth = 3
  ctx.strokeRect(3, 3, WIDTH - 6, canvas.height - 6 - PAPER_BOTTOM_MARGIN)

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

  bytes.push(0x1b, 0x64, 0x03)
  return Uint8Array.from(bytes)
}

function removePrintRoot(): void {
  document.getElementById(PRINT_ROOT_ID)?.remove()
}

/** احتياطي: نافذة طباعة أندرويد وفيها البطاقة فقط. */
function printWithDialog(canvas: HTMLCanvasElement): void {
  const widthMm = canvas.width / DOTS_PER_MM
  const heightMm = Math.ceil(canvas.height / DOTS_PER_MM)

  removePrintRoot()

  const root = document.createElement("div")
  root.id = PRINT_ROOT_ID

  const style = document.createElement("style")
  style.textContent = `
    @media screen {
      #${PRINT_ROOT_ID} { display: none; }
    }
    @media print {
      @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }
      html, body {
        width: auto !important;
        height: auto !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #fff !important;
      }
      body > :not(#${PRINT_ROOT_ID}) { display: none !important; }
      #${PRINT_ROOT_ID} canvas { display: block; width: 100%; height: auto; }
    }
  `

  root.append(style, canvas)
  document.body.appendChild(root)

  // لا نحذف البطاقة فور استدعاء print لأن كروم على أندرويد لا يوقف التنفيذ،
  // وقد تُقرأ الصفحة بعد الحذف. نحذفها عند أول لمسة بعد إغلاق نافذة الطباعة.
  window.addEventListener("pointerdown", removePrintRoot, {
    capture: true,
    once: true,
  })

  window.print()
}

async function sendToPrinter(
  port: BtSerialPort,
  bytes: Uint8Array
): Promise<void> {
  await port.open({ baudRate: 9600 }) // القيمة مطلوبة ولا تؤثر على البلوتوث
  try {
    const writer = port.writable!.getWriter()
    try {
      await writer.write(bytes)
      await writer.close()
    } finally {
      writer.releaseLock()
    }
    await new Promise((resolve) =>
      window.setTimeout(
        resolve,
        MIN_CLOSE_DELAY_MS + bytes.length / BYTES_PER_MS
      )
    )
  } finally {
    await port.close()
  }
}

function getSerial(): BtSerial | undefined {
  return (navigator as Navigator & { serial?: BtSerial }).serial
}

async function getPrinterPort(serial: BtSerial): Promise<BtSerialPort> {
  const granted = await serial.getPorts()
  return (
    granted.find((p) => p.getInfo().bluetoothServiceClassId !== undefined) ??
    (await serial.requestPort())
  )
}

/**
 * يطلب اختيار الطابعة إن لم تُختر من قبل. استدعها من ضغطة زر قبل أي عملية
 * طويلة (مثل حفظ البيع)، لأن المتصفح لا يسمح بالاختيار بعدها.
 */
export async function preparePrinter(): Promise<void> {
  const serial = getSerial()
  if (!serial) return
  try {
    await getPrinterPort(serial)
  } catch (error) {
    console.warn("Printer not selected", error)
  }
}

async function runPrintJob(canvas: HTMLCanvasElement): Promise<void> {
  try {
    const serial = getSerial()
    if (!serial) {
      printWithDialog(canvas)
      return
    }
    const port = await getPrinterPort(serial)
    await sendToPrinter(port, toEscPos(canvas))
  } catch (error) {
    // المستخدم أغلق نافذة اختيار الطابعة
    if (error instanceof DOMException && error.name === "NotFoundError") return
    console.error("Printing failed", error)
    printWithDialog(canvas)
  }
}

let printQueue: Promise<void> = Promise.resolve()

/** يطبع بالتتابع حتى لا تضيع فاتورة أثناء طباعة بطاقة. */
export function printCanvas(canvas: HTMLCanvasElement): Promise<void> {
  printQueue = printQueue.then(() => runPrintJob(canvas)).catch(console.error)
  return printQueue
}

export function printLabel(label: LabelData): Promise<void> {
  return printCanvas(drawLabel(label))
}
