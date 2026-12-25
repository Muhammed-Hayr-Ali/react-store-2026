"use client"

/**
 * @file components/store/shop-by-brand-slider/brand-card.tsx
 * @description بطاقة علامة تجارية واحدة داخل سلايدر العلامات التجارية.
 */

import * as React from "react"
import { ArrowLeftIcon, ArrowRightIcon, ImageIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import type { StoreBrandBase } from "@/lib/actions/store/get-all-brands/types"
import { StorageImage } from "@/components/shared/storage-image"
import { focusRing } from "./brand-carousel-styles"

interface BrandCardProps {
  brand: StoreBrandBase
  isRtl: boolean
}

export function BrandCard({ brand, isRtl }: BrandCardProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const showImage = Boolean(brand.image_url) && failedUrl !== brand.image_url
  const title = (isRtl && brand.name_ar) || brand.name
  const ArrowIcon = isRtl ? ArrowLeftIcon : ArrowRightIcon

  return (
    <Link
      href={`/brands/${brand.slug}`}
      draggable={false}
      className={cn(
        "group/brand flex flex-col gap-4 rounded-xl sm:rounded-2xl",
        focusRing
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-muted/50 sm:rounded-2xl">
        {showImage ? (
          <StorageImage
            src={brand.image_url!}
            bucket="public"
            alt={brand.image_alt || title}
            fill
            sizes="(min-width: 1024px) 20vw, (min-width: 768px) 22vw, (min-width: 640px) 25vw, 29vw"
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailedUrl(brand.image_url ?? null)}
            className="size-full scale-[1.12] object-cover object-center transition-transform duration-500 ease-out group-hover/brand:scale-[1.18] motion-reduce:transition-none"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground/40">
            <ImageIcon
              aria-hidden="true"
              className="size-8 stroke-[1.25] sm:size-10"
            />
          </div>
        )}
      </div>

      <div className="flex w-full min-w-0 items-center justify-between gap-2 px-0.5 text-xs font-normal text-foreground sm:text-sm">
        <span className="min-w-0 flex-1 truncate transition-colors group-hover/brand:text-primary">
          {title}
        </span>
        <ArrowIcon
          aria-hidden="true"
          className="hidden size-4 shrink-0 text-foreground/70 transition-transform duration-300 group-hover/brand:translate-x-1 group-hover/brand:text-primary sm:block rtl:group-hover/brand:-translate-x-1"
        />
      </div>
    </Link>
  )
}