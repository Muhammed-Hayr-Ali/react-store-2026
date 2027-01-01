"use client"

import { useState, useSyncExternalStore } from "react"
import { useFormatter, useTranslations } from "next-intl"

import type { SubmitPosOrderInput } from "@/lib/actions/pos/sales-types"
import { useCurrency } from "@/lib/context/currency-context"

import {
  submitOrder,
  type CartEntry,
  type CartLine,
  type Currency,
  type SubmitPosOrderResult,
} from "./logic"
import {
  playApplePaySuccessSound,
  playPosErrorSound,
  preparePosAudio,
} from "./pos-sounds"

/* ───── Pricing ───── */

/**
 * The only place prices are converted. Follows the store's own logic in
 * `useCurrency`: every price is shown and summed in SYP.
 */

export interface Priced {
  price: number
  compareAtPrice: number | null
  currency: Currency
}

export interface ResolvedPrice {
  /** SYP amount, or `null` when it cannot be converted (e.g. no rate). */
  price: number | null
  compareAt: number | null
  discount: number | null
}

export type ResolvePrice = (source: Priced) => ResolvedPrice

export function usePricing(): ResolvePrice {
  const { toSypPrice, getDiscount } = useCurrency()

  return (source) => {
    const price = toSypPrice({
      price: source.price,
      pricingCurrency: source.currency,
    })
    const compareAt = toSypPrice({
      price: source.compareAtPrice,
      pricingCurrency: source.currency,
    })
    const discount = getDiscount({
      price: source.price,
      compareAtPrice: source.compareAtPrice,
      returnType: "percent",
    })
    const valid = Number.isFinite(price)
    const hasDiscount =
      valid &&
      discount !== null &&
      discount > 0 &&
      Number.isFinite(compareAt) &&
      compareAt > price

    return {
      price: valid ? price : null,
      compareAt: hasDiscount ? compareAt : null,
      discount: hasDiscount ? discount : null,
    }
  }
}

/* ───── Money formatting ───── */

/** Formats a SYP amount; `null` (unconvertible) renders as a dash. */
export function useMoney() {
  const format = useFormatter()
  const t = useTranslations("POS")

  return (value: number | null): string =>
    value === null
      ? "—"
      : t("MONEY", {
          amount: format.number(value, { maximumFractionDigits: 2 }),
        })
}

/* ───── Cart store ───── */

/** Active and held orders, persisted in localStorage so a refresh loses nothing. */

export interface HeldOrder {
  id: string
  createdAt: number
  entries: CartEntry[]
}

interface CartState {
  entries: CartEntry[]
  held: HeldOrder[]
}

const STORAGE_KEY = "pos:cart:v1"
const EMPTY: CartState = { entries: [], held: [] }

let cache: CartState | null = null
const listeners = new Set<() => void>()

const isEntry = (value: unknown): value is CartEntry => {
  if (typeof value !== "object" || value === null) return false
  const v = value as Partial<CartEntry>
  return (
    typeof v.productId === "string" &&
    (v.variantId === null || typeof v.variantId === "string") &&
    Number.isInteger(v.quantity) &&
    (v.quantity ?? 0) > 0
  )
}

function read(): CartState {
  try {
    const raw: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "null"
    )
    if (typeof raw !== "object" || raw === null) return EMPTY
    const { entries, held } = raw as Partial<CartState>
    return {
      entries: Array.isArray(entries) ? entries.filter(isEntry) : [],
      held: Array.isArray(held)
        ? held.filter(
            (o) =>
              typeof o?.id === "string" &&
              Array.isArray(o.entries) &&
              o.entries.every(isEntry)
          )
        : [],
    }
  } catch {
    return EMPTY
  }
}

const getSnapshot = (): CartState => (cache ??= read())
const getServerSnapshot = (): CartState => EMPTY

