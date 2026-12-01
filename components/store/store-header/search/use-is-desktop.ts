"use client"

import * as React from "react"

import { DESKTOP_MEDIA_QUERY } from "./config"

function subscribe(listener: () => void) {
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY)
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}

/** null على الخادم وأثناء الترطيب: حجم الشاشة غير معروف بعد */
export function useIsDesktop() {
  return React.useSyncExternalStore<boolean | null>(
    subscribe,
    () => window.matchMedia(DESKTOP_MEDIA_QUERY).matches,
    () => null
  )
}
