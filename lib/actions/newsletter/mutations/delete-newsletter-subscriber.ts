/**
 * @file lib/actions/newsletter/mutations/delete-newsletter-subscriber.ts
 * @role Deletes a newsletter subscriber record by ID.
 * @inputs input: DeleteNewsletterSubscriberInput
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
  deleteNewsletterSubscriberSchema,
  type DeleteNewsletterSubscriberInput,
} from "../schemas"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<null> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

export async function deleteNewsletterSubscriber(
  input: DeleteNewsletterSubscriberInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission([
    PERMISSIONS.DELETE_NEWSLETTER,
    PERMISSIONS.MANAGE_NEWSLETTER,
  ])
  if (denied) {
    return fail(getActionErrorKey(denied.error), denied.fieldErrors)
  }

  const validation = deleteNewsletterSubscriberSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  try {
    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .delete()
      .eq("id", validation.data.id)
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[deleteNewsletterSubscriber] Database delete failed", {
        code: error.code,
        message: error.message,
      })
      return fail("DELETE_NEWSLETTER_SUBSCRIBER_ERROR")
    }

    if (!data) {
      return fail("NEWSLETTER_SUBSCRIBER_NOT_FOUND")
    }

    revalidatePath("/", "layout")
    return { success: true, data: null }
  } catch (error) {
    console.error("[deleteNewsletterSubscriber] Unexpected error", error)
    return fail("UNEXPECTED_ERROR")
  }
}