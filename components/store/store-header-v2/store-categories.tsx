"use client"

/**
 * @file components/store/store-header/store-categories.tsx
 * @description تصنيفات هيدر المتجر: نافذة لسطح المكتب (>= 896px) وقائمة أكورديون للجوال.
 * "عرض الكل" يفتح /categories/[slug]، والتصنيف الفرعي يفتح /category/[slug].
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { ArrowLeft, ArrowRight, ChevronDown, LayoutGrid } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import type {
  SimplifiedRootCategory,
  StoreSubcategory,
} from "@/lib/actions/store/get-all-categories/types"
import {
  LargeDialog,
  LargeDialogContent,
  LargeDialogTitle,
  LargeDialogTrigger,
} from "@/components/ui/large-dialog"
import {
  MobileMenu,
  MobileMenuBody,
  MobileMenuFooter,
  MobileMenuHeader,
} from "@/components/ui/mobile-menu"

interface CategoriesProps {
  compact?: boolean
  className?: string
  style?: React.CSSProperties
  categories?: SimplifiedRootCategory[]
}

/** يجب أن تطابق أصناف min-[896px] أدناه */
const DESKTOP_QUERY = "(min-width: 896px)"

const RTL_LOCALES = ["ar", "fa", "ur", "he"]

const isRtlLocale = (locale: string) => RTL_LOCALES.includes(locale)

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"

/* -------------------------------------------------------------------------- */
/* المشترك بين النسختين                                                       */
/* -------------------------------------------------------------------------- */

export function StoreCategories(props: CategoriesProps) {
  return (
    <>
      <DesktopCategories {...props} />
      <MobileCategories {...props} />
    </>
  )
}

function useCategoryHelpers() {
  const t = useTranslations("StoreHeader")
  const isRtl = isRtlLocale(useLocale())

  return {
    t,
    ArrowIcon: isRtl ? ArrowLeft : ArrowRight,
    getTitle: (item: { name: string; name_ar: string | null }) =>
      isRtl && item.name_ar ? item.name_ar : item.name,
  }
}

/** يغلق القائمة عندما تنتقل الشاشة إلى المقاس الذي لا تظهر فيه */
function useCloseOnBreakpoint(closeOnDesktop: boolean, close: () => void) {
  React.useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY)
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches === closeOnDesktop) close()
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [closeOnDesktop, close])
}

