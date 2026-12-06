/**
 * @file lib/actions/addresses/types.ts
 * @role Domain types for user delivery addresses.
 * @inputs None (types only).
 * @outputs AddressRow, AddressInsert, AddressUpdate, AddressListResult, AddressItemResult, DeleteAddressResult
 */
import type { ApiResult } from "@/lib/actions/types/utils"
import type { Database } from "@/lib/database/supabase/database.types"
import type {
  AddressInput,
  DeleteAddressInput,
  SetDefaultAddressInput,
} from "./schema"

export type AddressRow = Database["public"]["Tables"]["addresses"]["Row"]
export type AddressInsert = Database["public"]["Tables"]["addresses"]["Insert"]
export type AddressUpdate = Database["public"]["Tables"]["addresses"]["Update"]

export type AddressListResult = ApiResult<AddressRow[]>
export type AddressItemResult = ApiResult<AddressRow>
export type DeleteAddressResult = ApiResult<{ id: string }>

export type { AddressInput, DeleteAddressInput, SetDefaultAddressInput }
