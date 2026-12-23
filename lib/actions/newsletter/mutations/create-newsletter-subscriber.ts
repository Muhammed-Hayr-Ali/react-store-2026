/**
 * @file lib/actions/newsletter/mutations/create-newsletter-subscriber.ts
 * @role Inserts a subscriber using TablesInsert<"newsletter_subscribers">,
 *       sends confirmation email via sendEmail, and notifies admins without blocking.
 * @inputs input: CreateNewsletterSubscriberInput
 * @outputs Promise<ApiResult<NewsletterSubscriber>>
 */
"use server"

import React from "react"
import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
import { createServerClient } from "@/lib/database/supabase/server"
import { sendEmail } from "@/lib/services/email/send-email"
import NewsletterConfirmationEmail from "@/lib/services/email/templates/newsletter-confirmation-email"

import { getValidationDetails } from "../../validation"
import {
  createNewsletterSubscriberSchema,
  normalizeNewsletterLocale,
  type CreateNewsletterSubscriberInput,
} from "../schemas"
import {
  isNewsletterStatus,
  type NewsletterSubscriber,
  type NewsletterSubscriberInsert,
} from "../types"
import { buildUnsubscribeUrl } from "../unsubscribe-token"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<NewsletterSubscriber> {
  return fieldErrors
    ? { success: false, error, fieldErrors }
    : { success: false, error }
}

export async function createNewsletterSubscriber(
  input: CreateNewsletterSubscriberInput
): Promise<ApiResult<NewsletterSubscriber>> {
  const validation = createNewsletterSubscriberSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const locale = normalizeNewsletterLocale(validation.data.locale)
  const payload: NewsletterSubscriberInsert = {
    email: validation.data.email.toLowerCase(),
    status: "active",
    unsubscribe_reason: null,
  }

  try {
    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .insert(payload)
      .select("id, email, status, created_at, unsubscribe_reason")
      .single()

    if (error) {
      if (error.code === "23505") {
        return fail("EMAIL_ALREADY_EXISTS")
      }

      console.error("[createNewsletterSubscriber] Database insert failed", {
        code: error.code,
        message: error.message,
      })
      return fail("CREATE_NEWSLETTER_SUBSCRIBER_ERROR")
    }

    if (!data || (data.status !== null && !isNewsletterStatus(data.status))) {
      return fail("CREATE_NEWSLETTER_SUBSCRIBER_ERROR")
    }

    const unsubscribeUrl = buildUnsubscribeUrl(data.email, locale)
    if (!unsubscribeUrl) {
      return fail("NEWSLETTER_UNSUBSCRIBE_CONFIGURATION_ERROR")
    }

    const emailResult = await sendEmail({
      to: data.email,
      subject:
        locale === "ar"
          ? "تأكيد الاشتراك في النشرة البريدية"
          : "Confirm your newsletter subscription",
      reactComponent: React.createElement(NewsletterConfirmationEmail, {
        locale,
        email: data.email,
        unsubscribeUrl,
      }),
    })

    if (!emailResult.success) {
      console.error("[createNewsletterSubscriber] Confirmation email failed", {
        error: emailResult.error,
      })
    }

    // إشعار الإدارة بوجود مشترك جديد في النشرة البريدية دون تعطيل العملية
    try {
      const notifyResult = await notifyAdmins({
        type: "newsletter",
        titleKey: "NEWSLETTER_SUBSCRIBER_TITLE",
        bodyKey: "NEWSLETTER_SUBSCRIBER_BODY",
        metadata: {
          subscriber_id: data.id,
          email: data.email,
        },
        link: `/dashboard/newsletter`,
      })

      if (!notifyResult.success) {
        console.error(
          "[createNewsletterSubscriber] Admin notification failed",
          {
            subscriberId: data.id,
            error: notifyResult.error,
            fieldErrors: notifyResult.fieldErrors,
          }
        )
      }
    } catch (notifyError) {
      console.error(
        "[createNewsletterSubscriber] Admin notification threw unexpectedly",
        { subscriberId: data.id, notifyError }
      )
    }

    revalidatePath("/", "layout")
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
    console.error("[createNewsletterSubscriber] Unexpected error", error)
    return fail(getActionErrorKey(error instanceof Error ? error.message : null))
  }
}