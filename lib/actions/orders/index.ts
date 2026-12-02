"use server"

import { revalidatePath } from "next/cache"

import { authorizeAction } from "@/lib/actions/action-authorization"
import { PERMISSIONS } from "@/lib/actions/role/types"
import {
  getOrderById as getOrderByIdFromRepository,
  getOrdersDashboardStats as getOrdersDashboardStatsFromRepository,
  getOrdersList as getOrdersListFromRepository,
  updateOrderStatus as updateOrderStatusInRepository,
} from "@/lib/repositories/orders/orders-repository"
import {
  GetOrdersListSchema,
  UpdateOrderStatusSchema,
  type OrderDetails,
  type OrdersDashboardStats,
  type OrdersListResult,
} from "@/lib/validations/orders/schemas"

type OrderActionError =
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "PERMISSION_DENIED"
  | "AUTHORIZATION_ERROR"
  | "NOT_FOUND"
  | "DATABASE_ERROR"

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: OrderActionError }

async function authorizeOrders(actionName: string) {
  return authorizeAction(PERMISSIONS.MANAGE_ORDERS, actionName)
}

export async function getOrdersList(input: unknown): Promise<ActionResult<OrdersListResult>> {
  const parsed = GetOrdersListSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: "INVALID_INPUT" }

  const access = await authorizeOrders("getOrdersList")
  if (!access.ok) return { success: false, error: access.reason }

  try {
    return {
      success: true,
      data: await getOrdersListFromRepository(parsed.data),
    }
  } catch (error) {
    console.error("[getOrdersList] Database query failed", error)
    return { success: false, error: "DATABASE_ERROR" }
  }
}

export async function getOrderById(
  orderId: unknown
): Promise<ActionResult<OrderDetails>> {
  const parsed = UpdateOrderStatusSchema.shape.orderId.safeParse(orderId)
  if (!parsed.success) return { success: false, error: "INVALID_INPUT" }

  const access = await authorizeOrders("getOrderById")
  if (!access.ok) return { success: false, error: access.reason }

  try {
    const data = await getOrderByIdFromRepository(parsed.data)
    return data
      ? { success: true, data }
      : { success: false, error: "NOT_FOUND" }
  } catch (error) {
    console.error("[getOrderById] Database query failed", error)
    return { success: false, error: "DATABASE_ERROR" }
  }
}

export async function getOrdersDashboardStats(): Promise<
  ActionResult<OrdersDashboardStats>
> {
  const access = await authorizeOrders("getOrdersDashboardStats")
  if (!access.ok) return { success: false, error: access.reason }

  try {
    return {
      success: true,
      data: await getOrdersDashboardStatsFromRepository(),
    }
  } catch (error) {
    console.error("[getOrdersDashboardStats] Database query failed", error)
    return { success: false, error: "DATABASE_ERROR" }
  }
}

export async function updateOrderStatus(
  input: unknown
): Promise<ActionResult<OrderDetails>> {
  const parsed = UpdateOrderStatusSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: "INVALID_INPUT" }

  const access = await authorizeOrders("updateOrderStatus")
  if (!access.ok) return { success: false, error: access.reason }

  try {
    const data = await updateOrderStatusInRepository(
      parsed.data.orderId,
      parsed.data.status,
      parsed.data.adminNotes
    )
    if (!data) return { success: false, error: "NOT_FOUND" }

    revalidatePath("/[locale]/dashboard/x9k2-panel/orders", "page")
    revalidatePath("/", "layout")
    return { success: true, data }
  } catch (error) {
    console.error("[updateOrderStatus] Database update failed", error)
    return { success: false, error: "DATABASE_ERROR" }
  }
}
