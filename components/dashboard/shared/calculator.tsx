"use client"

/**
 * @file components/dashboard/shared/calculator-dialog.tsx
 * @description مكون آلة حاسبة داخل Dialog يدعم العمليات الأساسية ولوحة المفاتيح والترجمة.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { CalculatorIcon, DeleteIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type Operator = "+" | "-" | "*" | "/" | null

interface CalculatorDialogProps {
  children?: React.ReactElement
  className?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const KEYPAD_BASE_CLASS =
  "h-11 rounded-xl font-mono tabular-nums transition-all active:scale-[0.98]"
const DIGIT_KEY_CLASS = cn(
  KEYPAD_BASE_CLASS,
  "border border-border/70 bg-card/70 text-base font-medium text-foreground shadow-2xs hover:bg-muted/70"
)
const UTILITY_KEY_CLASS = cn(
  KEYPAD_BASE_CLASS,
  "border border-border/50 bg-muted/60 text-sm font-medium text-foreground hover:bg-muted"
)

export function CalculatorDialog({
  children,
  className,
  open: controlledOpen,
  onOpenChange,
}: CalculatorDialogProps) {
  const t = useTranslations("Calculator")
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
  const isOpen = controlledOpen ?? uncontrolledOpen

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(nextOpen)
      }
      onOpenChange?.(nextOpen)
    },
    [controlledOpen, onOpenChange]
  )

  const [display, setDisplay] = React.useState("0")
  const [firstOperand, setFirstOperand] = React.useState<number | null>(null)
  const [operator, setOperator] = React.useState<Operator>(null)
  const [waitingForSecond, setWaitingForSecond] = React.useState(false)

  const calculate = (a: number, b: number, op: Operator): number => {
    switch (op) {
      case "+":
        return a + b
      case "-":
        return a - b
      case "*":
        return a * b
      case "/":
        return b === 0 ? NaN : a / b
      default:
        return b
    }
  }

  const formatResult = React.useCallback(
    (value: number): string => {
      if (!Number.isFinite(value)) return t("ERROR_DISPLAY")
      return String(Number(value.toPrecision(12)))
    },
    [t]
  )

  const errorText = t("ERROR_DISPLAY")

  const handleDigit = React.useCallback(
    (digit: string) => {
      if (waitingForSecond || display === errorText || display === "Error") {
        setDisplay(digit)
        setWaitingForSecond(false)
        return
      }
      setDisplay((prev) => (prev === "0" ? digit : prev + digit))
    },
    [waitingForSecond, display, errorText]
  )

  const handleDecimal = React.useCallback(() => {
    if (waitingForSecond || display === errorText || display === "Error") {
      setDisplay("0.")
      setWaitingForSecond(false)
      return
    }
    if (!display.includes(".")) {
      setDisplay((prev) => prev + ".")
    }
  }, [waitingForSecond, display, errorText])

  const handleClear = React.useCallback(() => {
    setDisplay("0")
    setFirstOperand(null)
    setOperator(null)
    setWaitingForSecond(false)
  }, [])

  const handleBackspace = React.useCallback(() => {
    if (waitingForSecond || display === errorText || display === "Error") return
    setDisplay((prev) => (prev.length > 1 ? prev.slice(0, -1) : "0"))
  }, [waitingForSecond, display, errorText])

  const handlePercent = React.useCallback(() => {
    const current = parseFloat(display)
    if (Number.isNaN(current)) return
    setDisplay(formatResult(current / 100))
  }, [display, formatResult])

  const handleOperator = React.useCallback(
    (nextOperator: Exclude<Operator, null>) => {
      const inputValue = parseFloat(display)
      if (Number.isNaN(inputValue)) {
        handleClear()
        return
      }

      if (firstOperand === null) {
        setFirstOperand(inputValue)
      } else if (operator && !waitingForSecond) {
        const result = calculate(firstOperand, inputValue, operator)
        setDisplay(formatResult(result))
        setFirstOperand(Number.isFinite(result) ? result : null)
      }

      setWaitingForSecond(true)
      setOperator(nextOperator)
    },
    [
      display,
      firstOperand,
      operator,
      waitingForSecond,
      handleClear,
      formatResult,
    ]
  )

  const handleEquals = React.useCallback(() => {
    if (operator === null || firstOperand === null) return
    const secondOperand = parseFloat(display)
    if (Number.isNaN(secondOperand)) return

    const result = calculate(firstOperand, secondOperand, operator)
    setDisplay(formatResult(result))
    setFirstOperand(null)
    setOperator(null)
    setWaitingForSecond(true)
  }, [display, firstOperand, operator, formatResult])

  React.useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") handleDigit(e.key)
      else if (e.key === ".") handleDecimal()
      else if (
        e.key === "+" ||
        e.key === "-" ||
        e.key === "*" ||
        e.key === "/"
      ) {
        handleOperator(e.key)
      } else if (e.key === "Enter" || e.key === "=") {
        e.preventDefault()
        handleEquals()
      } else if (e.key === "Backspace") {
        e.preventDefault()
        handleBackspace()
      } else if (e.key === "Escape") {
        handleClear()
      } else if (e.key === "%") {
        handlePercent()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [
    isOpen,
    handleDigit,
    handleDecimal,
    handleOperator,
    handleEquals,
    handleBackspace,
    handleClear,
    handlePercent,
  ])

  const operatorSymbol: Record<Exclude<Operator, null>, string> = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  }

  const getOperatorClass = (op: Exclude<Operator, null>) =>
    cn(
      KEYPAD_BASE_CLASS,
      "border text-base font-semibold",
      operator === op
        ? "border-primary bg-primary text-primary-foreground shadow-xs hover:bg-primary/90"
        : "border-border/60 bg-secondary/75 text-foreground hover:bg-secondary"
    )

  const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("TITLE")}
      className="size-8 cursor-pointer rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
    >
      <CalculatorIcon className="size-4" />
      <span className="sr-only">{t("TITLE")}</span>
    </Button>
  )

  return (
    <TooltipProvider delayDuration={250} disableHoverableContent>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        {isOpen ? (
          <DialogTrigger asChild>{triggerNode}</DialogTrigger>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogTrigger asChild>{triggerNode}</DialogTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t("TITLE")}
            </TooltipContent>
          </Tooltip>
        )}
        <DialogContent
          className={cn("w-full max-w-xs gap-4 sm:max-w-xs", className)}
        >
          <DialogHeader className="pe-8 text-start">
            <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
              <CalculatorIcon className="size-4 text-primary" />
              <span>{t("TITLE")}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("DESCRIPTION")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5" dir="ltr">
            <div className="rounded-xl border border-border/60 bg-muted/45 px-4 py-3">
              <div className="min-h-4 text-end text-xs font-medium text-muted-foreground">
                {firstOperand !== null && operator
                  ? `${firstOperand} ${operatorSymbol[operator]}`
                  : "\u00A0"}
              </div>
              <div
                aria-live="polite"
                className="mt-1 flex h-11 items-center justify-end overflow-hidden font-mono text-2xl font-semibold tabular-nums"
              >
                {display}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={handleClear}
                aria-label={t("CLEAR_LABEL")}
                title={t("CLEAR_LABEL")}
                className={cn(
                  UTILITY_KEY_CLASS,
                  "font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive"
                )}
              >
                C
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handlePercent}
                aria-label={t("PERCENT_LABEL")}
                title={t("PERCENT_LABEL")}
                className={UTILITY_KEY_CLASS}
              >
                %
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleBackspace}
                aria-label={t("BACKSPACE_LABEL")}
                title={t("BACKSPACE_LABEL")}
                className={UTILITY_KEY_CLASS}
              >
                <DeleteIcon className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOperator("/")}
                aria-label={t("DIVIDE_LABEL")}
                title={t("DIVIDE_LABEL")}
                className={getOperatorClass("/")}
              >
                ÷
              </Button>

              {["7", "8", "9"].map((num) => (
                <Button
                  key={num}
                  type="button"
                  variant="ghost"
                  onClick={() => handleDigit(num)}
                  className={DIGIT_KEY_CLASS}
                >
                  {num}
                </Button>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOperator("*")}
                aria-label={t("MULTIPLY_LABEL")}
                title={t("MULTIPLY_LABEL")}
                className={getOperatorClass("*")}
              >
                ×
              </Button>

              {["4", "5", "6"].map((num) => (
                <Button
                  key={num}
                  type="button"
                  variant="ghost"
                  onClick={() => handleDigit(num)}
                  className={DIGIT_KEY_CLASS}
                >
                  {num}
                </Button>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOperator("-")}
                aria-label={t("SUBTRACT_LABEL")}
                title={t("SUBTRACT_LABEL")}
                className={getOperatorClass("-")}
              >
                −
              </Button>

              {["1", "2", "3"].map((num) => (
                <Button
                  key={num}
                  type="button"
                  variant="ghost"
                  onClick={() => handleDigit(num)}
                  className={DIGIT_KEY_CLASS}
                >
                  {num}
                </Button>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOperator("+")}
                aria-label={t("ADD_LABEL")}
                title={t("ADD_LABEL")}
                className={getOperatorClass("+")}
              >
                +
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => handleDigit("0")}
                className={cn(DIGIT_KEY_CLASS, "col-span-2")}
              >
                0
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleDecimal}
                aria-label={t("DECIMAL_LABEL")}
                title={t("DECIMAL_LABEL")}
                className={DIGIT_KEY_CLASS}
              >
                .
              </Button>
              <Button
                type="button"
                onClick={handleEquals}
                aria-label={t("EQUALS_LABEL")}
                title={t("EQUALS_LABEL")}
                className={cn(
                  KEYPAD_BASE_CLASS,
                  "text-base font-semibold shadow-xs"
                )}
              >
                =
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  )
}
