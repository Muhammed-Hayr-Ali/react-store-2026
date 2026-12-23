"use client"

/**
 * @file components/store/shop-by-brand-slider/brand-carousel-client.tsx
 * @description الغلاف التفاعلي لسلايدر العلامات التجارية مع دعم RTL/LTR والترجمة.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import type { StoreBrandBase } from "@/lib/actions/store/get-all-brands/types"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import { BrandCard } from "./brand-card"
import { focusRing } from "./brand-carousel-styles"

interface BrandCarouselClientProps {
  brands: StoreBrandBase[]
}

const emptySubscribe = () => () => {}

export function BrandCarouselClient({ brands }: BrandCarouselClientProps) {
  const t = useTranslations("BrandCarousel")
  const locale = useLocale()
  const isRtl = locale === "ar"

  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const carouselOpts = React.useMemo(
    () => ({
      align: "start" as const,
      slidesToScroll: 1,
      containScroll: "trimSnaps" as const,
      direction: (isRtl ? "rtl" : "ltr") as "rtl" | "ltr",
    }),
    [isRtl]
  )

  if (brands.length === 0) return null

  const ArrowIcon = isRtl ? ArrowLeftIcon : ArrowRightIcon

  return (
    <section aria-label={t("title")} className="w-full">
      <div className="w-full space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-black tracking-tight text-foreground md:text-xl">
            {t("title")}
          </h2>

          <Link
            href="/brands"
            className={cn(
              "group/all inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-normal text-foreground/80 transition-colors hover:text-primary sm:text-sm",
              focusRing
            )}
          >
            <span>{t("viewAll")}</span>
            <ArrowIcon
              aria-hidden="true"
              className="size-3.5 shrink-0 transition-transform group-hover/all:translate-x-0.5 rtl:group-hover/all:-translate-x-0.5"
            />
          </Link>
        </div>

        {mounted ? (
          <Carousel opts={carouselOpts} className="w-full">
            <div className="mb-2 flex justify-end gap-1">
              <CarouselPrevious
                variant="ghost"
                aria-label={t("prev")}
                className="static size-8 translate-x-0 translate-y-0 rounded-full border-0 text-foreground/80 hover:bg-muted/70 hover:text-foreground"
              />
              <CarouselNext
                variant="ghost"
                aria-label={t("next")}
                className="static size-8 translate-x-0 translate-y-0 rounded-full border-0 text-foreground/80 hover:bg-muted/70 hover:text-foreground"
              />
            </div>

            <CarouselContent className="-ms-2.5 sm:-ms-3">
              {brands.map((brand) => (
                <CarouselItem
                  key={brand.id}
                  className="basis-[28.5%] ps-2.5 sm:basis-[25%] sm:ps-3 md:basis-[22%] lg:basis-[20%]"
                >
                  <BrandCard brand={brand} isRtl={isRtl} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        ) : (
          <div className="-ms-2.5 flex overflow-hidden sm:-ms-3">
            {brands.slice(0, 6).map((brand) => (
              <div
                key={brand.id}
                className="basis-[28.5%] shrink-0 ps-2.5 sm:basis-[25%] sm:ps-3 md:basis-[22%] lg:basis-[20%]"
              >
                <BrandCard brand={brand} isRtl={isRtl} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}