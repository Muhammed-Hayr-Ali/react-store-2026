/** فاتورة حرارية 80mm: تُرسم كصورة ثم تُطبع عبر نفس مسار طباعة البطاقة. */
import { printCanvas, wrapText } from "./print-label"

const STORE = {
  name: "ميني ماركة أبو وسيم",
  address: "الحزاونة - شارع العباس",
  phone: "0992058010",
}

export interface ReceiptItem {
  name: string
  quantity: number
  unitPrice: number
  total: number
}

export interface ReceiptData {
  saleNumber: string | number
  date: Date
  items: ReceiptItem[]
  subtotal: number
  discount: number
  paymentMethod: "cash" | "credit" | "mixed"
  /** المبلغ المستلم من الزبون */
  received: number
  change: number
  customerName?: string | null
  /** المبلغ المسجل ديناً من هذه الفاتورة */
  creditAmount: number
  /** مبلغ دُفع زيادة لتسديد دين سابق */
  debtPayment: number
  newBalance?: number | null
}

const WIDTH = 576
const LEFT = 16
const RIGHT = WIDTH - 16
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"
const METHOD = { cash: "نقدي", credit: "آجل", mixed: "مختلط" }

const num = (value: number) => Math.round(value).toLocaleString("en-US")

/** شعار بسيط: سلة تسوق. */
function drawLogo(ctx: CanvasRenderingContext2D, cx: number, top: number) {
  ctx.save()
  ctx.translate(cx - 48, top)
  ctx.fillStyle = "#000"
  ctx.strokeStyle = "#000"
  ctx.lineWidth = 7
  ctx.lineCap = "round"

  ctx.beginPath() // المقبض
  ctx.moveTo(24, 38)
  ctx.bezierCurveTo(28, -2, 68, -2, 72, 38)
  ctx.stroke()

  ctx.fillRect(2, 34, 92, 13) // حافة السلة

  ctx.beginPath() // جسم السلة
  ctx.moveTo(10, 50)
  ctx.lineTo(86, 50)
  ctx.lineTo(76, 90)
  ctx.lineTo(20, 90)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = "#fff"
  for (const x of [28, 45, 62]) ctx.fillRect(x, 57, 6, 26)
  ctx.restore()
}

export function drawReceipt(data: ReceiptData): HTMLCanvasElement {
  // نرسم على لوحة طويلة ثم نقصها حسب الارتفاع الفعلي
  const work = document.createElement("canvas")
  work.width = WIDTH
  work.height = 700 + data.items.length * 120
  const ctx = work.getContext("2d")
  if (!ctx) throw new Error("Canvas is not supported")

  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, work.width, work.height)
  ctx.textBaseline = "middle"

  let y = 16

  const text = (
    value: string,
    x: number,
    align: CanvasTextAlign,
    size = 24,
    weight = 600,
    direction: CanvasDirection = "rtl"
  ) => {
    ctx.fillStyle = "#000"
    ctx.font = `${weight} ${size}px ${FONT}`
    ctx.textAlign = align
    ctx.direction = direction
    ctx.fillText(value, x, y, RIGHT - LEFT)
  }

  const divider = (dashed = true) => {
    y += 8
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 2
    ctx.setLineDash(dashed ? [8, 6] : [])
    ctx.beginPath()
    ctx.moveTo(LEFT, y)
    ctx.lineTo(RIGHT, y)
    ctx.stroke()
    ctx.setLineDash([])
    y += 24
  }

  /** سطر: العنوان يميناً والقيمة يساراً. */
  const row = (label: string, value: string, size = 24, weight = 600) => {
    text(label, RIGHT, "right", size, weight)
    // القيم الرقمية (كالتاريخ) تُرسم من اليسار حتى لا ينعكس ترتيبها
    const direction = /[\u0600-\u06FF]/.test(value) ? "rtl" : "ltr"
    text(value, LEFT, "left", size, weight, direction)
    y += size + 14
  }

  drawLogo(ctx, WIDTH / 2, y)
  y += 130
  text(STORE.name, WIDTH / 2, "center", 40, 900)
  y += 46
  text(STORE.address, WIDTH / 2, "center", 24)
  y += 34
  text(STORE.phone, WIDTH / 2, "center", 26, 700, "ltr")
  y += 24
  divider(false)

  row("رقم الفاتورة", String(data.saleNumber), 22)
  row(
    "التاريخ",
    data.date.toLocaleString("en-GB", {
      dateStyle: "short",
      timeStyle: "short",
    }),
    22
  )
  row("طريقة الدفع", METHOD[data.paymentMethod], 22)
  if (data.customerName) row("الزبون", data.customerName, 22)
  divider()

  for (const item of data.items) {
    ctx.font = `700 26px ${FONT}`
    for (const line of wrapText(ctx, item.name, RIGHT - LEFT, 2)) {
      text(line, RIGHT, "right", 26, 700)
      y += 34
    }
    text(`${item.quantity} × ${num(item.unitPrice)}`, RIGHT, "right", 22, 500, "ltr")
    text(num(item.total), LEFT, "left", 26, 700, "ltr")
    y += 42
  }
  divider()

  const net = data.subtotal - data.discount
  if (data.discount > 0) {
    row("المجموع", num(data.subtotal))
    row("الخصم", num(data.discount))
  }
  y += 8
  row("الإجمالي (ل.س)", num(net), 38, 900)

  if (data.paymentMethod === "cash") {
    row("المستلم", num(data.received))
    row("الباقي", num(data.change))
  } else {
    if (data.paymentMethod === "mixed") row("المدفوع", num(data.received))
    row("المسجل ديناً", num(data.creditAmount))
    if (data.debtPayment > 0) row("تسديد من دين سابق", num(data.debtPayment))
    if (data.newBalance != null) row("رصيد الدين الحالي", num(data.newBalance))
  }

  divider(false)
  text("شكراً لزيارتكم", WIDTH / 2, "center", 28, 700)
  y += 30

  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height = Math.ceil(y)
  canvas.getContext("2d")!.drawImage(work, 0, 0)
  return canvas
}

export function printReceipt(data: ReceiptData): Promise<void> {
  return printCanvas(drawReceipt(data))
}
