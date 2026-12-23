"use client"

/**
 * @file lib/context/cart-context.tsx
 * @description Cart context with true optimistic updates, rollback on failure, and strict typing.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  addToCart,
  updateCartItem,
  removeCartItem,
  getCart,
  type AddToCartInput,
  type CartDisplayItem,
  type CartQueryResult,
} from "@/lib/actions/cart"
import type { ApiResult } from "../actions/types/utils"

export type ActiveCartData = CartQueryResult

interface CartContextType {
  cart: ActiveCartData | null
  addItem: (input: AddToCartInput) => Promise<ApiResult<boolean>>
  updateItemQuantity: (
    itemId: string,
    quantity: number
  ) => Promise<ApiResult<boolean>>
  removeItem: (itemId: string) => Promise<ApiResult<boolean>>
  refreshCart: () => Promise<void>
  isPending: boolean
  totalItemsCount: number
}

type CartErrorKey = "ADD_ERROR" | "UPDATE_ERROR" | "REMOVE_ERROR"

const CartContext = React.createContext<CartContextType | undefined>(undefined)

const REFRESH_DEBOUNCE_MS = 180

function recalculateTotals(items: CartDisplayItem[]) {
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.line_total, 0)
  return { totalQuantity, subtotal }
}

export function CartProvider({
  initialCart,
  children,
}: {
  initialCart: ActiveCartData | null
  children: React.ReactNode
}) {
  const router = useRouter()
  const t = useTranslations("Cart")
  const [cart, setCart] = React.useState<ActiveCartData | null>(initialCart)
  const [isPending, startTransition] = React.useTransition()

  const [prevInitialCart, setPrevInitialCart] =
    React.useState<ActiveCartData | null>(initialCart)
  if (prevInitialCart !== initialCart) {
    setPrevInitialCart(initialCart)
    setCart(initialCart)
  }

  const refreshIdRef = React.useRef(0)
  const inFlightRefreshRef = React.useRef<Promise<void> | null>(null)
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  )

  const executeRefresh = React.useCallback(async () => {
    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current
    }

    const refreshId = ++refreshIdRef.current
    const promise = (async () => {
      try {
        const result = await getCart()
        if (result.success && refreshId === refreshIdRef.current) {
          setCart(result.data)
        }
      } catch (error) {
        console.error("[cart] refresh failed", error)
      } finally {
        inFlightRefreshRef.current = null
      }
    })()

    inFlightRefreshRef.current = promise
    return promise
  }, [])

  const refreshCart = React.useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    await executeRefresh()
  }, [executeRefresh])

  const scheduleBackgroundRefresh = React.useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null
      void executeRefresh()
    }, REFRESH_DEBOUNCE_MS)
  }, [executeRefresh])

  React.useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  const applyOptimisticAdd = React.useCallback((input: AddToCartInput) => {
    const qty = Math.max(1, input.quantity)
    setCart((prev: ActiveCartData | null) => {
      if (!prev) return prev
      const targetVariantId = input.variant_id ?? null
      const idx = prev.items.findIndex(
        (item: CartDisplayItem) =>
          item.product_id === input.product_id &&
          (item.variant_id ?? null) === targetVariantId
      )

      if (idx === -1) {
        return {
          ...prev,
          total_quantity: prev.total_quantity + qty,
        }
      }

      const nextItems: CartDisplayItem[] = prev.items.map(
        (item: CartDisplayItem, i: number) => {
          if (i !== idx) return item
          const nextQty = item.track_inventory
            ? Math.min(item.quantity + qty, Math.max(0, item.stock_quantity))
            : item.quantity + qty
          return {
            ...item,
            quantity: nextQty,
            line_total: item.price * nextQty,
          }
        }
      )

      const { totalQuantity, subtotal } = recalculateTotals(nextItems)

      return {
        ...prev,
        items: nextItems,
        total_quantity: totalQuantity,
        subtotal,
      }
    })
  }, [])

  const applyOptimisticUpdate = React.useCallback(
    (itemId: string, quantity: number) => {
      setCart((prev: ActiveCartData | null) => {
        if (!prev) return prev
        const nextItems: CartDisplayItem[] =
          quantity <= 0
            ? prev.items.filter((item: CartDisplayItem) => item.id !== itemId)
            : prev.items.map((item: CartDisplayItem) => {
                if (item.id !== itemId) return item
                const clampedQty = item.track_inventory
                  ? Math.min(quantity, Math.max(0, item.stock_quantity))
                  : quantity
                return {
                  ...item,
                  quantity: clampedQty,
                  line_total: item.price * clampedQty,
                }
              })

        const { totalQuantity, subtotal } = recalculateTotals(nextItems)
        return {
          ...prev,
          items: nextItems,
          total_quantity: totalQuantity,
          subtotal,
        }
      })
    },
    []
  )

  const runCartAction = React.useCallback(
    (
      action: () => Promise<ApiResult<boolean>>,
      errorKey: CartErrorKey,
      options?: {
        successKey?: "ITEM_ADDED"
        refreshServer?: boolean
        optimisticUpdate?: () => void
      }
    ) =>
      new Promise<ApiResult<boolean>>((resolve) => {
        let snapshot: ActiveCartData | null = null
        setCart((prev) => {
          snapshot = prev
          return prev
        })

        // تطبيق التحديث المتفائل فوراً قبل انتظار السيرفر
        options?.optimisticUpdate?.()

        startTransition(async () => {
          let result: ApiResult<boolean>
          try {
            result = await action()
          } catch (error) {
            console.error("[cart]", error)
            result = { success: false, error: "UNEXPECTED_ERROR" }
          }

          if (result.success) {
            if (options?.successKey) toast.success(t(options.successKey))
            resolve(result)

            scheduleBackgroundRefresh()
            if (options?.refreshServer) {
              router.refresh()
            }
          } else {
            // التراجع التلقائي عند فشل الطلب
            if (snapshot !== null) {
              setCart(snapshot)
            }
            toast.error(
              t(
                result.error === "AUTH_REQUIRED"
                  ? "AUTH_REQUIRED_TITLE"
                  : errorKey
              )
            )
            resolve(result)
          }
        })
      }),
    [router, scheduleBackgroundRefresh, t]
  )

  const addItem = React.useCallback(
    (input: AddToCartInput) =>
      runCartAction(
        () => addToCart(input),
        "ADD_ERROR",
        {
          successKey: "ITEM_ADDED",
          refreshServer: false,
          optimisticUpdate: () => applyOptimisticAdd(input),
        }
      ),
    [applyOptimisticAdd, runCartAction]
  )

  const updateItemQuantity = React.useCallback(
    (itemId: string, quantity: number) =>
      runCartAction(
        () => updateCartItem({ item_id: itemId, quantity }),
        "UPDATE_ERROR",
        {
          refreshServer: false,
          optimisticUpdate: () => applyOptimisticUpdate(itemId, quantity),
        }
      ),
    [applyOptimisticUpdate, runCartAction]
  )

  const removeItem = React.useCallback(
    (itemId: string) =>
      runCartAction(() => removeCartItem({ item_id: itemId }), "REMOVE_ERROR", {
        refreshServer: false,
        optimisticUpdate: () => applyOptimisticUpdate(itemId, 0),
      }),
    [applyOptimisticUpdate, runCartAction]
  )

  const totalItemsCount = React.useMemo(
    () =>
      cart?.items?.reduce(
        (acc: number, item: CartDisplayItem) => acc + Number(item.quantity),
        0
      ) ?? 0,
    [cart]
  )

  const value = React.useMemo<CartContextType>(
    () => ({
      cart,
      addItem,
      updateItemQuantity,
      removeItem,
      refreshCart,
      isPending,
      totalItemsCount,
    }),
    [
      cart,
      addItem,
      updateItemQuantity,
      removeItem,
      refreshCart,
      isPending,
      totalItemsCount,
    ]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = React.useContext(CartContext)
  if (!context) {
    throw new Error("useCart must be used within a CartProvider")
  }
  return context
}