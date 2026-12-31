/** فاتورة طلب المتجر بنفس تصميم فاتورة نقطة البيع. */
import type { OrderWithItems } from "@/lib/actions/orders"
import { formatPhoneDisplay } from "@/lib/utils/phone"
// عدّل المسار حسب مكان مجلد نقطة البيع عندك
import {
  formatReceiptNumber as num,
  printDocument,
  type ReceiptPaper,
  type ReceiptRow,
} from "@/components/dashboard/pos/mobile/receipt"

interface OrderReceiptOptions {
  addressLine: string
  paymentMethod: string
  paymentStatus: string
  paper: ReceiptPaper
}

export function printOrderReceipt(
  order: OrderWithItems,
  { addressLine, paymentMethod, paymentStatus, paper }: OrderReceiptOptions
): Promise<void> {
  const subtotal = order.items.reduce((sum, item) => sum + item.line_total, 0)
  const deliveryFee = order.delivery_fee ?? 0
  const discount = Math.max(0, subtotal + deliveryFee - order.total_amount)

  const info: ReceiptRow[] = [
    ["رقم الطلب", String(order.order_number)],
    ["الزبون", order.customer_name],
    ["الهاتف", formatPhoneDisplay(order.customer_phone)],
    ["العنوان", addressLine],
    ["طريقة الدفع", paymentMethod],
    ["حالة الدفع", paymentStatus],
  ]
  if (order.delivery_notes) info.push(["ملاحظات", order.delivery_notes])

  const summary: ReceiptRow[] = [["المجموع", num(subtotal)]]
  if (deliveryFee > 0) summary.push(["أجرة التوصيل", num(deliveryFee)])
  if (discount > 0) summary.push(["الخصم", num(discount)])

  return printDocument(
    {
      date: new Date(order.created_at),
      info,
      items: order.items.map((item) => ({
        name: item.variant_name
          ? `${item.product_name} - ${item.variant_name}`
          : item.product_name,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        total: item.line_total,
      })),
      summary,
      total: order.total_amount,
    },
    paper
  )
}
