/**
 * @file app/api/v1/getSettings/route.ts
 */
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const result = await getSettings()

    if (!result) {
      return NextResponse.json(
        { success: false, error: "Error" },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true, data: result }, { status: 200 })
  } catch (error) {
    console.error("[api/v1/getSettings] unexpected error", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "INTERNAL_SERVER_ERROR",
      },
      { status: 500 }
    )
  }
}
