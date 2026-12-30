"use server"

/**
 * @file lib/actions/checkout/mutations/checkout-from-cart.ts
 * @role Validates receipt upload, computes shipping fee from verified SYP subtotal
 *       and customer credit free-shipping eligibility, executes atomic order creation
 *       + stock deduction + cart clearing via Postgres RPC, and dispatches admin
 *       notifications (new_order + low_stock) without blocking checkout.
 */

import { revalidatePath } from "next/cache"
import { calculateShipping } from "@/lib/config/shipping"
import { SHAM_CASH_CONFIG } from "@/lib/config/sham-cash"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { getCustomerCreditStatus } from "@/lib/actions/checkout/queries/customer-credit-status"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
import type { PricingCurrency } from "@/lib/actions/products/types"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type {
  OrderItemRow,
  OrderRow,
  OrderWithItems,
} from "@/lib/actions/orders"
import type { Database } from "@/lib/database/supabase/database.types"
import { createClient } from "@/lib/database/supabase/server"
import { checkoutFromCartSchema } from "../schemas"
import type { CheckoutActionResult } from "../types"

type CreateOrderRpcArgs =
  Database["public"]["Functions"]["create_order_from_cart_atomic"]["Args"]

interface CartPricingRow {
  quantity: number
  product: {
    price: number
    pricing_currency?: PricingCurrency | null
    is_active: boolean
  } | null
  variant: {
    price: number
    pricing_currency?: PricingCurrency | null
    is_active: boolean
  } | null
}

function toRpcOptional<T>(value: T | null | undefined): T | undefined {
  return value === null ? undefined : value
}

function normalizeSypInt(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(num) || num <= 0) return 0
  return Math.round(num)
}

function toServerSypPrice(
  price: number | string | null | undefined,
  pricingCurrency: PricingCurrency | string | null | undefined,
  storeRate: number | null
): number {
  if (price == null) return Number.NaN
  const numeric = Number(price)
  if (!Number.isFinite(numeric)) return Number.NaN

  if (pricingCurrency === "SYP") return Math.round(numeric)

  if (pricingCurrency === "USD") {
    if (!storeRate || storeRate <= 0) return Number.NaN
    if (numeric <= 0) return 0
    // toFixed(6) يمنع أخطاء الفاصلة العائمة قبل Math.ceil (مطابق لـ CurrencyProvider)
    return Math.ceil(Number(((numeric * storeRate) / 100).toFixed(6)))
  }

  return Number.NaN
}

function getFileExtension(mimeType: string): string {
  if (mimeType === "image/png") return "png"
  if (mimeType === "image/webp") return "webp"
  return "jpg"
}

function mapRpcErrorToActionKey(message: string): ActionErrorKey {
  if (message.includes("AUTH_REQUIRED")) return "AUTH_REQUIRED"
  if (message.includes("ORDER_ITEMS_REQUIRED")) return "ORDER_ITEMS_REQUIRED"
  if (message.includes("INVALID_ADDRESS_ID")) return "VALIDATION_ERROR"
  if (message.includes("VARIANT_UNAVAILABLE")) return "VARIANT_UNAVAILABLE"
  if (message.includes("OUT_OF_STOCK")) return "OUT_OF_STOCK"
  if (
    message.includes("PRODUCT_OR_VARIANT_UNAVAILABLE") ||
    message.includes("EXCHANGE_RATE_UNAVAILABLE")
  ) {
    return "PRODUCT_OR_VARIANT_UNAVAILABLE"
  }
  return "CREATE_ORDER_FAILED"
}

