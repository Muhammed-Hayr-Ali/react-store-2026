import { MAX_RECENT_SEARCHES, RECENT_SEARCHES_STORAGE_KEY } from "./config"
import { normalizeSearchText } from "./utils"

const EMPTY: string[] = []
const listeners = new Set<() => void>()

// null = لم تُقرأ بعد. المرجع ثابت كما يتطلب useSyncExternalStore
let cache: string[] | null = null

function read(): string[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY) ?? "[]"
    )
    if (!Array.isArray(parsed)) return EMPTY
    return parsed
      .filter((v): v is string => typeof v === "string" && v.trim() !== "")
      .slice(0, MAX_RECENT_SEARCHES)
  } catch {
    return EMPTY
  }
}

function write(next: string[]) {
  cache = next
  try {
    window.localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // التخزين محجوب أو ممتلئ: نكتفي بالذاكرة
  }
  listeners.forEach((listener) => listener())
}

export function getRecentSearches(): string[] {
  cache ??= read()
  return cache
}

export function getServerRecentSearches(): string[] {
  return EMPTY
}

export function subscribeRecentSearches(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === RECENT_SEARCHES_STORAGE_KEY) {
      cache = null
      listener()
    }
  }
  // قد تكون القيمة تغيّرت ولا يوجد مشترك
  if (listeners.size === 0) cache = null
  listeners.add(listener)
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function addRecentSearch(term: string) {
  const value = term.trim()
  if (!value) return
  const key = normalizeSearchText(value)
  write(
    [
      value,
      ...getRecentSearches().filter((v) => normalizeSearchText(v) !== key),
    ].slice(0, MAX_RECENT_SEARCHES)
  )
}

export function clearRecentSearches() {
  write(EMPTY)
}
