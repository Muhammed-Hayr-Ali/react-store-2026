/**
 * @file app/[locale]/dashboard/products/[slug]/edit/loading.tsx
 * @role Loading skeleton mirroring the product edit page and ProductForm layout.
 */

import * as React from "react"

import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Card wrapper used by every ProductForm section. */
const CARD =
  "min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0"
const COLUMN = "contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6"

/**
 * Text placeholder. It is an inline span, so the surrounding element keeps the
 * same line height as the real text.
 */
function Text({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-[0.75em] max-w-full animate-pulse rounded-sm bg-muted align-middle",
        className
      )}
    />
  )
}

function SectionHeader({
  icon = true,
  action,
}: {
  icon?: boolean
  action?: string
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/60 pb-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {icon && <Skeleton className="size-4 shrink-0 rounded-sm" />}
        <div className="min-w-0 flex-1">
          <h2 className="text-sm">
            <Text className="w-32" />
          </h2>
          <p className="text-xs">
            <Text className="w-52" />
          </p>
        </div>
      </div>
      {action && <Skeleton className={cn("h-8 shrink-0 rounded-md", action)} />}
    </div>
  )
}

/** Label followed by a control, using the same Field spacing as the form. */
function FieldSkeleton({
  control = "h-8",
  counter = false,
  children,
}: {
  control?: string
  counter?: boolean
  children?: React.ReactNode
}) {
  return (
    <Field>
      <div className="flex items-center justify-between">
        <FieldLabel className="text-xs">
          <Text className="w-20" />
        </FieldLabel>
        {counter && (
          <span className="text-[10px]">
            <Text className="w-8" />
          </span>
        )}
      </div>
      {children ?? <Skeleton className={cn("w-full rounded-md", control)} />}
    </Field>
  )
}

/** Active / featured switch rows. */
function ToggleRow() {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/15 p-3">
      <div className="space-y-0.5">
        <span className="text-xs">
          <Text className="w-16" />
        </span>
        <p className="text-[11px]">
          <Text className="w-36" />
        </p>
      </div>
      <Skeleton className="h-[18px] w-8 shrink-0 rounded-full" />
    </div>
  )
}

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      {/* Page header */}
      <div className="flex items-center gap-3 border-b border-border/40 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-7 rounded-lg" />
            <h1 className="text-xl sm:text-2xl">
              <Text className="w-40" />
            </h1>
          </div>
          <p className="mt-1 text-xs sm:text-sm">
            <Text className="w-72" />
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Main column (2/3) */}
        <div className={cn(COLUMN, "lg:col-span-2")}>
          {/* 1. Smart product assistant */}
          <div className="order-0 min-w-0 lg:order-0">
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>

          {/* 2. Basic information */}
          <div className={cn("order-1", CARD)}>
            <SectionHeader />
            <FieldGroup className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldSkeleton control="h-9" />
                <FieldSkeleton control="h-9" />
              </div>
              <FieldSkeleton control="h-24" counter />
            </FieldGroup>
          </div>

          {/* 3. Media */}
          <div className={cn("order-2", CARD)}>
            <SectionHeader action="w-28" />
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/10 p-4 sm:flex-row">
              <Skeleton className="size-20 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 space-y-2">
                <FieldSkeleton />
              </div>
            </div>
          </div>

          {/* 4. Pricing */}
          <div className={cn("order-3", CARD)}>
            <SectionHeader />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <FieldSkeleton key={index} />
              ))}
            </div>
            <p className="mt-3 text-[11px]">
              <Text className="w-44" />
            </p>
          </div>

          {/* 5. Inventory and codes */}
          <div className={cn("order-4", CARD)}>
            <SectionHeader />
            <FieldGroup className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldSkeleton control="h-9" />
                <FieldSkeleton control="h-9" />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/15 px-3.5 py-2.5 text-xs">
                  <span>
                    <Text className="w-28" />
                  </span>
                  <Skeleton className="h-[18px] w-8 rounded-full" />
                </div>
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/70 bg-muted/10 p-3.5 sm:grid-cols-3">
                  <FieldSkeleton />
                  <FieldSkeleton />
                  <FieldSkeleton />
                </div>
              </div>
            </FieldGroup>
          </div>

          {/* 6. Variants */}
          <div className={cn("order-5", CARD)}>
            <SectionHeader action="w-24" />
            <div className="rounded-lg border border-dashed border-border py-6 text-center text-xs">
              <Text className="w-52" />
            </div>
          </div>
        </div>

        {/* Sidebar column (1/3) */}
        <div className={cn(COLUMN, "lg:col-span-1")}>
          {/* Status */}
          <div className={cn("order-6", CARD)}>
            <SectionHeader />
            <div className="space-y-3">
              <ToggleRow />
              <ToggleRow />
            </div>
          </div>

          {/* Organization: category and brand */}
          <div className={cn("order-7", CARD)}>
            <SectionHeader />
            <FieldGroup className="space-y-3.5">
              {Array.from({ length: 2 }, (_, index) => (
                <FieldSkeleton key={index}>
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-8 min-w-0 flex-1 rounded-md" />
                    <Skeleton className="size-8 shrink-0 rounded-md" />
                  </div>
                </FieldSkeleton>
              ))}
            </FieldGroup>
          </div>

          {/* SEO */}
          <div className={cn("order-8", CARD)}>
            <SectionHeader action="w-24" />
            <FieldGroup className="space-y-3.5">
              <FieldSkeleton control="h-9" counter />
              <FieldSkeleton control="h-20" counter />
            </FieldGroup>
          </div>

          {/* Actions */}
          <div className={cn("order-9", CARD)}>
            <SectionHeader icon={false} />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-9 w-full rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
