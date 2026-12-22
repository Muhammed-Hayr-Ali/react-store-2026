
/**
 * @file components/store/shop-by-brand-slider/brand-carousel.tsx
 * @role Server Component يجلب العلامات التجارية ويعرض سلايدر العلامات التجارية.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */


import { getAllBrands } from "@/lib/actions/store/get-all-brands/get-all-brands"
import { BrandCarouselClient } from "./brand-carousel-client"

export default async function BrandCarousel() {
  const result = await getAllBrands()
  const brands = result.success ? result.data.brands : []

  if (brands.length === 0) return null

  return <BrandCarouselClient brands={brands} />
}