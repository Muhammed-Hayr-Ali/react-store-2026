"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ChevronRight } from "lucide-react"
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

// Parent segments whose immediate next segment is a dynamic param (id / slug)
// unless it's a known static action segment like "create".
const DYNAMIC_PARENT_SEGMENTS = new Set(["products", "roles"])

const STATIC_CHILD_SEGMENTS = new Set(["create", "edit"])

// Translation keys for known route segments.
const routeLabelKeys: Record<string, string> = {
  dashboard: "DASHBOARD",
  products: "PRODUCTS",
  categories: "CATEGORIES",
  brands: "BRANDS",
  "promo-banners": "PROMO_BANNERS",
  orders: "ORDERS",
  media: "MEDIA",
  reviews: "REVIEWS",
  support: "SUPPORT",
  roles: "ROLES",
  "staff-access": "STAFF_ACCESS",
  backups: "BACKUPS_MANAGEMENT",
  reports: "REPORTS",
  users: "USERS",
  newsletter: "NEWSLETTER_SUBSCRIBERS",
  "newsletter-subscribers": "NEWSLETTER_SUBSCRIBERS",
  create: "CREATE",
  edit: "EDIT",
}

// Contextual translation keys for nested action routes (e.g., products/create).
const nestedRouteLabelKeys: Record<string, Record<string, string>> = {
  products: {
    create: "CREATE_PRODUCT",
    edit: "EDIT_PRODUCT",
  },
  roles: {
    create: "CREATE_ROLE",
    edit: "EDIT_ROLE",
  },
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function DashboardBreadcrumb() {
  const t = useTranslations("DashboardBreadcrumb")
  const pathname = usePathname()
  const params = useParams()
  const locale = (params?.locale as string) || "en"
  const isRtl = locale === "ar"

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

    let lastParentSegment: string | null = null

    rawSegments.forEach((segment, idx) => {
      const fullHref = `/${locale}/${rawSegments.slice(0, idx + 1).join("/")}`

      if (HIDDEN_SEGMENTS.has(segment)) return

      const isUUID = UUID_REGEX.test(segment)
      const isDynamicChild =
        lastParentSegment !== null &&
        DYNAMIC_PARENT_SEGMENTS.has(lastParentSegment) &&
        !STATIC_CHILD_SEGMENTS.has(segment) &&
        !(segment in routeLabelKeys)

      // Skip UUIDs and dynamic slugs (e.g. /products/[slug]/edit, /roles/[id]/edit)
      // while keeping lastParentSegment pointing to "products" or "roles".
      if (isUUID || isDynamicChild) return

      const labelKey =
        (lastParentSegment && nestedRouteLabelKeys[lastParentSegment]?.[segment]) ||
        routeLabelKeys[segment]

      const label =
        (labelKey ? t(labelKey) : null) ||
        segment.charAt(0).toUpperCase() +
          segment.slice(1).replace(/-/g, " ")

      list.push({
        key: `${segment}-${idx}`,
        label,
        href: fullHref,
      })

      lastParentSegment = segment
    })

    return list
  }, [pathname, locale, t])

  return (
    <Breadcrumb
      dir={isRtl ? "rtl" : "ltr"}
      className="flex min-w-0 items-center overflow-visible"
    >
      <BreadcrumbList className="flex-nowrap items-center gap-1.5 overflow-visible py-0.5 text-xs sm:text-sm">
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
                  <ChevronRight className="size-3.5 rtl:-scale-100" />
                </BreadcrumbSeparator>
              )}
              <BreadcrumbItem
                className={
                  isAlwaysVisible
                    ? "flex min-w-0 items-center overflow-visible"
                    : "hidden items-center overflow-visible md:flex"
                }
              >
                {isLast ? (
                  <BreadcrumbPage className="py-0.5 leading-[1.45] whitespace-nowrap">
                    <span className="block max-w-44 truncate sm:max-w-72">
                      {item.label}
                    </span>
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild className="py-0.5 leading-[1.45]">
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