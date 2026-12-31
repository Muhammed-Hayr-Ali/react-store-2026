"use client"

/**
 * @file components/store/checkout/checkout-section.tsx
 * @role Full interactive checkout experience: smooth animated inline address form/selection, hybrid shipping summary, credit free-shipping eligibility, Sham Cash payment, and order confirmation screen.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  CreditCardIcon,
  InfoIcon,
  MapPinIcon,
  MessageSquareShareIcon,
  PackageCheckIcon,
  PlusIcon,
  ShoppingBagIcon,
  TruckIcon,
  WalletIcon,
  XIcon,
} from "lucide-react"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import {
  checkoutFromCart,
  type CheckoutAddressRow,
  type CheckoutSummaryData,
  type OrderWithItems,
} from "@/lib/actions/checkout"
import type { CustomerCreditStatusPayload } from "@/lib/actions/checkout/get-customer-credit-status.types"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AddressForm } from "@/components/store/account/addresses/address-form-modal"
import { CheckoutStepper } from "./checkout-stepper"
import { ShamCashPaymentPanel } from "./sham-cash-payment-panel"
import { StorageImage } from "@/components/shared/storage-image"

interface CheckoutSectionProps {
  initialSummary: CheckoutSummaryData
  creditStatus?: CustomerCreditStatusPayload | null
}

const addressPanelTransition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const,
}

export function CheckoutSection({
  initialSummary,
  creditStatus = null,
}: CheckoutSectionProps) {
  const tErrors = useTranslations("ActionErrors")
  const tAddresses = useTranslations("Addresses")
  const t = useTranslations("Checkout")
  const locale = useLocale()
  const router = useRouter()
  const { refreshCart } = useCart()
  const { toSypPrice } = useCurrency()

  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const separator = isRtl ? "، " : ", "

  const [addedAddresses, setAddedAddresses] = React.useState<
    CheckoutAddressRow[]
  >([])

  const localAddresses = React.useMemo(() => {
    const serverIds = new Set(initialSummary.addresses.map((a) => a.id))
    const uniqueAdded = addedAddresses.filter((a) => !serverIds.has(a.id))
    return [...uniqueAdded, ...initialSummary.addresses]
  }, [addedAddresses, initialSummary.addresses])

  const [selectedAddressId, setSelectedAddressId] = React.useState<string>(
    () => initialSummary.defaultAddress?.id ?? ""
  )
  const [currentStep, setCurrentStep] = React.useState<2 | 3>(() =>
    initialSummary.defaultAddress ? 3 : 2
  )
  const [isAddingAddress, setIsAddingAddress] = React.useState<boolean>(
    () => initialSummary.addresses.length === 0
  )
  const [deliveryNotes, setDeliveryNotes] = React.useState("")
  const [receiptFile, setReceiptFile] = React.useState<File | null>(null)
  const [transactionReference, setTransactionReference] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [completedOrder, setCompletedOrder] =
    React.useState<OrderWithItems | null>(null)

  const selectedAddress: CheckoutAddressRow | null = React.useMemo(() => {
    if (localAddresses.length === 0) return null
    return (
      localAddresses.find((a) => a.id === selectedAddressId) ??
      initialSummary.defaultAddress ??
      localAddresses[0] ??
      null
    )
  }, [localAddresses, selectedAddressId, initialSummary.defaultAddress])

  const resolvedItems = React.useMemo(() => {
    return initialSummary.items.map((item) => {
      const record = item as typeof item & {
        pricing_currency?: string | null
        unit_price?: number | string | null
        price?: number | string | null
      }
      const currency = record.pricing_currency ?? "SYP"
      const unitSource = record.unit_price ?? record.price

      let lineTotalSyp: number
      if (unitSource != null) {
        const unitSyp = toSypPrice({
          price: unitSource,
          pricingCurrency: currency,
        })
        lineTotalSyp = Number.isFinite(unitSyp)
          ? unitSyp * item.quantity
          : Number.NaN
      } else {
        lineTotalSyp = toSypPrice({
          price: item.line_total,
          pricingCurrency: currency,
        })
      }

      return {
        ...item,
        resolvedLineTotal: Number.isFinite(lineTotalSyp)
          ? lineTotalSyp
          : Number.NaN,
      }
    })
  }, [initialSummary.items, toSypPrice])

  const subtotalAmount = React.useMemo(() => {
    if (resolvedItems.length === 0) return 0
    return resolvedItems.reduce((sum, item) => {
      return Number.isFinite(item.resolvedLineTotal)
        ? sum + item.resolvedLineTotal
        : sum
    }, 0)
  }, [resolvedItems])

  const rawSubtotal = toSypPrice({
    price: initialSummary.subtotal,
    pricingCurrency: "SYP",
  })
  const rawTotal = toSypPrice({
    price: initialSummary.total,
    pricingCurrency: "SYP",
  })

  const isFreeShippingByCredit = Boolean(creditStatus?.qualifiesForFreeShipping)
  const isFreeShipping =
    initialSummary.shipping.isFreeShipping || isFreeShippingByCredit

  const deliveryFeeAmount = isFreeShipping
    ? 0
    : Number.isFinite(rawTotal) && Number.isFinite(rawSubtotal)
      ? Math.max(0, rawTotal - rawSubtotal)
      : 0

  const totalAmount = Number.isFinite(subtotalAmount)
    ? subtotalAmount + deliveryFeeAmount
    : Number.NaN

  const remainingForFreeShipping = toSypPrice({
    price:
      (initialSummary.shipping as { amountRemainingForFree?: number })
        .amountRemainingForFree ?? 0,
    pricingCurrency: "SYP",
  })

  const hasValidSubtotal = Number.isFinite(subtotalAmount)
  const hasValidTotal = Number.isFinite(totalAmount)
  const safeRemainingForFree = Number.isFinite(remainingForFreeShipping)
    ? Math.max(0, remainingForFreeShipping)
    : 0

  const availableCredit =
    creditStatus?.status === "credit"
      ? Math.max(0, creditStatus.availableCredit)
      : 0

  const shippingProgressPercent = isFreeShipping
    ? 100
    : initialSummary.shipping.progressPercent

  if (completedOrder) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-border/70 bg-card px-6 py-12 text-center shadow-xs">
        <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <PackageCheckIcon className="size-7" />
        </div>

        <h1 className="mt-4 text-lg font-bold tracking-tight text-foreground sm:text-xl">
          {t("SUCCESS_TITLE")}
        </h1>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
          {t("SUCCESS_DESCRIPTION")}
        </p>

        <div className="mt-5 w-full rounded-xl border border-border/60 bg-muted/30 px-4 py-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">
              {t("ORDER_NUMBER_LABEL")}
            </span>
            <bdi dir="ltr" className="font-mono font-bold text-foreground">
              #{completedOrder.order_number}
            </bdi>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/50 pt-2">
            <span className="text-muted-foreground">
              {t("PAYMENT_METHOD_LABEL")}
            </span>
            <span className="font-medium text-foreground">
              {t("METHOD_SHAM_CASH_TITLE")}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button asChild className="h-9 px-5 text-xs font-medium">
            <Link href={APP_ROUTES.ACCOUNT_SECTIONS.ORDERS}>
              {t("VIEW_MY_ORDERS_BUTTON")}
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-9 px-5 text-xs font-medium"
          >
            <Link href={APP_ROUTES.HOME}>{t("CONTINUE_SHOPPING_BUTTON")}</Link>
          </Button>
        </div>
      </div>
    )
  }

  if (initialSummary.items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[45vh] max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-14 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShoppingBagIcon className="size-5" />
        </div>
        <h1 className="mt-3.5 text-base font-semibold text-foreground">
          {t("EMPTY_CART_TITLE")}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("EMPTY_CART_DESCRIPTION")}
        </p>
        <Button asChild className="mt-5 h-9 px-5 text-xs font-medium">
          <Link href={APP_ROUTES.HOME}>{t("CONTINUE_SHOPPING_BUTTON")}</Link>
        </Button>
      </div>
    )
  }

  async function handleSubmitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    if (!selectedAddress) {
      setCurrentStep(2)
      toast.error(t("SELECT_ADDRESS_REQUIRED"))
      return
    }

    if (!receiptFile) {
      toast.error(tErrors("PAYMENT_RECEIPT_REQUIRED"))
      return
    }

    setIsSubmitting(true)
    try {
      const formData = new FormData()
      formData.set("address_id", selectedAddress.id)
      formData.set("payment_method", "sham_cash")
      formData.set("currency_code", "SYP")
      formData.set("exchange_rate", "1")
      formData.set("customer_name", selectedAddress.recipient_name)
      formData.set("customer_phone", selectedAddress.phone)
      formData.set("country", selectedAddress.country)
      formData.set("city", selectedAddress.city)
      if (selectedAddress.area) formData.set("area", selectedAddress.area)
      formData.set("street_address", selectedAddress.street_address)
      if (selectedAddress.building_details) {
        formData.set("building_details", selectedAddress.building_details)
      }
      if (selectedAddress.latitude !== null) {
        formData.set("latitude", String(selectedAddress.latitude))
      }
      if (selectedAddress.longitude !== null) {
        formData.set("longitude", String(selectedAddress.longitude))
      }
      if (deliveryNotes.trim()) {
        formData.set("delivery_notes", deliveryNotes.trim())
      }
      if (transactionReference.trim()) {
        formData.set("payment_reference", transactionReference.trim())
      }
      formData.set("receipt", receiptFile)

      const result = await checkoutFromCart(formData)

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      await refreshCart()
      router.refresh()
      setCompletedOrder(result.data)
      toast.success(t("ORDER_PLACED_TOAST"))
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const comingSoonMethods = [
    {
      id: "cards",
      title: t("METHOD_CARDS_TITLE"),
      subtitle: t("METHOD_CARDS_SUBTITLE"),
      icon: CreditCardIcon,
    },
    {
      id: "paymera",
      title: t("METHOD_PAYMERA_TITLE"),
      subtitle: t("METHOD_PAYMERA_SUBTITLE"),
      icon: WalletIcon,
    },
    {
      id: "pay_for_me",
      title: t("METHOD_PAY_FOR_ME_TITLE"),
      subtitle: t("METHOD_PAY_FOR_ME_SUBTITLE"),
      icon: MessageSquareShareIcon,
    },
  ]

  const showInlineAddressForm = localAddresses.length === 0 || isAddingAddress

  return (
    <div className="space-y-6">
      <CheckoutStepper
        currentStep={currentStep}
        onStepChange={setCurrentStep}
        canProceedToPayment={selectedAddress !== null && !showInlineAddressForm}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="order-2 space-y-6 md:order-first lg:col-span-8">
          <motion.section
            layout="position"
            transition={addressPanelTransition}
            className="rounded-2xl border border-border/70 bg-card p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPinIcon className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {t("DELIVERY_ADDRESS_SECTION_TITLE")}
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    {t("DELIVERY_ADDRESS_SECTION_SUBTITLE")}
                  </p>
                </div>
              </div>

              {localAddresses.length > 0 && (
                <AnimatePresence mode="wait" initial={false}>
                  {isAddingAddress ? (
                    <motion.div
                      key="close-address-btn"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.16 }}
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsAddingAddress(false)}
                        className="h-9 w-fit px-4 text-xs font-medium"
                      >
                        <XIcon className="size-3.5" />
                        <span>{tAddresses("CANCEL_BUTTON")}</span>
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="add-address-btn"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.16 }}
                    >
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setIsAddingAddress(true)}
                        className="h-9 w-fit px-4 text-xs font-medium shadow-xs"
                      >
                        <PlusIcon className="size-3.5" />
                        <span>{tAddresses("ADD_ADDRESS_BUTTON")}</span>
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {showInlineAddressForm ? (
                <motion.div
                  key="inline-address-form"
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: "auto", y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={addressPanelTransition}
                  className="overflow-hidden"
                >
                  <div className="mt-4 border-t border-border/50 pt-4">
                    <AddressForm
                      defaultIsDefault={localAddresses.length === 0}
                      onSuccess={(newAddress) => {
                        setAddedAddresses((prev) => {
                          const withoutDuplicate = prev.filter(
                            (a) => a.id !== newAddress.id
                          )
                          return [newAddress, ...withoutDuplicate]
                        })
                        setSelectedAddressId(newAddress.id)
                        setIsAddingAddress(false)
                        setCurrentStep(3)
                      }}
                      onCancel={
                        localAddresses.length > 0
                          ? () => setIsAddingAddress(false)
                          : undefined
                      }
                    />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="saved-addresses-list"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={addressPanelTransition}
                >
                  <div className="mt-4 grid grid-cols-1 gap-3 p-0.5 sm:grid-cols-2">
                    {localAddresses.map((addr) => {
                      const isSelected = selectedAddress?.id === addr.id
                      const line = [
                        addr.city,
                        addr.area,
                        addr.street_address,
                        addr.building_details,
                      ]
                        .filter(Boolean)
                        .join(separator)

                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setSelectedAddressId(addr.id)
                            setCurrentStep(3)
                          }}
                          className={cn(
                            "flex w-full flex-col justify-between rounded-xl border p-3.5 text-start transition-all",
                            isSelected
                              ? "border-primary bg-primary/[0.03] ring-1 ring-primary/30"
                              : "border-border/70 bg-background hover:border-border"
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground">
                                {addr.label || addr.recipient_name}
                              </span>
                              {isSelected && (
                                <CheckCircle2Icon className="size-4 shrink-0 text-primary" />
                              )}
                            </div>
                            <p className="text-[11px] font-medium text-foreground/80">
                              {addr.recipient_name} •{" "}
                              <bdi dir="ltr">
                                {formatPhoneDisplay(addr.phone)}
                              </bdi>
                            </p>
                            <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                              {line}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-border/50 pt-4">
                    <Label
                      htmlFor="checkout-delivery-notes"
                      className="text-xs font-medium text-foreground"
                    >
                      {t("DELIVERY_NOTES_LABEL")}
                    </Label>
                    <Textarea
                      id="checkout-delivery-notes"
                      rows={2}
                      maxLength={500}
                      disabled={isSubmitting}
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                      placeholder={t("DELIVERY_NOTES_PLACEHOLDER")}
                      className="resize-none text-xs"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>

          <motion.form
            layout="position"
            transition={addressPanelTransition}
            onSubmit={handleSubmitOrder}
            className="space-y-4 rounded-2xl border border-border/70 bg-card p-5"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <CreditCardIcon className="size-4" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {t("PAYMENT_SECTION_TITLE")}
                </h2>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                <InfoIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{t("PREPAID_NOTICE")}</span>
              </div>
            </div>

            <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-background">
              {comingSoonMethods.map((method) => {
                const Icon = method.icon
                return (
                  <div
                    key={method.id}
                    aria-disabled="true"
                    className="flex items-center justify-between gap-3 px-4 py-3.5 opacity-60 select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-muted-foreground">
                        <Icon className="size-4" />
                      </div>
                      <div className="text-start">
                        <p className="text-xs font-semibold text-foreground">
                          {method.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {method.subtitle}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant="secondary"
                      className="h-6 shrink-0 rounded-full px-2.5 text-[10px] font-medium"
                    >
                      {t("COMING_SOON_BADGE")}
                    </Badge>
                  </div>
                )
              })}

              <div className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                      <WalletIcon className="size-4" />
                    </div>
                    <div className="text-start">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-primary">
                          {t("METHOD_SHAM_CASH_TITLE")}
                        </p>
                        <Badge
                          variant="outline"
                          className="h-5 rounded-full border-emerald-600/30 bg-emerald-500/10 px-2 text-[10px] text-emerald-700 dark:text-emerald-400"
                        >
                          {t("AVAILABLE_NOW_BADGE")}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {t("METHOD_SHAM_CASH_SUBTITLE")}
                      </p>
                    </div>
                  </div>

                  <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
                </div>

                <ShamCashPaymentPanel
                  totalAmount={hasValidTotal ? totalAmount : 0}
                  receiptFile={receiptFile}
                  onReceiptFileChange={setReceiptFile}
                  transactionReference={transactionReference}
                  onTransactionReferenceChange={setTransactionReference}
                  isSubmitting={isSubmitting}
                  disabled={
                    !selectedAddress || showInlineAddressForm || !hasValidTotal
                  }
                />
              </div>
            </div>
          </motion.form>
        </div>

        <aside className="order-first space-y-4 rounded-2xl border border-border/70 bg-card p-5 md:order-2 lg:sticky lg:top-28 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              {t("SUMMARY_TITLE")}
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("ITEMS_COUNT", { count: initialSummary.totalItemsCount })}
            </span>
          </div>

          <div className="space-y-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs">
            <div className="flex items-center gap-2 text-foreground">
              <TruckIcon className="size-4 shrink-0 text-primary" />
              <span className="font-medium">
                {isFreeShipping
                  ? t("FREE_SHIPPING_UNLOCKED")
                  : t("FREE_SHIPPING_REMAINING", {
                      amount: safeRemainingForFree,
                    })}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${shippingProgressPercent}%` }}
              />
            </div>

            {availableCredit > 0 && (
              <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2 text-[11px]">
                <span className="text-muted-foreground">
                  {isRtl ? "رصيدك الدائن" : "Credit balance"}
                </span>
                <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  +{availableCredit.toLocaleString(locale)} {currencySymbol}
                  {isFreeShippingByCredit
                    ? isRtl
                      ? " · شحن مجاني"
                      : " · Free shipping"
                    : ""}
                </span>
              </div>
            )}
          </div>

          <ul className="max-h-64 divide-y divide-border/50 overflow-y-auto pe-1">
            {resolvedItems.map((item) => {
              const hasValidLineTotal = Number.isFinite(item.resolvedLineTotal)
              return (
                <li
                  key={item.cart_item_id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/30">
                      {item.image_url ? (
                        <StorageImage
                          src={item.image_url}
                          bucket="public"
                          alt={item.product_name}
                          width={40}
                          height={40}
                          unoptimized
                          className="size-full object-cover"
                        />
                      ) : (
                        <ShoppingBagIcon className="size-4 text-muted-foreground/60" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.product_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {item.variant_name ? `${item.variant_name} • ` : ""}×{" "}
                        {item.quantity}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-baseline gap-1 text-xs font-semibold text-foreground tabular-nums">
                    <bdi>
                      {hasValidLineTotal ? item.resolvedLineTotal : "—"}
                    </bdi>
                    {hasValidLineTotal && (
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {currencySymbol}
                      </span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>

          <dl className="space-y-2 border-t border-border/60 pt-3.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("SUBTOTAL_LABEL")}</dt>
              <dd className="inline-flex items-baseline gap-1 font-medium text-foreground tabular-nums">
                <bdi>{hasValidSubtotal ? subtotalAmount : "—"}</bdi>
                {hasValidSubtotal && (
                  <span className="text-[10px] text-muted-foreground">
                    {currencySymbol}
                  </span>
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">
                {t("DELIVERY_FEE_LABEL")}
              </dt>
              <dd className="inline-flex items-baseline gap-1 font-medium text-foreground tabular-nums">
                {isFreeShipping ? (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {t("FREE_LABEL")}
                  </span>
                ) : (
                  <>
                    <bdi>{deliveryFeeAmount}</bdi>
                    <span className="text-[10px] text-muted-foreground">
                      {currencySymbol}
                    </span>
                  </>
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between border-t border-border/60 pt-3 text-sm font-bold text-foreground">
              <dt>{t("TOTAL_LABEL")}</dt>
              <dd className="inline-flex items-baseline gap-1 tabular-nums">
                <bdi>{hasValidTotal ? totalAmount : "—"}</bdi>
                {hasValidTotal && (
                  <span className="text-xs font-medium text-muted-foreground">
                    {currencySymbol}
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  )
}
