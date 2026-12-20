"use server"

/**
 * @file lib/actions/orders/mutations/create-order.ts
 * @role Creates a new order and its order_items snapshot in raw SYP integers for the authenticated user.
 */

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"
import {
  createOrderSchema,
  type CreateOrderFormInput,
} from "../schemas"
import type {
  OrderActionResult,
  OrderInsert,
  OrderItemInsert,
  OrderItemRow,
  OrderRow,
  OrderWithItems,
} from "../types"

function normalizeSypInt(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(num) || num <= 0) return 0
  return Math.round(num)
}

function generateTemporaryOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const randomPart = crypto.randomUUID().slice(0, 8).toUpperCase()
  return `ORD-${datePart}-${randomPart}`
}

export async function createOrder(
  rawInput: CreateOrderFormInput
): Promise<OrderActionResult<OrderWithItems>> {
  try {
    const parsed = createOrderSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        fieldErrors: parsed.error.flatten().fieldErrors,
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

    const input = parsed.data
    const computedItems = input.items.map((item) => {
      const unitPrice = normalizeSypInt(item.unit_price)
      const quantity = normalizeSypInt(item.quantity)
      return {
        ...item,
        quantity,
        unit_price: unitPrice,
        line_total: unitPrice * quantity,
      }
    })

    const subtotalAmount = computedItems.reduce(
      (sum, item) => sum + item.line_total,
      0
    )
    const deliveryFee = normalizeSypInt(input.delivery_fee)
    const discountAmount = normalizeSypInt(input.discount_amount)
    const totalAmount = Math.max(0, subtotalAmount + deliveryFee - discountAmount)

    const orderPayload: OrderInsert = {
      order_number: generateTemporaryOrderNumber(),
      user_id: user.id,
      address_id: input.address_id ?? null,
      status: "pending",
      payment_status: "pending",
      payment_method: input.payment_method,
      payment_reference: input.payment_reference ?? null,
      payment_receipt_url: input.payment_receipt_url ?? null,
      subtotal_amount: subtotalAmount,
      delivery_fee: deliveryFee,
      discount_amount: discountAmount,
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
      return { success: false, error: "CREATE_ORDER_FAILED" }
    }

    const itemsPayload: OrderItemInsert[] = computedItems.map((item) => ({
      order_id: orderData.id,
      product_id: item.product_id,
      variant_id: item.variant_id ?? null,
      product_name: item.product_name,
      variant_name: item.variant_name ?? null,
      sku: item.sku ?? null,
      image_url: item.image_url ?? null,
      quantity: item.quantity,
      unit_price: item.unit_price,
      line_total: item.line_total,
    }))

    const { data: insertedItems, error: itemsError } = await supabase
      .from("order_items")
      .insert(itemsPayload)
      .select("*")
      .returns<OrderItemRow[]>()

    if (itemsError) {
      await supabase.from("orders").delete().eq("id", orderData.id)
      return { success: false, error: "CREATE_ORDER_ITEMS_FAILED" }
    }

    revalidatePath("/account/orders")
    revalidatePath(`/account/orders/${orderData.id}`)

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