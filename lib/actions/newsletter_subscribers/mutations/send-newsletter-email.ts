/**
 * @file lib/actions/newsletter_subscribers/mutations/send-newsletter-email.ts
 * @role إرسال رسالة النشرة البريدية إلى المشتركين المحددين.
 * @inputs input: unknown
 * @outputs Promise<SendNewsletterEmailResult>
 */
"use server"

import React from "react"

import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"
import { sendEmail } from "@/lib/services/email/send-email"
import NewsletterBroadcastEmail from "@/lib/services/email/templates/newsletter-broadcast-email"

import { getValidationDetails } from "../../validation"
import { sendNewsletterEmailSchema } from "../schemas"
import {
  createNewsletterUnsubscribeToken,
  NewsletterUnsubscribeConfigurationError,
} from "../unsubscribe-token"

/**
 * نتيجة إرسال النشرة.
 *
 * `fieldErrors` هنا قناة تفاصيل لا أخطاء حقول فقط:
 *   - `failedSubscriberIds`: معرّفات مَن فشل إرسالها (تُعاد للاختيار).
 *   - `sentCount`: عدد الرسائل المرسلة كسلسلة نصية.
 *   - `invalidSubscriberIds` / `inactiveSubscriberIds` / `missingSubscriberIds`
 *     عند تغيّر قائمة المستقبلين بين الاختيار والإرسال.
 */
export type SendNewsletterEmailResult = ApiResult<{
  sentCount: number
  failedSubscriberIds: string[]
}>

/**
 * ترسل رسالة النشرة إلى مجموعة المشتركين المحددة.
 */
export async function sendNewsletterEmail(
  input: unknown
): Promise<SendNewsletterEmailResult> {
  const validation = sendNewsletterEmailSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { subscriberIds, subject, message, locale } = validation.data

  const denied = await requirePermission(PERMISSIONS.MANAGE_NEWSLETTER)
  if (denied) return denied

  const supabase = await createServerClient()
  const { data: recipients, error } = await supabase
    .from("newsletter_subscribers")
    .select("id, email, status")
    .in("id", subscriberIds)

  if (error) {
    console.error("[sendNewsletterEmail] Recipient lookup failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "GET_NEWSLETTER_SUBSCRIBERS_ERROR" }
  }

  const activeRecipients = (recipients ?? []).filter(
    (recipient) => recipient.status === "active"
  )

  if (activeRecipients.length !== subscriberIds.length) {
    const foundIds = new Set(
      (recipients ?? []).map((recipient) => recipient.id)
    )
    const inactiveSubscriberIds = (recipients ?? [])
      .filter((recipient) => recipient.status !== "active")
      .map((recipient) => recipient.id)
    const missingSubscriberIds = subscriberIds.filter((id) => !foundIds.has(id))

    return {
      success: false,
      error: "NEWSLETTER_RECIPIENTS_CHANGED",
      fieldErrors: {
        invalidSubscriberIds: [
          ...inactiveSubscriberIds,
          ...missingSubscriberIds,
        ],
        inactiveSubscriberIds,
        missingSubscriberIds,
      },
    }
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  const baseUnsubscribeUrl = new URL(APP_ROUTES.NEWSLETTER_UNSUBSCRIBE, baseUrl)

  let sentCount = 0
  const failedSubscriberIds: string[] = []

  for (const recipient of activeRecipients) {
    let unsubscribeToken: string
    try {
      unsubscribeToken = createNewsletterUnsubscribeToken(recipient.email)
    } catch (error) {
      if (error instanceof NewsletterUnsubscribeConfigurationError) {
        console.error(
          "[sendNewsletterEmail] Missing newsletter unsubscribe secret."
        )
        return {
          success: false,
          error: "NEWSLETTER_UNSUBSCRIBE_CONFIGURATION_ERROR",
        }
      }

      console.error("[sendNewsletterEmail] Token generation failed", error)
      return { success: false, error: "UNEXPECTED_ERROR" }
    }

    const unsubscribeUrl = new URL(baseUnsubscribeUrl)
    unsubscribeUrl.searchParams.set("token", unsubscribeToken)

    const result = await sendEmail({
      to: recipient.email,
      subject,
      reactComponent: React.createElement(NewsletterBroadcastEmail, {
        locale,
        message,
        unsubscribeUrl: unsubscribeUrl.toString(),
      }),
    })

    if (result.success) {
      sentCount += 1
    } else {
      failedSubscriberIds.push(recipient.id)
      console.error("[sendNewsletterEmail] Delivery failed", {
        subscriberId: recipient.id,
        error: result.error,
      })
    }
  }

  if (failedSubscriberIds.length > 0) {
    return {
      success: false,
      error: "NEWSLETTER_EMAIL_PARTIAL_FAILURE",
      fieldErrors: {
        sentCount: [String(sentCount)],
        failedSubscriberIds,
      },
    }
  }

  // لا يوجد كاش متجر يتغيّر بإرسال بريد، لذا لا revalidateTag هنا.
  return {
    success: true,
    data: { sentCount, failedSubscriberIds: [] },
  }
}
