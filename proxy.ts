// proxy.ts
import type { NextRequest } from "next/server"
import createMiddleware from "next-intl/middleware"
import { routing } from "@/i18n/routing" // استخدام alias موحد للمسار
import { createMiddlewareSupabaseClient } from "./lib/middleware/supabase"

const intlMiddleware = createMiddleware(routing)

export async function proxy(request: NextRequest) {
  // Refresh Supabase cookies before next-intl forwards the request downstream.
  const { response } = await createMiddlewareSupabaseClient(request)

  const intlResponse = intlMiddleware(request)

  response.cookies.getAll().forEach((cookie) => {
    intlResponse.cookies.set(cookie)
  })
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(header)
    if (value) intlResponse.headers.set(header, value)
  }

  return intlResponse
}

export const config = {
  // مطابقة كافة المسارات باستثناء ملفات النظام، الـ API، وملف OneSignal Service Worker
  matcher: [
    "/",
    "/(ar|en)/:path*",
    "/((?!api|_next|_vercel|OneSignalSDKWorker\\.js|.*\\..*).*)",
  ],
}