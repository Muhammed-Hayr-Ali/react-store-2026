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
export {
  getCustomerDeliveryProof,
  type DeliveryProofData,
} from "./queries/get-customer-delivery-proof"
export { checkOrderDeliveryStatus } from "./queries/check-order-delivery-status"
export {
  getDeliveryOrderByToken,
  type DeliveryOrderPreview,
} from "./queries/get-delivery-order-by-token"
export {
  confirmDeliveryByToken,
  type ConfirmDeliveryInput,
} from "./mutations/confirm-delivery-by-token"

export { getDeliveryOrderByBackupCode } from "./queries/get-delivery-order-by-backup-code"


