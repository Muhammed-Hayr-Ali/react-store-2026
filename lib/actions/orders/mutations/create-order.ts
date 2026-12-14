"use server"

/**
 * @file lib/actions/orders/mutations/create-order.ts
 * @role Creates a new order and its order_items snapshot for the authenticated user.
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
    const computedItems = input.items.map((item) => ({
      ...item,
      line_total: Number((item.unit_price * item.quantity).toFixed(2)),
    }))

    const subtotalAmount = Number(
      computedItems.reduce((sum, item) => sum + item.line_total, 0).toFixed(2)
    )
    const totalAmount = Number(
      Math.max(
        0,
        subtotalAmount + input.delivery_fee - input.discount_amount
      ).toFixed(2)
    )

    const orderPayload: OrderInsert = {
      order_number: "",
      user_id: user.id,
      address_id: input.address_id ?? null,
      status: "pending",
      payment_status: "pending",
      payment_method: input.payment_method,
      currency_code: input.currency_code,
      subtotal_amount: subtotalAmount,
      delivery_fee: input.delivery_fee,
      discount_amount: input.discount_amount,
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