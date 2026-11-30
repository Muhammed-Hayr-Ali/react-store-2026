/**
 * @file lib/middleware/ban-guard.ts
 * @description Evaluates account ban status and redirects restricted users to
 * the dedicated ban screen.
 *
 * Notes on `localePrefix: "never"` (i18n/routing.ts):
 *   * public URLs never contain a locale segment, so a redirect target must be
 *     `/banned` — not `/en/banned`;
 *   * the locale comes from the `NEXT_LOCALE` cookie set by next-intl, falling
 *     back to the default locale;
 *   * rewrites (fail-closed case) must use the *internal* path that matches the
 *     file structure, i.e. `/{locale}/banned`.
 */

import { NextResponse, type NextRequest } from "next/server"
import type { SupabaseClient, User } from "@supabase/supabase-js"

import { routing } from "@/i18n/routing"
import { APP_ROUTES } from "../config/app-routes"

interface HandleBanCheckParams {
  request: NextRequest
  supabase: SupabaseClient
  user: User | null
  response: NextResponse
}

const BANNED_ROUTE = "/banned"

const AUTH_ROUTE_PREFIXES = [
  APP_ROUTES.AUTH.LOGIN,
  APP_ROUTES.AUTH.SIGNUP,
  APP_ROUTES.AUTH.FORGOT_PASSWORD,
  APP_ROUTES.AUTH.RESET_PASSWORD,
]

/** Cookie that next-intl keeps the active locale in when there is no URL prefix. */
const LOCALE_COOKIE_NAME = "NEXT_LOCALE"

const SESSION_HEADERS = ["cache-control", "expires", "pragma"] as const

function resolveLocale(request: NextRequest): string {
  const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value

  return cookieLocale &&
    (routing.locales as readonly string[]).includes(cookieLocale)
    ? cookieLocale
    : routing.defaultLocale
}

/** يُبقي كوكيز الجلسة المُحدَّثة على أي استجابة نُصدرها. */
function copySessionData(from: NextResponse, to: NextResponse): NextResponse {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie)
  })

  for (const header of SESSION_HEADERS) {
    const value = from.headers.get(header)
    if (value) to.headers.set(header, value)
  }

  return to
}

export async function handleBanCheck({
  request,
  supabase,
  user,
  response,
}: HandleBanCheckParams): Promise<NextResponse | null> {
  if (!user) return null

  const { pathname } = request.nextUrl

  // مع localePrefix: "never" لا يحمل الرابط بادئة لغة، لكن نتحقق أيضاً من
  // الصيغة المُبدوءة باللغة احتياطاً حتى لا تدخل الصفحة في حلقة توجيه.
  const segments = pathname.split("/").filter(Boolean)
  const hasLocalePrefix =
    segments.length > 1 &&
    (routing.locales as readonly string[]).includes(segments[0])

  const normalizedPath = hasLocalePrefix
    ? `/${segments.slice(1).join("/")}`
    : pathname

  const isBannedRoute =
    normalizedPath === BANNED_ROUTE ||
    normalizedPath.startsWith(`${BANNED_ROUTE}/`)

  const isAuthRoute = AUTH_ROUTE_PREFIXES.some((prefix) =>
    normalizedPath.startsWith(prefix)
  )

  const createRedirect = (targetPath: string) => {
    const url = request.nextUrl.clone()
    url.pathname = targetPath
    url.search = ""
    return copySessionData(
      response,
      NextResponse.redirect(url)
    )
  }

  try {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("status")
      .eq("id", user.id)
      .maybeSingle()

    if (error) {
      console.error("[ban-guard] Unable to read profile status", {
        code: error.code,
        message: error.message,
      })

      // على صفحة الحظر نفسها: نسمح بالعرض لتشرح الصفحة الحالة بنفسها،
      // وفي غيرها نفشل مغلقاً بدل السماح بالمرور.
      return isBannedRoute ? null : createCheckFailedResponse(request, response)
    }

    const isBanned = profile?.status === "banned"

    // 1. محظور ويحاول تصفح الموقع (نستثني مسارات الدخول كي يستطيع الخروج)
    if (isBanned && !isBannedRoute && !isAuthRoute) {
      return createRedirect(BANNED_ROUTE)
    }

    // 2. غير محظور ويحاول فتح صفحة الحظر يدوياً
    if (!isBanned && isBannedRoute) {
      return createRedirect(APP_ROUTES.HOME)
    }
  } catch (error) {
    console.error("[ban-guard] Unexpected failure while checking status", error)
    return isBannedRoute ? null : createCheckFailedResponse(request, response)
  }

  return null
}

/**
 * فشل مغلق: نعرض صفحة الحظر بحالة «تعذّر التحقق» دون تغيير عنوان URL،
 * وباستخدام المسار الداخلي المطابق لبنية الملفات (locale prefix داخلي).
 */
function createCheckFailedResponse(
  request: NextRequest,
  response: NextResponse
): NextResponse {
  const locale = resolveLocale(request)
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}${BANNED_ROUTE}`
  url.search = "?reason=check_failed"

  return copySessionData(response, NextResponse.rewrite(url))
}
