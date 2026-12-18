/**
 * @file lib/actions/newsletter/types.ts
 * @role Types and status helpers derived from Database["public"]["Tables"]["newsletter_subscribers"].
 */

import type { Tables, TablesInsert, TablesUpdate } from "@/lib/database/supabase/database.types"

export type NewsletterSubscriberRow = Tables<"newsletter_subscribers">
export type NewsletterSubscriberInsert = TablesInsert<"newsletter_subscribers">
export type NewsletterSubscriberUpdate = TablesUpdate<"newsletter_subscribers">

export type NewsletterSubscriber = NewsletterSubscriberRow
export type NewsletterStatus = NonNullable<NewsletterSubscriberRow["status"]>

export const NEWSLETTER_STATUSES = [
  "active",
  "unsubscribed",
] as const satisfies readonly NewsletterStatus[]

export function isNewsletterStatus(value: unknown): value is NewsletterStatus {
  return (
    typeof value === "string" &&
    (NEWSLETTER_STATUSES as readonly string[]).includes(value)
  )
}