/**
 * @file app/api/v1/cart/getCart/route.ts
 * @role v1 API endpoint returning full cart details.
 * @inputs None (no props).
 * @outputs Exported helpers/types.
 */

import { getCart } from "@/lib/actions/cart"
import { NextResponse } from "next/server"

export async function GET() {
  const result = await getCart()

  if (!result.success) {
    return NextResponse.json(result, { status: 500 })
  }

  return NextResponse.json(result, { status: 200 })
}
