/**
 * @file lib/notifications/send-push.ts
 * @role Server-side helper to send push notifications via OneSignal REST API v16.
 */

interface SendPushParams {
  /** معرّفات المستخدمين في Supabase (مطابقة لـ External ID) */
  userIds: string[]
  title: { ar: string; en: string }
  message: { ar: string; en: string }
  /** الرابط النسبي أو الكامل الذي يُفتح عند النقر على الإشعار */
  url?: string
}

export async function sendPushNotification({
  userIds,
  title,
  message,
  url,
}: SendPushParams) {
  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID
  const apiKey = process.env.ONESIGNAL_REST_API_KEY

  if (!appId || !apiKey || userIds.length === 0) {
    return { success: false as const, error: "MISSING_CONFIG_OR_RECIPIENTS" }
  }

  try {
    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${apiKey}`,
      },
      body: JSON.stringify({
        app_id: appId,
        target_channel: "push",
        include_aliases: {
          external_id: userIds,
        },
        headings: {
          ar: title.ar,
          en: title.en,
        },
        contents: {
          ar: message.ar,
          en: message.en,
        },
        ...(url ? { url } : {}),
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("OneSignal API error:", errorText)
      return { success: false as const, error: errorText }
    }

    const data = await response.json()
    return { success: true as const, data }
  } catch (error) {
    console.error("OneSignal request failed:", error)
    return { success: false as const, error: "NETWORK_ERROR" }
  }
}