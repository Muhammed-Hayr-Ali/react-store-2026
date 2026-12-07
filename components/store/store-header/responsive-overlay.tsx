"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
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

interface ResponsiveOverlayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: React.ReactNode
  title: string
  dir?: "rtl" | "ltr"
  popoverClassName?: string
  popoverAlign?: "start" | "center" | "end"
  popoverSideOffset?: number
  sheetBodyClassName?: string
  children: React.ReactNode
}

export function ResponsiveOverlay({
  open,
  onOpenChange,
  trigger,
  title,
  dir,
  popoverClassName,
  popoverAlign = "end",
  popoverSideOffset = 8,
  sheetBodyClassName,
  children,
}: ResponsiveOverlayProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetTrigger asChild>{trigger}</BottomSheetTrigger>

        <BottomSheetContent dir={dir} ariaLabel={title}>
          <BottomSheetHeader>
            <BottomSheetTitle className="font-normal">{title}</BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className={cn("px-3 py-3", sheetBodyClassName)}>
            {children}
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>

      <PopoverContent
        dir={dir}
        align={popoverAlign}
        sideOffset={popoverSideOffset}
        className={cn(
          "rounded-lg border-border/60 bg-background font-normal shadow-xl",
          popoverClassName
        )}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}