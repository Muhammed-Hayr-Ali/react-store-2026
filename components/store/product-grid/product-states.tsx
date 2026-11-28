/**
 * @file components/store/product-grid/product-states.tsx
 * @type مشترك (Server / Client)
 * @description واجهتا القائمة الفارغة وحدوث خطأ.
 */

import type * as React from "react"
import { useTranslations } from "next-intl"
import { AlertTriangleIcon, HomeIcon, PackageOpenIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { cn } from "@/lib/utils"
import { RetryButton } from "./retry-button"

interface StateLayoutProps {
  icon: React.ReactNode
  iconClassName: string
  title: string
  description: string
  className?: string
  children: React.ReactNode
}

function StateLayout({
  icon,
  iconClassName,
  title,
  description,
  className,
  children,
}: StateLayoutProps) {
  return (
    <div className={cn("flex h-full w-full flex-col items-center justify-center", className)}>
      <Empty className="w-full max-w-md rounded-3xl border border-dashed p-8 text-center">
        <EmptyHeader className="flex flex-col items-center">
          <EmptyMedia
            variant="icon"
            className={cn("mb-4 flex size-16 items-center justify-center rounded-full", iconClassName)}
          >
            {icon}
          </EmptyMedia>
          <EmptyTitle className="text-lg font-semibold tracking-tight text-foreground">
            {title}
          </EmptyTitle>
          <EmptyDescription className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            {description}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {children}
        </EmptyContent>
      </Empty>
    </div>
  )
}

function HomeButton({ label }: { label: string }) {
  return (
    <Button variant="outline" asChild className="gap-2 font-medium">
      <Link href={APP_ROUTES.HOME}>
        <HomeIcon className="size-4" />
        <span>{label}</span>
      </Link>
    </Button>
  )
}

export function EmptyList({ className }: { className?: string }) {
  const t = useTranslations("ProductsView.Empty")

  return (
    <StateLayout
      icon={<PackageOpenIcon className="size-8 stroke-[1.5]" />}
      iconClassName="bg-muted/60 text-muted-foreground"
      title={t("title")}
      description={t("description")}
      className={className}
    >
      <HomeButton label={t("home")} />
    </StateLayout>
  )
}

export function ErrorList({
  className,
  onRetry,
}: {
  className?: string
  onRetry?: () => void
}) {
  const t = useTranslations("ProductsView.Error")

  return (
    <StateLayout
      icon={<AlertTriangleIcon className="size-8 stroke-[1.5]" />}
      iconClassName="bg-destructive/10 text-destructive"
      title={t("title")}
      description={t("description")}
      className={className}
    >
      <RetryButton label={t("retry")} onRetry={onRetry} />
      <HomeButton label={t("home")} />
    </StateLayout>
  )
}
