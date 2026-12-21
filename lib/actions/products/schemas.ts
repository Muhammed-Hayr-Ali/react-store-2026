/**
 * @file lib/actions/products/schemas.ts
 * @role Zod v4 validation schemas for products and their variants: integer
 *       money/stock inputs, packaging/cost fields, expiration dates, image URLs.
 */
import { z } from "zod"

import type { ProductActionError } from "./errors"

/* -------------------------------------------------------------------------- */
/* Limits                                                                     */
/* -------------------------------------------------------------------------- */

const INT32_MAX = 2_147_483_647

const LIMITS = {
  name: 255,
  slug: 200,
  description: 5_000,
  metaTitle: 70,
  metaDescription: 320,
  sku: 64,
  barcode: 64,
  url: 2_000,
  variantName: 255,
  attributeKey: 100,
  attributeValue: 255,
  attributes: 50,
  variants: 200,
  maxImportPriceUsd: 999_999_999.99,
} as const

// احتفظ بكود التحقق كما هو ليصل إلى Zod والواجهة دون تحويله إلى UNEXPECTED_ERROR
const err = (code: ProductActionError): ProductActionError => code

/* -------------------------------------------------------------------------- */
/* Numeric building blocks (union + transform, no z.preprocess)               */
/* -------------------------------------------------------------------------- */

type NumericInput = number | string | bigint

type IntegerOptions = {
  min?: number
  max?: number
  minError?: ProductActionError
  maxError?: ProductActionError
}

const NUMERIC_STRING = /^[+-]?\d+(?:\.\d+)?$/
const USD_DECIMALS_REGEX = /^\d+(?:\.\d{1,2})?$/
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER)
const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER)

function fail(ctx: z.RefinementCtx, message: ProductActionError): never {
  ctx.addIssue({ code: "custom", message })
  return z.NEVER
}

function parseInteger(
  value: NumericInput,
  ctx: z.RefinementCtx,
  options: IntegerOptions
): number {
  let parsed: number

  if (typeof value === "bigint") {
    if (value > MAX_SAFE_BIGINT || value < MIN_SAFE_BIGINT) {
      return fail(ctx, err("NUMBER_OUT_OF_SAFE_RANGE"))
    }
    parsed = Number(value)
  } else if (typeof value === "string") {
    const trimmed = value.trim()
    if (!NUMERIC_STRING.test(trimmed)) {
      return fail(ctx, err("INVALID_NUMBER"))
    }
    parsed = Number(trimmed)
  } else {
    parsed = value
  }

  if (!Number.isFinite(parsed)) return fail(ctx, err("INVALID_NUMBER"))
  if (!Number.isInteger(parsed)) return fail(ctx, err("DECIMALS_NOT_ALLOWED"))
  if (!Number.isSafeInteger(parsed)) {
    return fail(ctx, err("NUMBER_OUT_OF_SAFE_RANGE"))
  }
  if (options.min !== undefined && parsed < options.min) {
    return fail(ctx, options.minError ?? err("VALUE_TOO_SMALL"))
  }
  if (options.max !== undefined && parsed > options.max) {
    return fail(ctx, options.maxError ?? err("VALUE_TOO_LARGE"))
  }

  // Normalize -0 so it never reaches the database layer.
  return parsed === 0 ? 0 : parsed
}

const numericInput = z.union([z.number(), z.string(), z.bigint()], {
  error: err("INVALID_NUMBER"),
})

const nullableNumericInput = z.union(
  [z.number(), z.string(), z.bigint(), z.null()],
  { error: err("INVALID_NUMBER") }
)

const safeInt = (options: IntegerOptions) =>
  numericInput.transform((value, ctx) => parseInteger(value, ctx, options))

/** Required integer >= 0 (prices, stock, thresholds, ordering). */
const safeNonNegativeInt = (minError: ProductActionError, max?: number) =>
  safeInt({ min: 0, max, minError })

/** Required integer >= 1 (units per pack). */
const safePositiveInt = (minError: ProductActionError, max?: number) =>
  safeInt({ min: 1, max, minError })

