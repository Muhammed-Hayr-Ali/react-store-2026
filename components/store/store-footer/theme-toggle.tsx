"use client"

import * as React from "react"
import { Check, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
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
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

const THEME_OPTIONS = [
  { value: "light", labelKey: "LIGHT" },
  { value: "dark", labelKey: "DARK" },
  { value: "system", labelKey: "SYSTEM" },
] as const

export function ThemeToggle({
  initialTheme = "system",
}: {
  initialTheme?: string
}) {
  const { theme, setTheme } = useTheme()
  const isMobile = useIsMobile()
  const t = useTranslations("Footer")
  const [open, setOpen] = React.useState(false)

  const activeTheme = theme ?? initialTheme
  const title = t("TOGGLE_THEME")

  const handleSelect = (value: string) => {
    setTheme(value)
    setOpen(false)
  }

  const triggerButton = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={title}
      className="touch-manipulation"
    >
      <Sun
        aria-hidden="true"
        className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90"
      />
      <Moon
        aria-hidden="true"
        className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0"
      />
      <span className="sr-only">{title}</span>
    </Button>
  )

  const renderOptionsList = (isPopover: boolean) => (
    <div className={cn("flex flex-col", isPopover ? "gap-0.5" : "gap-1")}>
      {THEME_OPTIONS.map(({ value, labelKey }) => {
        const isActive = activeTheme === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isActive}
            onClick={() => handleSelect(value)}
            className={cn(
              "flex w-full touch-manipulation items-center justify-between gap-2 font-normal transition-colors hover:bg-accent hover:text-accent-foreground",
              isPopover
                ? "rounded-lg px-2.5 py-1.5 text-xs"
                : "min-h-10 rounded-xl px-3 py-2 text-sm",
              isActive && "bg-accent/60 text-accent-foreground"
            )}
          >
            <span>{t(labelKey)}</span>
            {isActive && (
              <Check
                aria-hidden="true"
                className={cn("shrink-0", isPopover ? "size-3.5" : "size-4")}
              />
            )}
          </button>
        )
      })}
    </div>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={setOpen}>
        <BottomSheetTrigger asChild>{triggerButton}</BottomSheetTrigger>
        <BottomSheetContent ariaLabel={title}>
          <BottomSheetHeader>
            <BottomSheetTitle className="text-base font-medium">
              {title}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="px-3 py-3">
            {renderOptionsList(false)}
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-40 p-1 rounded-lg">
        {renderOptionsList(true)}
      </PopoverContent>
    </Popover>
  )
}
