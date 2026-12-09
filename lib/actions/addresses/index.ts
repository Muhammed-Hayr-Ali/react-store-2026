/**
 * @file lib/actions/addresses/index.ts
 * @role Public barrel exports for address schemas, types, queries, and mutations.
 * @inputs None.
 * @outputs Exported address actions, schemas, and types.
 */

export {
  addressSchema,
  type AddressFormInput,
  type AddressInput,
} from "./schema"
export type { AddressRow, DeletedAddressResult } from "./types"

export { getUserAddresses } from "./queries/get-user-addresses"
export { getAddressById } from "./queries/get-address-by-id"

export { createAddress } from "./mutations/create-address"
export { updateAddress } from "./mutations/update-address"
export { deleteAddress } from "./mutations/delete-address"