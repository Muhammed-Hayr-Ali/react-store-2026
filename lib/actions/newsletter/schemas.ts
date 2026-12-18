/**
 * @file lib/actions/newsletter/schemas.ts
 * @role Zod schemas for newsletter subscriber and broadcast actions.
 */

import { z } from "zod"
import { NEWSLETTER_STATUSES } from "./types"

export const NEWSLETTER_EMAIL_BATCH_LIMIT = 50
export const NEWSLETTER_LOCALES = ["ar", "en"] as const
export type NewsletterLocale = (typeof NEWSLETTER_LOCALES)[number]

export function normalizeNewsletterLocale(locale?: string | null): NewsletterLocale {
  return locale?.toLowerCase().startsWith("ar") ? "ar" : "en"
}

export const getNewsletterSubscribersSchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(NEWSLETTER_STATUSES).optional(),
})

export type GetNewsletterSubscribersInput = z.infer<
  typeof getNewsletterSubscribersSchema
>

export const getNewsletterSubscriberByIdSchema = z.object({
  id: z.string().uuid("INVALID_UUID_ERROR"),
})

export type GetNewsletterSubscriberByIdInput = z.infer<
  typeof getNewsletterSubscriberByIdSchema
>

export const createNewsletterSubscriberSchema = z.object({
  email: z.string().trim().email("INVALID_EMAIL"),
  locale: z.string().trim().optional(),
})

export type CreateNewsletterSubscriberInput = z.infer<
  typeof createNewsletterSubscriberSchema
>

export const updateNewsletterSubscriberSchema = z.object({
  id: z.string().uuid("INVALID_UUID_ERROR"),
  status: z.enum(NEWSLETTER_STATUSES, {
    message: "INVALID_NEWSLETTER_STATUS",
  }),
  unsubscribeReason: z.string().trim().max(500).nullable().optional(),
})

export type UpdateNewsletterSubscriberInput = z.infer<
  typeof updateNewsletterSubscriberSchema
>

export const unsubscribeNewsletterSubscriberSchema = z
  .object({
    token: z.string().trim().min(1).optional(),
    id: z.string().uuid("INVALID_UUID_ERROR").optional(),
    email: z.string().trim().email("INVALID_EMAIL").optional(),
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Boolean(data.token || data.id || data.email), {
    message: "EMAIL_REQUIRED",
    path: ["email"],
  })

export type UnsubscribeNewsletterSubscriberInput = z.infer<
  typeof unsubscribeNewsletterSubscriberSchema
>

export const deleteNewsletterSubscriberSchema = z.object({
  id: z.string().uuid("INVALID_UUID_ERROR"),
})

export type DeleteNewsletterSubscriberInput = z.infer<
  typeof deleteNewsletterSubscriberSchema
>

export const sendNewsletterBroadcastSchema = z.object({
  subject: z.string().trim().min(1, "MISSING_EMAIL_FIELDS").max(200),
  message: z.string().trim().min(1, "MISSING_EMAIL_FIELDS").max(5000).optional(),
  html: z.string().trim().min(1, "MISSING_EMAIL_FIELDS").optional(),
  text: z.string().trim().min(1, "MISSING_EMAIL_FIELDS").optional(),
  locale: z.string().trim().optional(),
  recipientIds: z
    .array(z.string().uuid("INVALID_UUID_ERROR"))
    .max(NEWSLETTER_EMAIL_BATCH_LIMIT)
    .optional(),
  expectedRecipientCount: z.number().int().nonnegative().optional(),
})

export type SendNewsletterBroadcastInput = z.infer<
  typeof sendNewsletterBroadcastSchema
>

export interface SendNewsletterBroadcastResult {
  total: number
  sentCount: number
  failedCount: number
  failedEmails: string[]
}