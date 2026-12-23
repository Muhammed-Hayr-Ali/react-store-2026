"use client"

/**
 * @file components/store/product-details/details/product-info-section.tsx
 * @description Master component orchestrating all product information pieces with advanced attribute-based variant parsing.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { ProductHeader } from "./product-header"
import { ProductDescription } from "./product-description"
import { ProductGallery } from "./product-gallery"
import { ProductVariants, type VariantOption } from "./product-variants"
import { ProductPriceStock } from "./product-price-stock"
import { ProductActions } from "./product-actions"
import { ProductCategoryBrand } from "./product-category-brand"
import { ProductTrustBadges } from "./product-trust-badges"
import {
  findBestVariant,
  getAttribute,
  getDiscountPercentage,
  isVariantOutOfStock,
  type SellableItem,
} from "./variant-utils"
import type { PricingCurrency } from "@/lib/actions/products/types"
import type {
  FullProductDetails,
  ProductVariantDetail,
} from "@/lib/actions/store/product-details/types"

const DEFAULT_OPTION_ID = "default-variant"

interface ProductInfoSectionProps {
  product: FullProductDetails
}

function normalizeCurrency(
  value: unknown,
  fallback: PricingCurrency = "SYP"
): PricingCurrency {
  return value === "USD" || value === "SYP" ? value : fallback
}

function buildVariantOptions(
  variants: ProductVariantDetail[],
  selectedVariant: ProductVariantDetail | undefined,
  optionLabel: string
): VariantOption[] {
  if (!selectedVariant) return []

  const attributeKeys = Array.from(
    new Set(variants.flatMap((v) => Object.keys(v.attributes ?? {})))
  )

  if (attributeKeys.length === 0) {
    if (variants.length < 2) return []
    return [
      {
        id: DEFAULT_OPTION_ID,
        name: optionLabel,
        values: variants.map((v, index) => ({
          id: v.id,
          name: v.name || v.sku || `${optionLabel} ${index + 1}`,
          isSelected: selectedVariant.id === v.id,
          isDisabled: isVariantOutOfStock(v),
        })),
      },
    ]
  }

  return attributeKeys.map((key) => {
    const values = Array.from(
      new Set(
        variants
          .map((v) => getAttribute(v, key))
          .filter((value): value is string => value !== null)
      )
    )

    return {
      id: key,
      name: key,
      values: values.map((value) => {
        const matches = variants.filter((v) => getAttribute(v, key) === value)
        return {
          id: value,
          name: value,
          isSelected: getAttribute(selectedVariant, key) === value,
          isDisabled: matches.every(isVariantOutOfStock),
        }
      }),
    }
  })
}

export function ProductInfoSection({ product }: ProductInfoSectionProps) {
  const t = useTranslations("ProductDetails")
  const optionLabel = t("OPTION")
  const variants = product.product_variants
  const productCurrency = normalizeCurrency(
    (product as FullProductDetails & { pricing_currency?: unknown })
      .pricing_currency,
    "SYP"
  )

  const [selectedId, setSelectedId] = React.useState<string | undefined>(
    () => (variants.find((v) => !isVariantOutOfStock(v)) ?? variants[0])?.id
  )
  const selectedVariant =
    variants.find((v) => v.id === selectedId) ?? variants[0]

  const sellable:
    | (SellableItem & { pricing_currency?: PricingCurrency })
    | null = selectedVariant
    ? {
        ...selectedVariant,
        variantId: selectedVariant.id,
        pricing_currency: normalizeCurrency(
          (
            selectedVariant as ProductVariantDetail & {
              pricing_currency?: unknown
            }
          ).pricing_currency,
          productCurrency
        ),
      }
    : !product.has_variants
      ? {
          variantId: null,
          sku: product.sku,
          price: product.price,
          compare_at_price: product.compare_at_price,
          stock_quantity: product.stock_quantity,
          low_stock_threshold: product.low_stock_threshold,
          track_inventory: product.track_inventory,
          pricing_currency: productCurrency,
        }
      : null

  const variantOptions = buildVariantOptions(
    variants,
    selectedVariant,
    optionLabel
  )

  const handleSelectVariant = React.useCallback(
    (variant: ProductVariantDetail) => setSelectedId(variant.id),
    []
  )

  const handleSelectOption = (optionId: string, valueId: string) => {
    if (!selectedVariant) return
    const found =
      optionId === DEFAULT_OPTION_ID
        ? variants.find((v) => v.id === valueId)
        : findBestVariant(variants, selectedVariant, optionId, valueId)
    if (found) handleSelectVariant(found)
  }

  return (
    <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12 lg:gap-14">
      <div className="min-w-0 md:sticky md:top-24 md:col-span-6 lg:col-span-6">
        <ProductGallery
          defaultImageUrl={product.default_image_url}
          variants={variants}
          productName={product.name}
          selectedVariantId={selectedVariant?.id}
          isOutOfStock={sellable ? isVariantOutOfStock(sellable) : false}
          discountPercentage={sellable ? getDiscountPercentage(sellable) : null}
          onVariantSelect={handleSelectVariant}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-6 md:col-span-6 lg:col-span-6">
        <div className="space-y-2">
          <ProductCategoryBrand
            slug={product.slug}
            category={product.category}
            brand={product.brand}
          />
          <ProductHeader name={product.name} />
        </div>

        {sellable ? (
          <>
            <ProductPriceStock variant={sellable} />
            <ProductVariants
              options={variantOptions}
              onSelectOption={handleSelectOption}
            />
            <ProductActions
              productId={product.id}
              variant={sellable}
              isProductActive={product.is_active}
            />
          </>
        ) : (
          <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
            {t("UNAVAILABLE_PRODUCT")}
          </p>
        )}

        <ProductTrustBadges />

        {product.description && (
          <ProductDescription description={product.description} />
        )}
      </div>
    </div>
  )
}