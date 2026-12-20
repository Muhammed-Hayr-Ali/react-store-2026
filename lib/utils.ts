export { cn } from "cn"
export { formatCurrency, STORE_CURRENCY_LABEL } from "./utils/currency";


/** Reads ?page= from the URL and always returns an integer >= 1. */
export function parsePageParam(value?: string | string[] | null): number {
  const raw = Array.isArray(value) ? value[0] : value
  const page = Number(raw)

  return Number.isSafeInteger(page) && page > 0 ? page : 1
}