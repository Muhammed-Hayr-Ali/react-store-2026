/**
 * @file lib/actions/products/mutations/duplicate.ts
 * @role Server action for duplicating an existing product along with its optional variants. Generates a new slug and SKUs for the copy. Barcodes are not copied.
 * @inputs productId: string
 * @outputs Promise<DuplicateProductResult>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { getProductActionError, type ProductActionError } from "../errors"
import { productIdSchema } from "../schemas"
import { CACHE_TAG } from "@/lib/config/app_config"

export type DuplicateProductResult =
  | { success: true }
  | { success: false; error: ProductActionError }

function baseSku(sku: string): string {
  return sku.replace(/(-COPY-[0-9A-F]+)+$/i, "")
}

function normalizeImportPriceUsd(
  isImported: boolean,
  importPriceUsd: number | string | null | undefined
): number | null {
  if (!isImported) return null
  if (importPriceUsd === null || importPriceUsd === undefined) return null
  const parsed = Number(importPriceUsd)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

export async function duplicateProduct(
  productId: string
): Promise<DuplicateProductResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return {
        success: false,
        error: getProductActionError(denied.error),
      }
    }

    if (!productIdSchema.safeParse({ id: productId }).success) {
      return {
        success: false,
        error: getProductActionError("INVALID_PRODUCT_ID"),
      }
    }

    const supabase = await createServerClient()

    const { data: originalProduct, error: fetchError } = await supabase
      .from("products")
      .select(
        `
        *,
        product_variants(*)
      `
      )
      .eq("id", productId)
      .single()

    if (fetchError || !originalProduct) {
      return {
        success: false,
        error: getProductActionError("FETCH_ORIGINAL_PRODUCT_FAILED"),
      }
    }

    const uniqueSuffix = crypto.randomUUID().slice(0, 8)
    const isProductImported = Boolean(originalProduct.is_imported)

    const newProductData = {
      brand_id: originalProduct.brand_id,
      category_id: originalProduct.category_id,
      name: `${originalProduct.name} (نسخة)`,
      slug: `${originalProduct.slug}-copy-${uniqueSuffix}`,
      description: originalProduct.description,
      default_image_url: originalProduct.default_image_url,
      sku: originalProduct.sku
        ? `${baseSku(originalProduct.sku)}-COPY-${uniqueSuffix.toUpperCase()}`
        : null,
      barcode: null,
      price: originalProduct.price,
      compare_at_price: originalProduct.compare_at_price,
      pack_cost: originalProduct.pack_cost,
      units_per_pack: originalProduct.units_per_pack,
      is_imported: isProductImported,
      import_price_usd: normalizeImportPriceUsd(
        isProductImported,
        originalProduct.import_price_usd
      ),
      stock_quantity: originalProduct.stock_quantity,
      low_stock_threshold: originalProduct.low_stock_threshold,
      track_inventory: originalProduct.track_inventory,
      expiration_date: originalProduct.expiration_date,
      meta_title: originalProduct.meta_title,
      meta_description: originalProduct.meta_description,
      is_active: false,
      is_featured: false,
    }

    const { data: newProduct, error: insertProductError } = await supabase
      .from("products")
      .insert(newProductData)
      .select()
      .single()

    if (insertProductError || !newProduct) {
      return {
        success: false,
        error: getProductActionError("DUPLICATE_PRODUCT_FAILED"),
      }
    }

    if (originalProduct.product_variants.length > 0) {
      const variantsToInsert = originalProduct.product_variants.map(
        (variant) => {
          const isVariantImported = Boolean(variant.is_imported)
          return {
            product_id: newProduct.id,
            sku: variant.sku
              ? `${baseSku(variant.sku)}-COPY-${uniqueSuffix.toUpperCase()}`
              : null,
            barcode: null,
            name: variant.name,
            attributes: variant.attributes,
            image_url: variant.image_url,
            price: variant.price,
            compare_at_price: variant.compare_at_price,
            pack_cost: variant.pack_cost,
            units_per_pack: variant.units_per_pack,
            is_imported: isVariantImported,
            import_price_usd: normalizeImportPriceUsd(
              isVariantImported,
              variant.import_price_usd
            ),
            stock_quantity: variant.stock_quantity,
            track_inventory: variant.track_inventory,
            low_stock_threshold: variant.low_stock_threshold,
            expiration_date: variant.expiration_date,
            is_active: variant.is_active,
            sort_order: variant.sort_order,
          }
        }
      )

      const { data: insertedVariants, error: variantsError } = await supabase
        .from("product_variants")
        .insert(variantsToInsert)
        .select("id")

      if (
        variantsError ||
        !insertedVariants ||
        insertedVariants.length !== variantsToInsert.length
      ) {
        console.error("[duplicateProduct] Failed to insert variants", {
          productId: newProduct.id,
          error:
            variantsError ?? "Variant rows were not returned after insert.",
        })
        const { error: rollbackError } = await supabase
          .from("products")
          .delete()
          .eq("id", newProduct.id)
        if (rollbackError) {
          console.error("[duplicateProduct] Rollback failed", {
            productId: newProduct.id,
            error: rollbackError,
          })
        }
        return {
          success: false,
          error: getProductActionError("DUPLICATE_VARIANTS_FAILED"),
        }
      }
    }

    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    return { success: true }
  } catch (error) {
    console.error("[duplicateProduct] Unexpected error:", error)
    return {
      success: false,
      error: getProductActionError("UNEXPECTED_ERROR"),
    }
  }
}