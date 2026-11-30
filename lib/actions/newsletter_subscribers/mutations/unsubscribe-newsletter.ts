/**
 * @file lib/actions/newsletter_subscribers/mutations/unsubscribe-newsletter.ts
 * @role إلغاء اشتراك عنوان بريد باستخدام رابط آمن.
 * @inputs input: unknown
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createAdminClient } from "@/lib/database/supabase/admin"

import { getValidationDetails } from "../../validation"
import { unsubscribeNewsletterSchema } from "../schemas"
import { readNewsletterUnsubscribeToken } from "../unsubscribe-token"

/**
 * تلغي الاشتراك باستخدام رمز صالح وتحفظ أسباب الإلغاء.
 */
export async function unsubscribeNewsletter(
  input: unknown
): Promise<ApiResult<null>> {
  const validation = unsubscribeNewsletterSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  try {
    const payload = readNewsletterUnsubscribeToken(validation.data.token)
    if (!payload) {
      return {
        success: false,
        error: "NEWSLETTER_UNSUBSCRIBE_LINK_EXPIRED",
      }
    }

    const reasons: string[] = validation.data.reasons.filter(
      (reason) => reason !== "OTHER"
    )
    if (validation.data.otherReason) {
      reasons.push(`OTHER: ${validation.data.otherReason}`)
    }
    const unsubscribeReason = reasons.length ? reasons.join(", ") : null

    const supabaseAdmin = createAdminClient()
    const { data, error } = await supabaseAdmin
      .from("newsletter_subscribers")
      .update({
        status: "unsubscribed",
        unsubscribe_reason: unsubscribeReason,
      })
      .eq("email", payload.email)
      .eq("status", "active")
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[unsubscribe-newsletter] database query failed", {
        code: error.code,
        message: error.message,
      })

      return {
        success: false,
        error: "NEWSLETTER_UNSUBSCRIBE_ERROR",
      }
    }

    if (data) {
      revalidatePath(APP_ROUTES.NEWSLETTER_UNSUBSCRIBE)
      return { success: true, data: null }
    }

    const { data: subscriber, error: lookupError } = await supabaseAdmin
      .from("newsletter_subscribers")
      .select("status")
      .eq("email", payload.email)
      .maybeSingle()

    if (lookupError) {
      console.error("[unsubscribe-newsletter] database query failed", {
        code: lookupError.code,
        message: lookupError.message,
      })

      return {
        success: false,
        error: "NEWSLETTER_UNSUBSCRIBE_ERROR",
      }
    }

    if (subscriber?.status === "unsubscribed") {
      return { success: true, data: null }
    }

    return {
      success: false,
      error: "NEWSLETTER_SUBSCRIBER_NOT_FOUND",
    }
  } catch (error) {
    console.error("Failed to unsubscribe newsletter subscriber:", error)
    return {
      success: false,
      error: "NEWSLETTER_UNSUBSCRIBE_ERROR",
    }
  }
}
