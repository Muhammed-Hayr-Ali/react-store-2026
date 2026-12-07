"use client"

/**
 * @file components/store/store-header/preference-selectors.tsx
 * @description محددات العملة واللغة والمظهر.
 * - أقل من lg: BottomSheet على الجوال و Popover على الأجهزة اللوحية.
 * - من lg: أزرار مجزأة.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { Check, ChevronDown, Globe, Loader2Icon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  useCurrencyPreference,
  useLanguagePreference,
  useThemePreference,
} from "@/lib/hooks/use-store-preferences"
import { PREFERENCES_CONFIG, SUPPORTED_CURRENCIES } from "./store-header-config"
import {
  focusRing,
  menuItemClass,
  selectorTriggerClass,
} from "./store-header-shared"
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
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"

/* -------------------------------------------------------------------------- */
/* المكوّن العام                                                              */
/* -------------------------------------------------------------------------- */

interface SelectorOption {
  value: string
  /** نص الزر المجزأ */
  label: string
  lang?: string
  /** أيقونة الزر المجزأ */
  icon?: React.ReactNode
  /** محتوى السطر داخل القائمة */
  content: React.ReactNode
}

interface PreferenceSelectorProps {
  title: string
  value: string
  options: SelectorOption[]
  isMounted: boolean
  isPending: boolean
  onChange: (value: string) => void
  triggerLabel: string
  triggerIcon: React.ReactNode
  triggerText: React.ReactNode
  popoverClassName: string
  /** إخفاء نص الأزرار المجزأة تحت xl مع إبقائه لقارئات الشاشة */
  collapseLabels?: boolean
  compact?: boolean
}