function update(recipe: (state: CartState) => CartState): void {
  cache = recipe(getSnapshot())
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))
  } catch {
    // Storage may be blocked or full; the in-memory cart keeps working.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return
    cache = read()
    listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

const same = (a: CartEntry, productId: string, variantId: string | null) =>
  a.productId === productId && a.variantId === variantId

const newHeldOrder = (entries: CartEntry[]): HeldOrder => ({
  // `crypto.randomUUID` is unavailable on plain-HTTP LAN addresses.
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  createdAt: Date.now(),
  entries,
})

export const cartActions = {
  setQuantity(productId: string, variantId: string | null, quantity: number) {
    update((state) => {
      const exists = state.entries.some((e) => same(e, productId, variantId))
      const next = { productId, variantId, quantity }
      const entries =
        quantity <= 0
          ? state.entries.filter((e) => !same(e, productId, variantId))
          : exists
            ? state.entries.map((e) =>
                same(e, productId, variantId) ? next : e
              )
            : [...state.entries, next]
      return { ...state, entries }
    })
  },
  increment(
    productId: string,
    variantId: string | null,
    limit: number | null
  ): { added: boolean; quantity: number } {
    let added = false
    let nextQuantity = 0
    update((state) => {
      const current =
        state.entries.find((e) => same(e, productId, variantId))?.quantity ?? 0
      if (limit !== null && current >= limit) {
        nextQuantity = current
        return state
      }
      added = true
      nextQuantity = current + 1
      const exists = state.entries.some((e) => same(e, productId, variantId))
      const next = { productId, variantId, quantity: nextQuantity }
      const entries = exists
        ? state.entries.map((e) => (same(e, productId, variantId) ? next : e))
        : [...state.entries, next]
      return { ...state, entries }
    })
    return { added, quantity: nextQuantity }
  },
  clear() {
    update((state) => ({ ...state, entries: [] }))
  },
  /** The stored entries, to be passed to `completeOrder` after checkout. */
  snapshot(): CartEntry[] {
    return getSnapshot().entries
  },
  /** Removes what was sold and keeps anything added while it was submitting. */
  completeOrder(sold: CartEntry[]) {
    update((state) => ({
      ...state,
      entries: state.entries.flatMap((entry) => {
        const done = sold.find((s) => same(s, entry.productId, entry.variantId))
        const quantity = entry.quantity - (done?.quantity ?? 0)
        return quantity > 0 ? [{ ...entry, quantity }] : []
      }),
    }))
  },
  hold() {
    update((state) =>
      state.entries.length === 0
        ? state
        : { entries: [], held: [...state.held, newHeldOrder(state.entries)] }
    )
  },
  /** Restores a held order; a non-empty active order is held in its place. */
  resume(id: string) {
    update((state) => {
      const order = state.held.find((o) => o.id === id)
      if (!order) return state
      const rest = state.held.filter((o) => o.id !== id)
      return {
        entries: order.entries,
        held:
          state.entries.length > 0
            ? [...rest, newHeldOrder(state.entries)]
            : rest,
      }
    })
  },
  discard(id: string) {
    update((state) => ({
      ...state,
      held: state.held.filter((o) => o.id !== id),
    }))
  },
}

export function useCartStore(): CartState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/* ───── Checkout ───── */

export type CheckoutOptions = Omit<SubmitPosOrderInput, "items">

/** Shared by both layouts. */
export function useCheckout(lines: CartLine[]) {
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)

  const resetFailed = () => {
    setFailed(false)
    setLastError(null)
  }

  const checkout = async (
    options?: CheckoutOptions
  ): Promise<SubmitPosOrderResult | null> => {
    if (lines.length === 0 || submitting) return null

    // Unlock audio before any await, while still inside the user's tap.
    void preparePosAudio()
    setSubmitting(true)
    setFailed(false)
    setLastError(null)
    const sold = cartActions.snapshot()

    try {
      const entries: CartEntry[] = lines.map(
        ({ productId, variantId, quantity }) => ({
          productId,
          variantId,
          quantity,
        })
      )

      const result = await submitOrder(entries, options)
      if (result.success) {
        cartActions.completeOrder(sold)
        playApplePaySuccessSound()
        return result
      }

      setFailed(true)
      setLastError(result.error)
      playPosErrorSound()
      return result
    } catch {
      setFailed(true)
      setLastError("UNEXPECTED_ERROR")
      playPosErrorSound()
      return null
    } finally {
      setSubmitting(false)
    }
  }

  return { submitting, failed, lastError, checkout, resetFailed }
}

/* ───── Layout ───── */

const DESKTOP = "(min-width: 1024px)"

function subscribeDesktop(listener: () => void): () => void {
  const query = window.matchMedia(DESKTOP)
  query.addEventListener("change", listener)
  return () => query.removeEventListener("change", listener)
}

/**
 * `null` until the screen size is known. Only one layout is mounted, so there is
 * never a second camera or search box.
 */
export function useIsDesktop(): boolean | null {
  return useSyncExternalStore<boolean | null>(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => null
  )
}