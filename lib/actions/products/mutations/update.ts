/**
 * @file lib/actions/products/mutations/update.ts
 * @description Server action for updating an existing product, and its optional variants.
 * Updates existing variants by ID and inserts new variants cleanly so PostgreSQL generates UUIDs.
 */

"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import { createServerClient } from "@/lib/database/supabase/server"
import { updateProductSchema, type UpdateProductInput } from "../schemas"
import { CACHE_TAG } from "@/lib/config/app_config"

export type UpdateProductResult =
  | { success: true }
  | {
      success: false
      error: string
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
    details: error.details,
    hint: error.hint,
  })
}

function formatPostgrestInList(values: string[]): string {
  const escaped = values.map((val) => `"${val.replaceAll('"', '\\"')}"`)
  return `(${escaped.join(",")})`
}

function normalizeSku(sku: string | null | undefined): string | null {
  const trimmed = sku?.trim().toUpperCase()
  return trimmed ? trimmed : null
}

export async function updateProduct(
  input: UpdateProductInput
): Promise<UpdateProductResult> {
  try {
    const validation = updateProductSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error: validation.error.issues.some(
          (issue) => issue.message === "DUPLICATE_VARIANT_SKU"
        )
          ? "DUPLICATE_VARIANT_SKU"
          : "VALIDATION_ERROR",
        details: validation.error.flatten().fieldErrors,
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
        error: "DATABASE_ERROR",
        details: { database: [slugError.message] },
      }
    }

    if (slugCount && slugCount > 0) {
      return { success: false, error: "PRODUCT_SLUG_ALREADY_EXISTS" }
    }

    const incomingSkus: string[] = variants
      .map((variant) => normalizeSku(variant.sku))
      .filter((sku): sku is string => Boolean(sku))

    const existingVariantIdsBySku = new Map<string, string>()

    if (incomingSkus.length > 0) {
      const { data: matchingVariants, error: skuCheckError } = await supabase
        .from("product_variants")
        .select("id, sku, product_id")
        .in("sku", incomingSkus)

      if (skuCheckError) {
        logDatabaseError("Check variant SKUs", skuCheckError)
        return {
          success: false,
          error: "DATABASE_ERROR",
          details: { database: [skuCheckError.message] },
        }
      }

      if (matchingVariants?.some((variant) => variant.product_id !== id)) {
        return { success: false, error: "VARIANT_SKU_ALREADY_EXISTS" }
      }

      for (const variant of matchingVariants ?? []) {
        if (variant.product_id === id && variant.sku) {
          existingVariantIdsBySku.set(variant.sku, variant.id)
        }
      }
    }

    const { error: updateError } = await supabase
      .from("products")
      .update({
        ...productData,
        sku: normalizeSku(productData.sku),
        barcode: productData.barcode?.trim() || null,
        compare_at_price: productData.compare_at_price ?? null,
        expiration_date: productData.expiration_date || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)

    if (updateError) {
      logDatabaseError("Update product", updateError)
      return {
        success: false,
        error: "UPDATE_PRODUCT_FAILED",
        details: { database: [updateError.message] },
      }
    }

    const variantsToUpdate = variants
      .filter((variant) => {
        const sku = normalizeSku(variant.sku)
        return sku !== null && existingVariantIdsBySku.has(sku)
      })
      .map((variant) => {
        const sku = normalizeSku(variant.sku)!
        return {
          ...variant,
          sku,
          id: existingVariantIdsBySku.get(sku)!,
          product_id: id,
          image_url:
            variant.image_url === undefined
              ? undefined
              : variant.image_url?.trim() || null,
          barcode:
            variant.barcode === undefined
              ? undefined
              : variant.barcode?.trim() || null,
          expiration_date: variant.expiration_date || null,
        }
      })

    const variantsToInsert = variants
      .filter((variant) => {
        const sku = normalizeSku(variant.sku)
        return sku === null || !existingVariantIdsBySku.has(sku)
      })
      .map((variant) => ({
        ...variant,
        sku: normalizeSku(variant.sku),
        product_id: id,
        image_url: variant.image_url?.trim() || null,
        barcode: variant.barcode?.trim() || null,
        expiration_date: variant.expiration_date || null,
      }))

    for (const variantRow of variantsToUpdate) {
      const { id: variantId, ...variantPayload } = variantRow
      const { error: updateVariantError } = await supabase
        .from("product_variants")
        .update(variantPayload)
        .eq("id", variantId)
        .eq("product_id", id)

      if (updateVariantError) {
        logDatabaseError("Update existing variant", updateVariantError)
        return {
          success: false,
          error:
            updateVariantError.code === "23505"
              ? "VARIANT_SKU_ALREADY_EXISTS"
              : "UPDATE_VARIANTS_FAILED",
          details: { database: [updateVariantError.message] },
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
              ? "VARIANT_SKU_ALREADY_EXISTS"
              : "UPDATE_VARIANTS_FAILED",
          details: { database: [insertVariantsError.message] },
        }
      }
    }

    // عند إرسال مصفوفة فارغة تُحذف كل متغيرات المنتج (يصبح منتجاً بسيطاً)
    let deleteVariantsQuery = supabase
      .from("product_variants")
      .delete()
      .eq("product_id", id)

    if (incomingSkus.length > 0) {
      // NOT IN لا يطابق القيم الفارغة، لذلك تُحذف متغيرات sku = null صراحةً
      deleteVariantsQuery = deleteVariantsQuery.or(
        `sku.is.null,sku.not.in.${formatPostgrestInList(incomingSkus)}`
      )
    }

    const { error: deleteVariantsError } = await deleteVariantsQuery

    if (deleteVariantsError) {
      logDatabaseError("Delete removed variants", deleteVariantsError)
      return {
        success: false,
        error: "SYNC_VARIANTS_FAILED",
        details: { database: [deleteVariantsError.message] },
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
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}