/**
 * @file components/store/featured-hero-slider/featured-hero-slider.tsx
 * @description Server Component يجلب المنتجات المميزة وسعر الصرف ويعرض سلايدر الواجهة الرئيسية.
 */

import { FeaturedHeroSliderClient } from "./featured-hero-slider-client"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { getFeaturedProducts } from "@/lib/actions/store/get-featured-products/get-featured-products"

const FEATURED_LIMIT = 8

export default async function FeaturedHeroSlider() {
  const [featuredResult, exchangeRate] = await Promise.all([
    getFeaturedProducts({ limit: FEATURED_LIMIT }),
    getStoreExchangeRate(),
  ])

  if (!featuredResult.success) {
    console.error("[featured-hero-slider]", featuredResult.error)
    return null
  }

  const slides = featuredResult.data.map((product) => ({
    ...product,
    details: product,
  }))

  if (slides.length === 0) return null

  return (
    <FeaturedHeroSliderClient slides={slides} exchangeRate={exchangeRate} />
  )
}