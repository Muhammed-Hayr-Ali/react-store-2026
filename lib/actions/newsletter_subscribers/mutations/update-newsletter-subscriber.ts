/**
 * @file lib/actions/newsletter_subscribers/mutations/update-newsletter-subscriber.ts
 * @role Updates a subscriber's status after permission and input checks.
 * @inputs input: UpdateNewsletterSubscriberStatusInput
 * @outputs Promise<ApiResult<NewsletterSubscriber>>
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
  updateNewsletterSubscriberStatusSchema,
  type UpdateNewsletterSubscriberStatusInput,
} from "../schemas"
import type { NewsletterSubscriber } from "../types"

/**
 * تحدث حالة اشتراك البريد وتزيل سبب إلغاء الاشتراك عند إعادة التفعيل.
 */
export async function updateNewsletterSubscriberStatus(
  input: UpdateNewsletterSubscriberStatusInput
): Promise<ApiResult<NewsletterSubscriber>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_NEWSLETTER)
  if (denied) return denied

  const validation = updateNewsletterSubscriberStatusSchema.safeParse(input)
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
    .update({
      status: validation.data.status,
      ...(validation.data.status === "active" && { unsubscribe_reason: null }),
    })
    .eq("id", validation.data.id)
    .select("*")
    .maybeSingle()

  if (error) {
    console.error("[updateNewsletterSubscriberStatus] Database update failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "UPDATE_NEWSLETTER_SUBSCRIBER_ERROR" }
  }

  if (!data) {
    return {
      success: false,
      error: "NEWSLETTER_SUBSCRIBER_NOT_FOUND",
    }
  }

  revalidatePath(APP_ROUTES.DASHBOARD.NEWSLETTER_SUBSCRIBERS)

  return { success: true, data }
}
