"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

// Route segments omitted from the dashboard breadcrumb.
const HIDDEN_SEGMENTS = new Set(["x9k2-panel", "team", "dashboard"])

// Translation keys for known route segments.
const routeLabelKeys: Record<string, string> = {
  dashboard: "DASHBOARD",
  products: "PRODUCTS",
  categories: "CATEGORIES",
  brands: "BRANDS",
  orders: "ORDERS",
  roles: "ROLES",
  "staff-access": "STAFF_ACCESS",
  reports: "REPORTS",
  users: "USERS",
  "newsletter-subscribers": "NEWSLETTER_SUBSCRIBERS",
  create: "CREATE",
  edit: "EDIT",
}

export default function DashboardBreadcrumb() {
  const t = useTranslations("DashboardBreadcrumb")
  const pathname = usePathname()
  const params = useParams()
  const locale = (params?.locale as string) || "en"
  const isRtl = locale === "ar"
  const SeparatorIcon = isRtl ? ChevronLeft : ChevronRight

  const items = React.useMemo(() => {
    const rawSegments = pathname
      .split("/")
      .filter(Boolean)
      .filter((seg) => seg !== locale)

    const dashboardIndex = rawSegments.indexOf("dashboard")
    const dashboardHref =
      dashboardIndex >= 0
        ? `/${locale}/${rawSegments.slice(0, dashboardIndex + 1).join("/")}`
        : `/${locale}/dashboard`

    const list: { key: string; label: string; href: string }[] = [
      {
        key: "dashboard-root",
        label: t("DASHBOARD"),
        href: dashboardHref,
      },
    ]

    rawSegments.forEach((segment, idx) => {
      const fullHref = `/${locale}/${rawSegments.slice(0, idx + 1).join("/")}`
      const isUUID =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          segment
        )

      if (!HIDDEN_SEGMENTS.has(segment) && !isUUID) {
        const label =
          (routeLabelKeys[segment] ? t(routeLabelKeys[segment]) : null) ||
          segment.charAt(0).toUpperCase() +
            segment.slice(1).replace(/-/g, " ")

        list.push({
          key: `${segment}-${idx}`,
          label,
          href: fullHref,
        })
      }
    })

    return list
  }, [pathname, locale, t])

  return (
    <Breadcrumb dir={isRtl ? "rtl" : "ltr"} className="flex min-w-0 items-center">
      <BreadcrumbList className="flex-nowrap items-center gap-1.5 text-xs sm:text-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          const isAlwaysVisible = index === 0 || isLast

          return (
            <React.Fragment key={item.key}>
              {index > 0 && (
                <BreadcrumbSeparator
                  className={
                    index === 1
                      ? "flex shrink-0 items-center"
                      : "hidden shrink-0 items-center md:flex"
                  }
                >
                  <SeparatorIcon className="size-3.5" />
                </BreadcrumbSeparator>
              )}
              <BreadcrumbItem
                className={
                  isAlwaysVisible
                    ? "flex min-w-0 items-center"
                    : "hidden items-center md:flex"
                }
              >
                {isLast ? (
                  <BreadcrumbPage className="truncate leading-none">
                    {item.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild className="leading-none">
                    <Link href={item.href}>{item.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}