"use client"

import * as React from "react"
import OneSignal from "react-onesignal"
import { BellIcon, BellRingIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export function EnableNotificationsButton() {
  const [subscribed, setSubscribed] = React.useState(false)

  React.useEffect(() => {
    const checkStatus = () => {
      const permission = OneSignal.Notifications?.permission
      setSubscribed(Boolean(permission))
    }

    checkStatus()
    OneSignal.Notifications?.addEventListener("permissionChange", checkStatus)
    return () => {
      OneSignal.Notifications?.removeEventListener(
        "permissionChange",
        checkStatus
      )
    }
  }, [])

  const handleToggle = async () => {
    await OneSignal.Slidedown.promptPush()
  }

  return (
    <Button
      type="button"
      variant={subscribed ? "secondary" : "outline"}
      size="sm"
      onClick={handleToggle}
      className="gap-2"
    >
      {subscribed ? (
        <>
          <BellRingIcon className="size-4 text-primary" />
          <span>الإشعارات مفعّلة</span>
        </>
      ) : (
        <>
          <BellIcon className="size-4" />
          <span>تفعيل الإشعارات</span>
        </>
      )}
    </Button>
  )
}