
/**
 * @file components/store/store-footer/store-footer.tsx
 * @role Server Component يجلب إعدادات الثيم من الكوكيز ويمررها إلى الجزء التفاعلي من الفوتر.
 */


import { cookies } from "next/headers"
import { StoreFooterClient } from "./store-footer-client"
import { COOKIES_KEYS } from "@/lib/config/app_config"

export async function StoreFooter() {
  const cookieStore = await cookies()

  const initialTheme =
    cookieStore.get(COOKIES_KEYS.APP_THEME)?.value || "system"

  return <StoreFooterClient initialTheme={initialTheme} />
}
