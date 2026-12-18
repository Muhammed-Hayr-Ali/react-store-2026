/**
 * @file lib/actions/newsletter/mutations/update-newsletter-subscriber.ts
 * @role Updates a subscriber row using TablesUpdate<"newsletter_subscribers">.
 * @inputs input: UpdateNewsletterSubscriberInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import {
  updateNewsletterSubscriberSchema,
  type UpdateNewsletterSubscriberInput,
} from "../schemas"
import type { NewsletterSubscriberUpdate } from "../types"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<null> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

export async function updateNewsletterSubscriber(
  input: UpdateNewsletterSubscriberInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission([
    PERMISSIONS.UPDATE_NEWSLETTER,
    PERMISSIONS.MANAGE_NEWSLETTER,
  ])
  if (denied) {
    return fail(getActionErrorKey(denied.error), denied.fieldErrors)
  }

  const validation = updateNewsletterSubscriberSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const { id, status, unsubscribeReason } = validation.data

  try {
    const supabase = await createServerClient()

    const payload: NewsletterSubscriberUpdate = {
      status,
      unsubscribe_reason:
        status === "active"
          ? null
          : unsubscribeReason !== undefined
            ? unsubscribeReason?.trim() || null
            : undefined,
    }

    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .update(payload)
      .eq("id", id)
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[updateNewsletterSubscriber] Database update failed", {
        code: error.code,
        message: error.message,
      })
      return fail("UPDATE_NEWSLETTER_SUBSCRIBER_ERROR")
    }

    if (!data) {
      return fail("NEWSLETTER_SUBSCRIBER_NOT_FOUND")
    }

    revalidatePath("/", "layout")
    return { success: true, data: null }
  } catch (error) {
    console.error("[updateNewsletterSubscriber] Unexpected error", error)
    return fail("UNEXPECTED_ERROR")
  }
}