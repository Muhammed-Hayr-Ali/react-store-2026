/**
 * @file lib/actions/newsletter/queries/get-newsletter-subscribers.ts
 * @role Fetches newsletter subscribers matching Database["public"]["Tables"]["newsletter_subscribers"]["Row"].
 * @inputs input?: GetNewsletterSubscribersInput
 * @outputs Promise<ApiResult<NewsletterSubscriber[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import {
  getNewsletterSubscribersSchema,
  type GetNewsletterSubscribersInput,
} from "../schemas"
import { isNewsletterStatus, type NewsletterSubscriber } from "../types"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<NewsletterSubscriber[]> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

export async function getNewsletterSubscribers(
  input?: GetNewsletterSubscribersInput
): Promise<ApiResult<NewsletterSubscriber[]>> {
  const denied = await requirePermission([
    PERMISSIONS.VIEW_NEWSLETTER_DASHBOARD,
    PERMISSIONS.READ_NEWSLETTER,
    PERMISSIONS.MANAGE_NEWSLETTER,
  ])
  if (denied) {
    return fail(getActionErrorKey(denied.error), denied.fieldErrors)
  }

  const validation = getNewsletterSubscribersSchema.safeParse(input ?? {})
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const { search, status } = validation.data

  try {
    const supabase = await createServerClient()

    let query = supabase
      .from("newsletter_subscribers")
      .select("id, email, status, created_at, unsubscribe_reason")
      .order("created_at", { ascending: false })

    if (status) {
      query = query.eq("status", status)
    }

    if (search) {
      query = query.ilike("email", `%${search}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error("[getNewsletterSubscribers] Database query failed", {
        code: error.code,
        message: error.message,
      })
      return fail("GET_NEWSLETTER_SUBSCRIBERS_ERROR")
    }

    const subscribers: NewsletterSubscriber[] = []
    for (const row of data ?? []) {
      if (row.status !== null && !isNewsletterStatus(row.status)) {
        return fail("INVALID_NEWSLETTER_STATUS")
      }

      subscribers.push({
        id: row.id,
        email: row.email,
        status: row.status,
        created_at: row.created_at,
        unsubscribe_reason: row.unsubscribe_reason,
      })
    }

    return { success: true, data: subscribers }
  } catch (error) {
    console.error("[getNewsletterSubscribers] Unexpected error", error)
    return fail("UNEXPECTED_ERROR")
  }
}