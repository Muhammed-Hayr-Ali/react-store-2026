/**
 * @file lib/actions/products/mutations/delete.ts
 * @role Server Action to safely remove a product. Database CASCADE handles relational entities (variants, reviews).
 * @inputs productId: string
 * @outputs Promise<ApiResult<{ id: string }>>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "../../types/utils"
import { getValidationDetails } from "../../validation"
import { getProductActionError, type ProductActionError } from "../errors"
import { productIdSchema } from "../schemas"
import { CACHE_TAG } from "@/lib/config/app_config"

type DeleteProductResult =
  | { success: true; data: { id: string } }
  | { success: false; error: ProductActionError }

function logDeleteError(
  stage: string,
  details: Record<string, unknown>
): void {
  console.error(`[deleteProduct:${stage}]`, details)
}

export async function deleteProduct(
  productId: string
): Promise<ApiResult<{ id: string }>> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      logDeleteError("permission_denied", {
        productId,
        error: denied.error,
      })
      return {
        success: false,
        error: getProductActionError(denied.error),
      } as ApiResult<{ id: string }>
    }

    const idValidation = productIdSchema.safeParse({ id: productId })

    if (!idValidation.success) {
      const fieldErrors = getValidationDetails(idValidation.error)
      logDeleteError("validation_error", {
        productId,
        fieldErrors,
        issues: idValidation.error.issues,
      })
      const failure: DeleteProductResult & {
        fieldErrors?: Record<string, string[]>
      } = {
        success: false,
        error: getProductActionError("VALIDATION_ERROR"),
        fieldErrors,
      }
      return failure as ApiResult<{ id: string }>
    }

    const validProductId = idValidation.data.id
    const supabase = await createServerClient()

    const { data: product, error: fetchError } = await supabase
      .from("products")
      .select("id, slug")
      .eq("id", validProductId)
      .single()

    if (fetchError || !product) {
      logDeleteError("lookup_failed", {
        productId: validProductId,
        code: fetchError?.code,
        message: fetchError?.message,
        details: fetchError?.details,
        hint: fetchError?.hint,
      })
      const failure: DeleteProductResult = {
        success: false,
        error: getProductActionError("PRODUCT_NOT_FOUND"),
      }
      return failure as ApiResult<{ id: string }>
    }

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", validProductId)

    if (deleteError) {
      logDeleteError("database_delete_failed", {
        productId: validProductId,
        slug: product.slug,
        code: deleteError.code,
        message: deleteError.message,
        details: deleteError.details,
        hint: deleteError.hint,
      })
      const failure: DeleteProductResult = {
        success: false,
        error: getProductActionError("DELETE_PRODUCT_ERROR"),
      }
      return failure as ApiResult<{ id: string }>
    }

    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    return {
      success: true,
      data: { id: validProductId },
    }
  } catch (error) {
    logDeleteError("unexpected_error", {
      productId,
      name: error instanceof Error ? error.name : undefined,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      raw: error,
    })
    const failure: DeleteProductResult = {
      success: false,
      error: getProductActionError("UNEXPECTED_ERROR"),
    }
    return failure as ApiResult<{ id: string }>
  }
}