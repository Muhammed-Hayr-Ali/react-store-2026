/**
 * @file components/dashboard/shared/print-purchase-order.ts
 * @description Standalone Canvas-based thermal print utility for purchase orders with check-box marks, properly aligned quantity badge next to item name, supplier/divider rows, optional price hiding, optional bottom notes, and dual-currency totals.
 */
import type {
  PurchaseOrderPrintItem,
  PurchaseOrderPrintPayload,
} from "@/lib/actions/purchase-orders/types"

const WIDTH = 576
const PADDING = 16
const FONT = "system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif"
const DOTS_PER_MM = 8
const PRINT_ROOT_ID = "purchase-order-print-root"
const MIN_CLOSE_DELAY_MS = 800
const BYTES_PER_MS = 20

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

function formatMoney(amount: number, currency: "SYP" | "USD"): string {
  if (currency === "USD") {
    const dollars = amount / 100
    return `${dollars.toLocaleString("en-US", {
      minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })} $`
  }
  return `${Math.round(amount).toLocaleString("en-US")} ل.س`
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return [""]

  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }
    lines.push(current)
    if (lines.length === maxLines) return lines
    current = word
  }

  if (current && lines.length < maxLines) {
    lines.push(current)
  }

  return lines
}

function formatQtyBadge(quantity: number): string {
  return `×${quantity}`
}

function isDivider(item: PurchaseOrderPrintItem): boolean {
  return item.kind === "divider"
}

export function drawPurchaseOrder({
  title = "طلبية شراء",
  createdAt = new Date(),
  includePrices = true,
  notes,
  items,
  totalSyp,
  totalUsd,
}: PurchaseOrderPrintPayload): HTMLCanvasElement {
  const measureCanvas = document.createElement("canvas")
  const mCtx = measureCanvas.getContext("2d")!

  const tableW = WIDTH - PADDING * 2
  const checkBoxSize = 22
  const checkBoxGap = 10
  const checkSlotW = checkBoxSize + checkBoxGap + 10
  const qtyBadgeW = 78
  const qtyGap = 10
  const colTotalW = includePrices ? 156 : 0
  const colItemW = tableW - colTotalW

  mCtx.font = `700 21px ${FONT}`
  const rowHeights = items.map((item) => {
    if (isDivider(item)) return 40
    const nameMaxW = Math.max(80, colItemW - checkSlotW - qtyBadgeW - qtyGap - 14)
    const lines = wrapLines(mCtx, item.name, nameMaxW, 2)
    return Math.max(46, lines.length * 26 + 16)
  })

  const productItemsCount = items.filter((item) => !isDivider(item)).length

  const trimmedNotes = notes?.trim() ?? ""
  mCtx.font = `600 20px ${FONT}`
  const noteLines = trimmedNotes
    ? wrapLines(mCtx, trimmedNotes, tableW - 20, 4)
    : []
  const notesH = noteLines.length > 0 ? 34 + noteLines.length * 26 + 14 : 0

  const headerH = 82
  const tableHeadH = 38
  const rowsH = rowHeights.reduce((sum, h) => sum + h, 0)
  const totalsH = includePrices ? 92 : 44
  const bottomMargin = 36

  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height =
    headerH + tableHeadH + rowsH + totalsH + notesH + bottomMargin

  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"
  ctx.font = `900 32px ${FONT}`
  ctx.fillText(title, WIDTH / 2, 28)

  const dateStr = createdAt.toLocaleString("ar-SY", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
  ctx.font = `600 18px ${FONT}`
  ctx.fillText(`${dateStr}  •  الأصناف: ${productItemsCount}`, WIDTH / 2, 62)

  let y = headerH

  ctx.strokeStyle = "#000"
  ctx.lineWidth = 2
  ctx.strokeRect(PADDING, y, tableW, tableHeadH)

  ctx.font = `800 20px ${FONT}`
  ctx.textAlign = "right"
  ctx.direction = "rtl"
  ctx.fillText("الصنف", WIDTH - PADDING - 10, y + tableHeadH / 2)

  if (includePrices) {
    ctx.textAlign = "left"
    ctx.fillText("الإجمالي", PADDING + 10, y + tableHeadH / 2)
  }

  y += tableHeadH

  items.forEach((item, idx) => {
    const h = rowHeights[idx]

    if (isDivider(item)) {
      ctx.fillStyle = "#f2f2f2"
      ctx.fillRect(PADDING, y, tableW, h)
      ctx.strokeStyle = "#000"
      ctx.lineWidth = 1.5
      ctx.strokeRect(PADDING, y, tableW, h)

      ctx.fillStyle = "#000"
      ctx.font = `800 20px ${FONT}`
      ctx.textAlign = "center"
      ctx.direction = "rtl"
      const label = item.name.trim() ? `— ${item.name.trim()} —` : "──────────"
      ctx.fillText(label, WIDTH / 2, y + h / 2, tableW - 20)

      y += h
      return
    }

    const lineTotal = item.packCost * item.quantity

    ctx.strokeStyle = "#000"
    ctx.lineWidth = 1
    ctx.strokeRect(PADDING, y, tableW, h)

    if (includePrices) {
      ctx.beginPath()
      ctx.moveTo(PADDING + colTotalW, y)
      ctx.lineTo(PADDING + colTotalW, y + h)
      ctx.stroke()
    }

    // 1) مربع علامة التشك في أقصى يمين عمود الصنف
    const boxX = WIDTH - PADDING - 10 - checkBoxSize
    const boxY = y + (h - checkBoxSize) / 2
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 1.8
    ctx.strokeRect(boxX, boxY, checkBoxSize, checkBoxSize)

    // 2) شارة العدد بجانب الاسم مباشرة (بعد الاسم من جهة اليسار داخل عمود الصنف)
    const itemRightEdge = boxX - checkBoxGap
    const qtyBoxX = PADDING + colTotalW + 10
    const qtyBoxY = y + (h - 28) / 2
    const nameMaxW = Math.max(60, itemRightEdge - qtyBoxX - qtyBadgeW - qtyGap)

    ctx.fillStyle = "#f3f4f6"
    ctx.fillRect(qtyBoxX, qtyBoxY, qtyBadgeW, 28)
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 1
    ctx.strokeRect(qtyBoxX, qtyBoxY, qtyBadgeW, 28)

    ctx.fillStyle = "#000"
    ctx.font = `800 18px ${FONT}`
    ctx.textAlign = "center"
    ctx.direction = "ltr"
    ctx.fillText(
      formatQtyBadge(item.quantity),
      qtyBoxX + qtyBadgeW / 2,
      qtyBoxY + 14
    )

    // 3) اسم المنتج بمحاذاة يمين بجانب مربع التشك
    const lines = wrapLines(ctx, item.name, nameMaxW, 2)
    ctx.fillStyle = "#000"
    ctx.font = `700 21px ${FONT}`
    ctx.textAlign = "right"
    ctx.direction = "rtl"

    if (lines.length === 1) {
      ctx.fillText(lines[0], itemRightEdge, y + h / 2, nameMaxW)
    } else {
      lines.forEach((line, lIdx) => {
        const textY = y + 15 + lIdx * 24
        ctx.fillText(line, itemRightEdge, textY, nameMaxW)
      })
    }

    // 4) الإجمالي عند تفعيل الأسعار
    if (includePrices) {
      ctx.font = `700 20px ${FONT}`
      ctx.textAlign = "left"
      ctx.direction = "ltr"
      ctx.fillText(
        formatMoney(lineTotal, item.currency),
        PADDING + 10,
        y + h / 2
      )
    }

    y += h
  })

  y += 14
  ctx.fillStyle = "#000"
  ctx.font = `900 24px ${FONT}`

  if (includePrices) {
    ctx.direction = "rtl"
    ctx.textAlign = "right"
    ctx.fillText("إجمالي الليرة:", WIDTH - PADDING, y + 16)
    ctx.textAlign = "left"
    ctx.direction = "ltr"
    ctx.fillText(formatMoney(totalSyp, "SYP"), PADDING, y + 16)

    y += 40
    ctx.direction = "rtl"
    ctx.textAlign = "right"
    ctx.fillText("إجمالي الدولار:", WIDTH - PADDING, y + 16)
    ctx.textAlign = "left"
    ctx.direction = "ltr"
    ctx.fillText(formatMoney(totalUsd, "USD"), PADDING, y + 16)
    y += 40
  } else {
    const totalQty = items.reduce(
      (sum, item) => (isDivider(item) ? sum : sum + item.quantity),
      0
    )
    ctx.direction = "rtl"
    ctx.textAlign = "right"
    ctx.fillText("مجموع العدد:", WIDTH - PADDING, y + 16)
    ctx.textAlign = "left"
    ctx.direction = "ltr"
    ctx.fillText(String(totalQty), PADDING, y + 16)
    y += 30
  }

  if (noteLines.length > 0) {
    y += 8
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(PADDING, y)
    ctx.lineTo(WIDTH - PADDING, y)
    ctx.stroke()

    y += 18
    ctx.direction = "rtl"
    ctx.textAlign = "right"
    ctx.font = `800 20px ${FONT}`
    ctx.fillText("ملاحظة:", WIDTH - PADDING, y)

    y += 24
    ctx.font = `600 20px ${FONT}`
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, WIDTH - PADDING, y + idx * 26, tableW - 10)
    })
  }

  return canvas
}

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

