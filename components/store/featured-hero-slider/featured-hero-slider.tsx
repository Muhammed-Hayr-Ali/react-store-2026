/**
 * @file components/store/featured-hero-slider/featured-hero-slider.tsx
 * @description Server Component يجلب المنتجات المميزة وسعر الصرف ويعرض سلايدر الواجهة الرئيسية.
 */

import { getFilteredProducts } from "@/lib/actions/store/queries/get_filtered_products"
import { FeaturedHeroSliderClient } from "./featured-hero-slider-client"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { getFeaturedProducts } from "@/lib/actions/store/get-featured-products/get-featured-products"

const FEATURED_LIMIT = 8
const PAGE_NUMBER = 1
const ACTIVE_ONLY = true
const FEATURED_PRODUCTS = true

export default async function FeaturedHeroSlider() {
  const [featuredResult, detailsResult, exchangeRate] = await Promise.all([
    // المصدر الأساسي: الصورة الرئيسية والأسعار والمخزون والمتغيرات
    getFeaturedProducts({ limit: FEATURED_LIMIT }),
    // بيانات العرض الإضافية: العلامة والتصنيف والوصف والتقييم
    getFilteredProducts({
      limit: FEATURED_LIMIT,
      page: PAGE_NUMBER,
      activeOnly: ACTIVE_ONLY,
      is_featured: FEATURED_PRODUCTS,
    }),
    getStoreExchangeRate(),
  ])

  if (!featuredResult.success) {
    console.error("[featured-hero-slider]", featuredResult.error)
    return null
  }

  const detailsById = new Map(
    (detailsResult.success ? detailsResult.data : []).map((item) => [
      item.id,
      item,
    ])
  )
  const slides = featuredResult.data.map((product) => ({
    ...product,
    details: detailsById.get(product.id),
  }))

  if (slides.length === 0) return null

  return (
    <FeaturedHeroSliderClient slides={slides} exchangeRate={exchangeRate} />
  )
}