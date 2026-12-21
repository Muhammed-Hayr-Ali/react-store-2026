/**
 * @file lib/actions/products/mutations/create.ts
 * @role Server action for creating a new product and its optional variants. Ensures atomicity (All-or-Nothing) using cascading rollbacks if any step fails.
 * @inputs input: CreateProductFormInput (raw, validated with createProductSchema)
 * @outputs Promise<CreateProductResult>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import { createServerClient } from "@/lib/database/supabase/server"
import { createProductSchema, type CreateProductFormInput } from "../schemas"
import { getProductActionError, type ProductActionError } from "../errors"

import { CACHE_TAG } from "@/lib/config/app_config"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"

export type CreateProductResult =
  | { success: true }
  | { success: false; error: ProductActionError }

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

export async function createProduct(
  input: CreateProductFormInput
): Promise<CreateProductResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return {
        success: false,
        error: getProductActionError(denied.error),
      }
    }

    const validation = createProductSchema.safeParse(input)
    if (!validation.success) {
      if (
        validation.error.issues.some(
          (issue) => issue.message === "DUPLICATE_VARIANT_SKU"
        )
      ) {
        return {
          success: false,
          error: getProductActionError("DUPLICATE_VARIANT_SKU"),
        }
      }

      return {
        success: false,
        error: getProductActionError("VALIDATION_ERROR"),
      }
    }

    const { variants, ...productData } = validation.data
    const supabase = await createServerClient()

    const { count: slugCount, error: slugError } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("slug", productData.slug)

    if (slugError) {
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

    const submittedSkus: string[] = variants
      .map(({ sku }) => normalizeSku(sku))
      .filter((sku): sku is string => Boolean(sku))

    if (submittedSkus.length > 0) {
      const { data: existingVariants, error: skuCheckError } = await supabase
        .from("product_variants")
        .select("sku")
        .in("sku", submittedSkus)

      if (skuCheckError) {
        console.error("[createProduct] Failed to check variant SKUs", {
          skus: submittedSkus,
          error: skuCheckError,
        })
        return {
          success: false,
          error: getProductActionError("DATABASE_ERROR"),
        }
      }

      if (existingVariants?.length) {
        return {
          success: false,
          error: getProductActionError("VARIANT_SKU_ALREADY_EXISTS"),
        }
      }
    }

    const isProductImported = Boolean(productData.is_imported)

    const { data: newProduct, error: productInsertError } = await supabase
      .from("products")
      .insert({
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
      })
      .select()
      .single()

    if (productInsertError || !newProduct) {
      console.error("[createProduct] Failed to insert product", {
        error: productInsertError,
      })
      return {
        success: false,
        error:
          productInsertError?.code === "23505"
            ? getProductActionError("PRODUCT_ALREADY_EXISTS")
            : getProductActionError("CREATE_PRODUCT_FAILED"),
      }
    }

    if (variants.length > 0) {
      const variantsToInsert = variants.map(({ id: _id, ...variant }) => {
        const isVariantImported = Boolean(variant.is_imported)
        return {
          ...variant,
          sku: normalizeSku(variant.sku),
          product_id: newProduct.id,
          image_url: variant.image_url?.trim() || null,
          barcode: variant.barcode?.trim() || null,
          expiration_date: variant.expiration_date || null,
          is_imported: isVariantImported,
          import_price_usd: normalizeImportPriceUsd(
            isVariantImported,
            variant.import_price_usd
          ),
        }
      })

      const { data: insertedVariants, error: variantsError } = await supabase
        .from("product_variants")
        .insert(variantsToInsert)
        .select("id")

      if (
        variantsError ||
        !insertedVariants ||
        insertedVariants.length !== variantsToInsert.length
      ) {
        console.error("[createProduct] Failed to insert product variants", {
          productId: newProduct.id,
          variantCount: variantsToInsert.length,
          skus: variantsToInsert.map(({ sku }) => sku),
          error: variantsError ?? "Variant rows were not returned after insert.",
        })
        const { error: rollbackError } = await supabase
          .from("products")
          .delete()
          .eq("id", newProduct.id)
        if (rollbackError) {
          console.error("[createProduct] Rollback failed", {
            productId: newProduct.id,
            error: rollbackError,
          })
        }
        return {
          success: false,
          error:
            variantsError?.code === "23505"
              ? getProductActionError("VARIANT_SKU_ALREADY_EXISTS")
              : getProductActionError("CREATE_VARIANTS_FAILED"),
        }
      }
    }

    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    return { success: true }
  } catch (error) {
    console.error("[createProduct] Unexpected error:", error)
    return {
      success: false,
      error: getProductActionError("UNEXPECTED_ERROR"),
    }
  }
}