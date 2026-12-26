"use client"

/**
 * @file components/dashboard/shared/calendar-popover.tsx
 * @description عنصر عرض التقويم داخل Popover من shadcn/ui للشريط العلوي مع نطاق -50 إلى +50 سنة وزر دائري.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { arSA, enUS, he } from "react-day-picker/locale"
import { CalendarIcon, RotateCcwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const DAY_PICKER_LOCALES = {
  ar: arSA,
  en: enUS,
  he,
} as const

const YEAR_RANGE_OFFSET = 50

interface CalendarPopoverProps {
  children?: React.ReactElement
  className?: string
  showDayNumber?: boolean
  date?: Date
  onDateChange?: (date: Date | undefined) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function CalendarPopover({
  children,
  className,
  showDayNumber = true,
  date: controlledDate,
  onDateChange,
  open: controlledOpen,
  onOpenChange,
}: CalendarPopoverProps) {
  const t = useTranslations("CalendarPopover")
  const locale = useLocale()
  const baseLang = locale.split("-")[0].toLowerCase()
  const isRtl = ["ar", "fa", "ur", "he"].includes(baseLang)
  const dir = isRtl ? "rtl" : "ltr"
  const calendarLocale =
    DAY_PICKER_LOCALES[baseLang as keyof typeof DAY_PICKER_LOCALES] ??
    (isRtl ? arSA : enUS)

  const [today, setToday] = React.useState<Date>(() => new Date())

  React.useEffect(() => {
    const now = new Date()
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1
    )
    const msUntilMidnight = Math.max(
      1000,
      nextMidnight.getTime() - now.getTime()
    )

    const timer = window.setTimeout(() => {
      setToday(new Date())
    }, msUntilMidnight)

    return () => window.clearTimeout(timer)
  }, [today])

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
  const isOpen = controlledOpen ?? uncontrolledOpen

  const [uncontrolledDate, setUncontrolledDate] = React.useState<
    Date | undefined
  >(() => new Date())
  const selectedDate = controlledDate ?? uncontrolledDate

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(nextOpen)
      }
      onOpenChange?.(nextOpen)
    },
    [controlledOpen, onOpenChange]
  )

  const handleSelectDate = React.useCallback(
    (nextDate: Date | undefined) => {
      if (controlledDate === undefined) {
        setUncontrolledDate(nextDate)
      }
      onDateChange?.(nextDate)
    },
    [controlledDate, onDateChange]
  )

  const handleResetToday = React.useCallback(() => {
    const now = new Date()
    setToday(now)
    handleSelectDate(now)
  }, [handleSelectDate])

  const { startMonth, endMonth } = React.useMemo(() => {
    const baseYear = today.getFullYear()
    return {
      startMonth: new Date(baseYear - YEAR_RANGE_OFFSET, 0, 1),
      endMonth: new Date(baseYear + YEAR_RANGE_OFFSET, 11, 31),
    }
  }, [today])

  const dayNumberLabel = React.useMemo(() => {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
    }).format(today)
  }, [today, locale])

  const formattedSelectedDate = React.useMemo(() => {
    if (!selectedDate) return t("NO_DATE_SELECTED")
    return new Intl.DateTimeFormat(locale, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(selectedDate)
  }, [selectedDate, locale, t])

const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("TITLE")}
      className="size-8 cursor-pointer rounded-full font-mono text-xs font-semibold text-muted-foreground tabular-nums transition-colors hover:bg-background hover:text-foreground"
    >
      {showDayNumber ? (
        <span>{dayNumberLabel}</span>
      ) : (
        <CalendarIcon className="size-4" />
      )}
      <span className="sr-only">{t("TITLE")}</span>
    </Button>
  )

  
  return (
    <TooltipProvider delayDuration={250} disableHoverableContent>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        {isOpen ? (
          <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t("TITLE")}
            </TooltipContent>
          </Tooltip>
        )}
        <PopoverContent
          align="end"
          sideOffset={8}
          dir={dir}
          className={cn("w-auto p-0", className)}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold">{t("TITLE")}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {formattedSelectedDate}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetToday}
              className="h-7 shrink-0 gap-1 px-2 text-[11px]"
            >
              <RotateCcwIcon className="size-3" />
              <span>{t("TODAY_BUTTON")}</span>
            </Button>
          </div>

          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={handleSelectDate}
            dir={dir}
            locale={calendarLocale}
            captionLayout="dropdown"
            startMonth={startMonth}
            endMonth={endMonth}
            className="p-2 [--cell-size:--spacing(9)]"
          />
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  )
}