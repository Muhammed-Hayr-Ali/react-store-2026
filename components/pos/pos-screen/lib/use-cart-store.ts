"use client"

/** Active and held orders, persisted in localStorage so a refresh loses nothing. */
import { useSyncExternalStore } from "react"

import type { CartEntry } from "./types"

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
  clear() {
    update((state) => ({ ...state, entries: [] }))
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
