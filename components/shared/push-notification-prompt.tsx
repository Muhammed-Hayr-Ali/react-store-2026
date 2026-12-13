"use client"

/**
 * @file components/shared/push-notification-prompt.tsx
 * @description نافذة منبثقة خفيفة تطلب من المستخدم المسجل دخوله تفعيل إشعارات الطلبات والعروض.
 */

import * as React from "react"
import OneSignal from "react-onesignal"
import { BellRingIcon, XIcon } from "lucide-react"

import { useUser } from "@/lib/context/user-context"
import { Button } from "@/components/ui/button"

const DISMISS_STORAGE_KEY = "marketna_push_prompt_dismissed_at"
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000 // 7 أيام

export function PushNotificationPrompt() {
  const { user } = useUser()
  const [visible, setVisible] = React.useState(false)
  const [subscribing, setSubscribing] = React.useState(false)

  const userId = user?.id ?? null

  React.useEffect(() => {
    if (!userId || typeof window === "undefined" || !("Notification" in window)) {
      return
    }

    if (Notification.permission !== "default") {
      return
    }

    const dismissedAt = Number(localStorage.getItem(DISMISS_STORAGE_KEY) || "0")
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) {
      return
    }

    const timer = window.setTimeout(() => {
      if (Notification.permission === "default") {
        setVisible(true)
      }
    }, 3000)

    return () => {
      window.clearTimeout(timer)
      setVisible(false)
    }
  }, [userId])

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()))
    setVisible(false)
  }

  const handleEnable = async () => {
    if (subscribing) return
    setSubscribing(true)

    try {
      // طلب إذن المتصفح مباشرة حتى لا يعلق الزر إذا تأخر SDK
      const permission = await Notification.requestPermission()

      if (permission === "granted") {
        // ربط وتفعيل الاشتراك داخل OneSignal
        await Promise.race([
          OneSignal.User?.PushSubscription?.optIn?.(),
          new Promise((resolve) => window.setTimeout(resolve, 4000)),
        ])
      } else if (permission === "default") {
        // إذا تجاهل المستخدم نافذة المتصفح، نؤجل الإظهار
        localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()))
      }
    } catch (error) {
      console.error("Failed to enable push notifications:", error)
    } finally {
      setSubscribing(false)
      setVisible(false)
    }
  }

  if (!userId || !visible) return null

  return (
    <div
      role="dialog"
      aria-labelledby="push-prompt-title"
      aria-describedby="push-prompt-desc"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-2xl border border-border bg-card p-4 shadow-lg ring-1 ring-black/5 sm:inset-x-auto sm:end-6 sm:bottom-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BellRingIcon className="size-5" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <h3
            id="push-prompt-title"
            className="text-sm font-semibold text-foreground"
          >
            تفعيل إشعارات الطلبات
          </h3>
          <p
            id="push-prompt-desc"
            className="text-xs leading-relaxed text-muted-foreground"
          >
            احصل على تنبيهات فورية عند تأكيد طلبك، خروجه للتوصيل، وتوفر العروض الجديدة.
          </p>

          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              disabled={subscribing}
              onClick={handleEnable}
              className="h-8 px-3 text-xs"
            >
              {subscribing ? "جارٍ التفعيل..." : "تفعيل الآن"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={subscribing}
              onClick={handleDismiss}
              className="h-8 px-3 text-xs text-muted-foreground"
            >
              لاحقاً
            </Button>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={handleDismiss}
          aria-label="إغلاق"
          className="-m-1 shrink-0 text-muted-foreground"
        >
          <XIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}