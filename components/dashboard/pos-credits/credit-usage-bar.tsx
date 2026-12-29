/**
 * @file components/dashboard/pos-credits/credit-usage-bar.tsx
 * @description Thin bar showing how much of a customer's credit limit is used.
 */

interface CreditUsageBarProps {
  balance: number
  limit: number
}

export function CreditUsageBar({ balance, limit }: CreditUsageBarProps) {
  if (limit <= 0) return null

  const percent = Math.round((Math.max(0, balance) / limit) * 100)
  const tone =
    percent >= 100
      ? "bg-destructive"
      : percent >= 80
        ? "bg-amber-500"
        : "bg-emerald-500"

  return (
    <div className="flex items-center gap-1.5">
      <div
        aria-hidden="true"
        className="h-1 min-w-16 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full rounded-full ${tone}`}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
      <span className="text-[10px] text-muted-foreground tabular-nums">
        {percent}%
      </span>
    </div>
  )
}
