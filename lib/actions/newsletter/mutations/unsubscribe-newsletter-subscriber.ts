/**
 * @file lib/actions/newsletter/mutations/unsubscribe-newsletter-subscriber.ts
 * @role Marks a newsletter subscriber as unsubscribed using an encrypted token, ID, or email.
 * @inputs input: UnsubscribeNewsletterSubscriberInput
 * @outputs Promise<ApiResult<NewsletterSubscriber>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import {
  unsubscribeNewsletterSubscriberSchema,
  type UnsubscribeNewsletterSubscriberInput,
} from "../schemas"
import {
  isNewsletterStatus,
  type NewsletterSubscriber,
  type NewsletterSubscriberUpdate,
} from "../types"
import {
  NewsletterUnsubscribeConfigurationError,
  readNewsletterUnsubscribeToken,
} from "../unsubscribe-token"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<NewsletterSubscriber> {
  return fieldErrors
    ? { success: false, error, fieldErrors }
    : { success: false, error }
}

export async function unsubscribeNewsletterSubscriber(
  input: UnsubscribeNewsletterSubscriberInput
): Promise<ApiResult<NewsletterSubscriber>> {
  const validation = unsubscribeNewsletterSubscriberSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const { token, id, email, reason } = validation.data

  let resolvedEmail = email ? email.toLowerCase() : null
  if (token) {
    try {
      const payload = readNewsletterUnsubscribeToken(token)
      if (!payload) {
        return fail("NEWSLETTER_UNSUBSCRIBE_LINK_EXPIRED")
      }
      resolvedEmail = payload.email
    } catch (error) {
      if (error instanceof NewsletterUnsubscribeConfigurationError) {
        return fail("NEWSLETTER_UNSUBSCRIBE_CONFIGURATION_ERROR")
      }
      throw error
    }
  }

  const normalizedReason =
    reason !== undefined ? reason?.trim() || null : null

  const updatePayload: NewsletterSubscriberUpdate = {
    status: "unsubscribed",
    unsubscribe_reason: normalizedReason,
  }

  try {
    // استخدام عميل الأدمن لروابط إلغاء الاشتراك العامة لضمان عملها دون جلسة مستخدم
    const db = token || resolvedEmail ? createAdminClient() : await createServerClient()

    let updateQuery = db
      .from("newsletter_subscribers")
      .update(updatePayload)
      .eq("status", "active")

    if (id) {
      updateQuery = updateQuery.eq("id", id)
    } else if (resolvedEmail) {
      updateQuery = updateQuery.eq("email", resolvedEmail)
    }

    const { data, error } = await updateQuery
      .select("id, email, status, created_at, unsubscribe_reason")
      .maybeSingle()

    if (error) {
      console.error(
        "[unsubscribeNewsletterSubscriber] Database update failed",
        {
          code: error.code,
          message: error.message,
        }
      )
      return fail("NEWSLETTER_UNSUBSCRIBE_ERROR")
    }

    if (data) {
      if (data.status !== null && !isNewsletterStatus(data.status)) {
        return fail("INVALID_NEWSLETTER_STATUS")
      }

      revalidatePath("/", "layout")
      if (APP_ROUTES?.NEWSLETTER_UNSUBSCRIBE) {
        revalidatePath(APP_ROUTES.NEWSLETTER_UNSUBSCRIBE)
      }

      return {
        success: true,
        data: {
          id: data.id,
          email: data.email,
          status: data.status,
          created_at: data.created_at,
          unsubscribe_reason: data.unsubscribe_reason,
        },
      }
    }

    let lookupQuery = db
      .from("newsletter_subscribers")
      .select("id, email, status, created_at, unsubscribe_reason")

    if (id) {
      lookupQuery = lookupQuery.eq("id", id)
    } else if (resolvedEmail) {
      lookupQuery = lookupQuery.eq("email", resolvedEmail)
    }

    const { data: existing, error: lookupError } =
      await lookupQuery.maybeSingle()

    if (lookupError) {
      console.error(
        "[unsubscribeNewsletterSubscriber] Database lookup failed",
        {
          code: lookupError.code,
          message: lookupError.message,
        }
      )
      return fail("NEWSLETTER_UNSUBSCRIBE_ERROR")
    }

    if (!existing) {
      return fail("NEWSLETTER_SUBSCRIBER_NOT_FOUND")
    }

    if (existing.status !== null && !isNewsletterStatus(existing.status)) {
      return fail("INVALID_NEWSLETTER_STATUS")
    }

    if (existing.status === "unsubscribed") {
      return {
        success: true,
        data: {
          id: existing.id,
          email: existing.email,
          status: existing.status,
          created_at: existing.created_at,
          unsubscribe_reason: existing.unsubscribe_reason,
        },
      }
    }

    return fail("NEWSLETTER_UNSUBSCRIBE_ERROR")
  } catch (error) {
    console.error("[unsubscribeNewsletterSubscriber] Unexpected error", error)
    return fail(getActionErrorKey(error instanceof Error ? error.message : null))
  }
}