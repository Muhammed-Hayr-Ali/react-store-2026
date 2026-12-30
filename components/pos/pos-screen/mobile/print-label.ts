/**
 * بطاقة (اسم المنتج + سعر البيع) لطابعة Xprinter XP-P802A.
 * ترسم كصورة لأن خطوط الطابعة الداخلية لا تعرض العربية بشكل موثوق،
 * ثم ترسل بأوامر ESC/POS عبر تطبيق RawBT على أندرويد.
 */

export interface LabelData {
  name: string
  price: string
  currency: "SYP" | "USD"
}

/** 576 نقطة = 72mm (ورق 80mm). لورق 58mm استخدم 384. */
const WIDTH = 576
const PADDING = 16
const FONT = "system-ui, sans-serif"

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = []
  let line = ""
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  if (lines.length <= 3) return lines
  return [...lines.slice(0, 2), `${lines[2]}…`]
}

export function drawLabel({ name, price, currency }: LabelData) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) throw new Error("Canvas is not supported")

  const maxWidth = WIDTH - PADDING * 2
  const nameFont = `700 40px ${FONT}`
  ctx.font = nameFont
  const nameLines = wrapText(ctx, name, maxWidth)

  canvas.width = WIDTH
  canvas.height = PADDING * 2 + nameLines.length * 56 + 112

  // تغيير أبعاد اللوحة يصفّر إعدادات الرسم، لذلك تضبط بعده
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.direction = "rtl"

  ctx.font = nameFont
  nameLines.forEach((line, i) => {
    ctx.fillText(line, WIDTH / 2, PADDING + i * 56 + 28, maxWidth)
  })

  const amount = (Number(price) || 0).toLocaleString("en-US")
  const priceText = currency === "USD" ? `$${amount}` : `${amount} ل.س`
  ctx.font = `800 76px ${FONT}`
  ctx.direction = currency === "USD" ? "ltr" : "rtl"
  ctx.fillText(priceText, WIDTH / 2, canvas.height - PADDING - 56, maxWidth)

  return canvas
}

/** تحويل الصورة إلى أمر GS v 0 (صورة نقطية أبيض وأسود). */
function toEscPos(canvas: HTMLCanvasElement): Uint8Array {
  const { width, height } = canvas
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height)
  const rowBytes = Math.ceil(width / 8)
  const bytes: number[] = [0x1b, 0x40] // تهيئة الطابعة

  // على دفعات كي لا يمتلئ مخزن الطابعة
  for (let top = 0; top < height; top += 128) {
    const rows = Math.min(128, height - top)
    bytes.push(0x1d, 0x76, 0x30, 0x00)
    bytes.push(rowBytes & 0xff, rowBytes >> 8, rows & 0xff, rows >> 8)

    for (let y = top; y < top + rows; y += 1) {
      for (let xByte = 0; xByte < rowBytes; xByte += 1) {
        let value = 0
        for (let bit = 0; bit < 8; bit += 1) {
          const x = xByte * 8 + bit
          if (x < width && data[(y * width + x) * 4] < 160) {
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

/** يجب استدعاؤها مباشرة من ضغطة زر، وإلا قد يمنع المتصفح فتح RawBT. */
export function printLabel(label: LabelData) {
  const bytes = toEscPos(drawLabel(label))
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  window.location.href = `intent:base64,${btoa(binary)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`
}
