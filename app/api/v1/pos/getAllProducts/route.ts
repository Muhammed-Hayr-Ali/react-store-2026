/**
 * @file api/v1/pos/getAllProducts
 */

import { getAllProducts } from "@/lib/actions/pos/queries/get-all-products"
import { NextResponse } from "next/server"

export async function GET() {
  const result = await getAllProducts()

  if (!result.success) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
      },
      { status: 400 }
    )
  }

  return NextResponse.json(
    {
      ok: true,
      count: result.count,
      data: result.data,
    },
    { status: 200 }
  )
}
