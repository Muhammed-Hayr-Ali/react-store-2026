/**
 * @file api/v1/pos/getAllProducts
 */

import { getAllCategories } from "@/lib/actions/pos/queries/get-all-categories"
import { NextResponse } from "next/server"

export async function GET() {
  const result = await getAllCategories()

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
      rootCount: result.rootCount,
      data: result.data,
    },
    { status: 200 }
  )
}
