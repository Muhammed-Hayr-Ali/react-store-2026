/**
 * @file lib/actions/addresses/types.ts
 * @role Database row and result types for delivery addresses derived from Supabase generated types.
 * @inputs None.
 * @outputs AddressRow, AddressInsert, AddressUpdate, and DeletedAddressResult types.
 */

import type { Database } from "@/lib/database/supabase/database.types"

export type AddressRow = Database["public"]["Tables"]["addresses"]["Row"]
export type AddressInsert = Database["public"]["Tables"]["addresses"]["Insert"]
export type AddressUpdate = Database["public"]["Tables"]["addresses"]["Update"]

export type DeletedAddressResult = {
  id: string
}