"use server"

/**
 * @file lib/actions/checkout/mutations/checkout-from-cart.ts
 * @role Validates receipt upload, converts cart items from USD cents using CurrencyProvider rules, creates order, decrements stock, and clears cart.
 */

import { revalidatePath } from "next/cache"
import { calculateShipping } from "@/lib/config/shipping"
import { SHAM_CASH_CONFIG } from "@/lib/config/sham-cash"
import type {
  OrderInsert,
  OrderItemInsert,
  OrderItemRow,
  OrderRow,
  OrderWithItems,
} from "@/lib/actions/orders"
import { checkoutFromCartSchema } from "../schemas"
import type { CheckoutActionResult } from "../types"
import { createClient } from "@/lib/database/supabase/server"

interface CartItemDbRow {
  id: string
  product_id: string
  variant_id: string | null
  quantity: number
  product: {
    id: string
    name: string
    sku: string | null
    default_image_url: string
    price: number
    stock_quantity: number
    track_inventory: boolean
    is_active: boolean
  } | null
  variant: {
    id: string
    name: string | null
    sku: string | null
    image_url: string | null
    price: number
    stock_quantity: number
    track_inventory: boolean
    is_active: boolean
  } | null
}

/** مطابقة لمعادلة التحويل في CurrencyProvider */
function convertCentsToOrderCurrency(
  priceInCents: number,
  currencyCode: string,
  storeRate: number
): number {
  if (!Number.isFinite(priceInCents) || priceInCents <= 0) return 0
  if (currencyCode === "SYP") {
    return Math.ceil((priceInCents * storeRate) / 100)
  }
  return Math.round(priceInCents) / 100
}

function getFileExtension(mimeType: string): string {
  if (mimeType === "image/png") return "png"
  if (mimeType === "image/webp") return "webp"
  return "jpg"
}

