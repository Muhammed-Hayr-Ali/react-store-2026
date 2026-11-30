/**
 * @file app/api/v1/products/[slug]/route.ts
 * @role v1 API endpoint returning full product details and normalized variants by slug.
 * @inputs None (no props).
 * @outputs Exported helpers/types.
 */

import { getProductDetails } from "@/lib/actions/store/product-details/get-product-details"
import { NextResponse } from "next/server"

interface RouteContext {
  params: Promise<{ slug: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params
  const result = await getProductDetails(slug)

  if (!result.success) {
    const status =
      result.error === "PRODUCT_NOT_FOUND"
        ? 404
        : result.error === "INVALID_SLUG"
          ? 400
          : 500

    return NextResponse.json(result, { status })
  }

  return NextResponse.json(result, { status: 200 })
}
