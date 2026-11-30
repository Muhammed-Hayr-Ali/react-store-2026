/**
 * @file lib/actions/newsletter_subscribers/queries/get-newsletter-subscribers.ts
 * @role Retrieves newsletter subscribers for authorized management workflows.
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<NewsletterSubscriber[]> >
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"

 import type { NewsletterSubscriber } from "../types"

/**
 * تجلب مشتركي النشرة البريدية للمستخدمين المخولين.
 */
export async function getNewsletterSubscribers(): Promise<
  ApiResult<NewsletterSubscriber[]>
> {
 
 
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("newsletter_subscribers")
    .select("*")
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[get-newsletter-subscribers] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "GET_NEWSLETTER_SUBSCRIBERS_ERROR",
    }
  }

  return {
    success: true,
    data: data ?? [],
  }
}