function printWithDialog(canvas: HTMLCanvasElement): void {
  const widthMm = canvas.width / DOTS_PER_MM
  const heightMm = Math.ceil(canvas.height / DOTS_PER_MM)

  removePrintRoot()

  const root = document.createElement("div")
  root.id = PRINT_ROOT_ID

  const style = document.createElement("style")
  style.textContent = `
    @media screen { #${PRINT_ROOT_ID} { display: none; } }
    @media print {
      @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }
      html, body { width: auto !important; height: auto !important; margin: 0 !important; padding: 0 !important; background: #fff !important; }
      body > :not(#${PRINT_ROOT_ID}) { display: none !important; }
      #${PRINT_ROOT_ID} canvas { display: block; width: 100%; height: auto; }
    }
  `

  root.append(style, canvas)
  document.body.appendChild(root)

  window.addEventListener("pointerdown", removePrintRoot, {
    capture: true,
    once: true,
  })
  window.print()
}

function getSerial(): BtSerial | undefined {
  return (navigator as Navigator & { serial?: BtSerial }).serial
}

async function sendToPrinter(
  port: BtSerialPort,
  bytes: Uint8Array
): Promise<void> {
  await port.open({ baudRate: 9600 })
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

let queue: Promise<void> = Promise.resolve()

export function printPurchaseOrder(
  payload: PurchaseOrderPrintPayload
): Promise<void> {
  const canvas = drawPurchaseOrder(payload)
  queue = queue
    .then(async () => {
      const serial = getSerial()
      if (!serial) {
        printWithDialog(canvas)
        return
      }
      try {
        const ports = await serial.getPorts()
        const port =
          ports.find((p) => p.getInfo().bluetoothServiceClassId !== undefined) ??
          (await serial.requestPort())
        await sendToPrinter(port, toEscPos(canvas))
      } catch (err) {
        if (err instanceof DOMException && err.name === "NotFoundError") return
        printWithDialog(canvas)
      }
    })
    .catch(console.error)

  return queue
}