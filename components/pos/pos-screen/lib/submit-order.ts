/**
 * Checkout integration point. No order action exists yet, so this reports
 * failure and the cart is kept. Replace the body with your server action; it
 * must re-read prices and stock on the server and never trust client totals.
 */
import type { CartEntry } from "./types"

export async function submitOrder(
  entries: CartEntry[]
): Promise<{ success: boolean }> {
  void entries
  return { success: false }
}
