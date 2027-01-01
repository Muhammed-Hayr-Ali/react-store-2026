
/** Renders a formatted money string while keeping the currency suffix smaller. */
export function MoneyValue({
  formatted,
  count,
  className = "",
}: {
  formatted: string
  count?: number
  className?: string
}) {
  const match = formatted.match(/^(.*?)\s*(ل\.س|SYP)$/u)
  if (!match) return <bdi className={className}>{formatted}</bdi>

  const [, amount, currency] = match
  const label = currency === "ل.س" ? "SYP" : currency
  return (
    <bdi className={`inline-flex items-baseline gap-1 ${className}`}>
      <span>{amount}</span>
      <span className="text-[0.42em] font-medium opacity-75">{label}</span>
      {count !== undefined && (
        <span className="text-[0.42em] font-medium opacity-75">/ {count}</span>
      )}
    </bdi>
  )
}