/** Optional integer >= 0. Blank strings and null normalize to `null`. */
const nullableSafeNonNegativeInt = (minError: ProductActionError) =>
  nullableNumericInput
    .transform((value, ctx): number | null => {
      if (value === null) return null
      if (typeof value === "string" && value.trim() === "") return null
      return parseInteger(value, ctx, { min: 0, minError })
    })
    .optional()

/** Optional USD amount >= 0 with up to 2 decimal places. */
const nullableImportPriceUsd = z
  .union([z.number(), z.string(), z.null()], {
    error: err("INVALID_NUMBER"),
  })
  .transform((value, ctx): number | null => {
    if (value === null) return null

    let parsed: number
    if (typeof value === "string") {
      const trimmed = value.trim()
      if (trimmed === "") return null
      if (!USD_DECIMALS_REGEX.test(trimmed)) {
        return fail(ctx, err("INVALID_NUMBER"))
      }
      parsed = Number(trimmed)
    } else {
      parsed = value
      if (!Number.isFinite(parsed)) {
        return fail(ctx, err("INVALID_NUMBER"))
      }
      if (Math.round(parsed * 100) / 100 !== parsed) {
        return fail(ctx, err("INVALID_NUMBER"))
      }
    }

    if (!Number.isFinite(parsed) || parsed < 0) {
      return fail(ctx, err("PRICE_MUST_BE_POSITIVE"))
    }
    if (parsed > LIMITS.maxImportPriceUsd) {
      return fail(ctx, err("VALUE_TOO_LARGE"))
    }

    return parsed === 0 ? 0 : parsed
  })
  .optional()

/* -------------------------------------------------------------------------- */
/* Identifier & string building blocks                                        */
/* -------------------------------------------------------------------------- */

// Version-agnostic UUID check (accepts ids not generated by gen_random_uuid()).
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const uuidSchema = (message: ProductActionError) =>
  z.string({ error: message }).trim().regex(UUID_REGEX, message)

const SLUG_REGEX = /^[a-z0-9-]+$/

const slugSchema = z
  .string({ error: err("SLUG_REQUIRED") })
  .trim()
  .min(1, { error: err("SLUG_REQUIRED"), abort: true })
  .max(LIMITS.slug, err("SLUG_TOO_LONG"))
  .regex(SLUG_REGEX, err("SLUG_INVALID_FORMAT"))

/** Trimmed text where blank input becomes `null`. */
const nullableText = (max: number, tooLong: ProductActionError) =>
  z
    .string({ error: err("INVALID_INPUT") })
    .trim()
    .max(max, tooLong)
    .nullable()
    .transform((value) => (value === "" ? null : value))

/** Upper-cased SKU where blank input becomes `null`. */
const nullableSku = z
  .string({ error: err("INVALID_INPUT") })
  .trim()
  .toUpperCase()
  .max(LIMITS.sku, err("SKU_TOO_LONG"))
  .nullable()
  .transform((value) => (value === "" ? null : value))