function PreferenceSelector({
  title,
  value,
  options,
  isMounted,
  isPending,
  onChange,
  triggerLabel,
  triggerIcon,
  triggerText,
  popoverClassName,
  collapseLabels = false,
  compact = false,
}: PreferenceSelectorProps) {
  const isMobile = useIsMobile()
  const [open, setOpen] = React.useState(false)
  const [clickedValue, setClickedValue] = React.useState<string | null>(null)

  // قيمة مشتقة: مؤشر التحميل يظهر فقط أثناء الانتقال
  const loadingValue = isPending ? clickedValue : null
  const iconSize = isMobile ? "size-4" : "size-3.5"

  const select = (next: string) => {
    if (isPending || next === value) return
    setClickedValue(next)
    onChange(next)
    setOpen(false)
  }

  const handleOpenChange = (next: boolean) => setOpen(next && !isPending)

  const trigger = (
    <button
      type="button"
      aria-busy={isPending}
      aria-label={`${title}: ${triggerLabel}`}
      className={selectorTriggerClass(compact, isPending)}
    >
      {isPending ? (
        <Loader2Icon
          aria-hidden="true"
          className="size-3 animate-spin text-primary"
        />
      ) : (
        triggerIcon
      )}
      {triggerText}
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "hidden size-3 text-muted-foreground transition-transform duration-200 sm:block",
          open && "rotate-180"
        )}
      />
    </button>
  )

  const list = (
    <div className={cn(isMobile ? "space-y-1.5" : "space-y-1")}>
      {options.map((option) => {
        const isSelected = isMounted && option.value === value

        return (
          <button
            key={option.value}
            type="button"
            disabled={isPending}
            aria-pressed={isSelected}
            onClick={() => select(option.value)}
            className={cn(
              menuItemClass(isSelected),
              isMobile && "min-h-11 rounded-xl px-3.5 py-2.5 text-sm"
            )}
          >
            {option.content}
            {loadingValue === option.value ? (
              <Loader2Icon
                aria-hidden="true"
                className={cn("shrink-0 animate-spin text-primary", iconSize)}
              />
            ) : (
              isSelected && (
                <Check
                  aria-hidden="true"
                  className={cn("shrink-0 text-primary", iconSize)}
                />
              )
            )}
          </button>
        )
      })}
    </div>
  )

  return (
    <>
      <div className="lg:hidden">
        {isMobile ? (
          <BottomSheet open={open} onOpenChange={handleOpenChange}>
            <BottomSheetTrigger asChild>{trigger}</BottomSheetTrigger>
            <BottomSheetContent ariaLabel={title}>
              <BottomSheetHeader>
                <span className="text-base font-normal text-foreground">
                  {title}
                </span>
              </BottomSheetHeader>
              <BottomSheetBody className="px-3 py-3">{list}</BottomSheetBody>
            </BottomSheetContent>
          </BottomSheet>
        ) : (
          <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            <PopoverContent
              align="end"
              className={cn("p-1.5 font-normal", popoverClassName)}
            >
              {list}
            </PopoverContent>
          </Popover>
        )}
      </div>

      {/* أزرار بدل Tabs: لا يتغير الاختيار إلا بالضغط */}
      <div className="hidden lg:inline-flex">
        <div
          role="group"
          aria-label={title}
          aria-busy={isPending}
          className="inline-flex h-8 items-center rounded-xl bg-muted/60 p-0.5"
        >
          {options.map((option) => {
            const isSelected = option.value === value

            return (
              <button
                key={option.value}
                type="button"
                lang={option.lang}
                title={collapseLabels ? option.label : undefined}
                aria-pressed={isSelected}
                // aria-disabled بدل disabled حتى لا يضيع التركيز أثناء التحميل
                aria-disabled={isPending || undefined}
                onClick={() => select(option.value)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-all aria-disabled:cursor-wait aria-disabled:opacity-70",
                  isSelected
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                  focusRing
                )}
              >
                {loadingValue === option.value ? (
                  <Loader2Icon
                    aria-hidden="true"
                    className="size-3 animate-spin text-primary"
                  />
                ) : (
                  option.icon
                )}
                <span
                  className={cn(collapseLabels && "sr-only xl:not-sr-only")}
                >
                  {option.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* العملة                                                                     */
/* -------------------------------------------------------------------------- */

interface CurrencyItem {
  code: string
  name: string
  name_ar?: string
  symbol: string
}

const CURRENCIES: CurrencyItem[] = Object.values(SUPPORTED_CURRENCIES)

export function CurrencySelector({ compact }: { compact?: boolean }) {
  const t = useTranslations("Navigation.preferences")
  const isMobile = useIsMobile()
  const { optimisticLocale } = useLanguagePreference()
  const { currentCurrency, isMounted, isPending, handleCurrencyChange } =
    useCurrencyPreference()

  const shown: CurrencyItem = isMounted
    ? (currentCurrency as CurrencyItem)
    : SUPPORTED_CURRENCIES.SYP

  return (
    <PreferenceSelector
      compact={compact}
      title={t(PREFERENCES_CONFIG.currency.name)}
      value={shown.code}
      isMounted={isMounted}
      isPending={isPending}
      onChange={handleCurrencyChange}
      popoverClassName="w-44"
      triggerLabel={shown.code}
      // على الجوال يكفي كود العملة، والرمز يظهر من sm
      triggerIcon={
        <bdi className="hidden text-primary sm:inline">{shown.symbol}</bdi>
      }
      triggerText={<span>{shown.code}</span>}
      options={CURRENCIES.map((currency) => ({
        value: currency.code,
        label: currency.code,
        icon: (
          <bdi aria-hidden="true" className="text-[11px] text-primary">
            {currency.symbol}
          </bdi>
        ),
        content: (
          <span
            className={cn(
              "flex min-w-0 items-center",
              isMobile ? "gap-3" : "gap-2.5"
            )}
          >
            <span
              className={cn(
                "shrink-0 text-start text-muted-foreground",
                isMobile ? "w-9 text-xs" : "w-8 text-[11px]"
              )}
            >
              <bdi>{currency.symbol}</bdi>
            </span>
            <span className="truncate">
              {optimisticLocale === "ar" && currency.name_ar
                ? currency.name_ar
                : currency.name}
            </span>
          </span>
        ),
      }))}
    />
  )
}

/* -------------------------------------------------------------------------- */
/* اللغة                                                                      */
/* -------------------------------------------------------------------------- */

export function LocaleSelector({ compact }: { compact?: boolean }) {
  const t = useTranslations("Navigation.preferences")
  const { optimisticLocale, isMounted, isPending, handleLanguageChange } =
    useLanguagePreference()

  const { name, options } = PREFERENCES_CONFIG.language
  const shown =
    (isMounted && options.find((o) => o.value === optimisticLocale)) ||
    options[0]

  return (
    <PreferenceSelector
      compact={compact}
      title={t(name)}
      value={shown.value}
      isMounted={isMounted}
      isPending={isPending}
      onChange={handleLanguageChange}
      popoverClassName="w-44"
      triggerLabel={shown.label}
      triggerIcon={
        <Globe aria-hidden="true" className="size-3.5 text-muted-foreground" />
      }
      // على الجوال تكفي الأيقونة، مثل زر المظهر
      triggerText={<span className="hidden sm:inline">{shown.label}</span>}
      options={options.map((option) => ({
        value: option.value,
        label: option.label,
        lang: option.value,
        icon: (
          <Globe aria-hidden="true" className="size-3 text-muted-foreground" />
        ),
        content: <span lang={option.value}>{option.label}</span>,
      }))}
    />
  )
}

/* -------------------------------------------------------------------------- */
/* المظهر                                                                     */
/* -------------------------------------------------------------------------- */

export function ThemeSelector({ compact }: { compact?: boolean }) {
  const t = useTranslations("Navigation.preferences")
  const isMobile = useIsMobile()
  const { theme, isMounted, isPending, handleThemeChange } =
    useThemePreference()

  const { name, options } = PREFERENCES_CONFIG.appearance
  const value = isMounted ? (theme ?? "system") : "system"
  const shown =
    options.find((o) => o.value === value) ?? options[options.length - 1]
  const ShownIcon = shown.icon

  return (
    <PreferenceSelector
      compact={compact}
      title={t(name)}
      value={value}
      isMounted={isMounted}
      isPending={isPending}
      onChange={handleThemeChange}
      popoverClassName="w-40"
      collapseLabels
      triggerLabel={t(shown.key)}
      triggerIcon={
        ShownIcon && (
          <ShownIcon
            aria-hidden="true"
            className="size-3.5 text-muted-foreground"
          />
        )
      }
      // على الشاشات الضيقة تكفي الأيقونة حتى لا يفيض الصف
      triggerText={<span className="hidden sm:inline">{t(shown.key)}</span>}
      options={options.map(({ value, key, icon: Icon }) => ({
        value,
        label: t(key),
        icon: Icon && (
          <Icon aria-hidden="true" className="size-3.5 text-muted-foreground" />
        ),
        content: (
          <span
            className={cn("flex items-center", isMobile ? "gap-3" : "gap-2.5")}
          >
            {Icon && (
              <Icon
                aria-hidden="true"
                className={cn(
                  "shrink-0 text-muted-foreground",
                  isMobile ? "size-4" : "size-3.5"
                )}
              />
            )}
            <span>{t(key)}</span>
          </span>
        ),
      }))}
    />
  )
}
