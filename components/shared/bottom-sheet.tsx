/**
 * @file components/shared/bottom-sheet.tsx
 * @role Accessible BottomSheet built on Radix Dialog primitives:
 *       edge-to-edge bottom sheet on mobile and floating bottom card on desktop.
 * @inputs open, defaultOpen, onOpenChange, children, className, showCloseButton, showHandle
 * @outputs Rendered JSX via Portal.
 */
"use client"

import * as React from "react"
import { Dialog as BottomSheetPrimitive } from "radix-ui"
import { useTranslations } from "next-intl"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

function BottomSheet({
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Root>) {
  return <BottomSheetPrimitive.Root data-slot="bottom-sheet" {...props} />
}

function BottomSheetTrigger({
  render,
  children,
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Trigger> & {
  render?: React.ReactElement
}) {
  if (render) {
    return (
      <BottomSheetPrimitive.Trigger
        data-slot="bottom-sheet-trigger"
        {...props}
        asChild
      >
        {render}
      </BottomSheetPrimitive.Trigger>
    )
  }

  return (
    <BottomSheetPrimitive.Trigger
      data-slot="bottom-sheet-trigger"
      {...props}
    >
      {children}
    </BottomSheetPrimitive.Trigger>
  )
}

function BottomSheetClose({
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Close>) {
  return (
    <BottomSheetPrimitive.Close
      data-slot="bottom-sheet-close"
      {...props}
    />
  )
}

function BottomSheetPortal({
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Portal>) {
  return (
    <BottomSheetPrimitive.Portal
      data-slot="bottom-sheet-portal"
      {...props}
    />
  )
}

function BottomSheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Overlay>) {
  return (
    <BottomSheetPrimitive.Overlay
      data-slot="bottom-sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/35 backdrop-blur-md backdrop-saturate-150 duration-200 supports-backdrop-filter:backdrop-blur-md data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function BottomSheetContent({
  className,
  overlayClassName,
  children,
  showCloseButton = true,
  showHandle = true,
  ariaLabel,
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Content> & {
  overlayClassName?: string
  showCloseButton?: boolean
  showHandle?: boolean
  ariaLabel?: string
}) {
  const t = useTranslations("Common")

  return (
    <BottomSheetPortal>
      <BottomSheetOverlay className={overlayClassName} />
      <BottomSheetPrimitive.Content
        data-slot="bottom-sheet-content"
        aria-label={ariaLabel}
        className={cn(
          "group/bottom-sheet-content fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] w-full flex-col rounded-t-3xl border border-border/50 bg-background/85 text-popover-foreground shadow-[0_-12px_40px_-8px_rgb(0_0_0/0.18)] backdrop-blur-2xl backdrop-saturate-150 transition duration-200 ease-in-out outline-none dark:bg-background/80",
          "sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:rounded-3xl sm:shadow-2xl",
          "data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-8 data-closed:animate-out data-closed:fade-out-0 data-closed:slide-out-to-bottom-8",
          className
        )}
        {...props}
      >
        {showHandle && (
          <div className="flex w-full shrink-0 justify-center pt-2.5 pb-1 sm:hidden">
            <span
              aria-hidden="true"
              className="h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30"
            />
          </div>
        )}
        {children}
        {showCloseButton && (
          <BottomSheetPrimitive.Close data-slot="bottom-sheet-close" asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute inset-e-4 top-3.5 rounded-full text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            >
              <XIcon aria-hidden="true" />
              <span className="sr-only">{t("CLOSE_SHEET")}</span>
            </Button>
          </BottomSheetPrimitive.Close>
        )}
      </BottomSheetPrimitive.Content>
    </BottomSheetPortal>
  )
}

function BottomSheetHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bottom-sheet-header"
      className={cn(
        "flex shrink-0 flex-col items-start gap-1 px-4 pt-2 pb-2 pe-12 text-start sm:pt-4",
        className
      )}
      {...props}
    />
  )
}

function BottomSheetBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bottom-sheet-body"
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3",
        className
      )}
      {...props}
    />
  )
}

function BottomSheetFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bottom-sheet-footer"
      className={cn(
        "mt-auto shrink-0 flex flex-col-reverse gap-2 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:pb-4",
        className
      )}
      {...props}
    />
  )
}

function BottomSheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Title>) {
  return (
    <BottomSheetPrimitive.Title
      data-slot="bottom-sheet-title"
      className={cn(
        "font-heading text-base font-semibold text-foreground",
        className
      )}
      {...props}
    />
  )
}

function BottomSheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Description>) {
  return (
    <BottomSheetPrimitive.Description
      data-slot="bottom-sheet-description"
      className={cn(
        "text-xs/relaxed text-balance text-muted-foreground md:text-pretty *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  BottomSheet,
  BottomSheetPortal,
  BottomSheetOverlay,
  BottomSheetTrigger,
  BottomSheetClose,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetBody,
  BottomSheetFooter,
  BottomSheetTitle,
  BottomSheetDescription,
}