const isValidImageSource = (value: string): boolean => {
  if (value.startsWith("/") && !value.startsWith("//")) {
    return true
  }
  try {
    const parsed = new URL(value)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

const requiredImageUrl = z
  .string({ error: err("IMAGE_LINK_INVALID") })
  .trim()
  .min(1, err("IMAGE_LINK_INVALID"))
  .max(LIMITS.url, err("IMAGE_URL_TOO_LONG"))
  .refine(isValidImageSource, { message: err("IMAGE_LINK_INVALID") })

const nullableImageUrl = z
  .string({ error: err("INVALID_IMAGE_URL") })
  .nullable()
  .transform((value, ctx): string | null => {
    if (value === null) return null
    const trimmed = value.trim()
    if (!trimmed) return null
    if (trimmed.length > LIMITS.url) {
      return fail(ctx, err("IMAGE_URL_TOO_LONG"))
    }
    if (!isValidImageSource(trimmed)) {
      return fail(ctx, err("INVALID_IMAGE_URL"))
    }
    return trimmed
  })

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

const isValidCalendarDate = (value: string): boolean => {
  const match = DATE_ONLY.exec(value)
  if (!match) return false
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ]
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

/** `YYYY-MM-DD` real calendar date. Blank input becomes `null`. */
const expirationDateSchema = z
  .string({ error: err("INVALID_EXPIRATION_DATE") })
  .trim()
  .nullable()
  .transform((value, ctx): string | null => {
    if (value === null || value === "") return null
    return isValidCalendarDate(value)
      ? value
      : fail(ctx, err("INVALID_EXPIRATION_DATE"))
  })
  .optional()

const attributesSchema = z
  .record(
    z
      .string({ error: err("INVALID_ATTRIBUTES") })
      .trim()
      .min(1, err("INVALID_ATTRIBUTES"))
      .max(LIMITS.attributeKey, err("INVALID_ATTRIBUTES")),
    z
      .string({ error: err("INVALID_ATTRIBUTES") })
      .trim()
      .max(LIMITS.attributeValue, err("INVALID_ATTRIBUTES")),
    { error: err("INVALID_ATTRIBUTES") }
  )
  .refine((value) => Object.keys(value).length <= LIMITS.attributes, {
    message: err("INVALID_ATTRIBUTES"),
  })

/* -------------------------------------------------------------------------- */
/* Cross-field rules                                                          */
/* -------------------------------------------------------------------------- */

type PricedEntity = { price: number; compare_at_price?: number | null }

function refineComparePrice(data: PricedEntity, ctx: z.RefinementCtx) {
  if (
    data.compare_at_price !== null &&
    data.compare_at_price !== undefined &&
    data.compare_at_price <= data.price
  ) {
    ctx.addIssue({
      code: "custom",
      message: err("COMPARE_AT_PRICE_MUST_BE_GREATER"),
      path: ["compare_at_price"],
    })
  }
}

function refineUniqueVariantSkus(
  data: { variants: { sku?: string | null }[] },
  ctx: z.RefinementCtx
) {
  const seenSkus = new Set<string>()

  data.variants.forEach((variant, index) => {
    const normalizedSku = variant.sku?.trim().toUpperCase()
    if (!normalizedSku) return

    if (seenSkus.has(normalizedSku)) {
      ctx.addIssue({
        code: "custom",
        message: err("DUPLICATE_VARIANT_SKU"),
        path: ["variants", index, "sku"],
      })
    } else {
      seenSkus.add(normalizedSku)
    }
  })
}

/* -------------------------------------------------------------------------- */
/* Variant schema                                                             */
/* -------------------------------------------------------------------------- */

// DB money columns are integer amounts; stock/ordering fit in int32.
export const productVariantSchema = z
  .object({
    id: uuidSchema(err("INVALID_VARIANT_ID")).optional(),
    sku: nullableSku.optional(),
    name: nullableText(
      LIMITS.variantName,
      err("VARIANT_NAME_TOO_LONG")
    ).optional(),
    attributes: attributesSchema.optional(),
    image_url: nullableImageUrl.optional(),
    barcode: nullableText(LIMITS.barcode, err("BARCODE_TOO_LONG")).optional(),
    price: safeNonNegativeInt(err("PRICE_MUST_BE_POSITIVE")),
    compare_at_price: nullableSafeNonNegativeInt(
      err("PRICE_MUST_BE_POSITIVE")
    ),
    pack_cost: nullableSafeNonNegativeInt(err("INVALID_PACK_COST")),
    units_per_pack: safePositiveInt(
      err("INVALID_UNITS_PER_PACK"),
      INT32_MAX
    ).default(1),
    is_imported: z.boolean({ error: err("INVALID_INPUT") }).default(false),
    import_price_usd: nullableImportPriceUsd,
    stock_quantity: safeNonNegativeInt(
      err("STOCK_MUST_BE_POSITIVE"),
      INT32_MAX
    ),
    track_inventory: z.boolean({ error: err("INVALID_INPUT") }),
    low_stock_threshold: safeNonNegativeInt(
      err("STOCK_MUST_BE_POSITIVE"),
      INT32_MAX
    ),
    expiration_date: expirationDateSchema,
    is_active: z.boolean({ error: err("INVALID_INPUT") }),
    sort_order: safeNonNegativeInt(
      err("INVALID_SORT_ORDER_ERROR"),
      INT32_MAX
    ),
  })
  .superRefine(refineComparePrice)

/* -------------------------------------------------------------------------- */
/* Product schemas                                                            */
/* -------------------------------------------------------------------------- */

// Kept free of refinements so create/update can both extend it safely.
export const productBaseSchema = z.object({
  category_id: uuidSchema(err("INVALID_CATEGORY_ID")),
  brand_id: uuidSchema(err("INVALID_BRAND_ID")),
  name: z
    .string({ error: err("NAME_REQUIRED") })
    .trim()
    .min(1, err("NAME_REQUIRED"))
    .max(LIMITS.name, err("NAME_TOO_LONG")),
  slug: slugSchema,
  description: nullableText(
    LIMITS.description,
    err("DESCRIPTION_TOO_LONG")
  ).optional(),
  default_image_url: requiredImageUrl,
  barcode: nullableText(LIMITS.barcode, err("BARCODE_TOO_LONG")).optional(),
  sku: nullableSku.optional(),
  price: safeNonNegativeInt(err("PRICE_MUST_BE_POSITIVE")),
  compare_at_price: nullableSafeNonNegativeInt(err("PRICE_MUST_BE_POSITIVE")),
  pack_cost: nullableSafeNonNegativeInt(err("INVALID_PACK_COST")),
  units_per_pack: safePositiveInt(
    err("INVALID_UNITS_PER_PACK"),
    INT32_MAX
  ).default(1),
  is_imported: z.boolean({ error: err("INVALID_INPUT") }).default(false),
  import_price_usd: nullableImportPriceUsd,
  stock_quantity: safeNonNegativeInt(
    err("STOCK_MUST_BE_POSITIVE"),
    INT32_MAX
  ),
  low_stock_threshold: safeNonNegativeInt(
    err("STOCK_MUST_BE_POSITIVE"),
    INT32_MAX
  ),
  track_inventory: z.boolean({ error: err("INVALID_INPUT") }),
  expiration_date: expirationDateSchema,
  meta_title: nullableText(
    LIMITS.metaTitle,
    err("META_TITLE_TOO_LONG")
  ).optional(),
  meta_description: nullableText(
    LIMITS.metaDescription,
    err("META_DESCRIPTION_TOO_LONG")
  ).optional(),
  is_active: z.boolean({ error: err("INVALID_INPUT") }),
  is_featured: z.boolean({ error: err("INVALID_INPUT") }),
  variants: z
    .array(productVariantSchema, { error: err("INVALID_INPUT") })
    .max(LIMITS.variants, err("TOO_MANY_VARIANTS")),
})

function refineProduct(
  data: PricedEntity & { variants: { sku?: string | null }[] },
  ctx: z.RefinementCtx
) {
  refineComparePrice(data, ctx)
  refineUniqueVariantSkus(data, ctx)
}

export const createProductSchema = productBaseSchema.superRefine(refineProduct)

export const updateProductSchema = productBaseSchema
  .extend({ id: uuidSchema(err("INVALID_ID")) })
  .superRefine(refineProduct)

export const productIdSchema = z.object({
  id: uuidSchema(err("INVALID_ID")),
})

export const productSlugSchema = z.object({
  slug: slugSchema,
})

/* -------------------------------------------------------------------------- */
/* Inferred types                                                             */
/* -------------------------------------------------------------------------- */

// *FormInput = what callers send (z.input), *Input/*Output = parsed result.
export type CreateProductFormInput = z.input<typeof createProductSchema>
export type CreateProductOutput = z.output<typeof createProductSchema>
export type CreateProductInput = z.infer<typeof createProductSchema>

export type UpdateProductFormInput = z.input<typeof updateProductSchema>
export type UpdateProductOutput = z.output<typeof updateProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>

export type ProductVariantFormInput = z.input<typeof productVariantSchema>
export type ProductVariantOutput = z.output<typeof productVariantSchema>

export type ProductIdInput = z.infer<typeof productIdSchema>
export type ProductSlugInput = z.infer<typeof productSlugSchema>

export * from "./assistant/schemas"