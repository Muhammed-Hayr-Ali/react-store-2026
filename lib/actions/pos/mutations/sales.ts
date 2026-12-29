"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import {
  getActionErrorKey,
  type ActionErrorKey,
} from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { CACHE_TAG } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"
import type {
  CreatePartialReturnInput,
  CreatePartialReturnResult,
  PosCreditPaymentMethod,
  PosPaymentMethod,
  PosSaleStatus,
  RecordCreditPaymentInput,
  RecordCreditPaymentResult,
  SubmitPosOrderInput,
  SubmitPosOrderResult,
} from "../sales-types"

const ALLOWED_CREDIT_PAYMENT_METHODS = new Set<PosCreditPaymentMethod>([
  "cash",
  "sham_cash",
  "card",
  "transfer",
  "other",
])

function toRpcOptionalText(value: string | null | undefined): string {
  return value?.trim() ?? ""
}

function generateDocNumber(prefix: string): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14)
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `${prefix}-${stamp}-${rand}`
}

function extractPgError(err: unknown): { code: string; text: string } {
  if (!err || typeof err !== "object") {
    return { code: "", text: String(err ?? "") }
  }
  const e = err as { code?: unknown; message?: unknown; details?: unknown }
  const code = typeof e.code === "string" ? e.code : ""
  const message = typeof e.message === "string" ? e.message : ""
  const details = typeof e.details === "string" ? e.details : ""
  return { code, text: `${code} ${message} ${details}`.toUpperCase() }
}

function logPosError(
  context: string,
  err: unknown,
  meta?: Record<string, unknown>
): void {
  const e =
    err && typeof err === "object"
      ? (err as {
          code?: unknown
          message?: unknown
          details?: unknown
          hint?: unknown
          stack?: unknown
        })
      : undefined

  console.error(`[POS][${context}]`, {
    code: e?.code ?? null,
    message: e?.message ?? (err instanceof Error ? err.message : String(err)),
    details: e?.details ?? null,
    hint: e?.hint ?? null,
    stack: e?.stack ?? null,
    ...(meta ? { meta } : {}),
  })
}

function mapSaleError(err: unknown): ActionErrorKey {
  const { code, text } = extractPgError(err)

  if (text.includes("SALE_EMPTY_ITEMS")) return "POS_SALE_EMPTY_ITEMS"
  if (text.includes("INVALID_PAYMENT_METHOD"))
    return "POS_INVALID_PAYMENT_METHOD"
  if (text.includes("INVALID_ITEM_QUANTITY")) return "POS_INVALID_ITEM_QUANTITY"
  if (text.includes("PRODUCT_NOT_FOUND")) return "PRODUCT_NOT_FOUND"
  if (text.includes("VARIANT_NOT_FOUND")) return "POS_VARIANT_NOT_FOUND"
  if (text.includes("INSUFFICIENT_STOCK")) return "POS_INSUFFICIENT_STOCK"
  if (text.includes("CUSTOMER_REQUIRED_FOR_CREDIT"))
    return "POS_CUSTOMER_REQUIRED_FOR_CREDIT"
  if (text.includes("CUSTOMER_CREDIT_BLOCKED"))
    return "POS_CUSTOMER_CREDIT_BLOCKED"
  if (text.includes("CREDIT_LIMIT_EXCEEDED")) return "POS_CREDIT_LIMIT_EXCEEDED"
  if (code === "22P02") return "VALIDATION_ERROR"
  if (code === "23503") return "POS_CUSTOMER_NOT_FOUND"
  if (code === "P0001") return "POS_RPC_FAILED"

  return getActionErrorKey("DATABASE_ERROR")
}

function mapPaymentError(err: unknown): ActionErrorKey {
  const { code, text } = extractPgError(err)

  if (text.includes("INVALID_PAYMENT_AMOUNT") || code === "22P02")
    return "POS_INVALID_PAYMENT_AMOUNT"
  if (code === "23503") return "POS_CUSTOMER_NOT_FOUND"
  if (code === "P0001") return "POS_RPC_FAILED"

  return getActionErrorKey("DATABASE_ERROR")
}

function mapReturnError(err: unknown): ActionErrorKey {
  const { code, text } = extractPgError(err)

  if (text.includes("RETURN_EMPTY_ITEMS")) return "POS_RETURN_EMPTY_ITEMS"
  if (text.includes("SALE_NOT_FOUND")) return "POS_SALE_NOT_FOUND"
  if (text.includes("SALE_ITEM_NOT_FOUND")) return "POS_SALE_ITEM_NOT_FOUND"
  if (text.includes("INVALID_RETURN_QUANTITY") || code === "22P02")
    return "POS_INVALID_RETURN_QUANTITY"
  if (text.includes("RETURN_EXCEEDS_SOLD_QUANTITY"))
    return "POS_RETURN_EXCEEDS_SOLD_QUANTITY"
  if (code === "P0001") return "POS_RPC_FAILED"

  return getActionErrorKey("DATABASE_ERROR")
}

