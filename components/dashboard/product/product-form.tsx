"use client"

/**
 * @file components/dashboard/product/product-form.tsx
 * @role Form component for creating and updating products and optional variants.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { AlertCircleIcon, AlertTriangleIcon, XIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { SmartProductInput } from "@/components/dashboard/product/assistant"
import { printLabel, type LabelData } from "@/components/pos/mobile/print-label"
import type { BrandRecord } from "@/lib/actions/brands/types"
import type { Category } from "@/lib/actions/categories"
import {
  createEmptyProductAssistantDraft,
  resolveProductPrice,
  type ProductAssistantValueField,
} from "@/lib/actions/products/assistant/draft-helpers"
import { PRODUCT_ASSISTANT_VARIANTS_MAX } from "@/lib/actions/products/assistant/schemas"
import { createProduct } from "@/lib/actions/products/mutations/create"
import { updateProduct } from "@/lib/actions/products/mutations/update"
import { createProductSchema } from "@/lib/actions/products/schemas"
import type {
  CreateProductInput,
  ProductAssistantDraft,
  ProductWithRelations,
} from "@/lib/actions/products/types"
import { useCurrency } from "@/lib/context/currency-context"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import {
  BasicInfoSection,
  DEFAULT_VARIANT,
  InventorySection,
  MediaSection,
  PricingSection,
  SidebarSections,
  VariantsSection,
  buildInitialVariants,
  flattenCategoryTree,
  generateSlug,
  normalizeMoneyAmount,
  normalizePricingCurrency,
  type FormInputValues,
  type FormOutputValues,
} from "./form-components"

interface ProductFormProps {
  product?: ProductWithRelations | null
  categories: Category[] | null
  brands: BrandRecord[] | null
}

export default function ProductForm({
  product,
  categories: initialCategories,
  brands: initialBrands,
}: ProductFormProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations("ProductForm")
  const { toSypPrice } = useCurrency()
  const translateActionError = useActionErrorTranslator()

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isRedirecting, setIsRedirecting] = React.useState(false)
  const [isPrintingLabel, setIsPrintingLabel] = React.useState(false)
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = React.useState(false)
  const [pendingHref, setPendingHref] = React.useState<string | null>(null)
  const [hasPendingAssistantDraft, setHasPendingAssistantDraft] =
    React.useState(false)
  const [variantsCount, setVariantsCount] = React.useState(
    () => product?.product_variants?.length ?? 0
  )
  const [assistantCreatedCategories, setAssistantCreatedCategories] =
    React.useState<Category[]>([])
  const [assistantCreatedBrands, setAssistantCreatedBrands] = React.useState<
    BrandRecord[]
  >([])

  const formRef = React.useRef<HTMLFormElement>(null)
  const isEditing = Boolean(product)
  const isSlugLockedRef = React.useRef(isEditing)

  const productRecord = product as
    | (ProductWithRelations & { pricing_currency?: unknown })
    | null
    | undefined

  const categoriesList = React.useMemo(() => {
    const items = new Map(
      (initialCategories ?? []).map((category) => [category.id, category])
    )
    assistantCreatedCategories.forEach((category) =>
      items.set(category.id, category)
    )
    return [...items.values()]
  }, [assistantCreatedCategories, initialCategories])

  const categoryTree = React.useMemo(
    () => flattenCategoryTree(categoriesList),
    [categoriesList]
  )

  const assistantCategories = React.useMemo(
    () => categoryTree.map(({ category }) => category),
    [categoryTree]
  )

  const brandsList = React.useMemo(() => {
    const items = new Map(
      (initialBrands ?? []).map((brand) => [brand.id, brand])
    )
    assistantCreatedBrands.forEach((brand) => items.set(brand.id, brand))
    return [...items.values()]
  }, [assistantCreatedBrands, initialBrands])

  const initialVariants = React.useMemo(
    () => buildInitialVariants(product),
    [product]
  )

  const form = useForm<FormInputValues, unknown, FormOutputValues>({
    resolver: zodResolver(createProductSchema),
    mode: "onChange",
    shouldFocusError: false,
    defaultValues: {
      name: product?.name || "",
      slug: product?.slug || "",
      category_id: product?.category_id || "",
      brand_id: product?.brand_id || "",
      default_image_url: product?.default_image_url || "",
      barcode: product?.barcode || "",
      sku: product?.sku ? String(product.sku).toUpperCase() : "",
      pricing_currency: normalizePricingCurrency(
        productRecord?.pricing_currency
      ),
      price: normalizeMoneyAmount(product?.price) ?? 0,
      compare_at_price: normalizeMoneyAmount(product?.compare_at_price),
      pack_cost: normalizeMoneyAmount(product?.pack_cost),
      units_per_pack: Number(product?.units_per_pack ?? 1) || 1,
      stock_quantity: Number(product?.stock_quantity ?? 0),
      low_stock_threshold: Number(product?.low_stock_threshold ?? 5),
      track_inventory: product?.track_inventory ?? false,
      expiration_date: product?.expiration_date ?? "",
      description: product?.description || null,
      meta_title: product?.meta_title || null,
      meta_description: product?.meta_description || null,
      is_active: product?.is_active ?? true,
      is_featured: product?.is_featured ?? false,
      variants: initialVariants,
    },
  })

  const {
    formState: { isSubmitting, isDirty, dirtyFields },
    control,
    setValue,
    setFocus,
    getValues,
    trigger,
  } = form

  const isBusy = isSubmitting || isRedirecting
  const hasUnsavedWork = isDirty || hasPendingAssistantDraft

  React.useEffect(() => {
    if (!hasUnsavedWork || isRedirecting) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [hasUnsavedWork, isRedirecting])

  React.useEffect(() => {
    if (!hasUnsavedWork || isRedirecting) return

    const interceptInternalLinks = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }

      const target = event.target
      if (!(target instanceof Element)) return

      const anchor = target.closest<HTMLAnchorElement>("a[href]")
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target.toLowerCase() !== "_self")
      ) {
        return
      }

      const href = anchor.getAttribute("href")?.trim()
      if (!href || href.startsWith("#")) return

      const destination = new URL(anchor.href, window.location.href)
      if (
        destination.origin !== window.location.origin ||
        (destination.protocol !== "http:" && destination.protocol !== "https:")
      ) {
        return
      }

      const current = new URL(window.location.href)
      if (
        destination.pathname === current.pathname &&
        destination.search === current.search &&
        destination.hash
      ) {
        return
      }

      event.preventDefault()
      setPendingHref(
        `${destination.pathname}${destination.search}${destination.hash}`
      )
      setIsDiscardDialogOpen(true)
    }

    document.addEventListener("click", interceptInternalLinks, true)
    return () =>
      document.removeEventListener("click", interceptInternalLinks, true)
  }, [hasUnsavedWork, isRedirecting])

  const handlePrintLabel = async () => {
    if (isBusy || isPrintingLabel) return
    setIsPrintingLabel(true)

    try {
      const values = getValues()
      const currency: LabelData["currency"] =
        values.pricing_currency === "USD" ? "USD" : "SYP"
      const divisor = currency === "USD" ? 100 : 1
      const rawPrice = Number(values.price ?? 0)
      const rawCompareAt =
        values.compare_at_price != null ? Number(values.compare_at_price) : null

      const label: LabelData = {
        name: (values.name ?? "").trim(),
        price: String(rawPrice / divisor),
        compareAtPrice:
          rawCompareAt != null && rawCompareAt > 0
            ? String(rawCompareAt / divisor)
            : null,
        currency,
        barcode: values.barcode?.trim() || null,
        sku: values.sku?.trim() || null,
        toSypLabel: (amount, curr) => {
          const syp =
            curr === "USD"
              ? toSypPrice({ price: amount * 100, pricingCurrency: "USD" })
              : Math.round(amount)
          const safe = Number.isFinite(syp) ? Math.round(syp) : 0
          return `${safe.toLocaleString("en-US")} ل.س`
        },
      }

      await printLabel(label)
    } catch (error) {
      console.error("[ProductForm] print label failed:", error)
      toast.error(t("PRINT_LABEL_ERROR"))
    } finally {
      setIsPrintingLabel(false)
    }
  }

  const getAssistantDraft = (
    lastKnown: ProductAssistantDraft | null
  ): ProductAssistantDraft => {
    const values = getValues()
    const currency = normalizePricingCurrency(values.pricing_currency)
    const known = <T,>(
      formField: keyof FormInputValues,
      draftField: ProductAssistantValueField,
      value: T
    ): T | null =>
      isEditing ||
      form.getFieldState(formField).isDirty ||
      (lastKnown?.[draftField] ?? null) !== null
        ? value
        : null
    const text = (value: string | null | undefined) => value || null
    const number = (value: unknown) =>
      typeof value === "number" && Number.isFinite(value) && value >= 0
        ? Math.round(value)
        : null
    const variants = values.variants ?? []

    return {
      ...createEmptyProductAssistantDraft(),
      name: text(values.name),
      slug: text(values.slug),
      sku: text(values.sku),
      barcode: text(values.barcode),
      image_url: text(values.default_image_url),
      pricing_currency: currency,
      price: known("price", "price", number(values.price)),
      compare_at_price: number(values.compare_at_price),
      pack_cost: number(values.pack_cost),
      units_per_pack: number(values.units_per_pack),
      stock_quantity: known(
        "stock_quantity",
        "stock_quantity",
        number(values.stock_quantity)
      ),
      track_inventory: known(
        "track_inventory",
        "track_inventory",
        values.track_inventory
      ),
      low_stock_threshold: known(
        "low_stock_threshold",
        "low_stock_threshold",
        number(values.low_stock_threshold)
      ),
      expiration_date: text(values.expiration_date),
      description: text(values.description),
      category_id: text(values.category_id),
      brand_id: text(values.brand_id),
      is_featured: known("is_featured", "is_featured", values.is_featured),
      is_active: known("is_active", "is_active", values.is_active),
      meta_title: text(values.meta_title),
      meta_description: text(values.meta_description),
      variants:
        variants.length === 0 ||
        variants.length > PRODUCT_ASSISTANT_VARIANTS_MAX
          ? null
          : variants.map((variant, index) => ({
              key: `v${index + 1}`,
              name: text(variant.name),
              attributes: variant.attributes ?? {},
              sku: text(variant.sku),
              barcode: text(variant.barcode),
              image_url: text(variant.image_url),
              pricing_currency: normalizePricingCurrency(
                variant.pricing_currency ?? currency
              ),
              price: number(variant.price),
              compare_at_price: number(variant.compare_at_price),
              pack_cost: number(variant.pack_cost),
              units_per_pack: number(variant.units_per_pack),
              stock_quantity: number(variant.stock_quantity),
              track_inventory: variant.track_inventory,
              low_stock_threshold: number(variant.low_stock_threshold),
              expiration_date: text(variant.expiration_date),
              is_active: variant.is_active,
              cleared_fields: undefined,
            })),
    }
  }

  const handleApplyProductAssistantDraft = (
    draft: ProductAssistantDraft,
    references: { category: Category | null; brand: BrandRecord | null },
    changedFields: ProductAssistantValueField[]
  ) => {
    const options = { shouldValidate: true, shouldDirty: true } as const
    const changed = new Set<ProductAssistantValueField>(changedFields)
    const { category, brand } = references

    if (category) {
      setAssistantCreatedCategories((current) =>
        current.some((item) => item.id === category.id)
          ? current
          : [...current, category]
      )
    }
    if (brand) {
      setAssistantCreatedBrands((current) =>
        current.some((item) => item.id === brand.id)
          ? current
          : [...current, brand]
      )
    }

    const write = <K extends keyof FormInputValues>(
      draftField: ProductAssistantValueField,
      formField: K,
      value: FormInputValues[K]
    ) => {
      if (changed.has(draftField)) {
        setValue(formField, value as never, options)
      }
    }

    const previousPackCost = getValues("pack_cost") ?? null
    const previousUnits = getValues("units_per_pack") ?? 1

    write("name", "name", draft.name ?? "")
    if (isEditing) {
      if (changed.has("slug") && draft.slug) {
        setValue("slug", draft.slug, options)
      }
    } else if (
      (changed.has("name") || changed.has("slug")) &&
      (!dirtyFields.slug || !isSlugLockedRef.current)
    ) {
      const slug =
        draft.slug ||
        generateSlug(draft.name ?? "") ||
        generateSlug(draft.sku ?? "")
      setValue("slug", slug, options)
    }

    write("sku", "sku", draft.sku ?? "")
    write("barcode", "barcode", draft.barcode ?? "")
    write("image_url", "default_image_url", draft.image_url ?? "")

    const productCurrency = normalizePricingCurrency(
      draft.pricing_currency ?? getValues("pricing_currency")
    )
    write("pricing_currency", "pricing_currency", productCurrency)

    const productPriceValue = resolveProductPrice(draft)
    if (
      changed.has("price") ||
      (changed.has("variants") && draft.price === null)
    ) {
      setValue(
        "price",
        productPriceValue != null ? Math.round(productPriceValue) : 0,
        options
      )
    }
    write(
      "pack_cost",
      "pack_cost",
      draft.pack_cost != null ? Math.round(draft.pack_cost) : null
    )
    write("units_per_pack", "units_per_pack", draft.units_per_pack ?? 1)
    write("stock_quantity", "stock_quantity", draft.stock_quantity ?? 0)
    write("track_inventory", "track_inventory", draft.track_inventory ?? false)
    write(
      "low_stock_threshold",
      "low_stock_threshold",
      draft.low_stock_threshold ?? 5
    )
    write("expiration_date", "expiration_date", draft.expiration_date ?? "")
    write("description", "description", draft.description)
    write("category_id", "category_id", draft.category_id ?? "")
    write("brand_id", "brand_id", draft.brand_id ?? "")
    write("is_featured", "is_featured", draft.is_featured ?? false)
    write("is_active", "is_active", draft.is_active ?? true)
    write("meta_title", "meta_title", draft.meta_title)
    write("meta_description", "meta_description", draft.meta_description)

    if (changed.has("compare_at_price")) {
      const effectivePrice = Number(getValues("price") ?? 0)
      setValue(
        "compare_at_price",
        draft.compare_at_price !== null &&
          draft.compare_at_price > effectivePrice
          ? Math.round(draft.compare_at_price)
          : null,
        options
      )
    } else {
      void trigger("compare_at_price")
    }

    const inheritedFields = [
      "price",
      "pricing_currency",
      "track_inventory",
      "low_stock_threshold",
      "pack_cost",
      "units_per_pack",
    ] as const
    if (
      changed.has("variants") ||
      (draft.variants?.length &&
        inheritedFields.some((field) => changed.has(field)))
    ) {
      const current = getValues("variants") ?? []
      const usedIds = new Set<string>()
      const takeId = (sku: string, name: string) => {
        const free = current.filter((item) => item.id && !usedIds.has(item.id))
        const match =
          free.find(
            (item) =>
              sku && item.sku?.trim().toUpperCase() === sku.trim().toUpperCase()
          ) ?? free.find((item) => name && item.name?.trim() === name.trim())
        if (match?.id) usedIds.add(match.id)
        return match?.id
      }

      const nextVariants = (draft.variants ?? []).map((variant, index) => {
        const vPrice = Math.round(variant.price ?? productPriceValue ?? 0)
        const currency = normalizePricingCurrency(
          variant.pricing_currency ?? productCurrency
        )
        const followsCost =
          currency === productCurrency &&
          (variant.pack_cost == null || variant.pack_cost === previousPackCost)
        const followsUnits =
          variant.units_per_pack == null ||
          variant.units_per_pack === previousUnits
        const packCost = followsCost
          ? (getValues("pack_cost") ?? null)
          : variant.pack_cost

        return {
          ...DEFAULT_VARIANT,
          id: takeId(
            variant.sku ?? "",
            variant.name ?? Object.values(variant.attributes).join(" / ")
          ),
          sku: variant.sku ?? "",
          barcode: variant.barcode ?? "",
          name: variant.name ?? Object.values(variant.attributes).join(" / "),
          attributes: variant.attributes,
          image_url: variant.image_url ?? "",
          pricing_currency: currency,
          price: vPrice,
          compare_at_price:
            variant.compare_at_price !== null &&
            variant.compare_at_price > vPrice
              ? Math.round(variant.compare_at_price)
              : null,
          pack_cost: normalizeMoneyAmount(packCost),
          units_per_pack: followsUnits
            ? (getValues("units_per_pack") ?? 1)
            : (variant.units_per_pack ?? 1),
          stock_quantity: variant.stock_quantity ?? 0,
          track_inventory:
            variant.track_inventory ?? draft.track_inventory ?? false,
          low_stock_threshold:
            variant.low_stock_threshold ?? draft.low_stock_threshold ?? 5,
          expiration_date: variant.expiration_date ?? "",
          is_active: variant.is_active ?? true,
          sort_order: index + 1,
        }
      })

      setValue("variants", nextVariants, options)
      setVariantsCount(nextVariants.length)
    }
  }

  async function onSubmit(data: FormOutputValues) {
    setErrorMessage(null)

    const showError = (message: string) => {
      setErrorMessage(message)
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
    const fallbackError = t(isEditing ? "UPDATE_ERROR" : "CREATE_ERROR")

    const normalizedPrice = normalizeMoneyAmount(data.price) ?? 0
    const productCurrency = normalizePricingCurrency(data.pricing_currency)
    const payload = {
      ...data,
      pricing_currency: productCurrency,
      barcode: data.barcode?.trim() || null,
      sku: data.sku?.trim() || null,
      price: normalizedPrice,
      compare_at_price: normalizeMoneyAmount(data.compare_at_price),
      pack_cost: normalizeMoneyAmount(data.pack_cost),
      units_per_pack: Math.max(1, Number(data.units_per_pack) || 1),
      expiration_date: data.expiration_date || null,
      description: data.description || null,
      meta_title: data.meta_title || null,
      meta_description: data.meta_description || null,
      variants: (data.variants ?? []).map((v, idx) => ({
        ...v,
        pricing_currency: normalizePricingCurrency(v.pricing_currency),
        sku: v.sku?.trim() || null,
        barcode: v.barcode?.trim() || null,
        name: v.name || "",
        attributes: v.attributes || {},
        image_url: v.image_url?.trim() || null,
        sort_order: idx + 1,
        price: normalizeMoneyAmount(v.price) ?? 0,
        compare_at_price: normalizeMoneyAmount(v.compare_at_price),
        pack_cost: normalizeMoneyAmount(v.pack_cost),
        units_per_pack: Math.max(1, Number(v.units_per_pack) || 1),
        expiration_date: v.expiration_date || null,
      })),
    } as CreateProductInput

    try {
      const result =
        isEditing && product
          ? await updateProduct({ ...payload, id: product.id })
          : await createProduct(payload)

      if (result.success) {
        setIsRedirecting(true)
        toast.success(t(isEditing ? "UPDATE_SUCCESS" : "CREATE_SUCCESS"))
        router.push("/dashboard/products")
        router.refresh()
        return
      }

      console.error("Submission Error:", result)
      showError(
        result.error
          ? t.has(result.error as never)
            ? t(result.error as never)
            : translateActionError(result.error)
          : fallbackError
      )
    } catch (error) {
      console.error("Submission Error:", error)
      showError(fallbackError)
    }
  }

  const onInvalid = () => {
    setErrorMessage(t("FORM_VALIDATION_ERROR"))

    window.setTimeout(() => {
      const invalidField = Array.from(
        formRef.current?.querySelectorAll<HTMLElement>(
          '[data-invalid="true"]'
        ) ?? []
      ).sort(
        (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top
      )[0]

      if (!invalidField) {
        window.scrollTo({ top: 0, behavior: "smooth" })
        return
      }
      invalidField.scrollIntoView({ behavior: "smooth", block: "center" })
      invalidField
        .querySelector<HTMLElement>("input, textarea, button")
        ?.focus({ preventScroll: true })
    }, 50)
  }

  const handleDiscard = () => {
    if (hasUnsavedWork) {
      setPendingHref(null)
      setIsDiscardDialogOpen(true)
      return
    }

    setIsRedirecting(true)
    router.back()
  }

  const handleConfirmDiscard = () => {
    setIsDiscardDialogOpen(false)
    setIsRedirecting(true)

    if (pendingHref) {
      router.push(pendingHref)
    } else {
      router.back()
    }
  }

  return (
    <>
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          if (event.target !== event.currentTarget) return
          event.preventDefault()
          if (isBusy) return
          void form.handleSubmit(onSubmit, onInvalid)(event)
        }}
        className="space-y-3"
      >
        {errorMessage && (
          <Alert
            variant="destructive"
            className="relative rounded-2xl border-0 bg-destructive/12 pe-9"
          >
            <AlertCircleIcon className="size-4" />
            <AlertTitle>{t("ALERT_TITLE")}</AlertTitle>
            <AlertDescription className="text-xs">
              {errorMessage}
            </AlertDescription>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="absolute inset-e-3 top-3 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-background/70 hover:text-foreground"
              aria-label={t("CLOSE_ERROR_ALERT")}
            >
              <XIcon className="size-4" />
            </button>
          </Alert>
        )}

        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
          <div className="contents lg:col-span-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
            <div className="order-0 min-w-0 lg:order-0">
              <SmartProductInput
                mode={isEditing ? "edit" : "create"}
                categories={assistantCategories}
                brands={brandsList}
                getFormDraft={getAssistantDraft}
                variantsLocked={variantsCount > PRODUCT_ASSISTANT_VARIANTS_MAX}
                onApply={handleApplyProductAssistantDraft}
                onPendingChange={setHasPendingAssistantDraft}
                disabled={isBusy}
              />
            </div>

            <BasicInfoSection
              control={control}
              setValue={setValue}
              getValues={getValues}
              isEditing={isEditing}
              isSlugDirty={Boolean(dirtyFields.slug)}
              isSlugLockedRef={isSlugLockedRef}
            />
            <MediaSection
              control={control}
              setValue={setValue}
              isBusy={isBusy}
            />

            <PricingSection
              control={control}
              setValue={setValue}
              getValues={getValues}
              trigger={trigger}
              isBusy={isBusy}
            />

            <InventorySection
              control={control}
              setValue={setValue}
              getValues={getValues}
            />

            <VariantsSection
              control={control}
              setValue={setValue}
              getValues={getValues}
              trigger={trigger}
              onVariantsCountChange={setVariantsCount}
            />
          </div>

          <SidebarSections
            control={control}
            setValue={setValue}
            getValues={getValues}
            setFocus={setFocus}
            setErrorMessage={setErrorMessage}
            categoriesList={categoriesList}
            categoryTree={categoryTree}
            brandsList={brandsList}
            isEditing={isEditing}
            isBusy={isBusy}
            isPrintingLabel={isPrintingLabel}
            onPrintLabel={() => void handlePrintLabel()}
            onDiscard={handleDiscard}
          />
        </div>
      </form>

      <AlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
      >
        <AlertDialogContent
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="flex max-h-[88dvh] flex-col gap-2.5 overflow-y-auto rounded-[2rem] border-0 bg-muted/60 p-2 text-start sm:p-3"
        >
          <AlertDialogHeader className="shrink-0 rounded-3xl bg-background px-5 py-4 text-start">
            <AlertDialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/12 text-destructive">
                <AlertTriangleIcon className="size-4" />
              </span>
              {t("UNSAVED_CHANGES_TITLE")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-start text-xs text-muted-foreground">
              {t("UNSAVED_CHANGES_DESCRIPTION")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="shrink-0 flex-col-reverse gap-2 rounded-3xl bg-background px-5 py-3.5 sm:flex-row sm:justify-end">
            <AlertDialogCancel
              className="h-9 rounded-full border-0 bg-muted/60 px-4 text-xs hover:bg-muted"
              onClick={() => setPendingHref(null)}
            >
              {t("KEEP_EDITING")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="h-9 rounded-full px-4 text-xs shadow-none"
              onClick={handleConfirmDiscard}
            >
              {t("DISCARD_CHANGES")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}