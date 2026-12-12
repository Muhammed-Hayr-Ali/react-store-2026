"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  ChevronDown,
  LayoutDashboard,
  Loader2Icon,
  LogIn,
  LogOutIcon,
  UserIcon,
  UserPlus,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useUser } from "@/lib/context/user-context"
import { signInWithGoogle } from "@/lib/actions/authentication"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { useIsMobile } from "@/hooks/use-mobile"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
import { LogoutAlertDialog } from "@/components/shared/logout-alert-dialog"
import { ProfileIcon } from "@/components/shared/icons"

const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"])

const triggerClassName = cn(
  "group flex h-9 items-center justify-center gap-1.5 p-2 text-foreground transition-colors",
  "outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
)

const getMenuItemClassName = (isPopover: boolean) =>
  cn(
    "group flex w-full items-center justify-between text-start font-normal text-foreground transition-colors hover:bg-muted/60",
    "outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    isPopover
      ? "min-h-9 rounded-lg px-2.5 py-1.5 text-xs"
      : "min-h-10 rounded-xl px-3 py-2 text-sm"
  )

const getMenuIconClassName = (isPopover: boolean) =>
  cn(
    "shrink-0 text-muted-foreground group-hover:text-primary",
    isPopover ? "size-3.5" : "size-4"
  )

const menuLabelClassName = "flex items-center gap-2.5 group-hover:text-primary"

interface AccountMenuContentProps {
  user: ReturnType<typeof useUser>["user"]
  dir: "rtl" | "ltr"
  isGoogleLoading: boolean
  isPopover?: boolean
  onClose: () => void
  onGoogleSignIn: () => Promise<void>
  t: ReturnType<typeof useTranslations>
}

