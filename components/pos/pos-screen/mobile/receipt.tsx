/** فاتورة حرارية 80mm: تُرسم كصورة ثم تُطبع عبر نفس مسار طباعة البطاقة. */
import { printCanvas, wrapText } from "./print-label"
import {
  getStoreInfo,
  type StoreInfo,
} from "@/lib/actions/settings/queries/get-store-info"

/** تُستخدم إن تعذر جلب الإعدادات ولم تُحفظ نسخة سابقة، أو كانت القيمة فارغة. */
const DEFAULT_STORE: StoreInfo = {
  name: "ميني ماركة أبو وسيم",
  address: "الحزاونة - شارع العباس",
  phone: "0992058010",
  footer: "شكراً لزيارتكم",
}
const STORE_CACHE_KEY = "receipt-store-info"
const LOGO_NAME = "Marketna"

let store: StoreInfo = DEFAULT_STORE

const withDefaults = (info: Partial<StoreInfo>): StoreInfo => ({
  name: info.name || DEFAULT_STORE.name,
  address: info.address || DEFAULT_STORE.address,
  phone: info.phone || DEFAULT_STORE.phone,
  footer: info.footer || DEFAULT_STORE.footer,
})

/**
 * يحدّث معلومات المتجر قبل الرسم. يحفظ آخر نسخة في الجهاز، ولا ينتظر
 * أكثر من ثانيتين حتى لا تتعطل الطباعة عند ضعف الاتصال.
 */
export async function loadStoreInfo(): Promise<void> {
  try {
    const saved = localStorage.getItem(STORE_CACHE_KEY)
    if (saved) store = withDefaults(JSON.parse(saved))
  } catch {
    // التخزين غير متاح
  }

  const request = getStoreInfo()
    .then((info) => {
      if (!info) return
      store = withDefaults(info)
      localStorage.setItem(STORE_CACHE_KEY, JSON.stringify(store))
    })
    .catch((error) => console.error("[receipt] store info failed", error))

  await Promise.race([
    request,
    new Promise<void>((resolve) => setTimeout(resolve, 2000)),
  ])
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

/** شعار Marketna: حرف M داخل دائرة سوداء يليه باقي الكلمة. */
function drawLogo(ctx: CanvasRenderingContext2D, cx: number, top: number) {
  const radius = 30
  const gap = 5
  const rest = "arketna"
  const restFont = `600 40px ${FONT}`

  ctx.save()
  ctx.direction = "ltr"
  ctx.textBaseline = "alphabetic"
  ctx.font = restFont
  const restWidth = ctx.measureText(rest).width
  const left = cx - (radius * 2 + gap + restWidth) / 2
  const middle = top + radius

  ctx.fillStyle = "#000"
  ctx.beginPath()
  ctx.arc(left + radius, middle, radius, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = "#fff"
  ctx.font = `700 36px ${FONT}`
  ctx.textAlign = "center"
  ctx.fillText("M", left + radius, middle + 13)

  ctx.fillStyle = "#000"
  ctx.font = restFont
  ctx.textAlign = "left"
  ctx.fillText(rest, left + radius * 2 + gap, middle + 13)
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
    size = 20,
    weight = 500,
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
    ctx.lineWidth = 1.5
    ctx.setLineDash(dashed ? [5, 5] : [])
    ctx.beginPath()
    ctx.moveTo(LEFT, y)
    ctx.lineTo(RIGHT, y)
    ctx.stroke()
    ctx.setLineDash([])
    y += 20
  }

  /** سطر: العنوان يميناً والقيمة يساراً. */
  const row = (label: string, value: string, size = 20, weight = 500) => {
    text(label, RIGHT, "right", size, weight)
    // القيم الرقمية (كالتاريخ) تُرسم من اليسار حتى لا ينعكس ترتيبها
    const direction = /[\u0600-\u06FF]/.test(value) ? "rtl" : "ltr"
    text(value, LEFT, "left", size, weight, direction)
    y += size + 11
  }

  drawLogo(ctx, WIDTH / 2, y)
  y += 86
  if (store.name.toLowerCase() !== LOGO_NAME.toLowerCase()) {
    text(store.name, WIDTH / 2, "center", 28, 600)
    y += 36
  }
  text(store.address, WIDTH / 2, "center", 20)
  y += 30
  text(store.phone, WIDTH / 2, "center", 20, 500, "ltr")
  y += 18
  divider(false)

  row("رقم الفاتورة", String(data.saleNumber))
  row(
    "التاريخ",
    data.date.toLocaleString("en-GB", {
      dateStyle: "short",
      timeStyle: "short",
    })
  )
  row("طريقة الدفع", METHOD[data.paymentMethod])
  if (data.customerName) row("الزبون", data.customerName)
  divider()

  for (const item of data.items) {
    ctx.font = `600 22px ${FONT}`
    for (const line of wrapText(ctx, item.name, RIGHT - LEFT, 2)) {
      text(line, RIGHT, "right", 22, 600)
      y += 30
    }
    text(`${item.quantity} × ${num(item.unitPrice)}`, RIGHT, "right", 20, 500, "ltr")
    text(num(item.total), LEFT, "left", 22, 600, "ltr")
    y += 36
  }
  divider()

  const net = data.subtotal - data.discount
  if (data.discount > 0) {
    row("المجموع", num(data.subtotal))
    row("الخصم", num(data.discount))
  }
  y += 8
  row("الإجمالي (ل.س)", num(net), 30, 700)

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
  text(store.footer, WIDTH / 2, "center", 22, 600)
  y += 26

  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height = Math.ceil(y)
  canvas.getContext("2d")!.drawImage(work, 0, 0)
  return canvas
}

export async function printReceipt(data: ReceiptData): Promise<void> {
  await loadStoreInfo()
  return printCanvas(drawReceipt(data))
}