export async function checkoutFromCart(
  formData: FormData
): Promise<CheckoutActionResult<OrderWithItems>> {
  let receiptStoragePath: string | null = null

  try {
    const rawPayload = {
      address_id: formData.get("address_id") || null,
      payment_method: formData.get("payment_method") || "sham_cash",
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

    const [itemsRes, rateRes, creditRes] = await Promise.all([
      supabase
        .from("cart_items")
        .select(
          `
          quantity,
          product:products (price, pricing_currency, is_active),
          variant:product_variants (price, pricing_currency, is_active)
        `
        )
        .eq("cart_id", cartRow.id)
        .returns<CartPricingRow[]>(),
      getStoreExchangeRate(),
      getCustomerCreditStatus(user.id),
    ])

    if (itemsRes.error || !itemsRes.data || itemsRes.data.length === 0) {
      return { success: false, error: "ORDER_ITEMS_REQUIRED" }
    }

    const rawRate = rateRes.success ? Number(rateRes.data?.store_rate ?? 0) : 0
    const storeRate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : null

    let estimatedSubtotal = 0
    for (const row of itemsRes.data) {
      if (!row.product?.is_active) continue
      if (row.variant && !row.variant.is_active) continue

      const currency =
        row.variant?.pricing_currency ?? row.product.pricing_currency ?? "SYP"
      const rawPrice = row.variant ? row.variant.price : row.product.price
      const unitSyp = toServerSypPrice(rawPrice, currency, storeRate)

      if (!Number.isFinite(unitSyp) || unitSyp <= 0) continue
      estimatedSubtotal += unitSyp * row.quantity
    }

    const shipping = calculateShipping(estimatedSubtotal)
    const shippingRecord = shipping as {
      isFreeShipping?: boolean
      deliveryFee?: number
      deliveryFeeCents?: number
    }
    const qualifiesForCreditFreeShipping = Boolean(
      creditRes.success && creditRes.data?.qualifiesForFreeShipping
    )
    const deliveryFee =
      shippingRecord.isFreeShipping || qualifiesForCreditFreeShipping
        ? 0
        : normalizeSypInt(
            shippingRecord.deliveryFee ?? shippingRecord.deliveryFeeCents ?? 0
          )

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

    const rpcArgs: CreateOrderRpcArgs = {
      p_address_id: toRpcOptional(input.address_id),
      p_payment_method: input.payment_method,
      p_payment_receipt_url: toRpcOptional(receiptStoragePath),
      p_payment_reference: toRpcOptional(input.payment_reference),
      p_customer_name: input.customer_name,
      p_customer_phone: input.customer_phone,
      p_country: input.country,
      p_city: input.city,
      p_area: toRpcOptional(input.area),
      p_street_address: input.street_address,
      p_building_details: toRpcOptional(input.building_details),
      p_latitude: toRpcOptional(input.latitude),
      p_longitude: toRpcOptional(input.longitude),
      p_delivery_notes: toRpcOptional(input.delivery_notes),
      p_delivery_fee: deliveryFee,
      p_discount_amount: 0,
    }

    const { data: orderId, error: rpcError } = await supabase.rpc(
      "create_order_from_cart_atomic",
      rpcArgs
    )

    if (rpcError || !orderId) {
      if (receiptStoragePath) {
        await supabase.storage
          .from("order-receipts")
          .remove([receiptStoragePath])
      }
      return {
        success: false,
        error: mapRpcErrorToActionKey(rpcError?.message ?? ""),
      }
    }

    const [orderRes, orderItemsRes] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single<OrderRow>(),
      supabase
        .from("order_items")
        .select("*")
        .eq("order_id", orderId)
        .returns<OrderItemRow[]>(),
    ])

    if (orderRes.error || !orderRes.data) {
      return { success: false, error: "CREATE_ORDER_FAILED" }
    }

    const orderData = orderRes.data
    const createdItems = orderItemsRes.data ?? []

    // إرسال تنبيه طلب جديد للإدارة دون تعطيل إتمام الطلب عند فشل الإشعار
    try {
      const notifyResult = await notifyAdmins({
        type: "new_order",
        titleKey: "NEW_ORDER_TITLE",
        bodyKey: "NEW_ORDER_BODY",
        metadata: {
          order_id: orderData.id,
          order_number: orderData.order_number,
          customer_name: orderData.customer_name,
          total_amount: orderData.total_amount,
        },
        link: `/dashboard/orders`,
      })

      if (!notifyResult.success) {
        console.error("[checkoutFromCart] Admin notification failed", {
          orderId: orderData.id,
          error: notifyResult.error,
          fieldErrors: notifyResult.fieldErrors,
        })
      }
    } catch (notifyError) {
      console.error("[checkoutFromCart] Admin notification threw unexpectedly", {
        orderId: orderData.id,
        notifyError,
      })
    }

    // فحص المخزون بعد الخصم وإرسال تنبيهات low_stock للإدارة
    try {
      const productIds = Array.from(
        new Set(
          createdItems
            .map((item) => item.product_id)
            .filter((id): id is string => Boolean(id))
        )
      )
      const variantIds = Array.from(
        new Set(
          createdItems
            .map((item) => item.variant_id)
            .filter((id): id is string => Boolean(id))
        )
      )

      const [productsRes, variantsRes] = await Promise.all([
        productIds.length > 0
          ? supabase
              .from("products")
              .select(
                "id, name, stock_quantity, low_stock_threshold, track_inventory"
              )
              .in("id", productIds)
          : Promise.resolve({ data: [], error: null }),
        variantIds.length > 0
          ? supabase
              .from("product_variants")
              .select(
                "id, product_id, name, stock_quantity, low_stock_threshold, track_inventory"
              )
              .in("id", variantIds)
          : Promise.resolve({ data: [], error: null }),
      ])

      const productMap = new Map((productsRes.data ?? []).map((p) => [p.id, p]))
      const variantMap = new Map((variantsRes.data ?? []).map((v) => [v.id, v]))

      const alertedKeys = new Set<string>()

      for (const item of createdItems) {
        if (item.variant_id) {
          const variant = variantMap.get(item.variant_id)
          const parentProduct = item.product_id
            ? productMap.get(item.product_id)
            : undefined

          if (variant?.track_inventory) {
            const threshold = Math.max(
              0,
              Number(variant.low_stock_threshold ?? 0)
            )
            const stock = Number(variant.stock_quantity ?? 0)
            const alertKey = `variant:${variant.id}`

            if (
              !alertedKeys.has(alertKey) &&
              (stock <= 0 || (threshold > 0 && stock <= threshold))
            ) {
              alertedKeys.add(alertKey)
              const label = parentProduct?.name
                ? `${parentProduct.name}${variant.name ? ` - ${variant.name}` : ""}`
                : item.product_name

              await notifyAdmins({
                type: "low_stock",
                titleKey: "LOW_STOCK_TITLE",
                bodyKey: "LOW_STOCK_BODY",
                metadata: {
                  product_id: variant.product_id,
                  variant_id: variant.id,
                  product_name: label,
                  stock,
                  low_stock_threshold: threshold,
                  out_of_stock: stock <= 0,
                },
                link: `/dashboard/products/${variant.product_id}`,
              })
            }
          }
        } else if (item.product_id) {
          const product = productMap.get(item.product_id)
          if (product?.track_inventory) {
            const threshold = Math.max(
              0,
              Number(product.low_stock_threshold ?? 0)
            )
            const stock = Number(product.stock_quantity ?? 0)
            const alertKey = `product:${product.id}`

            if (
              !alertedKeys.has(alertKey) &&
              (stock <= 0 || (threshold > 0 && stock <= threshold))
            ) {
              alertedKeys.add(alertKey)
              await notifyAdmins({
                type: "low_stock",
                titleKey: "LOW_STOCK_TITLE",
                bodyKey: "LOW_STOCK_BODY",
                metadata: {
                  product_id: product.id,
                  product_name: product.name,
                  stock,
                  low_stock_threshold: threshold,
                  out_of_stock: stock <= 0,
                },
                link: `/dashboard/products/${product.id}`,
              })
            }
          }
        }
      }
    } catch (stockNotifyError) {
      console.error("[checkoutFromCart] Low-stock notification failed", {
        orderId: orderData.id,
        stockNotifyError,
      })
    }

    revalidatePath("/account/orders")
    revalidatePath("/dashboard/orders")
    revalidatePath("/checkout")
    revalidatePath("/cart")
    revalidatePath("/")

    return {
      success: true,
      data: {
        ...orderData,
        items: createdItems,
      },
    }
  } catch (error) {
    console.error("[checkoutFromCart] Unexpected error", error)
    if (receiptStoragePath) {
      try {
        const supabase = await createClient()
        await supabase.storage
          .from("order-receipts")
          .remove([receiptStoragePath])
      } catch {
        // تجاهل خطأ التنظيف الثانوي
      }
    }
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}