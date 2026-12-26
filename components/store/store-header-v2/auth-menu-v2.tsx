"use client"

/**
 * @file components/store/store-header-v2/auth-menu-v2.tsx
 * @role قائمة البدء (Get Started) للزوار في الهيدر بتصميم بسيط، مع منطق تسجيل الدخول عبر Google مدمج داخل القائمة دون تعديل GoogleSignInButton الأصلي.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  ChevronLeftIcon,
  LanguagesIcon,
  LogInIcon,
  RocketIcon,
  SunMoonIcon,
  UserPlusIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { signInWithGoogle } from "@/lib/actions/authentication"
import { useAuthErrorTranslator } from "@/lib/hooks/use-auth-error-translator"
import {
  useLanguagePreference,
  useThemePreference,
} from "@/lib/hooks/use-store-preferences"
import { useIsMobile } from "@/hooks/use-mobile"
import { Spinner } from "@/components/ui/spinner"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { PREFERENCES_CONFIG } from "@/components/store/store-header-v2/store-header-config"
import {
  focusRing,
  isRtlLocale,
} from "@/components/store/store-header-v2/store-header-shared"

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
        fill="currentColor"
      />
    </svg>
  )
}

function InlinePreferences({ isMobile = false }: { isMobile?: boolean }) {
  const t = useTranslations("Navigation.preferences")
  const {
    optimisticLocale,
    isPending: langPending,
    handleLanguageChange,
  } = useLanguagePreference()
  const {
    theme,
    isMounted: themeMounted,
    isPending: themePending,
    handleThemeChange,
  } = useThemePreference()

  const activeTheme = themeMounted ? (theme ?? "system") : "system"

  const rowClass = cn(
    "flex items-center justify-between gap-3 px-1",
    isMobile ? "min-h-11 py-1.5" : "min-h-9 py-1"
  )
  const labelWrapClass = cn(
    "flex min-w-0 items-center gap-2.5 font-medium text-foreground/85",
    isMobile ? "text-[14px]" : "text-[12.5px]"
  )
  const iconClass = cn(
    "shrink-0 text-muted-foreground",
    isMobile ? "size-[18px]" : "size-4"
  )
  const trackClass = cn(
    "inline-flex w-fit shrink-0 items-center rounded-full bg-muted/60 p-0.5",
    isMobile ? "h-8.5" : "h-7.5"
  )

  const getOptionClass = (selected: boolean) =>
    cn(
      "shrink-0 rounded-full font-medium transition-all duration-200",
      focusRing,
      isMobile ? "h-7.5 px-3 text-xs" : "h-6.5 px-2.5 text-[11px]",
      selected
        ? "bg-foreground text-background shadow-2xs"
        : "text-muted-foreground hover:text-foreground"
    )

  return (
    <div
      className={cn(
        "border-t border-border/50 pt-2.5",
        isMobile ? "space-y-1" : "space-y-0.5"
      )}
    >
      <div className={rowClass}>
        <div className={labelWrapClass}>
          <LanguagesIcon aria-hidden="true" className={iconClass} />
          <span className="truncate">{t(PREFERENCES_CONFIG.language.name)}</span>
        </div>
        <div
          role="group"
          aria-label={t(PREFERENCES_CONFIG.language.name)}
          className={trackClass}
        >
          {PREFERENCES_CONFIG.language.options.map((opt) => {
            const selected = optimisticLocale === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                lang={opt.value}
                disabled={langPending}
                aria-pressed={selected}
                onClick={() => handleLanguageChange(opt.value)}
                className={getOptionClass(selected)}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className={rowClass}>
        <div className={labelWrapClass}>
          <SunMoonIcon aria-hidden="true" className={iconClass} />
          <span className="truncate">
            {t(PREFERENCES_CONFIG.appearance.name)}
          </span>
        </div>
        <div
          role="group"
          aria-label={t(PREFERENCES_CONFIG.appearance.name)}
          className={trackClass}
        >
          {PREFERENCES_CONFIG.appearance.options.map(({ value, key }) => {
            const selected = activeTheme === value
            return (
              <button
                key={value}
                type="button"
                disabled={themePending}
                aria-pressed={selected}
                onClick={() => handleThemeChange(value)}
                className={getOptionClass(selected)}
              >
                {t(key)}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function AuthMenuV2() {
  const locale = useLocale()
  const t = useTranslations("StoreHeader")
  const tGoogle = useTranslations("GoogleSignInButton")
  const translateAuthError = useAuthErrorTranslator("oauth")
  const isMobile = useIsMobile()

  const [open, setOpen] = React.useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false)

  const dir: "rtl" | "ltr" = isRtlLocale(locale) ? "rtl" : "ltr"
  const getStartedLabel = t.has("getStarted") ? t("getStarted") : t("signUp")

  const handleGoogleSignIn = async () => {
    if (isGoogleLoading) return

    setIsGoogleLoading(true)
    let result: Awaited<ReturnType<typeof signInWithGoogle>>
    try {
      result = await signInWithGoogle()
    } catch (error) {
      console.error("Google OAuth initiation failed:", error)
      toast.error(translateAuthError("SIGN_IN_GOOGLE_ERROR"))
      setIsGoogleLoading(false)
      return
    }

    if (!result.success) {
      console.error(
        "Google OAuth initiation returned an error:",
        result.error,
        result.fieldErrors
      )
      toast.error(translateAuthError(result.error, "SIGN_IN_GOOGLE_ERROR"))
      setIsGoogleLoading(false)
      return
    }

    window.location.href = result.data.url
  }

  const chevronClass = cn(
    "shrink-0 text-muted-foreground/50 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 ltr:rotate-180",
    isMobile ? "size-4" : "size-3.5"
  )

  const rowButtonClass = cn(
    "group flex w-full cursor-pointer items-center justify-between rounded-xl text-start font-medium text-foreground transition-colors hover:bg-muted/70 active:bg-muted disabled:pointer-events-none disabled:opacity-60",
    focusRing,
    isMobile
      ? "min-h-12 px-3 py-2.5 text-[15px]"
      : "min-h-10 px-3 py-2 text-[13px]"
  )

  const iconClass = cn(
    "shrink-0 text-muted-foreground transition-colors group-hover:text-foreground",
    isMobile ? "size-[18px]" : "size-4"
  )

  const menuBody = (
    <div className={cn(isMobile ? "space-y-3" : "space-y-2.5")}>
      <div className="flex items-center gap-2.5 px-1">
        <RocketIcon
          aria-hidden="true"
          className={cn(
            "shrink-0 text-primary",
            isMobile ? "size-5" : "size-4"
          )}
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate font-semibold text-foreground",
              isMobile ? "text-[15px]" : "text-[13px]"
            )}
          >
            {getStartedLabel}
          </p>
          <p
            className={cn(
              "truncate text-muted-foreground",
              isMobile ? "text-xs" : "text-[11px]"
            )}
          >
            {t.has("authMenuSubtitle")
              ? t("authMenuSubtitle")
              : `${t("signIn")} / ${t("signUp")}`}
          </p>
        </div>
      </div>

      <nav aria-label={getStartedLabel} className="space-y-0.5">
        <button
          type="button"
          disabled={isGoogleLoading}
          onClick={() => void handleGoogleSignIn()}
          className={rowButtonClass}
        >
          <span className="flex min-w-0 items-center gap-3">
            {isGoogleLoading ? (
              <Spinner className={iconClass} />
            ) : (
              <GoogleIcon className={iconClass} />
            )}
            <span className="truncate">
              {isGoogleLoading
                ? tGoogle("CONNECTING")
                : tGoogle("CONTINUE_WITH_GOOGLE")}
            </span>
          </span>
          <ChevronLeftIcon aria-hidden="true" className={chevronClass} />
        </button>

        <Link
          href={APP_ROUTES.AUTH.LOGIN}
          onClick={() => setOpen(false)}
          className={rowButtonClass}
        >
          <span className="flex min-w-0 items-center gap-3">
            <LogInIcon aria-hidden="true" className={iconClass} />
            <span className="truncate">{t("signIn")}</span>
          </span>
          <ChevronLeftIcon aria-hidden="true" className={chevronClass} />
        </Link>

        <Link
          href={APP_ROUTES.AUTH.SIGNUP}
          onClick={() => setOpen(false)}
          className={cn(
            "group flex w-full items-center justify-between rounded-xl text-start font-medium text-primary transition-colors hover:bg-primary/10 active:bg-primary/15",
            focusRing,
            isMobile
              ? "min-h-12 px-3 py-2.5 text-[15px]"
              : "min-h-10 px-3 py-2 text-[13px]"
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            <UserPlusIcon
              aria-hidden="true"
              className={cn(
                "shrink-0 text-primary",
                isMobile ? "size-[18px]" : "size-4"
              )}
            />
            <span className="truncate">{t("signUp")}</span>
          </span>
          <ChevronLeftIcon
            aria-hidden="true"
            className={cn(chevronClass, "text-primary/70")}
          />
        </Link>
      </nav>

      <InlinePreferences isMobile={isMobile} />
    </div>
  )

  const triggerButton = (
    <button
      type="button"
      aria-label={getStartedLabel}
      title={getStartedLabel}
      className={cn(
        "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary text-xs font-medium whitespace-nowrap text-primary-foreground shadow-xs transition-all duration-200 hover:bg-primary/90 active:scale-95 sm:w-auto sm:px-4",
        focusRing,
        open && "ring-2 ring-primary/40"
      )}
    >
      <RocketIcon aria-hidden="true" className="size-4 sm:hidden" />
      <span className="hidden sm:inline">{getStartedLabel}</span>
    </button>
  )

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => !isGoogleLoading && setOpen(next)}
      >
        <BottomSheetTrigger asChild>{triggerButton}</BottomSheetTrigger>
        <BottomSheetContent dir={dir} ariaLabel={getStartedLabel}>
          <BottomSheetHeader className="pb-1">
            <BottomSheetTitle className="text-base font-semibold">
              {getStartedLabel}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="px-3.5 pt-2 pb-4">
            {menuBody}
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => !isGoogleLoading && setOpen(next)}
    >
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      <PopoverContent
        dir={dir}
        align="end"
        sideOffset={8}
        className="w-72 rounded-2xl border-border/70 bg-background/95 p-3 shadow-xl backdrop-blur-md"
      >
        {menuBody}
      </PopoverContent>
    </Popover>
  )
}