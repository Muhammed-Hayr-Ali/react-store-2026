/**
 * @file lib/actions/products/mutations/resolve-voice-product-references.ts
 * @role Resolve or create pending voice-draft categories and brands after the
 *       user applies the draft; no record is created on intermediate turns.
 */
"use server"

import slugify from "slugify"

import { createBrand } from "@/lib/actions/brands/mutations/create-brand"
import type { BrandRecord } from "@/lib/actions/brands/types"
import { createCategory } from "@/lib/actions/categories/mutations/create-category"
import type { Category } from "@/lib/actions/categories/types"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { resolveVoiceProductReferencesInputSchema } from "../schemas"

type ResolvedVoiceReferences = {
  category: Category | null
  brand: BrandRecord | null
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase()
}

function createSlugBase(name: string): string {
  return (
    slugify(name, {
      lower: true,
      strict: true,
      replacement: "-",
      trim: true,
    }) || "product-reference"
  )
}

function createSlugCandidate(baseSlug: string, attempt: number): string {
  const suffix = attempt === 0 ? "" : `-${attempt + 1}`
  const stem = baseSlug
    .slice(0, 255 - suffix.length)
    .replace(/-+$/g, "")
  return `${stem || "product-reference"}${suffix}`
}

export async function resolveVoiceProductReferences(
  input: unknown
): Promise<ApiResult<ResolvedVoiceReferences>> {
  const validation =
    resolveVoiceProductReferencesInputSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) return denied

  const { locale, new_category_name, new_brand_name } = validation.data
  const categoryName = new_category_name?.trim() || null
  const brandName = new_brand_name?.trim() || null
  if (!categoryName && !brandName) {
    return { success: true, data: { category: null, brand: null } }
  }

  const supabase = await createServerClient()
  let category: Category | null = null
  let brand: BrandRecord | null = null

  if (categoryName) {
    const { data, error } = await supabase.from("categories").select("*")
    if (error) {
      console.error("[resolveVoiceProductReferences] Category lookup failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "CREATE_CATEGORY_ERROR" }
    }

    category =
      data.find(
        (item) =>
          normalizeName(item.name) === normalizeName(categoryName) ||
          normalizeName(item.name_ar ?? "") === normalizeName(categoryName)
      ) ?? null

    if (!category) {
      const categoryPermission = await requirePermission(
        PERMISSIONS.MANAGE_CATEGORIES
      )
      if (categoryPermission) return categoryPermission

      const baseSlug = createSlugBase(categoryName)
      let result: Awaited<ReturnType<typeof createCategory>> | null = null
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const slug = createSlugCandidate(baseSlug, attempt)
        result = await createCategory({
          name: categoryName,
          name_ar: locale === "ar" ? categoryName : null,
          slug,
          parent_id: null,
          description: null,
          description_ar: null,
          image_url: null,
          image_alt: null,
          sort_order: 0,
          is_active: true,
        })
        if (result.success || result.error !== "CATEGORY_SLUG_ALREADY_EXISTS") {
          break
        }
      }

      if (!result?.success) {
        return {
          success: false,
          error: result?.error ?? "CREATE_CATEGORY_ERROR",
          ...(result && !result.success && result.fieldErrors
            ? { fieldErrors: result.fieldErrors }
            : {}),
        }
      }
      category = result.data
    }
  }

  if (brandName) {
    const { data, error } = await supabase.from("brands").select("*")
    if (error) {
      console.error("[resolveVoiceProductReferences] Brand lookup failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "CREATE_BRAND_ERROR" }
    }

    brand =
      data.find(
        (item) =>
          normalizeName(item.name) === normalizeName(brandName) ||
          normalizeName(item.name_ar ?? "") === normalizeName(brandName)
      ) ?? null

    if (!brand) {
      const brandPermission = await requirePermission(PERMISSIONS.MANAGE_BRANDS)
      if (brandPermission) return brandPermission

      const baseSlug = createSlugBase(brandName)
      let result: Awaited<ReturnType<typeof createBrand>> | null = null
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const slug = createSlugCandidate(baseSlug, attempt)
        result = await createBrand({
          name: brandName,
          name_ar: locale === "ar" ? brandName : null,
          slug,
          is_active: true,
          sort_order: 0,
        })
        if (result.success || result.error !== "BRAND_SLUG_ALREADY_EXISTS") {
          break
        }
      }

      if (!result?.success) {
        return {
          success: false,
          error: result?.error ?? "CREATE_BRAND_ERROR",
          ...(result && !result.success && result.fieldErrors
            ? { fieldErrors: result.fieldErrors }
            : {}),
        }
      }
      brand = result.data
    }
  }

  return { success: true, data: { category, brand } }
}