function FooterAccountLinks({
  className,
  onClick,
}: {
  className: string
  onClick: () => void
}) {
  const t = useTranslations("StoreHeader")

  return (
    <>
      {APP_ROUTES.ACCOUNT && (
        <Link href={APP_ROUTES.ACCOUNT} onClick={onClick} className={className}>
          {t("account")}
        </Link>
      )}
      {APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS && (
        <Link
          href={APP_ROUTES.ACCOUNT_SECTIONS.WISHLISTS}
          onClick={onClick}
          className={className}
        >
          {t("wishlist")}
        </Link>
      )}
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* سطح المكتب                                                                 */
/* -------------------------------------------------------------------------- */

const desktopFooterLinkClass = cn(
  "rounded-md whitespace-nowrap transition-colors hover:text-primary",
  focusRing
)

function DesktopCategories({
  compact = false,
  className,
  style,
  categories = [],
}: CategoriesProps) {
  const { t, ArrowIcon, getTitle } = useCategoryHelpers()
  const router = useRouter()

  const [open, setOpen] = React.useState(false)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  // التصنيف النشط مشتق: إذا لم يعد selectedId موجوداً نرجع لأول تصنيف
  const activeCategory = React.useMemo(
    () => categories.find((item) => item.id === selectedId) ?? categories[0],
    [categories, selectedId]
  )

  const activeTitle = activeCategory ? getTitle(activeCategory) : ""
  // "عرض الكل": منتجات التصنيف الرئيسي مع كل تصنيفاته الفرعية
  const activeHref = activeCategory
    ? `${APP_ROUTES.CATEGORIES}/${activeCategory.slug}`
    : APP_ROUTES.CATEGORIES

  const close = React.useCallback(() => setOpen(false), [])

  // إغلاق النافذة إذا صغرت الشاشة عن 896px أثناء فتحها
  useCloseOnBreakpoint(false, close)

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const isDesktop = window.matchMedia(DESKTOP_QUERY).matches
      // أقل من 896px أو بدون تصنيفات: ننتقل لصفحة التصنيفات بدل زر "ميت"
      if (!isDesktop || categories.length === 0) {
        router.push(APP_ROUTES.CATEGORIES)
        return
      }
    }
    setOpen(nextOpen)
  }

  const triggerClassName = cn(
    "hidden items-center rounded-lg px-2.5 font-normal text-foreground transition-colors hover:bg-muted/60 hover:text-primary min-[896px]:flex",
    compact ? "h-8 gap-1" : "h-9 gap-1.5",
    focusRing,
    className
  )

  return (
    <LargeDialog open={open} onOpenChange={handleOpenChange}>
      <LargeDialogTrigger asChild>
        <button type="button" style={style} className={triggerClassName}>
          {!compact && (
            <LayoutGrid aria-hidden="true" className="size-3.5 text-primary" />
          )}
          <span>{t("categories")}</span>
          {categories.length > 0 && (
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-3.5 text-muted-foreground transition-transform duration-200",
                open && "rotate-90 text-primary ltr:-rotate-90"
              )}
            />
          )}
        </button>
      </LargeDialogTrigger>

      {categories.length > 0 && activeCategory && (
        <LargeDialogContent
          aria-describedby={undefined}
          closeLabel={t("close")}
          // عرض ثابت: لا يتغير حجم النافذة عند التنقل بين التصنيفات
          className="hidden max-h-[90vh] w-[min(64rem,92vw)] gap-0 overflow-hidden bg-background p-0 font-normal min-[896px]:flex"
        >
          {/* رأس النافذة */}
          <div className="shrink-0 border-b border-border/70 px-7 py-4 pe-14 text-start">
            <LargeDialogTitle className="text-lg font-medium text-foreground">
              {t("categories")}
            </LargeDialogTitle>
          </div>

          {/* المحتوى القابل للتمرير */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {/* التصنيفات الرئيسية (اختيار بالنقر) */}
            <div className="border-b border-border/70 bg-muted/30 px-7 py-4">
              <div
                role="group"
                aria-label={t("categories")}
                className="grid grid-cols-2 gap-x-3 gap-y-1.5 lg:grid-cols-3"
              >
                {categories.map((category) => {
                  const isActive = activeCategory.id === category.id
                  const title = getTitle(category)

                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={isActive}
                      title={title}
                      onClick={() => setSelectedId(category.id)}
                      className={cn(
                        "group relative flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-lg py-2.5 ps-4 pe-3 text-start text-[13px] transition-colors duration-200",
                        "before:pointer-events-none before:absolute before:inset-y-2.5 before:inset-s-0 before:w-1 before:rounded-e-full before:bg-primary before:transition-all before:duration-200",
                        focusRing,
                        isActive
                          ? "bg-background font-medium text-foreground shadow-xs ring-1 ring-border/80 before:scale-y-100 before:opacity-100"
                          : "font-normal text-foreground/80 before:scale-y-50 before:opacity-0 hover:bg-background/70 hover:text-foreground"
                      )}
                    >
                      <span className="truncate">{title}</span>
                      <ArrowIcon
                        aria-hidden="true"
                        className={cn(
                          "size-4 shrink-0 transition-all",
                          isActive
                            ? "text-primary"
                            : "text-foreground/50 group-hover:translate-x-0.5 group-hover:text-foreground/80 rtl:group-hover:-translate-x-0.5"
                        )}
                      />
                    </button>
                  )
                })}
              </div>
            </div>

            {/* لوحة التصنيف النشط: key يعيد تشغيل حركة الظهور عند التبديل */}
            <div className="px-7 py-5">
              <div
                key={activeCategory.id}
                className="flex animate-in items-start gap-7 duration-200 fade-in-0 motion-reduce:animate-none"
              >
                {/* صورة التصنيف */}
                <Link
                  href={activeHref}
                  onClick={close}
                  // رابط مكرر لزر "عرض الكل": نخفيه عن لوحة المفاتيح وقارئات الشاشة
                  tabIndex={-1}
                  aria-hidden="true"
                  className={cn(
                    "group relative block aspect-4/3 w-52.5 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-muted/40",
                    focusRing
                  )}
                >
                  {activeCategory.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeCategory.image_url}
                      alt={activeCategory.image_alt || activeTitle}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <LayoutGrid
                        aria-hidden="true"
                        className="size-7 text-muted-foreground/40"
                      />
                    </div>
                  )}
                </Link>

                {/* العنوان + عرض الكل + التصنيفات الفرعية */}
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="mb-3 flex items-center justify-between gap-4 border-b border-border/60 pb-3">
                    <h3 className="min-w-0 truncate text-base font-medium text-foreground">
                      {activeTitle}
                    </h3>
                    <Link
                      href={activeHref}
                      onClick={close}
                      className={cn(
                        "group inline-flex shrink-0 items-center gap-2 rounded-full border border-border/80 px-3.5 py-1.5 text-xs font-normal text-foreground/80 transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary",
                        focusRing
                      )}
                    >
                      <span>{t("viewAll")}</span>
                      <ArrowIcon
                        aria-hidden="true"
                        className="size-3.5 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                      />
                    </Link>
                  </div>

                  <div>
                    {activeCategory.subcategories.length > 0 ? (
                      <ul className="grid grid-cols-2 gap-x-6 gap-y-0.5 lg:grid-cols-3">
                        {activeCategory.subcategories.map(
                          (sub: StoreSubcategory) => {
                            const subTitle = getTitle(sub)
                            return (
                              <li key={sub.id} className="min-w-0">
                                <Link
                                  // منتجات هذا التصنيف الفرعي فقط
                                  href={`${APP_ROUTES.CATEGORY}/${sub.slug}`}
                                  onClick={close}
                                  title={subTitle}
                                  className={cn(
                                    "-mx-2 block truncate rounded-md px-2 py-1.5 text-[13px] font-normal text-foreground/80 transition-colors hover:bg-muted/60 hover:text-primary",
                                    focusRing
                                  )}
                                >
                                  {subTitle}
                                </Link>
                              </li>
                            )
                          }
                        )}
                      </ul>
                    ) : (
                      <p className="py-2 text-xs font-normal text-muted-foreground">
                        {t("noSubcategories")}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* الشريط السفلي الثابت */}
          <div className="flex shrink-0 items-center justify-between gap-6 border-t border-border/70 bg-muted/30 px-7 py-3.5 text-xs font-normal text-foreground/80">
            <Link
              href={APP_ROUTES.CATEGORIES}
              onClick={close}
              className={cn(
                "group inline-flex items-center gap-2 rounded-md whitespace-nowrap transition-colors hover:text-primary",
                focusRing
              )}
            >
              <span>{t("allCategories")}</span>
              <ArrowIcon
                aria-hidden="true"
                className="size-3.5 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
              />
            </Link>

            <div className="flex items-center gap-5">
              <FooterAccountLinks
                className={desktopFooterLinkClass}
                onClick={close}
              />
            </div>
          </div>
        </LargeDialogContent>
      )}
    </LargeDialog>
  )
}

