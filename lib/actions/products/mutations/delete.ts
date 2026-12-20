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

export async function deleteProduct(
  productId: string
): Promise<ApiResult<{ id: string }>> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return {
        success: false,
        error: getProductActionError(denied.error),
      } as ApiResult<{ id: string }>
    }

    const idValidation = productIdSchema.safeParse({ id: productId })

    if (!idValidation.success) {
      const failure: DeleteProductResult & {
        fieldErrors?: Record<string, string[]>
      } = {
        success: false,
        error: getProductActionError("VALIDATION_ERROR"),
        fieldErrors: getValidationDetails(idValidation.error),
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
      console.error("[deleteProduct] Product lookup failed", {
        productId: validProductId,
        code: fetchError?.code,
        message: fetchError?.message,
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
      console.error("[deleteProduct] Database delete failed", {
        productId: validProductId,
        code: deleteError.code,
        message: deleteError.message,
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
    console.error("[deleteProduct] Unexpected error:", error)
    const failure: DeleteProductResult = {
      success: false,
      error: getProductActionError("UNEXPECTED_ERROR"),
    }
    return failure as ApiResult<{ id: string }>
  }
}