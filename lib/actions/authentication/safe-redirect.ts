import { APP_ROUTES } from "@/lib/config/app-routes"

/** Allows same-origin relative paths only (blocks open redirects). */
export function resolveSafeRedirect(target?: string | null): string {
  if (!target) return APP_ROUTES.HOME

  let decoded = target
  try {
    decoded = decodeURIComponent(target)
  } catch {
    return APP_ROUTES.HOME
  }

  if (
    !decoded.startsWith("/") ||
    /^\/[\/\\]/.test(decoded) ||
    /[\t\r\n]/.test(decoded) ||
    /^\s*javascript:/i.test(decoded)
  ) {
    return APP_ROUTES.HOME
  }

  return target
}