export async function checkoutFromCart(
  formData: FormData
): Promise<CheckoutActionResult<OrderWithItems>> {
  try {
    const rawPayload = {
      address_id: formData.get("address_id") || null,
      payment_method: formData.get("payment_method") || "sham_cash",
      currency_code: formData.get("currency_code") || "USD",
      exchange_rate: Number(formData.get("exchange_rate") || 1),
      customer_name: formData.get("customer_name") || "",
      customer_phone: formData.get("customer_phone") || "",
      country: formData.get("country") || "Syrian Arab Republic",
      city: formData.get("city") || "",
      area: formData.get("area") || null,
      street_address: formData.get("street_address") || "",
      building_details: formData.get("building_details") || null,
      latitude: formData.get("latitude")
        ? Number(formData.get("latitude"))
        : null,
      longitude: formData.get("longitude")
        ? Number(formData.get("longitude"))
        : null,
      delivery_notes: formData.get("delivery_notes") || null,
      payment_reference: formData.get("payment_reference") || null,
    }

    const parsed = checkoutFromCartSchema.safeParse(rawPayload)
    if (!parsed.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        fieldErrors: parsed.error.flatten().fieldErrors,
      }
    }

    const input = parsed.data

    // التحقق من ملف وصل التحويل عند الدفع عبر شام كاش
    const receiptEntry = formData.get("receipt")
    if (input.payment_method === "sham_cash") {
      if (!(receiptEntry instanceof File) || receiptEntry.size === 0) {
        return { success: false, error: "PAYMENT_RECEIPT_REQUIRED" }
      }

      const allowedTypes: readonly string[] = SHAM_CASH_CONFIG.acceptedMimeTypes
      if (!allowedTypes.includes(receiptEntry.type)) {
        return { success: false, error: "INVALID_RECEIPT_FILE_TYPE" }
      }

      if (receiptEntry.size > SHAM_CASH_CONFIG.maxReceiptSizeBytes) {
        return { success: false, error: "RECEIPT_FILE_TOO_LARGE" }
      }
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    // 1. جلب سلة المستخدم الحالية
    const { data: cartRow, error: cartError } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle<{ id: string }>()

    if (cartError) {
      return { success: false, error: "CART_LOAD_ERROR" }
    }

    if (!cartRow) {
      return { success: false, error: "ORDER_ITEMS_REQUIRED" }
    }

    // 2. جلب عناصر السلة مع بيانات المنتج والمتغير الحقيقية
    const { data: cartItems, error: itemsFetchError } = await supabase
      .from("cart_items")
      .select(
        `
        id,
        product_id,
        variant_id,
        quantity,
        product:products (
          id,
          name,
          sku,
          default_image_url,
          price,
          stock_quantity,
          track_inventory,
          is_active
        ),
        variant:product_variants (
          id,
          name,
          sku,
          image_url,
          price,
          stock_quantity,
          track_inventory,
          is_active
        )
      `
      )
      .eq("cart_id", cartRow.id)
      .returns<CartItemDbRow[]>()

    if (itemsFetchError) {
      return { success: false, error: "CART_LOAD_ERROR" }
    }

    if (!cartItems || cartItems.length === 0) {
      return { success: false, error: "ORDER_ITEMS_REQUIRED" }
    }

    // 3. التحقق من التوفر والمخزون وحساب المبالغ بالسنتات
    let subtotalInCents = 0

    const verifiedItems: Array<{
      product_id: string
      variant_id: string | null
      product_name: string
      variant_name: string | null
      sku: string | null
      image_url: string | null
      quantity: number
      unit_price: number
      line_total: number
      track_inventory: boolean
      current_stock: number
    }> = []

    for (const item of cartItems) {
      const product = item.product
      const variant = item.variant

      if (!product || !product.is_active) {
        return { success: false, error: "PRODUCT_OR_VARIANT_UNAVAILABLE" }
      }

      if (item.variant_id && (!variant || !variant.is_active)) {
        return { success: false, error: "VARIANT_UNAVAILABLE" }
      }

      const trackInventory = variant
        ? variant.track_inventory
        : product.track_inventory
      const currentStock = variant
        ? variant.stock_quantity
        : product.stock_quantity

      if (trackInventory && currentStock < item.quantity) {
        return { success: false, error: "OUT_OF_STOCK" }
      }

      const unitPriceCents = Math.round(
        variant ? Number(variant.price) : Number(product.price)
      )
      const lineTotalCents = unitPriceCents * item.quantity
      subtotalInCents += lineTotalCents

      const unitPrice = convertCentsToOrderCurrency(
        unitPriceCents,
        input.currency_code,
        input.exchange_rate
      )
      const lineTotal = convertCentsToOrderCurrency(
        lineTotalCents,
        input.currency_code,
        input.exchange_rate
      )

      verifiedItems.push({
        product_id: product.id,
        variant_id: variant?.id ?? null,
        product_name: product.name,
        variant_name: variant?.name ?? null,
        sku: variant?.sku ?? product.sku ?? null,
        image_url: variant?.image_url ?? product.default_image_url ?? null,
        quantity: item.quantity,
        unit_price: unitPrice,
        line_total: lineTotal,
        track_inventory: trackInventory,
        current_stock: currentStock,
      })
    }

    // 4. رفع صورة وصل التحويل إلى Supabase Storage
    let receiptStoragePath: string | null = null

    if (input.payment_method === "sham_cash" && receiptEntry instanceof File) {
      const ext = getFileExtension(receiptEntry.type)
      const filePath = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from("order-receipts")
        .upload(filePath, receiptEntry, {
          contentType: receiptEntry.type,
          upsert: false,
        })

      if (uploadError) {
        return { success: false, error: "UPLOAD_RECEIPT_FAILED" }
      }

      receiptStoragePath = filePath
    }

    // 5. حساب المجموع الفرعي ورسوم الشحن الهجينة والإجمالي بعملة الطلب
    const shipping = calculateShipping(subtotalInCents)
    const subtotalAmount = convertCentsToOrderCurrency(
      subtotalInCents,
      input.currency_code,
      input.exchange_rate
    )
    const deliveryFee = convertCentsToOrderCurrency(
      shipping.deliveryFeeCents,
      input.currency_code,
      input.exchange_rate
    )
    const totalAmount = convertCentsToOrderCurrency(
      subtotalInCents + shipping.deliveryFeeCents,
      input.currency_code,
      input.exchange_rate
    )

    // 6. إنشاء سجل الطلب
    const orderPayload: OrderInsert = {
      order_number: "",
      user_id: user.id,
      address_id: input.address_id ?? null,
      status: "pending",
      payment_status: "pending",
      payment_method: input.payment_method,
      payment_receipt_url: receiptStoragePath,
      payment_reference: input.payment_reference ?? null,
      currency_code: input.currency_code,
      subtotal_amount: subtotalAmount,
      delivery_fee: deliveryFee,
      discount_amount: 0,
      total_amount: totalAmount,
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      country: input.country,
      city: input.city,
      area: input.area ?? null,
      street_address: input.street_address,
      building_details: input.building_details ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      delivery_notes: input.delivery_notes ?? null,
    }

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert(orderPayload)
      .select("*")
      .single<OrderRow>()

    if (orderError || !orderData) {
      if (receiptStoragePath) {
        await supabase.storage
          .from("order-receipts")
          .remove([receiptStoragePath])
      }
      return { success: false, error: "CREATE_ORDER_FAILED" }
    }

    // 7. إدراج عناصر الطلب
    const itemsPayload: OrderItemInsert[] = verifiedItems.map((item) => ({
      order_id: orderData.id,
      product_id: item.product_id,
      variant_id: item.variant_id,
      product_name: item.product_name,
      variant_name: item.variant_name,
      sku: item.sku,
      image_url: item.image_url,
      quantity: item.quantity,
      unit_price: item.unit_price,
      line_total: item.line_total,
    }))

    const { data: insertedItems, error: itemsInsertError } = await supabase
      .from("order_items")
      .insert(itemsPayload)
      .select("*")
      .returns<OrderItemRow[]>()

    if (itemsInsertError) {
      await supabase.from("orders").delete().eq("id", orderData.id)
      if (receiptStoragePath) {
        await supabase.storage
          .from("order-receipts")
          .remove([receiptStoragePath])
      }
      return { success: false, error: "CREATE_ORDER_ITEMS_FAILED" }
    }

    // 8. خصم المخزون
    for (const item of verifiedItems) {
      if (!item.track_inventory) continue
      const nextStock = Math.max(0, item.current_stock - item.quantity)

      if (item.variant_id) {
        await supabase
          .from("product_variants")
          .update({ stock_quantity: nextStock })
          .eq("id", item.variant_id)
      } else {
        await supabase
          .from("products")
          .update({ stock_quantity: nextStock })
          .eq("id", item.product_id)
      }
    }

    // 9. تفريغ السلة
    await supabase.from("cart_items").delete().eq("cart_id", cartRow.id)

    revalidatePath("/account/orders")
    revalidatePath("/checkout")
    revalidatePath("/cart")
    revalidatePath("/")

    return {
      success: true,
      data: {
        ...orderData,
        items: insertedItems ?? [],
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}