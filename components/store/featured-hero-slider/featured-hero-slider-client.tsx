"use client"

/**
 * @file components/store/featured-hero-slider/featured-hero-slider-client.tsx
 * @description الغلاف التفاعلي لسلايدر المنتجات المميزة (Embla Carousel + التشغيل التلقائي).
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import useEmblaCarousel from "embla-carousel-react"

import { useCurrency } from "@/lib/context/currency-context"
import type { ExchangeRateActionResponse } from "@/lib/actions/store/queries/get-exchange-rate"
import { AUTOPLAY_DELAY, type FeaturedSlide } from "./slider-utils"
import { FeaturedSlideItem } from "./featured-slide-item"
import { SliderExchangeBar } from "./slider-exchange-bar"

interface FeaturedHeroSliderClientProps {
  slides: FeaturedSlide[]
  exchangeRate: ExchangeRateActionResponse | null
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}

function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  )
}

export function FeaturedHeroSliderClient({
  slides,
  exchangeRate,
}: FeaturedHeroSliderClientProps) {
  const t = useTranslations("FeaturedHeroSlider")
  const locale = useLocale()
  const isRtl = locale === "ar"
  const count = slides.length
  const hasMultiple = count > 1

  // الأسعار مخزنة بسنتات الدولار، والسياق يتولى التحويل والتنسيق
  const { formatPrice } = useCurrency()

  /* --------------------------------- Embla ---------------------------------- */
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: "start",
    direction: isRtl ? "rtl" : "ltr",
  })

  const [selectedIndex, setSelectedIndex] = React.useState(0)

  React.useEffect(() => {
    if (!emblaApi) return
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap())
    onSelect()
    emblaApi.on("select", onSelect).on("reInit", onSelect)
    return () => {
      emblaApi.off("select", onSelect).off("reInit", onSelect)
    }
  }, [emblaApi])

  /* ----------------------------- التشغيل التلقائي ---------------------------- */
  const reducedMotion = usePrefersReducedMotion()
  // null = لم يختر المستخدم بعد، فنتبع إعداد الجهاز
  const [userPaused, setUserPaused] = React.useState<boolean | null>(null)
  const isStopped = userPaused ?? reducedMotion

  const [isHovered, setIsHovered] = React.useState(false)
  const [hasFocus, setHasFocus] = React.useState(false)
  const [isDragging, setIsDragging] = React.useState(false)
  const [isOffscreen, setIsOffscreen] = React.useState(false)
  const [isTabHidden, setIsTabHidden] = React.useState(false)

  // منتقي الخيارات مفتوح: لا ننتقل لشريحة أخرى أثناء الاختيار
  const [isPickerOpen, setIsPickerOpen] = React.useState(false)

  const isPaused =
    isStopped ||
    isPickerOpen ||
    isHovered ||
    hasFocus ||
    isDragging ||
    isOffscreen ||
    isTabHidden

  const sectionRef = React.useRef<HTMLElement>(null)
  const animationsRef = React.useRef<Animation[]>([])
  const isPausedRef = React.useRef(isPaused)

  React.useEffect(() => {
    if (!emblaApi) return
    const start = () => setIsDragging(true)
    const end = () => setIsDragging(false)
    emblaApi.on("pointerDown", start).on("pointerUp", end)
    return () => {
      emblaApi.off("pointerDown", start).off("pointerUp", end)
    }
  }, [emblaApi])

  React.useEffect(() => {
    const onVisibility = () => setIsTabHidden(document.hidden)
    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)

    const el = sectionRef.current
    const observer = el
      ? new IntersectionObserver(
          ([entry]) => setIsOffscreen(!entry.isIntersecting),
          { threshold: 0.4 }
        )
      : null
    if (el) observer?.observe(el)

    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      observer?.disconnect()
    }
  }, [hasMultiple])

  // مؤشر التقدم هو المؤقت نفسه: عند اكتماله ننتقل للشريحة التالية
  React.useEffect(() => {
    if (!emblaApi || !hasMultiple) return

    // للمؤشر نسختان (جوال وشاشة كبيرة) ويظهر أحدهما حسب العرض، فنحرّكهما معاً
    const bars = sectionRef.current?.querySelectorAll<HTMLElement>(
      "[data-slider-progress]"
    )
    const animations = Array.from(bars ?? [], (bar) =>
      bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: AUTOPLAY_DELAY,
        fill: "forwards",
      })
    )
    const timer = animations[0]
    if (!timer) return

    timer.onfinish = () => emblaApi.scrollNext()
    if (isPausedRef.current) animations.forEach((item) => item.pause())
    animationsRef.current = animations

    return () => {
      timer.onfinish = null
      animations.forEach((item) => item.cancel())
      animationsRef.current = []
    }
  }, [emblaApi, selectedIndex, hasMultiple])

  React.useEffect(() => {
    isPausedRef.current = isPaused
    for (const animation of animationsRef.current) {
      if (animation.playState === "finished") continue
      if (isPaused) animation.pause()
      else animation.play()
    }
  }, [isPaused])

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!emblaApi) return
    // أحداث React تصعد من الـ Portal، فنتجاهل ما يأتي من منتقي الخيارات
    if (!event.currentTarget.contains(event.target as Node)) return
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    const isForward = event.key === (isRtl ? "ArrowLeft" : "ArrowRight")
    if (isForward) emblaApi.scrollNext()
    else emblaApi.scrollPrev()
  }

  if (count === 0) return null

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label={t("region")}
      dir={isRtl ? "rtl" : "ltr"}
      onKeyDown={handleKeyDown}
      // الهوامش الجانبية مسؤولية الحاوية الأم
      className="w-full"
    >
      <div
        // الإيقاف المؤقت عند مرور الفأرة أو تركيز لوحة المفاتيح
        onPointerEnter={(e) => e.pointerType === "mouse" && setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        onFocus={(e) => setHasFocus(e.target.matches(":focus-visible"))}
        onBlur={() => setHasFocus(false)}
        ref={emblaRef}
        aria-live={isStopped ? "polite" : "off"}
        className="overflow-hidden"
      >
        <div className="-ms-3 flex touch-pan-y">
          {slides.map((slide, index) => (
            <FeaturedSlideItem
              key={slide.id}
              slide={slide}
              index={index}
              total={count}
              isActive={index === selectedIndex}
              t={t}
              isRtl={isRtl}
              formatPrice={formatPrice}
              onPickerOpenChange={setIsPickerOpen}
            />
          ))}
        </div>
      </div>

      <SliderExchangeBar
        slides={slides}
        selectedIndex={selectedIndex}
        isStopped={isStopped}
        hasMultiple={hasMultiple}
        isRtl={isRtl}
        t={t}
        exchangeRate={exchangeRate}
        onTogglePlay={() => setUserPaused(!isStopped)}
        onPrev={() => emblaApi?.scrollPrev()}
        onNext={() => emblaApi?.scrollNext()}
        onSelect={(index) => emblaApi?.scrollTo(index)}
      />
    </section>
  )
}