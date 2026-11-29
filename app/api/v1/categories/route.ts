import { getAllCategories } from "@/lib/actions/store/get-all-categories/get-all-categories"
import { NextResponse } from "next/server"

export async function GET() {
  try {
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
