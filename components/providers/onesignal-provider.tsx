"use client"

/**
 * @file components/providers/onesignal-provider.tsx
 * @description Initializes OneSignal Web SDK v16 and syncs External ID with authenticated Supabase user.
 */

import * as React from "react"
import OneSignal from "react-onesignal"

interface OneSignalProviderProps {
  userId?: string | null
}

let isOneSignalInitialized = false

export function OneSignalProvider({ userId }: OneSignalProviderProps) {
  const [ready, setReady] = React.useState(isOneSignalInitialized)

  React.useEffect(() => {
    const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID
    if (!appId || isOneSignalInitialized) return

    isOneSignalInitialized = true

    OneSignal.init({
      appId,
      allowLocalhostAsSecureOrigin: process.env.NODE_ENV === "development",
    })
      .then(() => {
        setReady(true)
      })
      .catch((err) => {
        isOneSignalInitialized = false
        console.error("OneSignal init error:", err)
      })
  }, [])

  React.useEffect(() => {
    if (!ready) return

    if (userId) {
      OneSignal.login(userId).catch((err) =>
        console.error("OneSignal login error:", err)
      )
    } else {
      OneSignal.logout().catch((err) =>
        console.error("OneSignal logout error:", err)
      )
    }
  }, [ready, userId])

  return null
}