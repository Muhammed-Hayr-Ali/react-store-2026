/**
 * @file components/store/shop-by-category-slider/category-carousel.tsx
 * @role Server Component يجلب التصنيفات الرئيسية ويعرض سلايدر التصنيفات.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { getAllCategories } from "@/lib/actions/store"
import { CategoryCarouselClient } from "./category-carousel-client"

export default async function CategoryCarousel() {
  const result = await getAllCategories()
  const categories = result.success ? result.data.rootCategories : []

  if (categories.length === 0) return null

  return <CategoryCarouselClient categories={categories} />
}