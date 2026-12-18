/**
 * @file lib/actions/newsletter/queries/get-newsletter-subscriber-by-id.ts
 * @role Fetches a single newsletter subscriber by ID.
 * @inputs input: GetNewsletterSubscriberByIdInput
 * @outputs Promise<ApiResult<NewsletterSubscriber>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import {
  getNewsletterSubscriberByIdSchema,
  type GetNewsletterSubscriberByIdInput,
} from "../schemas"
import { isNewsletterStatus, type NewsletterSubscriber } from "../types"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<NewsletterSubscriber> {
  return fieldErrors
    ? { success: false, error, fieldErrors }
    : { success: false, error }
}

export async function getNewsletterSubscriberById(
  input: GetNewsletterSubscriberByIdInput
): Promise<ApiResult<NewsletterSubscriber>> {
  const denied = await requirePermission([
    PERMISSIONS.VIEW_NEWSLETTER_DASHBOARD,
    PERMISSIONS.READ_NEWSLETTER,
    PERMISSIONS.MANAGE_NEWSLETTER,
  ])
  if (denied) {
    return fail(getActionErrorKey(denied.error), denied.fieldErrors)
  }

  const validation = getNewsletterSubscriberByIdSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  try {
    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, status, created_at, unsubscribe_reason")
      .eq("id", validation.data.id)
      .maybeSingle()

    if (error) {
      console.error("[getNewsletterSubscriberById] Database query failed", {
        code: error.code,
        message: error.message,
      })
      return fail("GET_NEWSLETTER_SUBSCRIBERS_ERROR")
    }

    if (!data) {
      return fail("NEWSLETTER_SUBSCRIBER_NOT_FOUND")
    }

    if (data.status !== null && !isNewsletterStatus(data.status)) {
      return fail("INVALID_NEWSLETTER_STATUS")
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
  } catch (error) {
    console.error("[getNewsletterSubscriberById] Unexpected error", error)
    return fail(getActionErrorKey(error instanceof Error ? error.message : null))
  }
}