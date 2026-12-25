/**
 * @file app/api/v1/get-brand-catalog/route.ts
 * @role REST GET endpoint for fetching the current user's wishlist products or product IDs.
 * @query ?format=ids (optional) — returns { productIds: string[] } instead of full wishlist items.
 */
import { getBrandCatalog } from "@/lib/actions/store/brand-catalog"
import { getCurrentUser } from "@/lib/actions/users"
import { NextResponse } from "next/server"


export async function GET() {
  try {
    const productsResult = await getBrandCatalog("pringles")

    if (!productsResult.success) {
      const status = productsResult.error === "AUTH_REQUIRED" ? 401 : 400
      return NextResponse.json(
        {
          success: false,
          error: productsResult.error,
        },
        { status }
      )
    }

    return NextResponse.json(
      {
        success: true,
        data: productsResult.data,
      },
      { status: 200 }
    )
  } catch (error) {
    console.error("[api/v1/wishlists] unexpected error", error)
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_SERVER_ERROR",
      },
      { status: 500 }
    )
  }
}
