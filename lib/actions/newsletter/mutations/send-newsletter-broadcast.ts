/**
 * @file lib/actions/newsletter/mutations/send-newsletter-broadcast.ts
 * @role Sends a newsletter broadcast (up to NEWSLETTER_EMAIL_BATCH_LIMIT) using sendEmail and NewsletterBroadcastEmail.
 * @inputs input: SendNewsletterBroadcastInput
 * @outputs Promise<ApiResult<SendNewsletterBroadcastResult>>
 */
"use server"

import React from "react"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getActionErrorKey, type ActionErrorKey } from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"
import { sendEmail } from "@/lib/services/email/send-email"
import NewsletterBroadcastEmail from "@/lib/services/email/templates/newsletter-broadcast-email"

import { getValidationDetails } from "../../validation"
import {
  NEWSLETTER_EMAIL_BATCH_LIMIT,
  normalizeNewsletterLocale,
  sendNewsletterBroadcastSchema,
  type SendNewsletterBroadcastInput,
  type SendNewsletterBroadcastResult,
} from "../schemas"
import { buildUnsubscribeUrl } from "../unsubscribe-token"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<SendNewsletterBroadcastResult> {
  return fieldErrors
    ? { success: false, error, fieldErrors }
    : { success: false, error }
}

function extractPlainMessage(params: {
  message?: string
  text?: string
  html?: string
}): string {
  if (params.message?.trim()) return params.message.trim()
  if (params.text?.trim()) return params.text.trim()
  if (params.html?.trim()) {
    return params.html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .trim()
  }
  return ""
}

export async function sendNewsletterBroadcast(
  input: SendNewsletterBroadcastInput
): Promise<ApiResult<SendNewsletterBroadcastResult>> {
  const denied = await requirePermission([
    PERMISSIONS.UPDATE_NEWSLETTER,
    PERMISSIONS.MANAGE_NEWSLETTER,
  ])
  if (denied) {
    return fail(getActionErrorKey(denied.error), denied.fieldErrors)
  }

  const validation = sendNewsletterBroadcastSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const {
    subject,
    message,
    text,
    html,
    locale,
    recipientIds,
    expectedRecipientCount,
  } = validation.data

  const bodyContent = extractPlainMessage({ message, text, html })
  if (!bodyContent) {
    return fail("MISSING_EMAIL_FIELDS")
  }

  if (recipientIds && recipientIds.length > NEWSLETTER_EMAIL_BATCH_LIMIT) {
    return fail("VALIDATION_ERROR", {
      recipientIds: [
        `Batch size cannot exceed ${NEWSLETTER_EMAIL_BATCH_LIMIT} recipients.`,
      ],
    })
  }

  const resolvedLocale = normalizeNewsletterLocale(locale)

  try {
    const supabase = await createServerClient()

    let query = supabase
      .from("newsletter_subscribers")
      .select("id, email")
      .eq("status", "active")

    if (recipientIds && recipientIds.length > 0) {
      query = query.in("id", recipientIds)
    } else {
      query = query.limit(NEWSLETTER_EMAIL_BATCH_LIMIT)
    }

    const { data, error } = await query

    if (error) {
      console.error("[sendNewsletterBroadcast] Database query failed", {
        code: error.code,
        message: error.message,
      })
      return fail("GET_NEWSLETTER_SUBSCRIBERS_ERROR")
    }

    const recipients = data ?? []

    if (
      expectedRecipientCount !== undefined &&
      recipients.length !== expectedRecipientCount
    ) {
      return fail("NEWSLETTER_RECIPIENTS_CHANGED")
    }

    if (recipients.length === 0) {
      return fail("NEWSLETTER_SUBSCRIBER_NOT_FOUND")
    }

    let sentCount = 0
    const failedEmails: string[] = []

    for (const recipient of recipients) {
      const unsubscribeUrl = buildUnsubscribeUrl(recipient.email, resolvedLocale)
      if (!unsubscribeUrl) {
        return fail("NEWSLETTER_UNSUBSCRIBE_CONFIGURATION_ERROR")
      }

      const sendResult = await sendEmail({
        to: recipient.email,
        subject,
        reactComponent: React.createElement(NewsletterBroadcastEmail, {
          locale: resolvedLocale,
          message: bodyContent,
          unsubscribeUrl,
        }),
      })

      if (sendResult.success) {
        sentCount += 1
      } else {
        failedEmails.push(recipient.email)
      }
    }

    const result: SendNewsletterBroadcastResult = {
      total: recipients.length,
      sentCount,
      failedCount: failedEmails.length,
      failedEmails,
    }

    if (sentCount === 0) {
      return fail("FAILED_TO_SEND_EMAIL")
    }

    if (failedEmails.length > 0) {
      return {
        success: false,
        error: "NEWSLETTER_EMAIL_PARTIAL_FAILURE",
        fieldErrors: {
          recipients: failedEmails,
        },
      }
    }

    return { success: true, data: result }
  } catch (error) {
    console.error("[sendNewsletterBroadcast] Unexpected error", error)
    return fail(getActionErrorKey(error instanceof Error ? error.message : null))
  }
}