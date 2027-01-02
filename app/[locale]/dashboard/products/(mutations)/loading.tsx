/**
 * @file app/[locale]/dashboard/products/create/loading.tsx
 * @role Loading skeleton mirroring the product create/edit page and ProductForm layout.
 */

import * as React from "react"

import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const CARD = "min-w-0 rounded-3xl bg-background p-5 lg:order-0"
const COLUMN = "contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3"

function Text({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-[0.75em] max-w-full animate-pulse rounded-full bg-muted align-middle",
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
    <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {icon && <Skeleton className="size-8 shrink-0 rounded-full" />}
        <div className="min-w-0 flex-1">
          <h2 className="text-sm">
            <Text className="w-32" />
          </h2>
          <p className="text-xs">
            <Text className="w-52" />
          </p>
        </div>
      </div>
      {action && (
        <Skeleton className={cn("h-8 shrink-0 rounded-full", action)} />
      )}
    </div>
  )
}

function FieldSkeleton({
  control = "h-9",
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
      {children ?? (
        <Skeleton className={cn("w-full rounded-full", control)} />
      )}
    </Field>
  )
}

function ToggleRow() {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-muted/40 p-3.5">
      <div className="space-y-1">
        <span className="text-xs">
          <Text className="w-16" />
        </span>
        <p className="text-[11px]">
          <Text className="w-36" />
        </p>
      </div>
      <Skeleton className="h-5 w-9 shrink-0 rounded-full" />
    </div>
  )
}

export default function Loading() {
  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      <div className="flex items-center gap-3 px-1 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-9 rounded-full" />
            <h1 className="text-2xl md:text-3xl">
              <Text className="w-40" />
            </h1>
          </div>
          <p className="mt-1.5 text-xs">
            <Text className="w-72" />
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
        <div className={cn(COLUMN, "lg:col-span-2")}>
          <div className="order-0 min-w-0 lg:order-0">
            <Skeleton className="h-32 w-full rounded-3xl" />
          </div>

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

          <div className={cn("order-2", CARD)}>
            <SectionHeader action="w-28" />
            <div className="flex flex-col gap-4 rounded-2xl bg-muted/35 p-4 sm:flex-row">
              <Skeleton className="size-20 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <FieldSkeleton />
              </div>
            </div>
          </div>

          <div className={cn("order-3", CARD)}>
            <SectionHeader action="w-20" />
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 4 }, (_, index) => (
                <FieldSkeleton key={index} />
              ))}
              <Skeleton className="col-span-2 h-16 w-full rounded-2xl" />
            </div>
          </div>

          <div className={cn("order-4", CARD)}>
            <SectionHeader />
            <FieldGroup className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldSkeleton control="h-9" />
                <FieldSkeleton control="h-9" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-xs">
                <span>
                  <Text className="w-28" />
                </span>
                <Skeleton className="h-5 w-9 rounded-full" />
              </div>
            </FieldGroup>
          </div>

          <div className={cn("order-5", CARD)}>
            <SectionHeader action="w-24" />
            <div className="rounded-2xl border border-dashed border-border/80 bg-muted/25 py-6 text-center text-xs">
              <Text className="w-52" />
            </div>
          </div>
        </div>

        <div className={cn(COLUMN, "lg:col-span-1")}>
          <div className={cn("order-6", CARD)}>
            <SectionHeader />
            <div className="space-y-3">
              <ToggleRow />
              <ToggleRow />
            </div>
          </div>

          <div className={cn("order-7", CARD)}>
            <SectionHeader />
            <FieldGroup className="space-y-3.5">
              {Array.from({ length: 2 }, (_, index) => (
                <FieldSkeleton key={index}>
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-9 min-w-0 flex-1 rounded-full" />
                    <Skeleton className="size-9 shrink-0 rounded-full" />
                  </div>
                </FieldSkeleton>
              ))}
            </FieldGroup>
          </div>

          <div className={cn("order-8", CARD)}>
            <SectionHeader action="w-24" />
            <FieldGroup className="space-y-3.5">
              <FieldSkeleton control="h-9" counter />
              <FieldSkeleton control="h-20" counter />
            </FieldGroup>
          </div>

          <div className={cn("order-9", CARD)}>
            <SectionHeader icon={false} />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-9 w-full rounded-full" />
              <Skeleton className="h-9 w-full rounded-full" />
              <Skeleton className="h-9 w-full rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}