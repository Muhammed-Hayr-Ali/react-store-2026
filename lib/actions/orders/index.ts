/**
 * @file lib/actions/orders/index.ts
 * @role Barrel export for order types, error keys, schemas, queries, and mutations.
 */

export * from "./types"
export * from "./schemas"
export { getUserOrders } from "./queries/get-user-orders"
export { getOrderDetails } from "./queries/get-order-details"
export { createOrder } from "./mutations/create-order"
export { cancelOrder } from "./mutations/cancel-order"

export { getAdminOrders } from "./queries/get-admin-orders"
export { getOrderReceiptSignedUrl } from "./queries/get-order-receipt-url"
export {
  updateAdminOrderStatus,
  type UpdateAdminOrderInput,
} from "./mutations/update-admin-order-status"
