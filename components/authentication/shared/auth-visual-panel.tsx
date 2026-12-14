/**
 * @file components/authentication/shared/auth-visual-panel.tsx
 * @role Decorative brand panel with WebGL Silk background, logo, and legal links (large screens only).
 */

import { getTranslations } from "next-intl/server"

import { AppLogo } from "@/components/shared/app-logo"
import { Link } from "@/i18n/navigation"
import { APP_CONFIG } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import Silk from "@/components/Silk"

export async function AuthVisualPanel() {
  const t = await getTranslations("AuthLayout")
  const linkClass = "underline-offset-4 hover:underline"

  return (
    <aside className="relative isolate hidden min-h-119 flex-col items-center justify-between overflow-hidden rounded-3xl bg-neutral-950 p-6 text-white lg:flex">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
          <Silk
            color="#5227FF"
            sheenColor="#ffffff"
            speed={5}
            scale={1}
            rotation={0}
            sheen={0.5}
            depth={0.5}
            glow={0.3}
            noiseIntensity={1.5}
            mouseInteraction
            clickRipple
            intro
            ripple={1}
            wave={1}
            variation={0}
            interactionStrength={1}
            fade={0}
            lightMode={false}
          />
      </div>

      <Link
        href={APP_ROUTES.HOME}
        className="relative z-10 flex items-center gap-2.5 text-xl font-bold"
      >
        <AppLogo className="size-8 text-white" />
        <span>{APP_CONFIG.NAME}</span>
      </Link>

      <nav className="relative z-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-white/80">
        <span className="text-white/50">© {APP_CONFIG.NAME}</span>
        <Link href={APP_ROUTES.TERMS ?? "#"} className={linkClass}>
          {t("TERMS_OF_SERVICE")}
        </Link>
        <Link href={APP_ROUTES.PRIVACY ?? "#"} className={linkClass}>
          {t("PRIVACY_POLICY")}
        </Link>
      </nav>
    </aside>
  )
}
