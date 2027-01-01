"use client"

/**
 * @file components/store/product-details/details/product-gallery.tsx
 * @description Apple-inspired minimalist product gallery using product defaultImageUrl and variant image_url without product_images.
 */

import * as React from "react"
import { createPortal } from "react-dom"
import {
  AlertCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExpandIcon,
  ImageIcon,
  XIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"
import { StorageImage } from "@/components/shared/storage-image"
import { ProductVariantDetail } from "@/lib/actions/store/product-details/types"

export interface GalleryItem {
  id: string
  url: string
  altText: string
  variant?: ProductVariantDetail
}

export interface ProductGalleryProps {
  defaultImageUrl: string
  variants: ProductVariantDetail[]
  productName: string
  selectedVariantId?: string
  isOutOfStock?: boolean
  discountPercentage?: number | null
  onVariantSelect: (variant: ProductVariantDetail) => void
}

export function ProductGallery({
  defaultImageUrl,
  variants,
  productName,
  selectedVariantId,
  isOutOfStock = false,
  discountPercentage = null,
  onVariantSelect,
}: ProductGalleryProps) {
  const t = useTranslations("ProductDetails")
  const [isOpen, setIsOpen] = React.useState(false)
  const [failedImages, setFailedImages] = React.useState<
    Record<string, boolean>
  >({})

  const isBrowser = typeof window !== "undefined"

  // بناء قائمة صور فريدة: الصورة الافتراضية للمنتج + الصور الخاصة بالمتغيرات دون تكرار
  const galleryItems = React.useMemo<GalleryItem[]>(() => {
    const items: GalleryItem[] = []
    const seenUrls = new Set<string>()

    if (defaultImageUrl?.trim()) {
      const cleanUrl = defaultImageUrl.trim()
      seenUrls.add(cleanUrl)
      items.push({
        id: "default-product-image",
        url: cleanUrl,
        altText: productName,
      })
    }

    for (const variant of variants) {
      const variantUrl = variant.image_url?.trim()
      if (!variantUrl || seenUrls.has(variantUrl)) continue
      seenUrls.add(variantUrl)
      items.push({
        id: `variant-${variant.id}`,
        url: variantUrl,
        altText: variant.name
          ? `${productName} - ${variant.name}`
          : productName,
        variant,
      })
    }

    return items
  }, [defaultImageUrl, variants, productName])

  const getItemForVariant = React.useCallback(
    (variantId?: string): GalleryItem | undefined => {
      if (variantId) {
        const matchedVariant = variants.find((v) => v.id === variantId)
        const variantUrl = matchedVariant?.image_url?.trim()
        if (variantUrl) {
          const byUrl = galleryItems.find((item) => item.url === variantUrl)
          if (byUrl) return byUrl
        }
      }
      return galleryItems[0]
    },
    [variants, galleryItems]
  )

  const [selectedItemId, setSelectedItemId] = React.useState<
    string | undefined
  >(() => getItemForVariant(selectedVariantId)?.id)

  const [prevVariantId, setPrevVariantId] = React.useState(selectedVariantId)
  if (prevVariantId !== selectedVariantId) {
    setPrevVariantId(selectedVariantId)
    const nextItem = getItemForVariant(selectedVariantId)
    if (nextItem) {
      setSelectedItemId(nextItem.id)
    }
  }

  const activeItem =
    galleryItems.find((item) => item.id === selectedItemId) ??
    getItemForVariant(selectedVariantId) ??
    galleryItems[0]

  const activeImage = activeItem?.url ?? ""
  const activeAlt = activeItem?.altText || productName

  const markImageAsFailed = (url: string) => {
    setFailedImages((prev) => ({ ...prev, [url]: true }))
  }

  const isMainImageFailed = activeImage
    ? Boolean(failedImages[activeImage])
    : false

  const currentIndex = activeItem
    ? Math.max(
        0,
        galleryItems.findIndex((item) => item.id === activeItem.id)
      )
    : 0

  const handleItemChange = React.useCallback(
    (targetItem: GalleryItem | undefined) => {
      if (!targetItem) return
      setSelectedItemId(targetItem.id)

      if (targetItem.variant && targetItem.variant.id !== selectedVariantId) {
        onVariantSelect(targetItem.variant)
      }
    },
    [selectedVariantId, onVariantSelect]
  )

  const handlePrev = React.useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation()
      if (galleryItems.length < 2) return
      const nextIdx =
        (currentIndex - 1 + galleryItems.length) % galleryItems.length
      handleItemChange(galleryItems[nextIdx])
    },
    [currentIndex, galleryItems, handleItemChange]
  )

  const handleNext = React.useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation()
      if (galleryItems.length < 2) return
      const nextIdx = (currentIndex + 1) % galleryItems.length
      handleItemChange(galleryItems[nextIdx])
    },
    [currentIndex, galleryItems, handleItemChange]
  )

  React.useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const isRtl = document.documentElement.dir === "rtl"
      if (e.key === "Escape") setIsOpen(false)
      if (galleryItems.length < 2) return
      if (e.key === (isRtl ? "ArrowRight" : "ArrowLeft")) handlePrev()
      if (e.key === (isRtl ? "ArrowLeft" : "ArrowRight")) handleNext()
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, galleryItems.length, handlePrev, handleNext])

  React.useEffect(() => {
    if (!isOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

  const lightboxContent =
    isOpen && isBrowser
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={productName}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-50 flex h-dvh animate-in flex-col justify-between bg-background/95 p-4 backdrop-blur-2xl duration-300 fade-in sm:p-6"
          >
            <div className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between text-foreground">
              <Badge variant="secondary">
                <span className="text-xs font-normal">
                  {galleryItems.length > 0
                    ? `${currentIndex + 1} / ${galleryItems.length}`
                    : "0 / 0"}
                </span>
              </Badge>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="size-10 rounded-full bg-muted text-foreground transition-transform hover:scale-105 active:scale-95"
                autoFocus
                aria-label={t("CLOSE_GALLERY")}
              >
                <XIcon className="size-5" />
              </Button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative mx-auto flex w-full max-w-6xl flex-1 items-center justify-center overflow-hidden py-4"
            >
              {galleryItems.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handlePrev}
                  className="absolute inset-s-2 z-10 size-11 rounded-full bg-muted/80 text-foreground backdrop-blur-md transition-all hover:scale-105 active:scale-95 sm:inset-s-6"
                  aria-label={t("PREVIOUS_IMAGE")}
                >
                  <ChevronLeftIcon className="size-6 rtl:rotate-180" />
                </Button>
              )}

              <div className="flex h-full w-full items-center justify-center">
                {activeImage && !isMainImageFailed ? (
                  <StorageImage
                    src={activeImage}
                    bucket="public"
                    alt={activeAlt}
                    nativeImg
                    onError={() => markImageAsFailed(activeImage)}
                    className="max-h-[75vh] max-w-full object-contain object-center transition-transform duration-500"
                  />
                ) : (
                  <div className="flex size-64 flex-col items-center justify-center text-muted-foreground">
                    <ImageIcon className="size-16 stroke-[1.5]" />
                    <span className="mt-2 text-sm">
                      {t("IMAGE_UNAVAILABLE")}
                    </span>
                  </div>
                )}
              </div>

              {galleryItems.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleNext}
                  className="absolute inset-e-2 z-10 size-11 rounded-full bg-muted/80 text-foreground backdrop-blur-md transition-all hover:scale-105 active:scale-95 sm:inset-e-6"
                  aria-label={t("NEXT_IMAGE")}
                >
                  <ChevronRightIcon className="size-6 rtl:rotate-180" />
                </Button>
              )}
            </div>

            {galleryItems.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="mx-auto flex max-w-full shrink-0 scrollbar-none items-center justify-center gap-3 overflow-x-auto scroll-smooth rounded-xl bg-muted/50 p-3 backdrop-blur-xl [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              >
                {galleryItems.map((item) => {
                  const isSelected = activeItem?.id === item.id
                  const isFailed = Boolean(failedImages[item.url])

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemChange(item)}
                      aria-label={t("SELECT_PRODUCT_IMAGE")}
                      aria-pressed={isSelected}
                      className={`group relative size-16 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-muted transition-all duration-300 ${
                        isSelected
                          ? "opacity-100 ring-2 ring-primary ring-offset-2 ring-offset-background"
                          : "opacity-45 hover:opacity-100"
                      }`}
                    >
                      {!isFailed ? (
                        <StorageImage
                          src={item.url}
                          bucket="public"
                          alt={item.altText}
                          nativeImg
                          onError={() => markImageAsFailed(item.url)}
                          className="size-full object-cover object-center"
                        />
                      ) : (
                        <div className="flex size-full items-center object-contain justify-center bg-muted text-muted-foreground">
                          <ImageIcon className="size-4" />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>,
          document.body
        )
      : null

  return (
    <>
      <div className="flex w-full flex-col gap-3 xl:flex-row-reverse xl:items-start">
        <div
          className={`group relative aspect-square w-full min-w-0 overflow-hidden rounded-3xl border border-border/50 bg-muted/60 corner-squircle xl:flex-1 ${
            activeImage && !isMainImageFailed ? "cursor-zoom-in" : ""
          }`}
        >
          {activeImage && !isMainImageFailed ? (
            <>
              <StorageImage
                src={activeImage}
                bucket="public"
                alt={activeAlt}
                nativeImg
                onError={() => markImageAsFailed(activeImage)}
                className="size-full object-contain object-center transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <button
                type="button"
                onClick={() => setIsOpen(true)}
                aria-label={t("VIEW_FULL_SCREEN")}
                className="absolute inset-0 flex cursor-zoom-in items-end justify-end rounded-3xl p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="inline-flex items-center gap-2 rounded-full bg-background/90 p-2.5 text-xs font-medium text-foreground shadow-sm backdrop-blur-md transition-opacity duration-300 sm:px-3.5 sm:py-2 md:opacity-0 md:group-hover:opacity-100">
                  <ExpandIcon className="size-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">
                    {t("VIEW_FULL_SCREEN")}
                  </span>
                </span>
              </button>
            </>
          ) : (
            <div className="flex size-full flex-col items-center justify-center text-sm text-muted-foreground">
              <AlertCircleIcon className="mb-2 size-8 opacity-30" />
              <span>{t("NO_IMAGE")}</span>
            </div>
          )}

          {galleryItems.length > 1 && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handlePrev}
                aria-label={t("PREVIOUS_IMAGE")}
                className="absolute inset-s-3 top-1/2 z-10 size-10 -translate-y-1/2 rounded-full bg-background/85 shadow-sm backdrop-blur-md md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
              >
                <ChevronLeftIcon className="size-5 rtl:rotate-180" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleNext}
                aria-label={t("NEXT_IMAGE")}
                className="absolute inset-e-3 top-1/2 z-10 size-10 -translate-y-1/2 rounded-full bg-background/85 shadow-sm backdrop-blur-md md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
              >
                <ChevronRightIcon className="size-5 rtl:rotate-180" />
              </Button>
              <span className="pointer-events-none absolute inset-s-4 bottom-4 rounded-full bg-background/85 px-3 py-1 text-xs font-medium tabular-nums backdrop-blur-md">
                <bdi dir="ltr">
                  {currentIndex + 1} / {galleryItems.length}
                </bdi>
              </span>
            </>
          )}

          {!isOutOfStock && discountPercentage !== null && (
            <span
              dir="ltr"
              className="absolute inset-s-4 top-4 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium text-destructive backdrop-blur-md"
            >
              -{discountPercentage}% {t("OFF")}
            </span>
          )}
        </div>

        {galleryItems.length > 1 && (
          <div className="flex touch-pan-x scrollbar-none items-center gap-3 overflow-x-auto scroll-smooth p-1.5 [-ms-overflow-style:none] xl:max-h-144 xl:shrink-0 xl:flex-col xl:overflow-y-auto [&::-webkit-scrollbar]:hidden">
            {galleryItems.map((item) => {
              const isSelected = activeItem?.id === item.id
              const isFailed = Boolean(failedImages[item.url])

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemChange(item)}
                  className={`group relative size-18 shrink-0 cursor-pointer overflow-hidden rounded-xl bg-muted transition-all duration-300 ${
                    isSelected
                      ? "opacity-100 ring-2 ring-primary ring-offset-2 ring-offset-background"
                      : "opacity-60 hover:opacity-100"
                  }`}
                  aria-label={t("SELECT_PRODUCT_IMAGE")}
                  aria-pressed={isSelected}
                >
                  {!isFailed ? (
                    <StorageImage
                      src={item.url}
                      bucket="public"
                      alt={item.altText}
                      nativeImg
                      onError={() => markImageAsFailed(item.url)}
                      className="size-full object-cover object-center transition-transform duration-500 group-hover:scale-95"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ImageIcon className="size-4" />
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {lightboxContent}
    </>
  )
}