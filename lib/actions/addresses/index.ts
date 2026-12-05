/**
 * @file lib/actions/addresses/index.ts
 * @role Barrel exports for delivery address schemas, types, mutations, and queries.
 * @inputs None
 * @outputs Re-exported address types, schemas, mutations, and queries
 */
export {
  addressSchema,
  deleteAddressSchema,
  setDefaultAddressSchema,
  type AddressInput,
  type DeleteAddressInput,
  type SetDefaultAddressInput,
} from "./schema"

export type {
  AddressInsert,
  AddressItemResult,
  AddressListResult,
  AddressRow,
  AddressUpdate,
  DeleteAddressResult,
} from "./types"

export { createAddress } from "./mutations/create-address"
export { updateAddress } from "./mutations/update-address"
export { deleteAddress } from "./mutations/delete-address"
export { setDefaultAddress } from "./mutations/set-default-address"

export { getUserAddresses } from "./queries/get-user-addresses"
export { getDefaultAddress } from "./queries/get-default-address"