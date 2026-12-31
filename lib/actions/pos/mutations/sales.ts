"use server"

import { revalidatePath, revalidateTag } from "next/cache"
import type { PoolClient } from "pg"

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import { hasPermission } from "@/lib/actions/role/permission-checker"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import { CACHE_TAG } from "@/lib/config/app_config"
import { withTransaction } from "@/lib/database/pg"
import { createServerClient } from "@/lib/database/supabase/server"
import { toSyp } from "@/lib/pricing/to-syp"
import type {
  CreatePartialReturnInput,
  CreatePartialReturnResult,
  PosPaymentMethod,
  PosSaleStatus,
  RecordCreditPaymentInput,
  RecordCreditPaymentResult,
  SubmitPosOrderInput,
  SubmitPosOrderResult,
} from "../sales-types"

/* ───── Helpers ───── */

const FALLBACK_DEFAULT_DEBT_LIMIT = 1000

class PosError extends Error {
  constructor(readonly key: ActionErrorKey) {
    super(key)
  }
}

function fail(context: string, error: unknown) {
  if (error instanceof PosError) {
    return { success: false as const, error: error.key }
  }
  console.error(`[POS][${context}]`, error)
  const code = (error as { code?: string } | null)?.code
  const key: ActionErrorKey =
    code === "22P02" ? "VALIDATION_ERROR" : "DATABASE_ERROR"
  return { success: false as const, error: key }
}

async function getUserId(): Promise<string> {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new PosError("UNAUTHORIZED")
  return user.id
}

async function getDefaultDebtLimit(): Promise<number> {
  try {
    const settings = await getSettings()
    const raw =
      settings.defaultMaxDebtLimit ?? settings["credit.default_max_debt_limit"]
    const parsed = typeof raw === "number" ? raw : Number(raw)
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed
    }
  } catch {
    // fallback
  }
  return FALLBACK_DEFAULT_DEBT_LIMIT
}

function docNumber(prefix: string): string {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14)
  const rand = crypto.randomUUID().slice(0, 6).toUpperCase()
  return `${prefix}-${stamp}-${rand}`
}

/** يقفل سطر الزبون حتى نهاية المعاملة، فلا يتجاوز كاشيران الحد معاً. */
async function lockCustomer(db: PoolClient, profileId: string) {
  const { rowCount } = await db.query(
    "select id from profiles where id = $1 for update",
    [profileId]
  )
  if (!rowCount) throw new PosError("POS_CUSTOMER_NOT_FOUND")
}

async function getBalance(db: PoolClient, profileId: string): Promise<number> {
  const { rows } = await db.query(
    `select coalesce(sum(case when direction = 'debit' then amount else -amount end), 0) as balance
       from pos_credit_ledger where profile_id = $1`,
    [profileId]
  )
  return Number(rows[0].balance)
}

