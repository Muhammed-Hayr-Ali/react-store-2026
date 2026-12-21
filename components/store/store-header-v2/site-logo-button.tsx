/**
 * @file components/store/store-header-v2/site-logo-button.tsx
 * @role زر شعار الموقع: دائري دائماً بنفس حجم أزرار السلة والحساب في جميع أحجام الشاشات،
 *       بألوان مطابقة لزر السلة (خلفية primary مع الأيقونة بلون الخلفية).
 * @inputs None.
 * @outputs Rendered JSX.
 */

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
 import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { AppLogo } from "@/components/shared/app-logo"

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"

export function SiteLogoButton({ className }: { className?: string }) {
  const t = useTranslations("StoreHeader")

  return (
    <Link
      href={APP_ROUTES.HOME}
      aria-label={t("home")}
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary p-0 text-primary-foreground shadow-xs transition-all outline-none hover:bg-primary/90",
        focusRing,
        className
      )}
    >
      <AppLogo
        aria-hidden="true"
        className="size-4.5 shrink-0 text-background"
      />
    </Link>
  )
}