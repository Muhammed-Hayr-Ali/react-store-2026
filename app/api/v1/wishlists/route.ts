/**
 * @file app/api/v1/wishlists/route.ts
 * @role REST GET endpoint for fetching the current user's wishlist products or product IDs.
 * @query ?format=ids (optional) — returns { productIds: string[] } instead of full wishlist items.
 */
import { NextRequest, NextResponse } from "next/server"

import {
  getWishlistProductIds,
  getWishlistProducts,
} from "@/lib/actions/wishlists"

export async function GET(request: NextRequest) {
  try {
    const format = request.nextUrl.searchParams.get("format")

    if (format === "ids") {
      const idsResult = await getWishlistProductIds()

      if (!idsResult.success) {
        const status = idsResult.error === "AUTH_REQUIRED" ? 401 : 400
        return NextResponse.json(
          {
            success: false,
            error: idsResult.error ?? "GET_WISHLIST_IDS_ERROR",
          },
          { status }
        )
      }

      return NextResponse.json(
        {
          success: true,
          data: {
            productIds: idsResult.data,
          },
        },
        { status: 200 }
      )
    }

    const productsResult = await getWishlistProducts()

    if (!productsResult.success) {
      const status = productsResult.error === "AUTH_REQUIRED" ? 401 : 400
      return NextResponse.json(
        {
          success: false,
          error: productsResult.error ?? "GET_WISHLIST_IDS_ERROR",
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