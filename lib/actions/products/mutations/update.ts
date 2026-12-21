/**
 * @file lib/actions/products/mutations/update.ts
 * @role Server action for updating an existing product, and its optional variants. Updates existing variants by ID and inserts new variants cleanly.
 * @inputs input: UpdateProductFormInput (raw, validated with updateProductSchema)
 * @outputs Promise<UpdateProductResult>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { z } from "zod"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { updateProductSchema, type UpdateProductFormInput } from "../schemas"
import { getProductActionError, type ProductActionError } from "../errors"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { TablesInsert } from "@/lib/database/supabase/database.types"

export type UpdateProductResult =
  | { success: true }
  | {
      success: false
      error: ProductActionError
      details?: Record<string, string[] | undefined>
    }

function logDatabaseError(
  stage: string,
  error: {
    code?: string
    message: string
    details?: string | null
    hint?: string | null
  }
) {
  console.error(`[updateProduct] ${stage} failed`, {
    code: error.code,
    message: error.message,
    pgDetails: error.details,
    hint: error.hint,
  })
}

function normalizeSku(sku: string | null | undefined): string | null {
  const trimmed = sku?.trim().toUpperCase()
  return trimmed ? trimmed : null
}

function normalizeImportPriceUsd(
  isImported: boolean,
  importPriceUsd: number | null | undefined
): number | null {
  if (!isImported) return null
  return importPriceUsd ?? null
}

export async function updateProduct(
  input: UpdateProductFormInput
): Promise<UpdateProductResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return {
        success: false,
        error: getProductActionError(denied.error),
      }
    }

    const validation = updateProductSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error: validation.error.issues.some(
          (issue) => issue.message === "DUPLICATE_VARIANT_SKU"
        )
          ? getProductActionError("DUPLICATE_VARIANT_SKU")
          : getProductActionError("VALIDATION_ERROR"),
        details: z.flattenError(validation.error).fieldErrors,
      }
    }

    const { id, variants, ...productData } = validation.data
    const supabase = await createServerClient()

    const { count: slugCount, error: slugError } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("slug", productData.slug)
      .neq("id", id)

    if (slugError) {
      logDatabaseError("Check product slug", slugError)
      return {
        success: false,
        error: getProductActionError("DATABASE_ERROR"),
      }
    }

    if (slugCount && slugCount > 0) {
      return {
        success: false,
        error: getProductActionError("PRODUCT_SLUG_ALREADY_EXISTS"),
      }
    }

    const incomingSkus: string[] = variants
      .map((variant) => normalizeSku(variant.sku))
      .filter((sku): sku is string => Boolean(sku))

    if (incomingSkus.length > 0) {
      const { data: matchingVariants, error: skuCheckError } = await supabase
        .from("product_variants")
        .select("product_id")
        .in("sku", incomingSkus)

      if (skuCheckError) {
        logDatabaseError("Check variant SKUs", skuCheckError)
        return {
          success: false,
          error: getProductActionError("DATABASE_ERROR"),
        }
      }

      if (matchingVariants?.some((variant) => variant.product_id !== id)) {
        return {
          success: false,
          error: getProductActionError("VARIANT_SKU_ALREADY_EXISTS"),
        }
      }
    }

    const { data: existingVariants, error: existingError } = await supabase
      .from("product_variants")
      .select("id, sku")
      .eq("product_id", id)

    if (existingError) {
      logDatabaseError("Load existing variants", existingError)
      return {
        success: false,
        error: getProductActionError("DATABASE_ERROR"),
      }
    }

    const existing = existingVariants ?? []
    const existingIds = new Set(existing.map((row) => row.id))
    const claimedIds = new Set<string>()
    const targetIds: (string | null)[] = variants.map((variant) => {
      if (!variant.id || !existingIds.has(variant.id)) return null
      if (claimedIds.has(variant.id)) return null
      claimedIds.add(variant.id)
      return variant.id
    })

    variants.forEach((variant, index) => {
      const sku = normalizeSku(variant.sku)
      if (targetIds[index] || !sku) return
      const match = existing.find(
        (row) => row.sku === sku && !claimedIds.has(row.id)
      )
      if (match) {
        claimedIds.add(match.id)
        targetIds[index] = match.id
      }
    })

    const isProductImported = Boolean(productData.is_imported)

    const { data: updatedProduct, error: updateError } = await supabase
      .from("products")
      .update({
        ...productData,
        sku: normalizeSku(productData.sku),
        barcode: productData.barcode?.trim() || null,
        compare_at_price: productData.compare_at_price ?? null,
        expiration_date: productData.expiration_date || null,
        is_imported: isProductImported,
        import_price_usd: normalizeImportPriceUsd(
          isProductImported,
          productData.import_price_usd
        ),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id")
      .maybeSingle()

    if (updateError) {
      logDatabaseError("Update product", updateError)
      return {
        success: false,
        error:
          updateError.code === "23505"
            ? getProductActionError("PRODUCT_ALREADY_EXISTS")
            : getProductActionError("UPDATE_PRODUCT_FAILED"),
      }
    }

    if (!updatedProduct) {
      return {
        success: false,
        error: getProductActionError("PRODUCT_NOT_FOUND"),
      }
    }

    const releasedIds = existing
      .filter((row) => {
        if (!row.sku) return false
        const newOwner = variants.findIndex(
          (variant) => normalizeSku(variant.sku) === row.sku
        )
        return newOwner !== -1 && targetIds[newOwner] !== row.id
      })
      .map((row) => row.id)

    if (releasedIds.length > 0) {
      const { error: releaseError } = await supabase
        .from("product_variants")
        .update({ sku: null })
        .in("id", releasedIds)
        .eq("product_id", id)

      if (releaseError) {
        logDatabaseError("Release variant SKUs", releaseError)
        return {
          success: false,
          error: getProductActionError("UPDATE_VARIANTS_FAILED"),
        }
      }
    }

    const variantsToInsert: TablesInsert<"product_variants">[] = []

    for (const [index, variant] of variants.entries()) {
      const { id: _clientId, ...fields } = variant
      const variantId = targetIds[index]
      const isVariantImported = Boolean(fields.is_imported)

      if (!variantId) {
        variantsToInsert.push({
          ...fields,
          sku: normalizeSku(fields.sku),
          product_id: id,
          image_url: fields.image_url?.trim() || null,
          barcode: fields.barcode?.trim() || null,
          expiration_date: fields.expiration_date || null,
          is_imported: isVariantImported,
          import_price_usd: normalizeImportPriceUsd(
            isVariantImported,
            fields.import_price_usd
          ),
        })
        continue
      }

      const { error: updateVariantError } = await supabase
        .from("product_variants")
        .update({
          ...fields,
          sku: normalizeSku(fields.sku),
          image_url:
            fields.image_url === undefined
              ? undefined
              : fields.image_url?.trim() || null,
          barcode:
            fields.barcode === undefined
              ? undefined
              : fields.barcode?.trim() || null,
          expiration_date: fields.expiration_date || null,
          is_imported: isVariantImported,
          import_price_usd:
            fields.import_price_usd === undefined
              ? undefined
              : normalizeImportPriceUsd(
                  isVariantImported,
                  fields.import_price_usd
                ),
        })
        .eq("id", variantId)
        .eq("product_id", id)

      if (updateVariantError) {
        logDatabaseError("Update existing variant", updateVariantError)
        return {
          success: false,
          error:
            updateVariantError.code === "23505"
              ? getProductActionError("VARIANT_SKU_ALREADY_EXISTS")
              : getProductActionError("UPDATE_VARIANTS_FAILED"),
        }
      }
    }

    if (variantsToInsert.length > 0) {
      const { error: insertVariantsError } = await supabase
        .from("product_variants")
        .insert(variantsToInsert)

      if (insertVariantsError) {
        logDatabaseError("Insert new variants", insertVariantsError)
        return {
          success: false,
          error:
            insertVariantsError.code === "23505"
              ? getProductActionError("VARIANT_SKU_ALREADY_EXISTS")
              : getProductActionError("UPDATE_VARIANTS_FAILED"),
        }
      }
    }

    const removedIds = existing
      .map((row) => row.id)
      .filter((variantId) => !claimedIds.has(variantId))

    if (removedIds.length > 0) {
      const { error: deleteVariantsError } = await supabase
        .from("product_variants")
        .delete()
        .in("id", removedIds)
        .eq("product_id", id)

      if (deleteVariantsError) {
        logDatabaseError("Delete removed variants", deleteVariantsError)
        return {
          success: false,
          error: getProductActionError("SYNC_VARIANTS_FAILED"),
        }
      }
    }

    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    console.info("[updateProduct] Product updated", {
      productId: id,
      variantCount: variants.length,
    })

    return { success: true }
  } catch (error) {
    console.error("[updateProduct] Unexpected error:", error)
    return {
      success: false,
      error: getProductActionError("UNEXPECTED_ERROR"),
    }
  }
}