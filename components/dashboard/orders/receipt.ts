/** فاتورة حرارية 80mm: تُرسم كصورة ثم تُطبع عبر نفس مسار طباعة البطاقة. */
import {
  printCanvas,
  wrapText,
} from "@/components/pos/pos-screen/mobile/print-label"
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

const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"
const PADDING = 16
const METHOD = { cash: "نقدي", credit: "آجل", mixed: "مختلط" }
/** عرض الطباعة بالنقاط لكل مقاس ورق. */
const PAPER_DOTS = { "80mm": 576, "58mm": 384 } as const

export type ReceiptPaper = keyof typeof PAPER_DOTS
export type ReceiptRow = [label: string, value: string]

/** محتوى فاتورة جاهز للرسم. */
export interface ReceiptDocument {
  date: Date
  info: ReceiptRow[]
  items: ReceiptItem[]
  summary: ReceiptRow[]
  total: number
  after?: ReceiptRow[]
}

export const formatReceiptNumber = (value: number) =>
  Math.round(value).toLocaleString("en-US")

const num = formatReceiptNumber
const hasArabic = (value: string) => /[\u0600-\u06FF]/.test(value)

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

export function drawDocument(
  doc: ReceiptDocument,
  paper: ReceiptPaper = "80mm"
): HTMLCanvasElement {
  const width = PAPER_DOTS[paper]
  const left = PADDING
  const right = width - PADDING
  const inner = right - left

  // نرسم على لوحة طويلة ثم نقصها حسب الارتفاع الفعلي
  const work = document.createElement("canvas")
  work.width = width
  work.height =
    900 +
    doc.items.length * 120 +
    (doc.info.length + doc.summary.length + (doc.after?.length ?? 0)) * 140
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
    ctx.fillText(value, x, y, inner)
  }

  const divider = (dashed = true) => {
    y += 8
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 1.5
    ctx.setLineDash(dashed ? [5, 5] : [])
    ctx.beginPath()
    ctx.moveTo(left, y)
    ctx.lineTo(right, y)
    ctx.stroke()
    ctx.setLineDash([])
    y += 20
  }

  /** العنوان يميناً والقيمة يساراً، وإن لم يتسعا تنزل القيمة لسطر جديد. */
  const row = ([label, value]: ReceiptRow, size = 20, weight = 500) => {
    ctx.font = `${weight} ${size}px ${FONT}`
    const fits =
      ctx.measureText(label).width + ctx.measureText(value).width + 16 <= inner
    // القيم الرقمية (كالتاريخ) تُرسم من اليسار حتى لا ينعكس ترتيبها
    const direction = hasArabic(value) ? "rtl" : "ltr"

    text(label, right, "right", size, weight)
    if (fits) {
      text(value, left, "left", size, weight, direction)
      y += size + 11
      return
    }

    y += size + 8
    ctx.font = `${weight} ${size}px ${FONT}`
    for (const line of wrapText(ctx, value, inner, 4)) {
      text(line, right, "right", size, weight)
      y += size + 8
    }
    y += 3
  }

  drawLogo(ctx, width / 2, y)
  y += 86
  /** أسطر في الوسط تلتف إن كانت أطول من عرض الورق. */
  const centered = (
    value: string,
    size: number,
    weight: number,
    gap: number
  ) => {
    ctx.font = `${weight} ${size}px ${FONT}`
    for (const line of wrapText(ctx, value, inner, 3)) {
      text(line, width / 2, "center", size, weight)
      y += gap
    }
  }

  // لا نكرر الاسم إن كان هو نفسه المكتوب في الشعار
  if (store.name.toLowerCase() !== LOGO_NAME.toLowerCase()) {
    centered(store.name, 28, 600, 36)
  }
  centered(store.address, 20, 500, 30)
  text(store.phone, width / 2, "center", 20, 500, "ltr")
  y += 18
  divider(false)

  const date = doc.date.toLocaleString("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  })
  const [first, ...rest] = doc.info
  if (first) row(first)
  row(["التاريخ", date])
  rest.forEach((entry) => row(entry))
  divider()

  for (const item of doc.items) {
    ctx.font = `600 22px ${FONT}`
    for (const line of wrapText(ctx, item.name, inner, 2)) {
      text(line, right, "right", 22, 600)
      y += 30
    }
    text(
      `${item.quantity} × ${num(item.unitPrice)}`,
      right,
      "right",
      20,
      500,
      "ltr"
    )
    text(num(item.total), left, "left", 22, 600, "ltr")
    y += 36
  }
  divider()

  doc.summary.forEach((entry) => row(entry))
  y += 8
  row(["الإجمالي (ل.س)", num(doc.total)], 30, 700)
  doc.after?.forEach((entry) => row(entry))

  divider(false)
  centered(store.footer, 22, 600, 30)

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = Math.ceil(y)
  canvas.getContext("2d")!.drawImage(work, 0, 0)
  return canvas
}

export async function printDocument(
  doc: ReceiptDocument,
  paper?: ReceiptPaper
): Promise<void> {
  await loadStoreInfo()
  return printCanvas(drawDocument(doc, paper))
}

/** فاتورة البيع المباشر. */
export function drawReceipt(data: ReceiptData): HTMLCanvasElement {
  const info: ReceiptRow[] = [
    ["رقم الفاتورة", String(data.saleNumber)],
    ["طريقة الدفع", METHOD[data.paymentMethod]],
  ]
  if (data.customerName) info.push(["الزبون", data.customerName])

  const summary: ReceiptRow[] =
    data.discount > 0
      ? [
          ["المجموع", num(data.subtotal)],
          ["الخصم", num(data.discount)],
        ]
      : []

  const after: ReceiptRow[] = []
  if (data.paymentMethod === "cash") {
    after.push(["المستلم", num(data.received)], ["الباقي", num(data.change)])
  } else {
    if (data.paymentMethod === "mixed") {
      after.push(["المدفوع", num(data.received)])
    }
    after.push(["المسجل ديناً", num(data.creditAmount)])
    if (data.debtPayment > 0) {
      after.push(["تسديد من دين سابق", num(data.debtPayment)])
    }
    if (data.newBalance != null) {
      after.push(["رصيد الدين الحالي", num(data.newBalance)])
    }
  }

  return drawDocument({
    date: data.date,
    info,
    items: data.items,
    summary,
    total: data.subtotal - data.discount,
    after,
  })
}

export async function printReceipt(data: ReceiptData): Promise<void> {
  await loadStoreInfo()
  return printCanvas(drawReceipt(data))
}
