"use client"

/**
 * @file lib/context/wishlist-context.tsx
 * @description Wishlist context and provider with optimistic updates, strict typing (no any), and explicit result returns for UI handling.
 */

import * as React from "react"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import {
  addToWishlist,
  getWishlistProductIds,
  removeFromWishlist,
} from "@/lib/actions/wishlists"

/** نتيجة تبديل حالة منتج في المفضلة. */
export interface ToggleWishlistResult {
  /** هل نجحت العملية على الخادم؟ */
  success: boolean
  /** رمز الخطأ من قائمة ActionErrors عند الفشل. */
  error?: ActionErrorKey
}

interface WishlistContextType {
  /** معرفات المنتجات في المفضلة، وتشمل التغييرات التي لم يؤكدها الخادم بعد. */
  wishlistIds: string[]
  /** هل المنتج في المفضلة؟ مناسب لتلوين أيقونة القلب. */
  isInWishlist: (productId: string) => boolean
  /**
   * يضيف المنتج أو يزيله. تتغير الواجهة فوراً، ثم تتراجع إذا فشل الطلب.
   * الضغط المتكرر أثناء الإرسال لا يرسل طلباً جديداً، بل يعيد وعد الطلب الجاري.
   * لا يعرض إشعارات؛ اعرضها حسب النتيجة.
   */
  toggleWishlist: (productId: string) => Promise<ToggleWishlistResult>
  /** هل يوجد طلب جارٍ لهذا المنتج؟ مناسب لتعطيل زر المفضلة مؤقتاً. */
  isWishlistPending: (productId: string) => boolean
  /** يجلب المفضلة من الخادم ويزامنها. عند الفشل تبقى القائمة الحالية كما هي. */
  refreshWishlist: () => Promise<void>
}

const WishlistContext = React.createContext<WishlistContextType | undefined>(
  undefined
)

const updateMembership = (
  ids: string[],
  productId: string,
  included: boolean
): string[] => {
  const withoutProduct = ids.filter((id) => id !== productId)
  return included ? [...withoutProduct, productId] : withoutProduct
}

const areStringArraysEqual = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index])

function normalizeWishlistError(
  shouldAdd: boolean,
  error: unknown
): ActionErrorKey {
  const fallback: ActionErrorKey = shouldAdd
    ? "ADD_TO_WISHLIST_ERROR"
    : "REMOVE_FROM_WISHLIST_ERROR"

  if (typeof error !== "string" || !error) {
    return fallback
  }

  if (error === "AUTH_REQUIRED" || error === "UNAUTHORIZED") {
    return "AUTH_REQUIRED"
  }
  if (error === "ACCOUNT_BANNED") {
    return "ACCOUNT_BANNED"
  }
  if (
    error === "PRODUCT_NOT_FOUND" ||
    error === "INVALID_PRODUCT_ID" ||
    error === "WISHLIST_ITEM_ALREADY_EXISTS" ||
    error === "WISHLIST_ITEM_NOT_FOUND" ||
    error === "VALIDATION_ERROR"
  ) {
    return error
  }

  return fallback
}

/**
 * يوفر المفضلة لكل المكونات الفرعية.
 * تتم مزامنتها تلقائياً عند وصول `initialWishlistIds` جديدة من الخادم.
 */
export function WishlistProvider({
  initialWishlistIds,
  children,
}: {
  initialWishlistIds: string[]
  children: React.ReactNode
}) {
  const [savedIds, setSavedIds] = React.useState<string[]>(initialWishlistIds)
  const [optimistic, setOptimistic] = React.useState<Record<string, boolean>>(
    {}
  )
  const pendingRequests = React.useRef(
    new Map<
      string,
      { id: symbol; promise: Promise<ToggleWishlistResult> }
    >()
  )

  const [prevInitialIds, setPrevInitialIds] =
    React.useState<string[]>(initialWishlistIds)
  if (!areStringArraysEqual(prevInitialIds, initialWishlistIds)) {
    setPrevInitialIds(initialWishlistIds)
    setSavedIds(initialWishlistIds)
    setOptimistic({})
  }

  const wishlistIds = React.useMemo(
    () =>
      Object.entries(optimistic).reduce(
        (ids, [productId, included]) =>
          updateMembership(ids, productId, included),
        savedIds
      ),
    [savedIds, optimistic]
  )

  const idSet = React.useMemo(() => new Set(wishlistIds), [wishlistIds])

  const isInWishlist = React.useCallback(
    (productId: string) => idSet.has(productId),
    [idSet]
  )

  const isWishlistPending = React.useCallback(
    (productId: string) => productId in optimistic,
    [optimistic]
  )

  const refreshWishlist = React.useCallback(async () => {
    try {
      const result = await getWishlistProductIds()
      if (result.success && result.data) {
        setSavedIds(result.data)
        setOptimistic({})
      }
    } catch (error) {
      console.error("[wishlist] refresh failed", error)
    }
  }, [])

  const toggleWishlist = React.useCallback(
    (productId: string): Promise<ToggleWishlistResult> => {
      const inFlight = pendingRequests.current.get(productId)
      if (inFlight) return inFlight.promise

      const shouldAdd = !idSet.has(productId)
      const requestId = Symbol(productId)
      setOptimistic((prev) => ({ ...prev, [productId]: shouldAdd }))

      const promise = (async (): Promise<ToggleWishlistResult> => {
        try {
          const actionResult = shouldAdd
            ? await addToWishlist({ product_id: productId })
            : await removeFromWishlist({ product_id: productId })

          if (actionResult.success) {
            setSavedIds((ids) => updateMembership(ids, productId, shouldAdd))
            return { success: true }
          }

          return {
            success: false,
            error: normalizeWishlistError(shouldAdd, actionResult.error),
          }
        } catch (error) {
          console.error("[wishlist] toggle failed", error)
          return {
            success: false,
            error: normalizeWishlistError(shouldAdd, "UNEXPECTED_ERROR"),
          }
        } finally {
          setOptimistic((prev) => {
            if (!(productId in prev)) return prev
            const next = { ...prev }
            delete next[productId]
            return next
          })
          if (pendingRequests.current.get(productId)?.id === requestId) {
            pendingRequests.current.delete(productId)
          }
        }
      })()

      pendingRequests.current.set(productId, { id: requestId, promise })
      return promise
    },
    [idSet]
  )

  const value = React.useMemo<WishlistContextType>(
    () => ({
      wishlistIds,
      isInWishlist,
      toggleWishlist,
      isWishlistPending,
      refreshWishlist,
    }),
    [
      wishlistIds,
      isInWishlist,
      toggleWishlist,
      isWishlistPending,
      refreshWishlist,
    ]
  )

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  )
}

/** قائمة المفضلة وعملياتها. */
export function useWishlist() {
  const context = React.useContext(WishlistContext)
  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider")
  }
  return context
}