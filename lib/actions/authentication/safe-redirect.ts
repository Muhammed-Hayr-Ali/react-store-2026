import { APP_ROUTES } from "@/lib/config/app-routes"

/** Allows same-origin relative paths only (blocks open redirects). */
export function resolveSafeRedirect(target?: string | null): string {
  if (!target || !target.startsWith("/") || /^\/[\/\\]/.test(target) || /[\t\r\n]/.test(target)) {
    return APP_ROUTES.HOME
  }
  return target
}
