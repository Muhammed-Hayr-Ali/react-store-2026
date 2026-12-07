"use client"

import * as React from "react"

import {
  getRecentSearches,
  getServerRecentSearches,
  subscribeRecentSearches,
} from "./recent-searches-store"

export function useRecentSearches() {
  return React.useSyncExternalStore(
    subscribeRecentSearches,
    getRecentSearches,
    getServerRecentSearches
  )
}
