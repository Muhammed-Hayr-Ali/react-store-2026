import { getFeaturedProducts } from "@/lib/actions/store/get-featured-products/get-featured-products"
import { NextRequest, NextResponse } from "next/server"
 
export async function GET(request: NextRequest) {
  try {
    const limitParam = request.nextUrl.searchParams.get("limit")
    const parsedLimit =
      limitParam !== null && limitParam.trim() !== ""
        ? Number(limitParam)
        : undefined

    const result = await getFeaturedProducts(
      parsedLimit !== undefined ? { limit: parsedLimit } : {}
    )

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
        count: result.data.length,
        totalCount: result.totalCount,
        data: result.data,
      },
      { status: 200 }
    )
  } catch (err) {
    console.error("[api/v1/products/featured] unexpected error", err)
    return NextResponse.json(
      {
        ok: false,
        error: "INTERNAL_SERVER_ERROR",
      },
      { status: 500 }
    )
  }
}