async function getLatestUsdRate(
  supabase: Awaited<ReturnType<typeof createServerClient>>
): Promise<number | null> {
  const { data, error } = await supabase
    .from("exchange_rates")
    .select("store_rate, raw_sell")
    .eq("currency_code", "USD")
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    logPosError("getLatestUsdRate", error)
    return null
  }
  if (!data) return null
  const rate = data.store_rate ?? data.raw_sell
  return typeof rate === "number" && Number.isFinite(rate) && rate > 0
    ? rate
    : null
}

export async function submitPosOrder(
  input: SubmitPosOrderInput
): Promise<SubmitPosOrderResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    if (!Array.isArray(input.items) || input.items.length === 0) {
      return { success: false, error: "POS_SALE_EMPTY_ITEMS" }
    }

    const paymentMethod: PosPaymentMethod = input.paymentMethod ?? "cash"
    const customerProfileId = input.customerProfileId?.trim() || null
    const discountAmount = Math.max(0, Math.round(input.discountAmount ?? 0))
    const paidAmount = Math.max(0, Math.round(input.paidAmount ?? 0))

    if (
      (paymentMethod === "credit" || paymentMethod === "mixed") &&
      !customerProfileId
    ) {
      return { success: false, error: "POS_CUSTOMER_REQUIRED_FOR_CREDIT" }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      if (authError) logPosError("submitPosOrder:auth", authError)
      return { success: false, error: "UNAUTHORIZED" }
    }

    const productIds = Array.from(
      new Set(input.items.map((item) => item.productId).filter(Boolean))
    )
    const variantIds = Array.from(
      new Set(
        input.items
          .map((item) => item.variantId)
          .filter((id): id is string => Boolean(id))
      )
    )

    const [
      { data: products, error: prodError },
      { data: variants, error: varError },
    ] = await Promise.all([
      productIds.length > 0
        ? supabase
            .from("products")
            .select("id, price, pricing_currency")
            .in("id", productIds)
        : Promise.resolve({ data: [], error: null }),
      variantIds.length > 0
        ? supabase
            .from("product_variants")
            .select("id, product_id, price, pricing_currency")
            .in("id", variantIds)
        : Promise.resolve({ data: [], error: null }),
    ])

    if (prodError || varError) {
      logPosError("submitPosOrder:catalogQuery", prodError ?? varError, {
        productIds,
        variantIds,
      })
      return { success: false, error: mapSaleError(prodError ?? varError) }
    }

    const productMap = new Map((products ?? []).map((p) => [p.id, p]))
    const variantMap = new Map((variants ?? []).map((v) => [v.id, v]))

    const hasUsdItem = input.items.some((item) => {
      const v = item.variantId ? variantMap.get(item.variantId) : null
      const p = productMap.get(item.productId)
      const currency = v?.pricing_currency ?? p?.pricing_currency ?? "SYP"
      return currency === "USD"
    })

    const usdRate = await getLatestUsdRate(supabase)
    if (hasUsdItem && usdRate === null) {
      return { success: false, error: "POS_EXCHANGE_RATE_UNAVAILABLE" }
    }

    const rpcItems = input.items.map((item) => {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new Error("POS_INVALID_ITEM_QUANTITY")
      }
      const p = productMap.get(item.productId)
      if (!p) {
        throw new Error("PRODUCT_NOT_FOUND")
      }
      const v = item.variantId ? variantMap.get(item.variantId) : null
      if (item.variantId && !v) {
        throw new Error("POS_VARIANT_NOT_FOUND")
      }

      const sourceCurrency = v?.pricing_currency ?? p.pricing_currency ?? "SYP"
      const sourceUnitPrice = Number(v?.price ?? p.price ?? 0)
      const unitPriceSyp =
        sourceCurrency === "USD"
          ? Math.round(sourceUnitPrice * (usdRate ?? 1))
          : Math.round(sourceUnitPrice)

      return {
        product_id: item.productId,
        variant_id: item.variantId,
        quantity: item.quantity,
        unit_price: unitPriceSyp,
        source_currency: sourceCurrency,
        source_unit_price: sourceUnitPrice,
      }
    })

    const saleNumber = generateDocNumber("POS")
    const { data, error } = await supabase.rpc("pos_create_sale", {
      p_sale_number: saleNumber,
      p_cashier_user_id: user.id,
      p_customer_profile_id: customerProfileId ?? undefined,
      p_payment_method: paymentMethod,
      p_paid_amount: paidAmount,
      p_discount_amount: discountAmount,
      p_exchange_rate_used: usdRate ?? 0,
      p_notes: toRpcOptionalText(input.notes),
      p_items: rpcItems,
    })
    if (error) {
      logPosError("submitPosOrder:rpc", error, {
        saleNumber,
        cashierUserId: user.id,
        customerProfileId,
        paymentMethod,
        paidAmount,
        discountAmount,
        itemsCount: rpcItems.length,
      })
      return { success: false, error: mapSaleError(error) }
    }

    const row = Array.isArray(data) ? data[0] : data
    if (!row) {
      logPosError("submitPosOrder:emptyRpcRow", new Error("Empty RPC result"), {
        saleNumber,
      })
      return { success: false, error: "POS_RPC_FAILED" }
    }

    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    return {
      success: true,
      data: {
        saleId: row.sale_id as string,
        saleNumber: row.sale_number as string,
        totalAmount: Number(row.total_amount ?? 0),
        creditAmount: Number(row.credit_amount ?? 0),
        status: row.status as PosSaleStatus,
      },
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : ""
    logPosError("submitPosOrder:catch", err, {
      paymentMethod: input.paymentMethod,
      customerProfileId: input.customerProfileId ?? null,
    })
    if (
      message === "POS_INVALID_ITEM_QUANTITY" ||
      message === "PRODUCT_NOT_FOUND" ||
      message === "POS_VARIANT_NOT_FOUND"
    ) {
      return { success: false, error: message }
    }
    return { success: false, error: mapSaleError(err) }
  }
}

