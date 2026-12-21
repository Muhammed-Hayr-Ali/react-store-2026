import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { cn } from "@/lib/utils"
import { AppLogo } from "@/components/shared/app-logo"
import { focusRing } from "@/components/store/store-header-v2/store-header-shared"

export function SiteLogoButton({ className }: { className?: string }) {
  const t = useTranslations("StoreHeader")

  return (
    <Link
      href={APP_ROUTES.HOME}
      aria-label={t("home")}
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary p-0 text-primary-foreground shadow-xs transition-transform active:scale-95 hover:bg-primary/90",
        focusRing,
        className
      )}
    >
      <AppLogo aria-hidden="true" className="size-4.5 shrink-0 text-background" />
    </Link>
  )
}