function AccountMenuContent({
  user,
  dir,
  isGoogleLoading,
  isPopover = false,
  onClose,
  onGoogleSignIn,
  t,
}: AccountMenuContentProps) {
  const menuItemClassName = getMenuItemClassName(isPopover)
  const menuIconClassName = getMenuIconClassName(isPopover)

  if (user) {
    return (
      <div className="space-y-1">
        <div
          className={cn(
            "flex items-center",
            isPopover ? "gap-2.5 px-2.5 py-1.5" : "gap-3 px-3 py-2"
          )}
        >
          <Avatar className="size-9 shrink-0 border-0 shadow-none ring-0">
            <AvatarImage src={user.avatar} alt="" />
            <AvatarFallback
              className={cn(
                "font-normal",
                isPopover ? "text-[11px]" : "text-xs"
              )}
            >
              {user.initials}
            </AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <p
              className={cn(
                "truncate leading-snug font-normal text-foreground",
                isPopover ? "text-xs" : "text-sm"
              )}
              title={user.name}
            >
              {user.name}
            </p>

            <p
              dir={dir}
              className={cn(
                "mt-0.5 truncate text-start font-mono leading-tight text-muted-foreground",
                isPopover ? "text-[11px]" : "text-xs"
              )}
              title={`${user.role}/${user.username}`}
            >
              <bdi>{user.role}</bdi>/<bdi>{user.username}</bdi>
            </p>
          </div>
        </div>

        <div className="my-1 border-t border-border/60" />

        <Link
          href={APP_ROUTES.ACCOUNT}
          onClick={onClose}
          className={menuItemClassName}
        >
          <span className={menuLabelClassName}>
            <UserIcon aria-hidden="true" className={menuIconClassName} />
            <span>{t("profile")}</span>
          </span>
        </Link>

        {user.role === "admin" && (
          <Link
            href={APP_ROUTES.DASHBOARD.OVERVIEW}
            onClick={onClose}
            className={menuItemClassName}
          >
            <span className={menuLabelClassName}>
              <LayoutDashboard
                aria-hidden="true"
                className={menuIconClassName}
              />
              <span>{t("dashboard")}</span>
            </span>
          </Link>
        )}

        <div className="my-1 border-t border-border/60" />

        <LogoutAlertDialog onSuccess={onClose}>
          <button type="button" className={menuItemClassName}>
            <span className="flex items-center gap-2.5 text-destructive">
              <LogOutIcon
                aria-hidden="true"
                className={cn(
                  "shrink-0 text-destructive",
                  isPopover ? "size-3.5" : "size-4"
                )}
              />
              <span>{t("log_out")}</span>
            </span>
          </button>
        </LogoutAlertDialog>
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <Link
        href={APP_ROUTES.AUTH.SIGNUP}
        onClick={onClose}
        className={menuItemClassName}
      >
        <span className={menuLabelClassName}>
          <UserPlus aria-hidden="true" className={menuIconClassName} />
          <span>{t("signUp")}</span>
        </span>
      </Link>

      <Link
        href={APP_ROUTES.AUTH.LOGIN}
        onClick={onClose}
        className={menuItemClassName}
      >
        <span className={menuLabelClassName}>
          <LogIn aria-hidden="true" className={menuIconClassName} />
          <span>{t("signIn")}</span>
        </span>
      </Link>

      <div className="my-1 border-t border-border/60" />

      <button
        type="button"
        disabled={isGoogleLoading}
        onClick={onGoogleSignIn}
        className={menuItemClassName}
      >
        <span className={menuLabelClassName}>
          {isGoogleLoading ? (
            <Loader2Icon
              aria-hidden="true"
              className={cn(
                "shrink-0 animate-spin text-primary",
                isPopover ? "size-3.5" : "size-4"
              )}
            />
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className={menuIconClassName}
            >
              <path
                d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                fill="currentColor"
              />
            </svg>
          )}
          <span>{t("CONTINUE_WITH_GOOGLE")}</span>
        </span>
      </button>
    </div>
  )
}

export function AccountButton() {
  const { user } = useUser()
  const locale = useLocale()
  const t = useTranslations("StoreHeader")
  const translateActionError = useActionErrorTranslator()
  const isMobile = useIsMobile()

  const [open, setOpen] = React.useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false)

  const baseLocale = locale.split("-")[0]?.toLowerCase() ?? ""
  const dir: "rtl" | "ltr" = RTL_LOCALES.has(baseLocale) ? "rtl" : "ltr"

  React.useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsGoogleLoading(false)
    }
    window.addEventListener("pageshow", onPageShow)
    return () => window.removeEventListener("pageshow", onPageShow)
  }, [])

  const handleGoogleSignIn = async () => {
    if (user || isGoogleLoading) return
    setIsGoogleLoading(true)

    try {
      const result = await signInWithGoogle()

      if (!result.success) {
        toast.error(
          result.error
            ? translateActionError(result.error)
            : t("SIGN_IN_FAILED_FALLBACK")
        )
        setIsGoogleLoading(false)
        return
      }

      setOpen(false)
      window.location.href = result.data.url
    } catch {
      toast.error(t("SIGN_IN_FAILED_FALLBACK"))
      setIsGoogleLoading(false)
    }
  }

const triggerButton = (
    <button
      type="button"
      aria-label={t("accountMenu")}
      className={triggerClassName}
    >
      <ProfileIcon
        aria-hidden="true"
        className="size-5 text-foreground transition-colors duration-300 group-hover:text-primary"
      />
      <span className="hidden text-sm transition-colors duration-300 group-hover:text-primary lg:block">
        {t("account")}
      </span>
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "hidden size-3 text-muted-foreground transition-all duration-300 group-hover:text-primary lg:block",
          open && "rotate-180"
        )}
      />
    </button>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={setOpen}>
        <BottomSheetTrigger asChild>{triggerButton}</BottomSheetTrigger>

        <BottomSheetContent dir={dir} ariaLabel={t("accountMenu")}>
          <BottomSheetHeader>
            <BottomSheetTitle className="text-base font-medium">
              {t("accountMenu")}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="px-3 py-3">
            <AccountMenuContent
              user={user}
              dir={dir}
              isGoogleLoading={isGoogleLoading}
              onClose={() => setOpen(false)}
              onGoogleSignIn={handleGoogleSignIn}
              t={t}
            />
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>

      <PopoverContent
        dir={dir}
        align="end"
        sideOffset={8}
        className="w-64 rounded-lg border-border/60 bg-background p-2 font-normal shadow-xl"
      >
        <AccountMenuContent
          user={user}
          dir={dir}
          isGoogleLoading={isGoogleLoading}
          isPopover
          onClose={() => setOpen(false)}
          onGoogleSignIn={handleGoogleSignIn}
          t={t}
        />
      </PopoverContent>
    </Popover>
  )
}
