"use client"

/**
 * @file hooks/use-debounced-cart-quantity.ts
 * @description Shows quantity changes instantly and sends only the final value after the user stops clicking.
 */

import * as React from "react"

const DEFAULT_DELAY_MS = 1200

interface Options {
  /** دالة التحديث من `useCart`. */
  updateItemQuantity: (itemId: string, quantity: number) => unknown
  /** دالة الحذف من `useCart`. */
  removeItem: (itemId: string) => unknown
  /** مهلة الانتظار بعد آخر ضغطة بالملّي ثانية. الافتراضي 1200. */
  delay?: number
}

interface PendingUpdate {
  timer: ReturnType<typeof setTimeout>
  quantity: number
  serverQuantity: number
}

export function useDebouncedCartQuantity({
  updateItemQuantity,
  removeItem,
  delay = DEFAULT_DELAY_MS,
}: Options) {
  const [drafts, setDrafts] = React.useState<Record<string, number>>({})

  const pendingRef = React.useRef(new Map<string, PendingUpdate>())
  const queueRef = React.useRef(new Map<string, Promise<void>>())
  const sentRef = React.useRef(new Map<string, number>())

  const actionsRef = React.useRef({ updateItemQuantity, removeItem })
  React.useEffect(() => {
    actionsRef.current = { updateItemQuantity, removeItem }
  })

  const clearDraft = React.useCallback((itemId: string) => {
    setDrafts((current) => {
      if (!(itemId in current)) return current
      const next = { ...current }
      delete next[itemId]
      return next
    })
  }, [])

  const enqueue = React.useCallback(
    (itemId: string, task: () => unknown) => {
      const previous = queueRef.current.get(itemId) ?? Promise.resolve()
      const next: Promise<void> = previous
        .then(async () => {
          const result = (await task()) as { success?: boolean } | undefined
          if (result?.success === false) {
            sentRef.current.delete(itemId)
          }
        })
        .catch((error) => {
          console.error("[cart]", itemId, error)
          sentRef.current.delete(itemId)
        })
        .finally(() => {
          if (queueRef.current.get(itemId) !== next) return
          queueRef.current.delete(itemId)
          if (!pendingRef.current.has(itemId)) {
            sentRef.current.delete(itemId)
            clearDraft(itemId)
          }
        })
      queueRef.current.set(itemId, next)
    },
    [clearDraft]
  )

  const send = React.useCallback(
    (itemId: string) => {
      const pending = pendingRef.current.get(itemId)
      if (!pending) return
      clearTimeout(pending.timer)
      pendingRef.current.delete(itemId)

      const baseline = sentRef.current.get(itemId) ?? pending.serverQuantity
      if (pending.quantity === baseline) {
        if (!queueRef.current.has(itemId)) clearDraft(itemId)
        return
      }

      sentRef.current.set(itemId, pending.quantity)
      enqueue(itemId, () =>
        actionsRef.current.updateItemQuantity(itemId, pending.quantity)
      )
    },
    [clearDraft, enqueue]
  )

  const setQuantity = React.useCallback(
    (itemId: string, quantity: number, serverQuantity: number) => {
      const bounded = Math.max(1, Math.floor(quantity))
      clearTimeout(pendingRef.current.get(itemId)?.timer)
      pendingRef.current.set(itemId, {
        quantity: bounded,
        serverQuantity,
        timer: setTimeout(() => send(itemId), delay),
      })
      setDrafts((current) => ({ ...current, [itemId]: bounded }))
    },
    [delay, send]
  )

  const remove = React.useCallback(
    (itemId: string) => {
      clearTimeout(pendingRef.current.get(itemId)?.timer)
      pendingRef.current.delete(itemId)
      sentRef.current.delete(itemId)
      clearDraft(itemId)
      enqueue(itemId, () => actionsRef.current.removeItem(itemId))
    },
    [clearDraft, enqueue]
  )

  const flush = React.useCallback(() => {
    Array.from(pendingRef.current.keys()).forEach(send)
  }, [send])

  React.useEffect(() => flush, [flush])

  return { drafts, setQuantity, remove, flush }
}