/**
 * @file lib/actions/products/assistant/resolve-references.ts
 * @role Resolve or create pending product-assistant categories and brands after the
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
import { getProductActionError } from "../errors"
import { getProductAssistantErrorKey } from "./errors"
import { resolveProductAssistantReferencesInputSchema } from "./schemas"

type ResolvedProductAssistantReferences = {
  category: Category | null
  brand: BrandRecord | null
}

const REFERENCE_LOOKUP_LIMIT = 500

/** Arabic-aware: ignores diacritics, tatweel and alef/yaa/taa-marbuta spelling variants. */
export function normalizeAssistantName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

export function createAssistantSlugBase(name: string): string {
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
  const stem = baseSlug.slice(0, 255 - suffix.length).replace(/-+$/g, "")
  return `${stem || "product-reference"}${suffix}`
}

export async function resolveProductAssistantReferences(
  input: unknown
): Promise<ApiResult<ResolvedProductAssistantReferences>> {
  const validation =
    resolveProductAssistantReferencesInputSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: getProductAssistantErrorKey("VALIDATION_ERROR"),
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) {
    return {
      success: false,
      error: getProductActionError(denied.error),
    } as ApiResult<ResolvedProductAssistantReferences>
  }

  const {
    locale,
    new_category_name,
    new_category_parent_id,
    new_brand_name,
  } = validation.data
  const categoryName = new_category_name?.trim() || null
  const categoryParentId = categoryName ? (new_category_parent_id ?? null) : null
  const brandName = new_brand_name?.trim() || null
  if (!categoryName && !brandName) {
    return { success: true, data: { category: null, brand: null } }
  }

  const supabase = await createServerClient()
  let category: Category | null = null
  let brand: BrandRecord | null = null

  if (categoryName) {
    const categoryPermission = await requirePermission(
      PERMISSIONS.MANAGE_CATEGORIES
    )
    if (categoryPermission) {
      return {
        success: false,
        error: getProductActionError(categoryPermission.error),
      } as ApiResult<ResolvedProductAssistantReferences>
    }

    const { data, error } = await supabase
      .from("categories")
      .select("id,parent_id,name,name_ar")
      .limit(REFERENCE_LOOKUP_LIMIT)
    if (error) {
      console.error("[resolveProductAssistantReferences] Category lookup failed", {
        code: error.code,
        message: error.message,
      })
      return {
        success: false,
        error: getProductAssistantErrorKey("CREATE_CATEGORY_ERROR"),
      }
    }

    const rows = data ?? []
    const categoryMatch =
      rows.find(
        (item) =>
          (item.parent_id ?? null) === categoryParentId &&
          (normalizeAssistantName(item.name) ===
            normalizeAssistantName(categoryName) ||
            normalizeAssistantName(item.name_ar ?? "") ===
              normalizeAssistantName(categoryName))
      ) ?? null

    if (categoryMatch) {
      const { data: full, error: fullError } = await supabase
        .from("categories")
        .select("*")
        .eq("id", categoryMatch.id)
        .single()
      if (fullError || !full) {
        console.error("[resolveProductAssistantReferences] Category load failed", {
          code: fullError?.code,
          message: fullError?.message,
        })
        return {
          success: false,
          error: getProductAssistantErrorKey("CREATE_CATEGORY_ERROR"),
        }
      }
      category = full
    }

    if (!category) {
      if (categoryParentId && !rows.some((item) => item.id === categoryParentId)) {
        return {
          success: false,
          error: getProductAssistantErrorKey("PARENT_CATEGORY_NOT_FOUND"),
        }
      }

      const baseSlug = createAssistantSlugBase(categoryName)
      const { data: slugRows } = await supabase
        .from("categories")
        .select("slug")
        .like("slug", `${baseSlug}%`)
        .limit(200)
      const takenSlugs = new Set((slugRows ?? []).map((row) => row.slug))
      let result: Awaited<ReturnType<typeof createCategory>> | null = null
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (takenSlugs.has(createSlugCandidate(baseSlug, attempt))) continue
        const slug = createSlugCandidate(baseSlug, attempt)
        result = await createCategory({
          name: categoryName,
          name_ar: locale === "ar" ? categoryName : null,
          slug,
          parent_id: categoryParentId,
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
          error: getProductAssistantErrorKey(result?.error),
          ...(result && !result.success && result.fieldErrors
            ? { fieldErrors: result.fieldErrors }
            : {}),
        }
      }
      category = result.data
    }
  }

  if (brandName) {
    const brandPermission = await requirePermission(PERMISSIONS.MANAGE_BRANDS)
    if (brandPermission) {
      return {
        success: false,
        error: getProductActionError(brandPermission.error),
      } as ApiResult<ResolvedProductAssistantReferences>
    }

    const { data, error } = await supabase
      .from("brands")
      .select("id,name,name_ar")
      .limit(REFERENCE_LOOKUP_LIMIT)
    if (error) {
      console.error("[resolveProductAssistantReferences] Brand lookup failed", {
        code: error.code,
        message: error.message,
      })
      return {
        success: false,
        error: getProductAssistantErrorKey("CREATE_BRAND_ERROR"),
      }
    }

    const rows = data ?? []
    const brandMatch =
      rows.find(
        (item) =>
          normalizeAssistantName(item.name) ===
            normalizeAssistantName(brandName) ||
          normalizeAssistantName(item.name_ar ?? "") ===
            normalizeAssistantName(brandName)
      ) ?? null

    if (brandMatch) {
      const { data: full, error: fullError } = await supabase
        .from("brands")
        .select("*")
        .eq("id", brandMatch.id)
        .single()
      if (fullError || !full) {
        console.error("[resolveProductAssistantReferences] Brand load failed", {
          code: fullError?.code,
          message: fullError?.message,
        })
        return {
          success: false,
          error: getProductAssistantErrorKey("CREATE_BRAND_ERROR"),
        }
      }
      brand = full
    }

    if (!brand) {
      const baseSlug = createAssistantSlugBase(brandName)
      const { data: slugRows } = await supabase
        .from("brands")
        .select("slug")
        .like("slug", `${baseSlug}%`)
        .limit(200)
      const takenSlugs = new Set((slugRows ?? []).map((row) => row.slug))
      let result: Awaited<ReturnType<typeof createBrand>> | null = null
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (takenSlugs.has(createSlugCandidate(baseSlug, attempt))) continue
        const slug = createSlugCandidate(baseSlug, attempt)
        result = await createBrand({
          name: brandName,
          name_ar: locale === "ar" ? brandName : null,
          slug,
          description: null,
          description_ar: null,
          image_url: null,
          image_alt: null,
          is_active: true,
          sort_order: 0,
          meta_title: null,
          meta_description: null,
        })
        if (result.success || result.error !== "BRAND_SLUG_ALREADY_EXISTS") {
          break
        }
      }

      if (!result?.success) {
        return {
          success: false,
          error: getProductAssistantErrorKey(result?.error),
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