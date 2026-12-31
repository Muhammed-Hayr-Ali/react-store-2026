"use client"

/**
 * @file components/store/checkout/checkout-stepper.tsx
 * @role Top 3-step checkout progress indicator (1: Cart, 2: Delivery Address, 3: Payment Method).
 */

import { useTranslations } from "next-intl"
import { CheckIcon } from "lucide-react"
import { Link } from "@/i18n/navigation"
import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface CheckoutStepperProps {
  currentStep: 2 | 3
  onStepChange: (step: 2 | 3) => void
  canProceedToPayment: boolean
}

export function CheckoutStepper({
  currentStep,
  onStepChange,
  canProceedToPayment,
}: CheckoutStepperProps) {
  const t = useTranslations("Checkout")

  return (
    <nav
      aria-label={t("STEPS_ARIA")}
      className="flex flex-wrap items-center justify-center gap-3 border-b border-border/60 pb-5 sm:gap-6"
    >
      {/* الخطوة 1: سلة التسوق (مكتملة) */}
      <Link
        href={APP_ROUTES.CART}
        className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:text-sm"
      >
        <span className="flex size-6 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-xs font-semibold text-primary">
          <CheckIcon className="size-3.5" />
        </span>
        <span>{t("STEP_CART")}</span>
      </Link>

      <span aria-hidden="true" className="h-px w-6 bg-border sm:w-10" />

      {/* الخطوة 2: عنوان التوصيل */}
      <button
        type="button"
        onClick={() => onStepChange(2)}
        className={cn(
          "inline-flex items-center gap-2 text-xs font-medium transition-colors sm:text-sm",
          currentStep === 2
            ? "font-semibold text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors",
            currentStep === 2
              ? "bg-foreground text-background"
              : "border border-primary/40 bg-primary/10 text-primary"
          )}
        >
          {currentStep > 2 ? <CheckIcon className="size-3.5" /> : "2"}
        </span>
        <span>{t("STEP_ADDRESS")}</span>
      </button>

      <span aria-hidden="true" className="h-px w-6 bg-border sm:w-10" />

      {/* الخطوة 3: طريقة الدفع */}
      <button
        type="button"
        disabled={!canProceedToPayment}
        onClick={() => {
          if (canProceedToPayment) onStepChange(3)
        }}
        className={cn(
          "inline-flex items-center gap-2 text-xs font-medium transition-colors sm:text-sm",
          currentStep === 3
            ? "font-semibold text-foreground"
            : "text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
        )}
      >
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors",
            currentStep === 3
              ? "bg-foreground text-background"
              : "border border-border bg-muted/50 text-muted-foreground"
          )}
        >
          3
        </span>
        <span>{t("STEP_PAYMENT")}</span>
      </button>
    </nav>
  )
}