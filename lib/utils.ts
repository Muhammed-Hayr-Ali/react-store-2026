import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * يقرأ معامل `page` من الـ searchParams ويقيّده بحدود آمنة.
 * يقبل القيمة المفردة أو المصفوفة كما يمررها Next.js.
 */
export function parsePageParam(
  value: string | string[] | undefined,
  maxPage = 1000
): number {
  const raw = Array.isArray(value) ? value[0] : value
  const parsed = Number(raw)

  return Number.isInteger(parsed) && parsed > 0 && parsed <= maxPage
    ? parsed
    : 1
}
