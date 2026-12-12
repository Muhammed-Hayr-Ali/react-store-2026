/**
 * @file lib/actions/products/mutations/delete.ts
 * @role Server Action to safely remove a product. Database CASCADE handles relational entities (variants, reviews).
 * @inputs productId: string
 * @outputs Promise<ApiResult<
 */
"use server"

import { z } from "zod"
import { revalidatePath, revalidateTag } from "next/cache"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "../../types/utils"
import { getValidationDetails } from "../../validation"
import { CACHE_TAG } from "@/lib/config/app_config"

export async function deleteProduct(
  productId: string
): Promise<ApiResult<{ id: string }>> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) return denied

    // 1. التحقق من صحة المعرف (UUID)
    const idValidation = z
      .string()
      .uuid("INVALID_PRODUCT_ID")
      .safeParse(productId)

    if (!idValidation.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        fieldErrors: getValidationDetails(idValidation.error),
      }
    }

    const validProductId = idValidation.data

    const supabase = await createServerClient()

    // 3. التحقق من وجود المنتج للحصول على הSlug (من أجل مسح الكاش لاحقاً)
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
      return { success: false, error: "PRODUCT_NOT_FOUND" }
    }

    // 4. حذف المنتج (جداول variants و reviews ستحذف تلقائياً بفضل CASCADE)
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
      return { success: false, error: "DELETE_PRODUCT_ERROR" }
    }

    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    return {
      success: true,
      data: { id: validProductId },
    }
  } catch (error) {
    console.error("[deleteProduct] Unexpected error:", error)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}
