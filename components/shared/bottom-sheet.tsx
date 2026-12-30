"use client"

import * as React from "react"
import { Dialog as BottomSheetPrimitive } from "radix-ui"
import { useTranslations } from "next-intl"
import { XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

function useKeyboardInset(enabled: boolean) {
  const [state, setState] = React.useState<{
    keyboardOffset: number
    viewportHeight: number | null
  }>({ keyboardOffset: 0, viewportHeight: null })

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return

    const vv = window.visualViewport
    const mq = window.matchMedia("(max-width: 639px)")

    const update = () => {
      if (!mq.matches || !vv) {
        setState({ keyboardOffset: 0, viewportHeight: null })
        return
      }

      const rawOffset = Math.round(
        window.innerHeight - vv.height - vv.offsetTop
      )
      const keyboardOffset = rawOffset > 80 ? rawOffset : 0
      setState({
        keyboardOffset,
        viewportHeight: keyboardOffset > 0 ? Math.round(vv.height) : null,
      })
    }

    update()
    vv?.addEventListener("resize", update)
    vv?.addEventListener("scroll", update)
    mq.addEventListener("change", update)
    window.addEventListener("resize", update)

    return () => {
      vv?.removeEventListener("resize", update)
      vv?.removeEventListener("scroll", update)
      mq.removeEventListener("change", update)
      window.removeEventListener("resize", update)
    }
  }, [enabled])

  return enabled ? state : { keyboardOffset: 0, viewportHeight: null }
}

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
        "fixed inset-0 z-50 bg-black/35 opacity-100 backdrop-blur-md backdrop-saturate-150 transition-[opacity,backdrop-filter] duration-300 ease-out supports-backdrop-filter:backdrop-blur-md starting:opacity-0 data-closed:opacity-0 data-closed:duration-240 data-closed:ease-[cubic-bezier(0.32,0.72,0,1)]",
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
  avoidKeyboard = true,
  ariaLabel,
  onCloseAutoFocus,
  style,
  ...props
}: React.ComponentProps<typeof BottomSheetPrimitive.Content> & {
  overlayClassName?: string
  showCloseButton?: boolean
  showHandle?: boolean
  avoidKeyboard?: boolean
  ariaLabel?: string
}) {
  const t = useTranslations("Common")
  const { keyboardOffset, viewportHeight } = useKeyboardInset(avoidKeyboard)

  const keyboardStyle: React.CSSProperties =
    keyboardOffset > 0
      ? {
          bottom: `calc(${keyboardOffset}px + 0.75rem)`,
          maxHeight: viewportHeight
            ? `${Math.max(240, viewportHeight - 20)}px`
            : undefined,
        }
      : {}

  return (
    <BottomSheetPortal>
      <BottomSheetOverlay className={overlayClassName} />
      <BottomSheetPrimitive.Content
        data-slot="bottom-sheet-content"
        aria-label={ariaLabel}
        style={{ ...style, ...keyboardStyle }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
        }}
        className={cn(
          "group/bottom-sheet-content fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex max-h-[calc(88dvh-1rem)] w-auto flex-col overflow-hidden rounded-3xl border border-border/60 bg-background text-popover-foreground shadow-[0_-12px_40px_-8px_rgb(0_0_0/0.18)] outline-none",
          "sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:rounded-3xl sm:shadow-2xl",
          "translate-y-0 opacity-100 transition-[translate,transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[translate,opacity] max-sm:starting:translate-y-8 starting:opacity-0",
          "max-sm:data-closed:translate-y-10 data-closed:opacity-0 data-closed:duration-240 data-closed:ease-[cubic-bezier(0.32,0.72,0,1)]",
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
        "min-h-0 flex-1 overscroll-contain px-4 py-3",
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
        "mt-auto flex shrink-0 flex-col-reverse gap-2 rounded-b-3xl px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:pb-4",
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