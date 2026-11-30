/**
 * @file lib/actions/newsletter_subscribers/mutations/delete-newsletter-subscriber.ts
 * @role Deletes a subscriber after permission and identifier checks.
 * @inputs input: NewsletterSubscriberIdInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

 import { getValidationDetails } from "../../validation"
import {
  newsletterSubscriberIdSchema,
  type NewsletterSubscriberIdInput,
} from "../schemas"

export async function deleteNewsletterSubscriber(
  input: NewsletterSubscriberIdInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_NEWSLETTER)
  if (denied) return denied

  const validation = newsletterSubscriberIdSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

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
    return { success: false, error: "DELETE_NEWSLETTER_SUBSCRIBER_ERROR" }
  }

  if (!data) {
    return {
      success: false,
      error: "NEWSLETTER_SUBSCRIBER_NOT_FOUND",
    }
  }

  revalidatePath(APP_ROUTES.DASHBOARD.NEWSLETTER_SUBSCRIBERS)

  return { success: true, data: null }
}