/* -------------------------------------------------------------------------- */
/* الجوال: أكورديون بمستوى واحد، وتصنيف واحد مفتوح في كل مرة                  */
/* -------------------------------------------------------------------------- */

const compactChipClass = cn(
  "inline-flex h-6 max-w-full items-center gap-1 rounded-md border border-border/60 bg-background px-2 text-[11px] leading-none text-foreground/80 transition-colors hover:bg-muted",
  focusRing
)

const footerLinkClass = cn(
  "inline-flex min-h-9 items-center gap-2 rounded-md whitespace-nowrap transition-colors hover:text-primary",
  focusRing
)

function MobileCategories({
  compact = false,
  className,
  style,
  categories = [],
}: CategoriesProps) {
  const { t, ArrowIcon, getTitle } = useCategoryHelpers()
  const baseId = React.useId()

  const [open, setOpen] = React.useState(false)
  const [openId, setOpenId] = React.useState<string | null>(null)

  // الروابط المخفية في الهيدر على الجوال
  const quickLinks = [
    { href: APP_ROUTES.COLLECTIONS.NEWEST, label: t("newest") },
    { href: APP_ROUTES.COLLECTIONS.FEATURED, label: t("featured") },
    { href: APP_ROUTES.COLLECTIONS.OFFERS, label: t("offers") },
  ]

  // بعد فتح بطاقة: نضمن بقاءها ظاهرة (قد تنزاح عند إغلاق بطاقة فوقها)
  const revealSection = (panel: HTMLElement) => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    panel.parentElement?.scrollIntoView({
      block: "nearest",
      behavior: reduceMotion ? "auto" : "smooth",
    })
  }

  const openMenu = () => {
    // الأول مفتوح افتراضياً، ونعيد الضبط عند الفتح لا الإغلاق (لتفادي الوميض أثناء الإغلاق)
    setOpenId(categories[0]?.id ?? null)
    setOpen(true)
  }
  const close = React.useCallback(() => setOpen(false), [])

  // إغلاق قائمة الجوال إذا وصل عرض الشاشة إلى 896px أو أكبر
  useCloseOnBreakpoint(true, close)

  // ظاهر وفعّال على كل القياسات الأقل من 896px، ويختفي فقط عند >= 896px
  const triggerClassName = cn(
    "inline-flex items-center rounded-lg px-2.5 font-normal text-foreground transition-colors hover:bg-muted/60 hover:text-primary min-[896px]:hidden",
    compact ? "h-8 gap-1" : "h-9 gap-1.5",
    focusRing,
    className
  )

  const triggerContent = (
    <>
      {!compact && (
        <LayoutGrid aria-hidden="true" className="size-3.5 text-primary" />
      )}
      <span>{t("categories")}</span>
    </>
  )

  if (categories.length === 0) {
    return (
      <Link
        href={APP_ROUTES.CATEGORIES}
        style={style}
        className={triggerClassName}
      >
        {triggerContent}
      </Link>
    )
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        style={style}
        className={triggerClassName}
        onClick={openMenu}
      >
        {triggerContent}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 text-muted-foreground transition-transform duration-200",
            open && "rotate-90 text-primary ltr:-rotate-90"
          )}
        />
      </button>

      <MobileMenu
        isOpen={open}
        // z أعلى من الشريط اللاصق (z-50)
        className="top-0 z-60 min-[896px]:hidden"
        onOpenChange={(next: boolean) => (next ? openMenu() : close())}
      >
        <MobileMenuHeader
          showCloseButton
          onClose={close}
          className="pt-[max(1rem,env(safe-area-inset-top))]"
        >
          <h2 className="text-lg font-medium text-foreground">
            {t("categories")}
          </h2>
        </MobileMenuHeader>

        <MobileMenuBody className="space-y-2 px-4 py-4">
          <ul className="grid grid-cols-3 gap-2">
            {quickLinks.map((item) => (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  onClick={close}
                  className={cn(
                    "flex min-h-10 items-center justify-center rounded-lg border border-border/70 bg-background px-2 text-xs text-foreground/85 transition-colors hover:border-primary/50 hover:text-primary",
                    focusRing
                  )}
                >
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          {categories.map((category) => {
            const isOpen = openId === category.id
            const title = getTitle(category)
            // "عرض الكل": منتجات التصنيف الرئيسي مع كل تصنيفاته الفرعية
            const viewAllHref = `${APP_ROUTES.CATEGORIES}/${category.slug}`
            const panelId = `${baseId}-${category.id}`

            return (
              <section
                key={category.id}
                className={cn(
                  "overflow-hidden rounded-xl border transition-colors duration-200",
                  isOpen
                    ? "border-primary/40 bg-primary/5"
                    : "border-border/70 bg-background"
                )}
              >
                {/* رأس البطاقة: الاسم + السهم */}
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? null : category.id)}
                    className={cn(
                      "flex min-h-12 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start text-[13px] transition-colors hover:bg-muted/40",
                      isOpen
                        ? "font-medium text-foreground"
                        : "font-normal text-foreground/85",
                      focusRing,
                      "focus-visible:ring-offset-0 focus-visible:ring-inset"
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{title}</span>

                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "size-4 shrink-0 text-foreground/50 transition-transform duration-200",
                        isOpen && "rotate-180 text-primary"
                      )}
                    />
                  </button>
                </h3>

                {/* المحتوى عند الفتح: الصورة والتصنيفات الفرعية على نفس السطر */}
                <div
                  id={panelId}
                  role="region"
                  aria-label={title}
                  inert={!isOpen}
                  onTransitionEnd={(event) => {
                    if (isOpen && event.target === event.currentTarget) {
                      revealSection(event.currentTarget)
                    }
                  }}
                  className={cn(
                    "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  )}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="flex items-start gap-2.5 border-t border-border/50 p-3">
                      {/* صورة التصنيف بنسبة 1:1 */}
                      <Link
                        href={viewAllHref}
                        onClick={close}
                        // رابط مكرر لزر "عرض الكل"
                        tabIndex={-1}
                        aria-hidden="true"
                        className={cn(
                          "group relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/40",
                          focusRing
                        )}
                      >
                        {category.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={category.image_url}
                            alt={category.image_alt || title}
                            loading="lazy"
                            decoding="async"
                            className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
                          />
                        ) : (
                          <LayoutGrid
                            aria-hidden="true"
                            className="size-6 text-muted-foreground/45"
                          />
                        )}
                      </Link>

                      {/* التصنيفات الفرعية: 3 أسطر = ارتفاع الصورة */}
                      <div className="flex min-h-20 min-w-0 flex-1 flex-wrap content-center items-center gap-1">
                        {category.subcategories.length > 0 ? (
                          category.subcategories.map(
                            (sub: StoreSubcategory) => (
                              <Link
                                key={sub.id}
                                // منتجات هذا التصنيف الفرعي فقط
                                href={`${APP_ROUTES.CATEGORY}/${sub.slug}`}
                                onClick={close}
                                className={compactChipClass}
                              >
                                <span className="truncate leading-normal">
                                  {getTitle(sub)}
                                </span>
                              </Link>
                            )
                          )
                        ) : (
                          <p className="w-full text-[11px] font-normal text-muted-foreground">
                            {t("noSubcategories")}
                          </p>
                        )}

                        {/* عرض الكل في نهاية القائمة */}
                        <Link
                          href={viewAllHref}
                          onClick={close}
                          className={cn(
                            compactChipClass,
                            "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
                          )}
                        >
                          <span>{t("viewAll")}</span>
                          <ArrowIcon aria-hidden="true" className="size-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )
          })}
        </MobileMenuBody>

        {/* الشريط السفلي: نفس شريط سطح المكتب */}
        <MobileMenuFooter className="border-t border-border/70 bg-muted/30 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-4 text-xs font-normal text-foreground/80">
            <Link
              href={APP_ROUTES.CATEGORIES}
              onClick={close}
              className={footerLinkClass}
            >
              <span>{t("allCategories")}</span>
              <ArrowIcon aria-hidden="true" className="size-3.5" />
            </Link>

            <div className="flex items-center gap-5">
              <FooterAccountLinks className={footerLinkClass} onClick={close} />
            </div>
          </div>
        </MobileMenuFooter>
      </MobileMenu>
    </>
  )
}