export async function recordPosCreditPayment(
  input: RecordCreditPaymentInput
): Promise<RecordCreditPaymentResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    const amount = Math.round(input.amount)
    if (
      !input.profileId?.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !ALLOWED_CREDIT_PAYMENT_METHODS.has(input.paymentMethod)
    ) {
      return { success: false, error: "POS_INVALID_PAYMENT_AMOUNT" }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      if (authError) logPosError("recordPosCreditPayment:auth", authError)
      return { success: false, error: "UNAUTHORIZED" }
    }

    const { data, error } = await supabase.rpc("pos_record_credit_payment", {
      p_profile_id: input.profileId.trim(),
      p_amount: amount,
      p_payment_method: input.paymentMethod,
      p_reference_note: toRpcOptionalText(input.referenceNote),
      p_created_by: user.id,
    })

    if (error) {
      logPosError("recordPosCreditPayment:rpc", error, {
        profileId: input.profileId.trim(),
        amount,
        paymentMethod: input.paymentMethod,
        createdBy: user.id,
      })
      return { success: false, error: mapPaymentError(error) }
    }

    const row = Array.isArray(data) ? data[0] : data
    revalidatePath("/", "layout")

    return {
      success: true,
      data: {
        ledgerId: row?.ledger_id as string | undefined,
        remainingBalance: Number(row?.remaining_balance ?? 0),
      },
    }
  } catch (err) {
    logPosError("recordPosCreditPayment:catch", err, {
      profileId: input.profileId,
      amount: input.amount,
    })
    return { success: false, error: mapPaymentError(err) }
  }
}

export async function createPosPartialReturn(
  input: CreatePartialReturnInput
): Promise<CreatePartialReturnResult> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
    if (denied) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    if (
      !input.saleId?.trim() ||
      !Array.isArray(input.items) ||
      input.items.length === 0
    ) {
      return { success: false, error: "POS_RETURN_EMPTY_ITEMS" }
    }

    for (const item of input.items) {
      if (
        !item.saleItemId?.trim() ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        return { success: false, error: "POS_INVALID_RETURN_QUANTITY" }
      }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      if (authError) logPosError("createPosPartialReturn:auth", authError)
      return { success: false, error: "UNAUTHORIZED" }
    }

    const returnNumber = generateDocNumber("RET")
    const rpcItems = input.items.map((item) => ({
      sale_item_id: item.saleItemId.trim(),
      quantity: item.quantity,
    }))

    const { data, error } = await supabase.rpc("pos_create_partial_return", {
      p_return_number: returnNumber,
      p_sale_id: input.saleId.trim(),
      p_processed_by: user.id,
      p_reason: toRpcOptionalText(input.reason),
      p_items: rpcItems,
    })

    if (error) {
      logPosError("createPosPartialReturn:rpc", error, {
        returnNumber,
        saleId: input.saleId.trim(),
        processedBy: user.id,
        itemsCount: rpcItems.length,
      })
      return { success: false, error: mapReturnError(error) }
    }

    const row = Array.isArray(data) ? data[0] : data
    revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
    revalidatePath("/", "layout")

    return {
      success: true,
      data: {
        returnId: row?.return_id as string | undefined,
        refundAmount: Number(row?.refund_amount ?? 0),
        creditReductionAmount: Number(row?.credit_reduction_amount ?? 0),
        cashRefundAmount: Number(row?.cash_refund_amount ?? 0),
      },
    }
  } catch (err) {
    logPosError("createPosPartialReturn:catch", err, {
      saleId: input.saleId,
    })
    return { success: false, error: mapReturnError(err) }
  }
}