async function addLedgerEntry(
  db: PoolClient,
  entry: {
    profileId: string
    type: "sale_debit" | "payment_credit" | "return_credit"
    amount: number
    createdBy: string
    saleId?: string
    returnId?: string
    paymentMethod?: string
    note?: string | null
  }
): Promise<string> {
  const { rows } = await db.query(
    `insert into pos_credit_ledger
       (profile_id, entry_type, direction, amount, sale_id, return_id, payment_method, reference_note, created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [
      entry.profileId,
      entry.type,
      entry.type === "sale_debit" ? "debit" : "credit",
      entry.amount,
      entry.saleId ?? null,
      entry.returnId ?? null,
      entry.paymentMethod ?? null,
      entry.note ?? null,
      entry.createdBy,
    ]
  )
  return rows[0].id
}

function refreshCatalog() {
  revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
  revalidatePath("/", "layout")
}

/* ───── Sale ───── */

export async function submitPosOrder(
  input: SubmitPosOrderInput
): Promise<SubmitPosOrderResult> {
  try {
    const canSell = await hasPermission([
      PERMISSIONS.CREATE_POS_SALE,
      PERMISSIONS.MANAGE_POS,
    ])
    if (!canSell) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const method: PosPaymentMethod = input.paymentMethod ?? "cash"
    if (!["cash", "credit", "mixed"].includes(method)) {
      throw new PosError("POS_INVALID_PAYMENT_METHOD")
    }
    const customerId =
      method === "cash" ? null : input.customerProfileId?.trim() || null
    if (method !== "cash" && !customerId) {
      throw new PosError("POS_CUSTOMER_REQUIRED_FOR_CREDIT")
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new PosError("POS_SALE_EMPTY_ITEMS")
    }

    // دمج السطور المكررة
    const merged = new Map<
      string,
      { productId: string; variantId: string | null; quantity: number }
    >()
    for (const item of input.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new PosError("POS_INVALID_ITEM_QUANTITY")
      }
      const key = `${item.productId}:${item.variantId ?? ""}`
      const quantity = (merged.get(key)?.quantity ?? 0) + item.quantity
      merged.set(key, { ...item, quantity })
    }
    // ترتيب ثابت للأقفال يمنع التعارض المتبادل
    const items = [...merged.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, item]) => item)

    const [userId, defaultDebtLimit] = await Promise.all([
      getUserId(),
      customerId ? getDefaultDebtLimit() : Promise.resolve(FALLBACK_DEFAULT_DEBT_LIMIT),
    ])

    const data = await withTransaction(async (db) => {
      const rateResult = await db.query(
        `select store_rate from exchange_rates
          where currency_code = 'USD' and city = 'damascus'
          order by fetched_at desc limit 1`
      )
      const rate = Number(rateResult.rows[0]?.store_rate ?? 0)

      const lines = []
      for (const item of items) {
        const { rows: found } = await db.query(
          `select name, sku, barcode, price, pricing_currency, unit_cost,
                  stock_quantity, track_inventory, is_active
             from products where id = $1 for update`,
          [item.productId]
        )
        const product = found[0]
        if (!product) throw new PosError("PRODUCT_NOT_FOUND")

        let variant = null
        if (item.variantId) {
          const { rows } = await db.query(
            `select name, sku, barcode, price, pricing_currency, unit_cost,
                    stock_quantity, track_inventory, is_active
               from product_variants where id = $1 and product_id = $2 for update`,
            [item.variantId, item.productId]
          )
          variant = rows[0]
          if (!variant) throw new PosError("POS_VARIANT_NOT_FOUND")
          if (!variant.is_active) throw new PosError("VARIANT_UNAVAILABLE")
        } else {
          const { rowCount } = await db.query(
            "select 1 from product_variants where product_id = $1 limit 1",
            [item.productId]
          )
          if (rowCount) throw new PosError("POS_VARIANT_NOT_FOUND")
        }

        const source = variant ?? product
        if (source.track_inventory) {
          if (source.stock_quantity < item.quantity) {
            throw new PosError("POS_INSUFFICIENT_STOCK")
          }
          await db.query(
            `update ${variant ? "product_variants" : "products"}
                set stock_quantity = stock_quantity - $2 where id = $1`,
            [variant ? item.variantId : item.productId, item.quantity]
          )
        }

        const currency: string = source.pricing_currency
        const sourcePrice = Number(source.price)
        if (currency === "USD" && !(rate > 0)) {
          throw new PosError("POS_EXCHANGE_RATE_UNAVAILABLE")
        }
        const unitPrice = Math.round(toSyp(sourcePrice, currency, rate))
        const cost = Number(source.unit_cost ?? 0)
        // التكلفة لا تُقرَّب للأعلى إلى 5 حتى لا يتشوه الربح
        const unitCost = Math.round(
          currency === "USD" ? (cost * rate) / 100 : cost
        )

        lines.push({
          ...item,
          product,
          variant,
          currency,
          sourcePrice,
          unitPrice,
          unitCost,
          lineTotal: unitPrice * item.quantity,
        })
      }

      const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0)
      const discount = Math.min(
        subtotal,
        Math.max(0, Math.round(input.discountAmount ?? 0))
      )
      const total = subtotal - discount
      if (total <= 0) throw new PosError("POS_VALIDATION_ERROR")

      // ما دفعه الزبون الآن
      const tendered =
        method === "cash"
          ? total
          : method === "credit"
            ? 0
            : Math.max(0, Math.round(input.paidAmount ?? 0))
      const paid = Math.min(tendered, total) // يخص هذه الفاتورة
      const credit = total - paid // يسجل ديناً
      const excess = tendered - paid // يخصم من الدين السابق

      if (customerId) {
        await lockCustomer(db, customerId)
        if (credit > 0) {
          const { rows } = await db.query(
            `select credit_limit, is_credit_blocked
               from pos_customer_credit_profiles where profile_id = $1 for update`,
            [customerId]
          )
          const profile = rows[0]
          if (profile?.is_credit_blocked) {
            throw new PosError("POS_CUSTOMER_CREDIT_BLOCKED")
          }

          const hasCustomLimit =
            profile?.credit_limit !== null &&
            profile?.credit_limit !== undefined
          const parsedCustomLimit = hasCustomLimit
            ? Number(profile.credit_limit)
            : NaN
          const limit =
            hasCustomLimit && Number.isFinite(parsedCustomLimit)
              ? Math.max(0, parsedCustomLimit)
              : defaultDebtLimit

          // القيمة 0 تعني منع الاقتراض نهائياً
          if (limit <= 0) {
            throw new PosError("POS_CREDIT_LIMIT_EXCEEDED")
          }

          const currentBalance = await getBalance(db, customerId)
          if (Math.max(0, currentBalance) + credit > limit) {
            throw new PosError("POS_CREDIT_LIMIT_EXCEEDED")
          }
        }
      }

      const status: PosSaleStatus =
        credit === 0 ? "paid" : paid === 0 ? "credit" : "partial"
      const saleNumber = docNumber("POS")

      const { rows: saleRows } = await db.query(
        `insert into pos_sales
           (sale_number, customer_profile_id, cashier_user_id, payment_method, status,
            subtotal_amount, discount_amount, total_amount, paid_amount, credit_amount,
            exchange_rate_used, has_draft_items, notes)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
        [
          saleNumber,
          customerId,
          userId,
          method,
          status,
          subtotal,
          discount,
          total,
          paid,
          credit,
          rate > 0 ? rate : null,
          lines.some((l) => !l.product.is_active),
          input.notes?.trim() || null,
        ]
      )
      const saleId: string = saleRows[0].id

      for (const l of lines) {
        await db.query(
          `insert into pos_sale_items
             (sale_id, product_id, variant_id, product_name, variant_name, sku, barcode,
              source_currency, source_unit_price, exchange_rate_used, quantity,
              unit_price, unit_cost, line_total, was_inactive_at_sale)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            saleId,
            l.productId,
            l.variantId,
            l.product.name,
            l.variant?.name ?? null,
            (l.variant ?? l.product).sku,
            (l.variant ?? l.product).barcode,
            l.currency,
            l.sourcePrice,
            l.currency === "USD" ? rate : null,
            l.quantity,
            l.unitPrice,
            l.unitCost,
            l.lineTotal,
            !l.product.is_active,
          ]
        )
      }

      if (customerId && credit > 0) {
        await addLedgerEntry(db, {
          profileId: customerId,
          type: "sale_debit",
          amount: credit,
          saleId,
          createdBy: userId,
          paymentMethod: method,
        })
      }
      if (customerId && excess > 0) {
        await addLedgerEntry(db, {
          profileId: customerId,
          type: "payment_credit",
          amount: excess,
          saleId,
          createdBy: userId,
          paymentMethod: "cash",
          note: saleNumber,
        })
      }

      return {
        saleId,
        saleNumber,
        totalAmount: total,
        creditAmount: credit,
        status,
      }
    })

    refreshCatalog()
    return { success: true, data }
  } catch (error) {
    return fail("submitPosOrder", error)
  }
}

/* ───── Debt payment ───── */

export async function recordPosCreditPayment(
  input: RecordCreditPaymentInput
): Promise<RecordCreditPaymentResult> {
  try {
    const canRecord = await hasPermission([
      PERMISSIONS.RECORD_POS_CREDIT_PAYMENT,
      PERMISSIONS.MANAGE_POS_CREDITS,
    ])
    if (!canRecord) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const amount = Math.round(input.amount)
    const methods = ["cash", "sham_cash", "card", "transfer", "other"]
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !methods.includes(input.paymentMethod)
    ) {
      throw new PosError("POS_INVALID_PAYMENT_AMOUNT")
    }

    const userId = await getUserId()
    const data = await withTransaction(async (db) => {
      await lockCustomer(db, input.profileId)
      const ledgerId = await addLedgerEntry(db, {
        profileId: input.profileId,
        type: "payment_credit",
        amount,
        createdBy: userId,
        paymentMethod: input.paymentMethod,
        note: input.referenceNote?.trim() || null,
      })
      return {
        ledgerId,
        remainingBalance: await getBalance(db, input.profileId),
      }
    })

    revalidatePath("/", "layout")
    return { success: true, data }
  } catch (error) {
    return fail("recordPosCreditPayment", error)
  }
}

/* ───── Partial return ───── */

export async function createPosPartialReturn(
  input: CreatePartialReturnInput
): Promise<CreatePartialReturnResult> {
  try {
    const canRefund = await hasPermission([
      PERMISSIONS.REFUND_POS_SALE,
      PERMISSIONS.MANAGE_POS,
    ])
    if (!canRefund) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new PosError("POS_RETURN_EMPTY_ITEMS")
    }
    const wanted = new Map<string, number>()
    for (const item of input.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new PosError("POS_INVALID_RETURN_QUANTITY")
      }
      wanted.set(
        item.saleItemId,
        (wanted.get(item.saleItemId) ?? 0) + item.quantity
      )
    }

    const userId = await getUserId()
    const data = await withTransaction(async (db) => {
      const { rows: sales } = await db.query(
        `select customer_profile_id, status, subtotal_amount, total_amount,
                credit_amount, refunded_amount
           from pos_sales where id = $1 for update`,
        [input.saleId]
      )
      const sale = sales[0]
      if (!sale || sale.status === "voided") {
        throw new PosError("POS_SALE_NOT_FOUND")
      }
      // توزيع خصم الفاتورة على البنود
      const ratio = Number(sale.total_amount) / Number(sale.subtotal_amount)

      const returned = []
      let refund = 0
      for (const [saleItemId, quantity] of [...wanted].sort()) {
        const { rows } = await db.query(
          `select product_id, variant_id, quantity, returned_quantity, unit_price
             from pos_sale_items where id = $1 and sale_id = $2 for update`,
          [saleItemId, input.saleId]
        )
        const item = rows[0]
        if (!item) throw new PosError("POS_SALE_ITEM_NOT_FOUND")
        const before = item.returned_quantity
        if (before + quantity > item.quantity) {
          throw new PosError("POS_RETURN_EXCEEDS_SOLD_QUANTITY")
        }
        const unitPrice = Number(item.unit_price)
        const value = (q: number) => Math.round(unitPrice * q * ratio)
        const lineRefund = value(before + quantity) - value(before)
        refund += lineRefund
        returned.push({ saleItemId, quantity, unitPrice, lineRefund, item })
      }
      refund = Math.min(
        refund,
        Number(sale.total_amount) - Number(sale.refunded_amount)
      )

      // يُنقص الدين أولاً، والباقي يُرد نقداً
      let creditReduction = 0
      const customerId: string | null = sale.customer_profile_id
      if (customerId) {
        await lockCustomer(db, customerId)
        const { rows } = await db.query(
          `select coalesce(sum(credit_reduction_amount), 0) as used
             from pos_sale_returns where sale_id = $1`,
          [input.saleId]
        )
        creditReduction = Math.max(
          0,
          Math.min(
            refund,
            Number(sale.credit_amount) - Number(rows[0].used),
            await getBalance(db, customerId)
          )
        )
      }
      const cashRefund = refund - creditReduction

      const { rows: created } = await db.query(
        `insert into pos_sale_returns
           (return_number, sale_id, customer_profile_id, processed_by,
            refund_amount, credit_reduction_amount, cash_refund_amount, reason)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [
          docNumber("RET"),
          input.saleId,
          customerId,
          userId,
          refund,
          creditReduction,
          cashRefund,
          input.reason?.trim() || null,
        ]
      )
      const returnId: string = created[0].id

      for (const r of returned) {
        await db.query(
          `insert into pos_sale_return_items
             (return_id, sale_item_id, quantity, unit_price, line_refund)
           values ($1,$2,$3,$4,$5)`,
          [returnId, r.saleItemId, r.quantity, r.unitPrice, r.lineRefund]
        )
        await db.query(
          `update pos_sale_items set returned_quantity = returned_quantity + $2
            where id = $1`,
          [r.saleItemId, r.quantity]
        )
        // إعادة المخزون
        const table = r.item.variant_id ? "product_variants" : "products"
        const id = r.item.variant_id ?? r.item.product_id
        if (id) {
          await db.query(
            `update ${table} set stock_quantity = stock_quantity + $2
              where id = $1 and track_inventory`,
            [id, r.quantity]
          )
        }
      }

      if (customerId && creditReduction > 0) {
        await addLedgerEntry(db, {
          profileId: customerId,
          type: "return_credit",
          amount: creditReduction,
          saleId: input.saleId,
          returnId,
          createdBy: userId,
        })
      }

      await db.query(
        `update pos_sales set
           refunded_amount = refunded_amount + $2,
           status = case when exists (
             select 1 from pos_sale_items where sale_id = $1 and returned_quantity < quantity
           ) then 'partially_refunded' else 'refunded' end,
           updated_at = now()
         where id = $1`,
        [input.saleId, refund]
      )

      return {
        returnId,
        refundAmount: refund,
        creditReductionAmount: creditReduction,
        cashRefundAmount: cashRefund,
      }
    })

    refreshCatalog()
    return { success: true, data }
  } catch (error) {
    return fail("createPosPartialReturn", error)
  }
}