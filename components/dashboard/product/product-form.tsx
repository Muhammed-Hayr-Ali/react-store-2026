/**
 * @file components/dashboard/product/product-form.tsx
 * @role Form component for creating and updating products and optional variants
 *       with strict typing (no `any`) and bilingual support. The create flow has
 *       two views over one form state: the conversational assistant, which fills
 *       the form via `handleApplyProductAssistantDraft` (it never submits), and
 *       the sectioned manual form. The save bar is shared.
 * @inputs `product` (edit mode), `categories`, `brands` — supplied by the create/
 *         edit pages; the assistant receives the same category/brand lists.
 * @outputs Rendered product form, validated by `createProductSchema` through
 *          React Hook Form; calls `createProduct` / `updateProduct`, toasts, and
 *          redirects to the products table on success.
 */

"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Controller,
  useForm,
  useFieldArray,
  Control,
  useWatch,
  UseFormSetValue,
  UseFormTrigger,
  FieldError as RHFFieldError,
} from "react-hook-form"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { addYears, format, parseISO, startOfToday } from "date-fns"
import { ar as arabicDateLocale, enUS } from "date-fns/locale"
import slugify from "slugify"
import {
  CalendarIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
  PackageIcon,
  LayersIcon,
  ImageIcon,
  SparklesIcon,
  GlobeIcon,
  TagIcon,
  Wand2Icon,
  PencilIcon,
  AlertCircleIcon,
  CornerDownRightIcon,
  ImageOffIcon,
  BarcodeIcon,
  CheckIcon,
  ClipboardListIcon,
  BoxesIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { InputGroup, InputGroupTextarea } from "@/components/ui/input-group"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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

// Server actions
import { createProduct } from "@/lib/actions/products/mutations/create"
import { updateProduct } from "@/lib/actions/products/mutations/update"

// Types & schemas
import type {
  CreateProductInput,
  ProductWithRelations,
  ProductAssistantDraft,
} from "@/lib/actions/products/types"
import { createProductSchema } from "@/lib/actions/products/schemas"
import {
  generateDeterministicProductSku,
  generateRandomSku,
} from "@/lib/actions/products/sku"
import {
  resolveProductPrice,
  type ProductAssistantValueField,
} from "@/lib/actions/products/product-assistant-draft"

import { Category } from "@/lib/actions/categories"
import type { BrandRecord } from "@/lib/actions/brands/types"

import { CategoryFormSheet } from "@/components/dashboard/categories/category-form-sheet"
import { DeleteCategoryDialog } from "@/components/dashboard/categories/delete-category-dialog"
import { BrandFormSheet } from "@/components/dashboard/brands/brand-form-sheet"
import { DeleteBrandDialog } from "@/components/dashboard/brands/delete-brand-dialog"
import { SmartProductInput } from "@/components/dashboard/product/smart-product-input"
import { AspectRatio } from "@/components/ui/aspect-ratio"

type FormInputValues = z.input<typeof createProductSchema>
type FormOutputValues = z.output<typeof createProductSchema>

type ProductVariantRecord = {
  id: string
  sku?: string | null
  barcode?: string | null
  name?: string | null
  attributes?: Record<string, string> | null
  image_url?: string | null
  price: number | string
  compare_at_price?: number | string | null
  stock_quantity?: number | null
  track_inventory?: boolean | null
  low_stock_threshold?: number | null
  expiration_date?: string | null
  is_active?: boolean | null
  sort_order?: number | null
}

interface CategoryTreeRow {
  category: Category
  depth: number
}

function flattenCategoryTree(categories: Category[]): CategoryTreeRow[] {
  const categoryIds = new Set(categories.map((category) => category.id))
  const childrenByParent = new Map<string | null, Category[]>()

  for (const category of categories) {
    const parentId =
      category.parent_id &&
      category.parent_id !== category.id &&
      categoryIds.has(category.parent_id)
        ? category.parent_id
        : null
    const siblings = childrenByParent.get(parentId) ?? []
    siblings.push(category)
    childrenByParent.set(parentId, siblings)
  }

  const sortCategories = (items: Category[]) =>
    items.sort(
      (left, right) =>
        (left.sort_order ?? 0) - (right.sort_order ?? 0) ||
        left.name.localeCompare(right.name)
    )
  const rows: CategoryTreeRow[] = []
  const visited = new Set<string>()

  const addBranch = (category: Category, depth: number) => {
    if (visited.has(category.id)) return
    visited.add(category.id)
    rows.push({ category, depth })

    for (const child of sortCategories(
      childrenByParent.get(category.id) ?? []
    )) {
      addBranch(child, depth + 1)
    }
  }

  for (const root of sortCategories(childrenByParent.get(null) ?? [])) {
    addBranch(root, 0)
  }

  for (const category of sortCategories([...categories])) {
    addBranch(category, 0)
  }

  return rows
}

function ProductFieldError({ error }: { error?: RHFFieldError }) {
  const t = useTranslations("ProductForm")

  if (!error) return null

  const message = error.message ?? ""
  const translatedMessage =
    message && t.has(message as never) ? t(message as never) : message

  return <FieldError errors={[{ ...error, message: translatedMessage }]} />
}

const DEFAULT_VARIANT: NonNullable<FormInputValues["variants"]>[number] = {
  sku: "",
  barcode: "",
  name: "",
  attributes: {},
  image_url: "",
  price: 0,
  compare_at_price: null,
  stock_quantity: 0,
  track_inventory: true,
  low_stock_threshold: 5,
  expiration_date: "",
  is_active: true,
  sort_order: 1,
}

const CARD_CLASS =
  "min-w-0 scroll-mt-6 rounded-xl border border-border bg-card p-5 shadow-xs"

const PRESET_ATTRIBUTE_KEYS = ["color", "weight", "size", "flavor", "material"]

type NumberInputProps = Omit<
  React.ComponentProps<typeof Input>,
  "value" | "onChange" | "type"
> & {
  value: number | null | undefined
  emptyValue: number | null
  onValueChange: (value: number | null) => void
}

function NumberInput({
  value,
  emptyValue,
  onValueChange,
  onBlur,
  ...props
}: NumberInputProps) {
  const [draft, setDraft] = React.useState<string | null>(null)

  return (
    <Input
      {...props}
      type="number"
      value={draft ?? value ?? ""}
      onChange={(e) => {
        const raw = e.target.value
        setDraft(raw)
        onValueChange(raw === "" ? emptyValue : Number(raw))
      }}
      onFocus={(e) => e.target.select()}
      onBlur={(e) => {
        setDraft(null)
        onBlur?.(e)
      }}
      onWheel={(e) => e.currentTarget.blur()}
    />
  )
}

function generateSlug(name: string): string {
  return slugify(name, {
    lower: true,
    strict: true,
    replacement: "-",
    trim: true,
  })
}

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
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isRedirecting, setIsRedirecting] = React.useState(false)
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = React.useState(false)
  const [pendingHref, setPendingHref] = React.useState<string | null>(null)
  const [isExpirationPickerOpen, setIsExpirationPickerOpen] =
    React.useState(false)
  const [failedDefaultImageUrl, setFailedDefaultImageUrl] = React.useState<
    string | null
  >(null)
  const [assistantCreatedCategories, setAssistantCreatedCategories] = React.useState<
    Category[]
  >([])
  const [assistantCreatedBrands, setAssistantCreatedBrands] = React.useState<
    BrandRecord[]
  >([])
  const formRef = React.useRef<HTMLFormElement>(null)
  const [mode, setMode] = React.useState<"assistant" | "form">(
    product ? "form" : "assistant"
  )
  const [hasPendingAssistantDraft, setHasPendingAssistantDraft] =
    React.useState(false)

  const expirationMinDate = startOfToday()
  const expirationMaxDate = addYears(expirationMinDate, 10)

  const isEditing = Boolean(product)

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

  const [brandModal, setBrandModal] = React.useState<{
    type: "create" | "update" | "delete" | null
    data: BrandRecord | null
  }>({ type: null, data: null })

  const [categoryModal, setCategoryModal] = React.useState<{
    type: "create" | "update" | "delete" | null
    data: Category | null
  }>({ type: null, data: null })

  const rawVariants = (product?.product_variants ??
    []) as ProductVariantRecord[]

  const initialVariants: NonNullable<FormInputValues["variants"]> =
    rawVariants.length === 0
      ? []
      : (() => {
          const sortedVariants = [...rawVariants].sort(
            (a: ProductVariantRecord, b: ProductVariantRecord) =>
              (a.sort_order ?? 0) - (b.sort_order ?? 0)
          )
          return sortedVariants.map((v: ProductVariantRecord, idx: number) => ({
            sku: v.sku ? String(v.sku).toUpperCase() : "",
            barcode: v.barcode ?? "",
            name: v.name || "",
            attributes: (v.attributes ?? {}) as Record<string, string>,
            image_url: v.image_url ?? "",
            price: Number(v.price) / 100,
            compare_at_price:
              v.compare_at_price != null
                ? Number(v.compare_at_price) / 100
                : null,
            stock_quantity: Number(v.stock_quantity ?? 0),
            track_inventory: Boolean(v.track_inventory),
            low_stock_threshold: Number(v.low_stock_threshold ?? 5),
            expiration_date: v.expiration_date ?? "",
            is_active: Boolean(v.is_active),
            sort_order: v.sort_order || idx + 1,
          }))
        })()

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
      default_price:
        product?.default_price != null
          ? Number(product.default_price) / 100
          : null,
      price: product?.price != null ? Number(product.price) / 100 : 0,
      compare_at_price:
        product?.compare_at_price != null
          ? Number(product.compare_at_price) / 100
          : null,
      stock_quantity: Number(product?.stock_quantity ?? 0),
      low_stock_threshold: Number(product?.low_stock_threshold ?? 5),
      track_inventory: product?.track_inventory ?? true,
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
    formState: { isSubmitting, isDirty, dirtyFields, errors },
    control,
    setValue,
    setFocus,
    getValues,
    trigger,
  } = form

  const isBusy = isSubmitting || isRedirecting
  // An assistant draft that was not applied yet is also unsaved work.
  const hasUnsavedWork = isDirty || hasPendingAssistantDraft
  const isSlugLockedRef = React.useRef(isEditing)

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

  const {
    fields: variantFields,
    append: appendVariant,
    remove: removeVariant,
    insert: insertVariant,
    replace: replaceVariants,
  } = useFieldArray({
    control,
    name: "variants",
  })

  const descriptionValue = useWatch({ control, name: "description" }) || ""
  const currentProductName = useWatch({ control, name: "name" }) || ""
  const defaultImageUrl =
    useWatch({ control, name: "default_image_url" }) || ""
  const productTracksInventory =
    useWatch({ control, name: "track_inventory" }) ?? true
  const selectedBrandId = useWatch({ control, name: "brand_id" })
  const selectedCategoryId = useWatch({ control, name: "category_id" })
  const slugValue = useWatch({ control, name: "slug" }) || ""
  const priceValue = Number(useWatch({ control, name: "price" }) ?? 0)
  const compareAtValue = useWatch({ control, name: "compare_at_price" })
  const metaTitleValue = useWatch({ control, name: "meta_title" }) || ""
  const metaDescriptionValue =
    useWatch({ control, name: "meta_description" }) || ""
  const discountPercent =
    priceValue > 0 && compareAtValue && Number(compareAtValue) > priceValue
      ? Math.round((1 - priceValue / Number(compareAtValue)) * 100)
      : null

  const hasDefaultImageError =
    Boolean(defaultImageUrl) && failedDefaultImageUrl === defaultImageUrl

  const selectedCategoryObject =
    categoriesList.find((cat) => cat.id === selectedCategoryId) || null

  const selectedBrandObject =
    brandsList.find((b) => b.id === selectedBrandId) || null

  const handleGenerateProductSku = () => {
    const newSku = generateRandomSku(currentProductName)
    setValue("sku", newSku, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  const handleGenerateAllSeo = () => {
    if (!currentProductName.trim()) {
      toast.error(t("ENTER_NAME_FOR_SEO_ERROR"))
      setFocus("name")
      return
    }

    setErrorMessage(null)

    const brandSuffix = selectedBrandObject
      ? ` | ${locale === "ar" && selectedBrandObject.name_ar ? selectedBrandObject.name_ar : selectedBrandObject.name}`
      : ""
    const generatedTitle = `${currentProductName.trim()}${brandSuffix}`.slice(
      0,
      70
    )

    let generatedDescription = ""
    if (descriptionValue.trim()) {
      const cleanDesc = descriptionValue.replace(/\s+/g, " ").trim()
      generatedDescription =
        cleanDesc.length > 157 ? `${cleanDesc.slice(0, 157)}...` : cleanDesc
    } else {
      const categoryName = selectedCategoryObject
        ? locale === "ar" && selectedCategoryObject.name_ar
          ? selectedCategoryObject.name_ar
          : selectedCategoryObject.name
        : ""
      const brandName = selectedBrandObject
        ? locale === "ar" && selectedBrandObject.name_ar
          ? selectedBrandObject.name_ar
          : selectedBrandObject.name
        : ""

      const categoryPart = categoryName ? ` in ${categoryName}` : ""
      const brandPart = brandName ? ` by ${brandName}` : ""

      generatedDescription = (
        locale === "ar"
          ? `تسوق ${currentProductName.trim()}${brandName ? ` من ${brandName}` : ""}${categoryName ? ` ضمن ${categoryName}` : ""}. جودة عالية وأسعار مناسبة مع توصيل سريع وموثوق.`
          : `Shop ${currentProductName.trim()}${brandPart}${categoryPart}. High quality at the best prices with fast and reliable delivery.`
      ).slice(0, 160)
    }

    const previousTitle = getValues("meta_title")
    const previousDescription = getValues("meta_description")

    setValue("meta_title", generatedTitle, {
      shouldValidate: true,
      shouldDirty: true,
    })
    setValue("meta_description", generatedDescription, {
      shouldValidate: true,
      shouldDirty: true,
    })
    toast.success(t("SEO_GENERATED_SUCCESS"), {
      action:
        previousTitle || previousDescription
          ? {
              label: t("UNDO"),
              onClick: () => {
                setValue("meta_title", previousTitle, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
                setValue("meta_description", previousDescription, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              },
            }
          : undefined,
    })
  }

  async function onSubmit(data: FormOutputValues) {
    setErrorMessage(null)

    const payload: CreateProductInput = {
      ...data,
      barcode: data.barcode?.trim() || null,
      sku: data.sku?.trim() || null,
      default_price:
        data.default_price !== null && data.default_price !== undefined
          ? Math.round(Number(data.default_price) * 100)
          : null,
      price: Math.round(Number(data.price) * 100),
      compare_at_price:
        data.compare_at_price !== null && data.compare_at_price !== undefined
          ? Math.round(Number(data.compare_at_price) * 100)
          : null,
      expiration_date: data.expiration_date || null,
      description: data.description || null,
      meta_title: data.meta_title || null,
      meta_description: data.meta_description || null,
      variants: (data.variants ?? []).map((v, idx) => ({
        ...v,
        sku: v.sku?.trim() || null,
        barcode: v.barcode?.trim() || null,
        name: v.name || "",
        attributes: v.attributes || {},
        image_url: v.image_url?.trim() || null,
        sort_order: idx + 1,
        price: Math.round(Number(v.price) * 100),
        compare_at_price:
          v.compare_at_price !== null && v.compare_at_price !== undefined
            ? Math.round(Number(v.compare_at_price) * 100)
            : null,
        expiration_date: v.expiration_date || null,
      })),
    }

    const showError = (message: string) => {
      setErrorMessage(message)
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
    const fallbackError = t(isEditing ? "UPDATE_ERROR" : "CREATE_ERROR")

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
        result.error && t.has(result.error as never)
          ? t(result.error as never)
          : fallbackError
      )
    } catch (error) {
      console.error("Submission Error:", error)
      showError(fallbackError)
    }
  }

  const onInvalid = () => {
    setErrorMessage(t("FORM_VALIDATION_ERROR"))
    // Hidden fields cannot be scrolled to or focused.
    setMode("form")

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

  const handleRemoveVariant = (index: number) => {
    const removed = getValues(`variants.${index}`)
    removeVariant(index)

    if (!removed) return

    toast(t("VARIANT_REMOVED"), {
      action: {
        label: t("UNDO"),
        onClick: () => {
          insertVariant(index, removed)
        },
      },
    })
  }

  /**
   * يطبّق مسودة المساعد على النموذج فقط (بلا إرسال تلقائي).
   * تُكتب فقط الحقول التي تغيّرت منذ آخر تطبيق، حتى لا تُمحى التعديلات
   * اليدوية. الحقل الذي أصبح `null` يعود إلى قيمته الافتراضية.
   * الأسعار هنا بالوحدة الكبرى (التحويل ×100 يحدث في `onSubmit` فقط).
   */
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

    write("name", "name", draft.name ?? "")
    // نفس سلوك الكتابة اليدوية: لا يُستبدل رابط عدّله المستخدم بنفسه.
    if (
      (changed.has("name") || changed.has("slug")) &&
      !isEditing &&
      (!dirtyFields.slug || !isSlugLockedRef.current)
    ) {
      // الأسماء غير اللاتينية قد لا تنتج رابطاً، فيُستخدم SKU كبديل.
      const slug =
        draft.slug ||
        generateSlug(draft.name ?? "") ||
        generateSlug(draft.sku ?? "")
      setValue("slug", slug, options)
    }

    write(
      "sku",
      "sku",
      draft.sku ??
        (draft.name ? generateDeterministicProductSku(draft.name) : "")
    )
    write("barcode", "barcode", draft.barcode ?? "")
    if (changed.has("image_url")) setFailedDefaultImageUrl(null)
    write("image_url", "default_image_url", draft.image_url ?? "")

    const productPrice = resolveProductPrice(draft)
    if (changed.has("price") || (changed.has("variants") && draft.price === null)) {
      setValue("price", productPrice ?? 0, options)
    }
    write("stock_quantity", "stock_quantity", draft.stock_quantity ?? 0)
    write("track_inventory", "track_inventory", draft.track_inventory ?? true)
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

    // السعر المقارن يُطبَّق فقط إن بقي أكبر من السعر الفعلي بعد التطبيق،
    // حتى لا يُدخل النموذج في خطأ `COMPARE_AT_PRICE_MUST_BE_GREATER`.
    if (changed.has("compare_at_price")) {
      const effectivePrice = Number(getValues("price") ?? 0)
      setValue(
        "compare_at_price",
        draft.compare_at_price !== null &&
          draft.compare_at_price > effectivePrice
          ? draft.compare_at_price
          : null,
        options
      )
    } else {
      void trigger("compare_at_price")
    }

    // المتغيرات ترث بعض قيم المنتج، لذا يُعاد بناؤها عند تغيّرها.
    const inheritedFields = [
      "price",
      "track_inventory",
      "low_stock_threshold",
    ] as const
    if (
      changed.has("variants") ||
      (draft.variants?.length &&
        inheritedFields.some((field) => changed.has(field)))
    ) {
      replaceVariants(
        (draft.variants ?? []).map((variant, index) => {
          const price = variant.price ?? productPrice ?? 0
          return {
            ...DEFAULT_VARIANT,
            sku: variant.sku ?? "",
            barcode: variant.barcode ?? "",
            name: variant.name ?? Object.values(variant.attributes).join(" / "),
            attributes: variant.attributes,
            image_url: variant.image_url ?? "",
            price,
            compare_at_price:
              variant.compare_at_price !== null &&
              variant.compare_at_price > price
                ? variant.compare_at_price
                : null,
            stock_quantity: variant.stock_quantity ?? 0,
            track_inventory:
              variant.track_inventory ?? draft.track_inventory ?? true,
            low_stock_threshold:
              variant.low_stock_threshold ?? draft.low_stock_threshold ?? 5,
            expiration_date: variant.expiration_date ?? "",
            is_active: variant.is_active ?? true,
            sort_order: index + 1,
          }
        })
      )
    }
  }

  const renderOrganizationFields = () => (
    <FieldGroup className="space-y-3.5">
      {/* Category */}
      <Controller
        name="category_id"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel className="text-xs">
              {t("CATEGORY")} <span className="text-destructive">*</span>
            </FieldLabel>

            <div className="flex items-center gap-1.5">
              <Select
                onValueChange={(val) =>
                  val && field.onChange(val === "none" ? "" : val)
                }
                value={field.value || "none"}
              >
                <SelectTrigger
                  aria-invalid={fieldState.invalid}
                  className="min-w-0 flex-1 text-xs"
                >
                  <SelectValue placeholder={t("SELECT_CATEGORY")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("SELECT_CATEGORY")}</SelectItem>
                  {categoryTree.map(({ category, depth }) => {
                    const displayName =
                      locale === "ar" && category.name_ar
                        ? category.name_ar
                        : category.name
                    return (
                      <SelectItem
                        key={category.id}
                        value={category.id}
                        disabled={category.is_active !== true}
                        style={{ paddingInlineStart: `${8 + depth * 16}px` }}
                      >
                        {depth > 0 && (
                          <CornerDownRightIcon
                            className="size-3 text-muted-foreground rtl:-scale-x-100"
                            aria-hidden="true"
                          />
                        )}
                        <span>{displayName}</span>
                        {category.is_active !== true && (
                          <span className="text-muted-foreground">
                            ({t("INACTIVE_CATEGORY")})
                          </span>
                        )}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>

              <CategoryFormSheet
                open={categoryModal.type === "create"}
                category={null}
                categories={categoriesList}
                categoryImages={[]}
                onOpenChange={(open) =>
                  setCategoryModal(
                    open
                      ? { type: "create", data: null }
                      : { type: null, data: null }
                  )
                }
                onSaved={() => {
                  setCategoryModal({ type: null, data: null })
                  router.refresh()
                }}
                trigger={
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    title={t("CREATE_CATEGORY")}
                    aria-label={t("CREATE_CATEGORY")}
                    className="shrink-0 cursor-pointer"
                  >
                    <PlusIcon className="size-3.5" />
                  </Button>
                }
              />

              {selectedCategoryObject && (
                <>
                  <CategoryFormSheet
                    open={
                      categoryModal.type === "update" &&
                      categoryModal.data?.id === selectedCategoryObject.id
                    }
                    category={selectedCategoryObject}
                    categories={categoriesList}
                    categoryImages={[]}
                    onOpenChange={(open) =>
                      setCategoryModal(
                        open
                          ? { type: "update", data: selectedCategoryObject }
                          : { type: null, data: null }
                      )
                    }
                    onSaved={() => {
                      setCategoryModal({ type: null, data: null })
                      router.refresh()
                    }}
                    trigger={
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        title={t("EDIT_CATEGORY")}
                        aria-label={t("EDIT_CATEGORY")}
                        className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                    }
                  />

                  <DeleteCategoryDialog
                    category={selectedCategoryObject}
                    open={
                      categoryModal.type === "delete" &&
                      categoryModal.data?.id === selectedCategoryObject.id
                    }
                    onOpenChange={(open) =>
                      setCategoryModal(
                        open
                          ? { type: "delete", data: selectedCategoryObject }
                          : { type: null, data: null }
                      )
                    }
                    onDeleted={(deletedCategory) => {
                      if (
                        form.getValues("category_id") === deletedCategory.id
                      ) {
                        setValue("category_id", "", {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                      setCategoryModal({ type: null, data: null })
                      router.refresh()
                    }}
                  >
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      title={t("DELETE_CATEGORY")}
                      aria-label={t("DELETE_CATEGORY")}
                      className="shrink-0 cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  </DeleteCategoryDialog>
                </>
              )}
            </div>

            {fieldState.invalid && (
              <ProductFieldError error={fieldState.error} />
            )}
          </Field>
        )}
      />

      {/* Brand */}
      <Controller
        name="brand_id"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel className="text-xs">
              {t("BRAND")} <span className="text-destructive">*</span>
            </FieldLabel>

            <div className="flex items-center gap-1.5">
              <Select
                onValueChange={(val) => val && field.onChange(val)}
                value={field.value || ""}
              >
                <SelectTrigger
                  aria-invalid={fieldState.invalid}
                  className="min-w-0 flex-1 text-xs"
                >
                  <SelectValue placeholder={t("SELECT_BRAND")} />
                </SelectTrigger>
                <SelectContent>
                  {brandsList.map((brand) => {
                    const displayBrandName =
                      locale === "ar" && brand.name_ar
                        ? brand.name_ar
                        : brand.name
                    return (
                      <SelectItem key={brand.id} value={brand.id}>
                        {displayBrandName}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>

              <BrandFormSheet
                open={brandModal.type === "create"}
                brand={null}
                brandImages={[]}
                onOpenChange={(open) =>
                  setBrandModal(
                    open
                      ? { type: "create", data: null }
                      : { type: null, data: null }
                  )
                }
                onSaved={(savedBrand) => {
                  setValue("brand_id", savedBrand.id, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                  setBrandModal({ type: null, data: null })
                  router.refresh()
                }}
                trigger={
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    title={t("CREATE_BRAND")}
                    aria-label={t("CREATE_BRAND")}
                    className="shrink-0 cursor-pointer"
                  >
                    <PlusIcon className="size-3.5" />
                  </Button>
                }
              />

              {selectedBrandObject && (
                <>
                  <BrandFormSheet
                    open={
                      brandModal.type === "update" &&
                      brandModal.data?.id === selectedBrandObject.id
                    }
                    brand={selectedBrandObject}
                    brandImages={[]}
                    onOpenChange={(open) =>
                      setBrandModal(
                        open
                          ? { type: "update", data: selectedBrandObject }
                          : { type: null, data: null }
                      )
                    }
                    onSaved={() => {
                      setBrandModal({ type: null, data: null })
                      router.refresh()
                    }}
                    trigger={
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        title={t("EDIT_BRAND")}
                        aria-label={t("EDIT_BRAND")}
                        className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                    }
                  />

                  <DeleteBrandDialog
                    brand={selectedBrandObject}
                    open={
                      brandModal.type === "delete" &&
                      brandModal.data?.id === selectedBrandObject.id
                    }
                    onOpenChange={(open) =>
                      setBrandModal(
                        open
                          ? { type: "delete", data: selectedBrandObject }
                          : { type: null, data: null }
                      )
                    }
                    onDeleted={(deletedBrand) => {
                      if (form.getValues("brand_id") === deletedBrand.id) {
                        setValue("brand_id", "", {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                      setBrandModal({ type: null, data: null })
                      router.refresh()
                    }}
                  >
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      title={t("DELETE_BRAND")}
                      aria-label={t("DELETE_BRAND")}
                      className="shrink-0 cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  </DeleteBrandDialog>
                </>
              )}
            </div>
            {fieldState.invalid && (
              <ProductFieldError error={fieldState.error} />
            )}
          </Field>
        )}
      />
    </FieldGroup>
  )

  const hasError = (...fields: (keyof FormInputValues)[]) =>
    fields.some((field) => Boolean(errors[field]))
  const sections = [
    {
      id: "section-basics",
      label: t("BASIC_INFORMATION"),
      icon: PackageIcon,
      invalid: hasError(
        "name",
        "slug",
        "default_image_url",
        "barcode",
        "sku",
        "description"
      ),
      complete: Boolean(currentProductName && slugValue && defaultImageUrl),
    },
    {
      id: "section-pricing",
      label: t("PRICING_INVENTORY"),
      icon: BoxesIcon,
      invalid: hasError(
        "price",
        "compare_at_price",
        "stock_quantity",
        "low_stock_threshold",
        "expiration_date"
      ),
      complete: priceValue > 0,
    },
    {
      id: "section-organization",
      label: t("ORGANIZATION"),
      icon: TagIcon,
      invalid: hasError("category_id", "brand_id"),
      complete: Boolean(selectedCategoryId && selectedBrandId),
    },
    {
      id: "section-variants",
      label: t("VARIANTS_PRICING"),
      icon: LayersIcon,
      invalid: hasError("variants"),
      complete: variantFields.length > 0,
    },
    {
      id: "section-seo",
      label: t("SEO_DETAILS"),
      icon: GlobeIcon,
      invalid: hasError("meta_title", "meta_description"),
      complete: Boolean(metaTitleValue && metaDescriptionValue),
    },
    {
      id: "section-status",
      label: t("PRODUCT_STATUS"),
      icon: SparklesIcon,
      invalid: false,
      complete: false,
    },
  ]
  const requiredValues = [
    currentProductName.trim(),
    slugValue,
    defaultImageUrl,
    priceValue > 0,
    selectedCategoryId,
    selectedBrandId,
  ]
  const completedRequired = requiredValues.filter(Boolean).length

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
        className="space-y-6"
      >
        {errorMessage && (
          <Alert variant="destructive" className="relative pe-9">
            <AlertCircleIcon className="size-4" />
            <AlertTitle>{t("ALERT_TITLE")}</AlertTitle>
            <AlertDescription className="text-xs">
              {errorMessage}
            </AlertDescription>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="absolute end-3 top-3 cursor-pointer text-muted-foreground hover:text-foreground"
              aria-label={t("CLOSE_ERROR_ALERT")}
            >
              <XIcon className="size-4" />
            </button>
          </Alert>
        )}

        {!isEditing && (
          <div
            className="grid w-full grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1 sm:w-fit"
            role="tablist"
          >
            {(
              [
                ["assistant", "MODE_ASSISTANT", SparklesIcon],
                ["form", "MODE_FORM", ClipboardListIcon],
              ] as const
            ).map(([value, labelKey, Icon]) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`product-tab-${value}`}
                aria-selected={mode === value}
                aria-controls={`product-panel-${value}`}
                onClick={() => setMode(value)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                  mode === value
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {t(labelKey)}
              </button>
            ))}
          </div>
        )}

        {/* Both views stay mounted so the conversation survives switching. */}
        {!isEditing && (
          <div
            id="product-panel-assistant"
            role="tabpanel"
            aria-labelledby="product-tab-assistant"
            hidden={mode !== "assistant"}
          >
            <SmartProductInput
              categories={assistantCategories}
              brands={brandsList}
              onApply={handleApplyProductAssistantDraft}
              onPendingChange={setHasPendingAssistantDraft}
              onReview={() => {
                setMode("form")
                window.scrollTo({ top: 0, behavior: "smooth" })
              }}
              disabled={isBusy}
            />
          </div>
        )}

        <div
          id="product-panel-form"
          role={isEditing ? undefined : "tabpanel"}
          aria-labelledby={isEditing ? undefined : "product-tab-form"}
          hidden={mode !== "form"}
        >
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
            <nav
              aria-label={t("SECTION_NAV_LABEL")}
              className="flex min-w-0 gap-1.5 overflow-x-auto pb-1 lg:sticky lg:top-6 lg:flex-col lg:overflow-visible"
            >
              {sections.map(({ id, label, icon: Icon, invalid, complete }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    document
                      .getElementById(id)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                  className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-start text-xs font-medium text-foreground hover:bg-muted/60 lg:border-transparent lg:bg-transparent"
                >
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="flex-1 whitespace-nowrap lg:whitespace-normal">
                    {label}
                  </span>
                  {invalid ? (
                    <AlertCircleIcon
                      className="size-3.5 shrink-0 text-destructive"
                      aria-label={t("SECTION_HAS_ERRORS")}
                    />
                  ) : complete ? (
                    <CheckIcon
                      className="size-3.5 shrink-0 text-primary"
                      aria-label={t("SECTION_COMPLETE")}
                    />
                  ) : null}
                </button>
              ))}
            </nav>

            <div className="flex min-w-0 flex-col gap-6">
            {/* Basic Information */}
            <div id="section-basics" className={CARD_CLASS}>
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <PackageIcon className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("BASIC_INFORMATION")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("BASIC_INFORMATION_DESCRIPTION")}
                  </p>
                </div>
              </div>

              <FieldGroup className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Product Name */}
                  <Controller
                    name="name"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="product-name" className="text-xs">
                          {t("PRODUCT_NAME")}{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          {...field}
                          id="product-name"
                          placeholder={t("PRODUCT_NAME_PLACEHOLDER")}
                          className="text-xs"
                          onChange={(e) => {
                            field.onChange(e)
                            if (
                              !isEditing &&
                              (!dirtyFields.slug || !isSlugLockedRef.current)
                            ) {
                              setValue("slug", generateSlug(e.target.value), {
                                shouldValidate: true,
                                shouldDirty: true,
                              })
                            }
                          }}
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  {/* URL Slug */}
                  <Controller
                    name="slug"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="product-slug" className="text-xs">
                          {t("URL_SLUG")}{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          {...field}
                          id="product-slug"
                          placeholder={t("URL_SLUG_PLACEHOLDER")}
                          className="font-mono text-xs"
                          dir="ltr"
                          onChange={(e) => {
                            isSlugLockedRef.current =
                              isEditing || e.target.value !== ""
                            field.onChange(e)
                          }}
                          onBlur={() => {
                            const cleanSlug = generateSlug(field.value ?? "")
                            if (cleanSlug && cleanSlug !== field.value) {
                              field.onChange(cleanSlug)
                            }
                            field.onBlur()
                          }}
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />
                </div>

                {/* Default Product Image (Required) */}
                <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/10 p-4 sm:flex-row">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background text-muted-foreground">
                    <AspectRatio
                      ratio={1 / 1}
                      className="flex w-full items-center justify-center"
                    >
                      {hasDefaultImageError ? (
                        <ImageOffIcon className="size-6 stroke-[1.5] text-destructive" />
                      ) : defaultImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={defaultImageUrl}
                          src={defaultImageUrl}
                          alt={t("IMAGE_PREVIEW")}
                          className="size-full object-cover"
                          onLoad={() => setFailedDefaultImageUrl(null)}
                          onError={() =>
                            setFailedDefaultImageUrl(defaultImageUrl)
                          }
                        />
                      ) : (
                        <ImageIcon className="size-6 stroke-[1.5]" />
                      )}
                    </AspectRatio>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <Controller
                      name="default_image_url"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                          <FieldLabel
                            htmlFor="product-default-image"
                            className="text-xs"
                          >
                            {t("IMAGE_URL")}{" "}
                            <span className="text-destructive">*</span>
                          </FieldLabel>
                          <Input
                            {...field}
                            id="product-default-image"
                            value={field.value ?? ""}
                            onChange={(e) => {
                              setFailedDefaultImageUrl(null)
                              field.onChange(e)
                            }}
                            placeholder="https://example.com/images/product.jpg"
                            className="h-8 text-xs"
                            type="url"
                            dir="ltr"
                          />
                          {hasDefaultImageError && !fieldState.invalid && (
                            <p className="text-[11px] text-destructive">
                              {t("IMAGE_LOAD_ERROR")}
                            </p>
                          )}
                          {fieldState.invalid && (
                            <ProductFieldError error={fieldState.error} />
                          )}
                        </Field>
                      )}
                    />
                  </div>
                </div>

                {/* Barcode & Optional Product SKU */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Controller
                    name="barcode"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel
                          htmlFor="product-barcode"
                          className="flex items-center gap-1.5 text-xs"
                        >
                          <BarcodeIcon className="size-3.5 text-muted-foreground" />
                          <span>Barcode</span>
                        </FieldLabel>
                        <Input
                          {...field}
                          id="product-barcode"
                          value={field.value ?? ""}
                          placeholder="6210000000000"
                          className="font-mono text-xs"
                          dir="ltr"
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  <Controller
                    name="sku"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="product-sku" className="text-xs">
                          {t("SKU_CODE")} ({t("OPTIONAL")})
                        </FieldLabel>
                        <div className="relative">
                          <Input
                            {...field}
                            id="product-sku"
                            value={field.value ?? ""}
                            placeholder={t("SKU_PLACEHOLDER")}
                            className="pr-8 font-mono text-xs"
                            dir="ltr"
                            onChange={(e) => {
                              const input = e.target
                              const caret = input.selectionStart
                              const sku = input.value
                                .replace(/\s/g, "-")
                                .toUpperCase()
                              field.onChange(sku)
                              window.requestAnimationFrame(() =>
                                input.setSelectionRange(caret, caret)
                              )
                            }}
                          />
                          <div className="pointer-events-none absolute inset-y-0 right-1 flex items-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={handleGenerateProductSku}
                              title={t("GENERATE_SKU")}
                              aria-label={t("GENERATE_SKU")}
                              className="pointer-events-auto size-6 cursor-pointer text-muted-foreground transition-none hover:text-primary"
                            >
                              <Wand2Icon className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />
                </div>

                {/* Description */}
                <Controller
                  name="description"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <div className="flex items-center justify-between">
                        <FieldLabel
                          htmlFor="product-description"
                          className="text-xs"
                        >
                          {t("DESCRIPTION")}
                        </FieldLabel>
                        <span
                          className={`text-[10px] tabular-nums ${descriptionValue.length > 500 ? "text-destructive" : "text-muted-foreground"}`}
                        >
                          {descriptionValue.length}/500
                        </span>
                      </div>
                      <InputGroup className="bg-background">
                        <InputGroupTextarea
                          {...field}
                          id="product-description"
                          value={field.value ?? ""}
                          onChange={(e) =>
                            field.onChange(e.target.value || null)
                          }
                          placeholder={t("DESCRIPTION_PLACEHOLDER")}
                          rows={4}
                          maxLength={500}
                          className="resize-y text-xs"
                        />
                      </InputGroup>
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
            </div>

            {/* Pricing & Inventory */}
            <div id="section-pricing" className={CARD_CLASS}>
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <BoxesIcon className="size-4 text-primary" />
                <div className="flex-1">
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("PRICING_INVENTORY")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("PRICING_INVENTORY_DESCRIPTION")}
                  </p>
                </div>
                {discountPercent !== null && discountPercent > 0 && (
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    {t("DISCOUNT_PERCENT", { percent: discountPercent })}
                  </span>
                )}
              </div>

              <FieldGroup className="space-y-4">
                {/* Base Pricing & Inventory */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {/* Price */}
                  <Controller
                    name="price"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("PRICE")}{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <NumberInput
                          {...field}
                          emptyValue={0}
                          onValueChange={(val) => {
                            field.onChange(val)
                            void trigger("compare_at_price")
                          }}
                          step="0.01"
                          min="0"
                          inputMode="decimal"
                          className="h-8 text-xs"
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  {/* Compare-at Price */}
                  <Controller
                    name="compare_at_price"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("COMPARE_AT_PRICE")}
                        </FieldLabel>
                        <NumberInput
                          {...field}
                          emptyValue={null}
                          onValueChange={field.onChange}
                          step="0.01"
                          min="0"
                          inputMode="decimal"
                          placeholder={t("OPTIONAL")}
                          className="h-8 text-xs"
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  {/* Stock Quantity */}
                  <Controller
                    name="stock_quantity"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("STOCK_QUANTITY")}{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <NumberInput
                          {...field}
                          emptyValue={0}
                          onValueChange={field.onChange}
                          step="1"
                          min="0"
                          inputMode="numeric"
                          disabled={!productTracksInventory}
                          className="h-8 text-xs"
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />
                </div>

                {/* Inventory Tracking, Low Stock Threshold & Expiration Date */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Controller
                    name="track_inventory"
                    control={control}
                    render={({ field }) => (
                      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-muted/15 px-3 py-2 text-xs font-medium">
                        {t("TRACK_INVENTORY")}
                        <Switch
                          checked={Boolean(field.value)}
                          onCheckedChange={field.onChange}
                        />
                      </label>
                    )}
                  />

                  <Controller
                    name="low_stock_threshold"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("LOW_STOCK_THRESHOLD")}
                        </FieldLabel>
                        <NumberInput
                          {...field}
                          emptyValue={0}
                          onValueChange={field.onChange}
                          step="1"
                          min="0"
                          inputMode="numeric"
                          disabled={!productTracksInventory}
                          className="h-8 text-xs"
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  <Controller
                    name="expiration_date"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("EXPIRATION_DATE")}
                        </FieldLabel>
                        <Popover
                          open={isExpirationPickerOpen}
                          onOpenChange={setIsExpirationPickerOpen}
                        >
                          <div className="relative">
                            <PopoverTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                aria-invalid={fieldState.invalid}
                                className={`h-8 w-full justify-start gap-2 px-2 text-xs font-normal ${
                                  field.value
                                    ? "pe-8"
                                    : "text-muted-foreground"
                                }`}
                              >
                                <CalendarIcon className="size-3.5 shrink-0" />
                                {field.value
                                  ? format(parseISO(field.value), "d/M/yyyy")
                                  : t("OPTIONAL")}
                              </Button>
                            </PopoverTrigger>
                            {field.value && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("CLEAR_DATE")}
                                className="absolute inset-e-1 top-1/2 z-10 size-6 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  field.onChange("")
                                  setIsExpirationPickerOpen(false)
                                }}
                              >
                                <XIcon className="size-3.5" />
                              </Button>
                            )}
                          </div>
                          <PopoverContent align="start" className="w-auto p-0">
                            <Calendar
                              mode="single"
                              defaultMonth={
                                field.value ? parseISO(field.value) : undefined
                              }
                              captionLayout="dropdown"
                              startMonth={expirationMinDate}
                              endMonth={expirationMaxDate}
                              disabled={[
                                { before: expirationMinDate },
                                { after: expirationMaxDate },
                              ]}
                              selected={
                                field.value ? parseISO(field.value) : undefined
                              }
                              onSelect={(date) => {
                                field.onChange(
                                  date ? format(date, "yyyy-MM-dd") : ""
                                )
                                setIsExpirationPickerOpen(false)
                              }}
                              locale={locale === "ar" ? arabicDateLocale : enUS}
                              dir={locale === "ar" ? "rtl" : "ltr"}
                            />
                          </PopoverContent>
                        </Popover>
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />
                </div>
              </FieldGroup>
            </div>

            {/* Organization */}
            <div id="section-organization" className={CARD_CLASS}>
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <TagIcon className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("ORGANIZATION")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("ORGANIZATION_DESCRIPTION")}
                  </p>
                </div>
              </div>
              {renderOrganizationFields()}
            </div>

            {/* Optional Variants */}
            <div id="section-variants" className={CARD_CLASS}>
              <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <LayersIcon className="size-4 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold text-card-foreground">
                      {t("VARIANTS_PRICING")} ({t("OPTIONAL")})
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("VARIANTS_DESCRIPTION")}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    appendVariant({
                      ...DEFAULT_VARIANT,
                      price: getValues("price") ?? 0,
                      sort_order: variantFields.length + 1,
                    })
                  }
                  className="h-8 cursor-pointer gap-1.5 text-xs font-medium"
                >
                  <PlusIcon className="size-3.5" />
                  {t("ADD_VARIANT")}
                </Button>
              </div>

              {variantFields.length > 0 ? (
                <div className="space-y-4">
                  {variantFields.map((field, index) => (
                    <VariantCard
                      key={field.id}
                      index={index}
                      control={control}
                      setValue={setValue}
                      trigger={trigger}
                      onRemove={() => handleRemoveVariant(index)}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                  {t("VARIANTS_DESCRIPTION")}
                </p>
              )}
            </div>

            {/* SEO Details */}
            <div id="section-seo" className={CARD_CLASS}>
              <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <GlobeIcon className="size-4 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold text-card-foreground">
                      {t("SEO_DETAILS")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("SEO_DESCRIPTION")}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateAllSeo}
                  className="h-8 cursor-pointer gap-1.5 px-2.5 text-[11px] font-medium text-primary hover:text-primary"
                >
                  <Wand2Icon className="size-3" />
                  {t("GENERATE_SEO")}
                </Button>
              </div>

              <div className="mb-4 rounded-lg border border-border bg-background p-3">
                <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                  {t("SEARCH_PREVIEW")}
                </p>
                <p className="truncate text-sm font-medium text-primary" dir="auto">
                  {metaTitleValue || currentProductName || t("PRODUCT_NAME")}
                </p>
                <p className="truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
                  /{slugValue}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground" dir="auto">
                  {metaDescriptionValue ||
                    descriptionValue ||
                    t("META_DESCRIPTION_PLACEHOLDER")}
                </p>
              </div>

              <FieldGroup className="space-y-3.5">
                <Controller
                  name="meta_title"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <div className="flex items-center justify-between">
                        <FieldLabel htmlFor="meta-title" className="text-xs">
                          {t("META_TITLE")}
                        </FieldLabel>
                        <span
                          className={`text-[10px] tabular-nums ${(field.value ?? "").length > 70 ? "text-destructive" : "text-muted-foreground"}`}
                        >
                          {(field.value ?? "").length}/70
                        </span>
                      </div>
                      <Input
                        {...field}
                        id="meta-title"
                        value={field.value ?? ""}
                        placeholder={t("META_TITLE_PLACEHOLDER")}
                        maxLength={70}
                        className="text-xs"
                      />
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="meta_description"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <div className="flex items-center justify-between">
                        <FieldLabel
                          htmlFor="meta-description"
                          className="text-xs"
                        >
                          {t("META_DESCRIPTION")}
                        </FieldLabel>
                        <span
                          className={`text-[10px] tabular-nums ${(field.value ?? "").length > 160 ? "text-destructive" : "text-muted-foreground"}`}
                        >
                          {(field.value ?? "").length}/160
                        </span>
                      </div>
                      <InputGroup className="bg-background">
                        <InputGroupTextarea
                          {...field}
                          id="meta-description"
                          value={field.value ?? ""}
                          onChange={(e) =>
                            field.onChange(e.target.value || null)
                          }
                          placeholder={t("META_DESCRIPTION_PLACEHOLDER")}
                          rows={3}
                          maxLength={160}
                          className="resize-y text-xs"
                        />
                      </InputGroup>
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
            </div>

            {/* Product Status */}
            <div id="section-status" className={CARD_CLASS}>
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <SparklesIcon className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("PRODUCT_STATUS")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("PRODUCT_STATUS_DESCRIPTION")}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <Controller
                  name="is_active"
                  control={control}
                  render={({ field }) => (
                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/15 p-3">
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold">
                          {t("ACTIVE")}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          {t("VISIBLE_FOR_PURCHASE")}
                        </p>
                      </div>
                      <Switch
                        checked={Boolean(field.value)}
                        onCheckedChange={field.onChange}
                      />
                    </div>
                  )}
                />

                <Controller
                  name="is_featured"
                  control={control}
                  render={({ field }) => (
                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/15 p-3">
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold">
                          {t("FEATURED")}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          {t("FEATURED_DESCRIPTION")}
                        </p>
                      </div>
                      <Switch
                        checked={Boolean(field.value)}
                        onCheckedChange={field.onChange}
                      />
                    </div>
                  )}
                />
              </div>
            </div>

            </div>
          </div>
        </div>

        {/* Shared save bar */}
        <div
          className={`flex flex-col gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between ${
            // Not sticky over the chat, where it would cover the composer.
            mode === "form" ? "sticky bottom-0 z-20" : ""
          }`}
        >
          <p className="text-xs text-muted-foreground">
            {t("REQUIRED_PROGRESS", {
              completed: completedRequired,
              total: requiredValues.length,
            })}
            {hasPendingAssistantDraft && (
              <span className="block font-medium text-amber-600 dark:text-amber-500">
                {t("PENDING_DRAFT_HINT")}
              </span>
            )}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={handleDiscard}
              className="flex-1 text-xs sm:flex-none"
            >
              {t("DISCARD_CHANGES")}
            </Button>
            <Button
              type="submit"
              disabled={isBusy}
              className="flex-1 cursor-pointer text-xs shadow-xs sm:min-w-36 sm:flex-none"
            >
              {isBusy ? (
                <>
                  <Spinner className="me-2 size-4" />
                  {t("SAVING")}
                </>
              ) : (
                <>{isEditing ? t("UPDATE_PRODUCT") : t("SAVE_PRODUCT")}</>
              )}
            </Button>
          </div>
        </div>
      </form>
      <AlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
      >
        <AlertDialogContent
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="text-start"
        >
          <AlertDialogHeader className="text-start">
            <AlertDialogTitle>{t("UNSAVED_CHANGES_TITLE")}</AlertDialogTitle>
            <AlertDialogDescription className="text-start">
              {t("UNSAVED_CHANGES_DESCRIPTION")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="text-xs"
              onClick={() => setPendingHref(null)}
            >
              {t("KEEP_EDITING")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="text-xs"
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

interface VariantCardProps {
  index: number
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  trigger: UseFormTrigger<FormInputValues>
  onRemove: () => void
}

function VariantCard({
  index,
  control,
  setValue,
  trigger,
  onRemove,
}: VariantCardProps) {
  const t = useTranslations("ProductForm")
  const locale = useLocale()
  const [isExpirationPickerOpen, setIsExpirationPickerOpen] =
    React.useState(false)
  const [failedVariantImageUrl, setFailedVariantImageUrl] = React.useState<
    string | null
  >(null)

  const expirationMinDate = startOfToday()
  const expirationMaxDate = addYears(expirationMinDate, 10)
  const variantName = useWatch({ control, name: `variants.${index}.name` })
  const variantImageUrl = useWatch({
    control,
    name: `variants.${index}.image_url`,
  })
  const defaultProductImageUrl = useWatch({
    control,
    name: "default_image_url",
  })
  const productName = useWatch({ control, name: "name" })
  const tracksInventory = useWatch({
    control,
    name: `variants.${index}.track_inventory`,
  })

  const previewUrl = variantImageUrl || defaultProductImageUrl || ""
  const hasVariantImageError =
    Boolean(previewUrl) && failedVariantImageUrl === previewUrl

  const handleGenerateSku = () => {
    const newSku = generateRandomSku(productName, variantName)
    setValue(`variants.${index}.sku`, newSku, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  return (
    <div className="relative rounded-lg border border-border bg-muted/10 p-4 transition-all hover:border-muted-foreground/30">
      <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2">
        <div className="flex items-center gap-2">
          <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
            {index + 1}
          </span>
          <span className="text-xs font-semibold">
            {variantName || t("VARIANT_NUMBER", { number: index + 1 })}
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 cursor-pointer text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={onRemove}
          aria-label={t("REMOVE_VARIANT")}
        >
          <Trash2Icon className="size-3.5" />
        </Button>
      </div>

      {/* Optional Variant Image with Fallback Preview */}
      <div className="mb-3 flex flex-col gap-3 rounded-md border border-border/70 bg-background/60 p-3 sm:flex-row">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background text-muted-foreground">
          <AspectRatio
            ratio={1 / 1}
            className="flex w-full items-center justify-center"
          >
            {hasVariantImageError ? (
              <ImageOffIcon className="size-5 stroke-[1.5] text-destructive" />
            ) : previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={previewUrl}
                src={previewUrl}
                alt={t("IMAGE_PREVIEW")}
                className="size-full object-cover"
                onLoad={() => setFailedVariantImageUrl(null)}
                onError={() => setFailedVariantImageUrl(previewUrl)}
              />
            ) : (
              <ImageIcon className="size-5 stroke-[1.5]" />
            )}
          </AspectRatio>
        </div>

        <div className="min-w-0 flex-1">
          <Controller
            name={`variants.${index}.image_url`}
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel className="text-xs">
                  {t("IMAGE_URL")} ({t("OPTIONAL")})
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  onChange={(e) => {
                    setFailedVariantImageUrl(null)
                    field.onChange(e)
                  }}
                  placeholder="https://example.com/images/variant.jpg"
                  className="h-8 text-xs"
                  type="url"
                  dir="ltr"
                />
                {fieldState.invalid && (
                  <ProductFieldError error={fieldState.error} />
                )}
              </Field>
            )}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Variant Name (Optional) */}
        <Controller
          name={`variants.${index}.name`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("VARIANT_NAME_OPTIONAL")}
              </FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                placeholder={t("VARIANT_NAME_PLACEHOLDER")}
                className="h-8 text-xs"
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        {/* Variant Barcode (Optional) */}
        <Controller
          name={`variants.${index}.barcode`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                Barcode ({t("OPTIONAL")})
              </FieldLabel>
              <Input
                {...field}
                value={field.value ?? ""}
                placeholder="6210000000000"
                className="h-8 font-mono text-xs"
                dir="ltr"
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        {/* SKU Code (Optional) */}
        <Controller
          name={`variants.${index}.sku`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("SKU_CODE")} ({t("OPTIONAL")})
              </FieldLabel>
              <div className="relative">
                <Input
                  {...field}
                  value={field.value ?? ""}
                  placeholder={t("SKU_PLACEHOLDER")}
                  className="h-8 pr-8 text-xs"
                  dir="ltr"
                  onChange={(e) => {
                    const input = e.target
                    const caret = input.selectionStart
                    const sku = input.value.replace(/\s/g, "-").toUpperCase()
                    field.onChange(sku)
                    window.requestAnimationFrame(() =>
                      input.setSelectionRange(caret, caret)
                    )
                  }}
                />
                <div className="pointer-events-none absolute inset-y-0 right-1 flex items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleGenerateSku}
                    title={t("GENERATE_SKU")}
                    aria-label={t("GENERATE_SKU")}
                    className="pointer-events-auto size-6 cursor-pointer text-muted-foreground transition-none hover:text-primary"
                  >
                    <Wand2Icon className="size-3.5" />
                  </Button>
                </div>
              </div>
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Price */}
        <Controller
          name={`variants.${index}.price`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("PRICE")} <span className="text-destructive">*</span>
              </FieldLabel>
              <NumberInput
                {...field}
                emptyValue={0}
                onValueChange={(val) => {
                  field.onChange(val)
                  void trigger(`variants.${index}.compare_at_price`)
                }}
                step="0.01"
                min="0"
                inputMode="decimal"
                className="h-8 text-xs"
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        {/* Compare-at Price */}
        <Controller
          name={`variants.${index}.compare_at_price`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("COMPARE_AT_PRICE")}
              </FieldLabel>
              <NumberInput
                {...field}
                emptyValue={null}
                onValueChange={field.onChange}
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder={t("OPTIONAL")}
                className="h-8 text-xs"
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Stock Quantity */}
        <Controller
          name={`variants.${index}.stock_quantity`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("STOCK_QUANTITY")}{" "}
                <span className="text-destructive">*</span>
              </FieldLabel>
              <NumberInput
                {...field}
                emptyValue={0}
                onValueChange={field.onChange}
                step="1"
                min="0"
                inputMode="numeric"
                disabled={!tracksInventory}
                className="h-8 text-xs"
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        {/* Expiration date (optional) */}
        <Controller
          name={`variants.${index}.expiration_date`}
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("EXPIRATION_DATE")}
              </FieldLabel>
              <Popover
                open={isExpirationPickerOpen}
                onOpenChange={setIsExpirationPickerOpen}
              >
                <div className="relative">
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      aria-invalid={fieldState.invalid}
                      className={`h-8 w-full justify-start gap-2 px-2 text-xs font-normal ${
                        field.value ? "pe-8" : "text-muted-foreground"
                      }`}
                    >
                      <CalendarIcon className="size-3.5 shrink-0" />
                      {field.value
                        ? format(parseISO(field.value), "d/M/yyyy")
                        : t("OPTIONAL")}
                    </Button>
                  </PopoverTrigger>
                  {field.value && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("CLEAR_DATE")}
                      className="absolute inset-e-1 top-1/2 z-10 size-6 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      onClick={(event) => {
                        event.stopPropagation()
                        field.onChange("")
                        setIsExpirationPickerOpen(false)
                      }}
                    >
                      <XIcon className="size-3.5" />
                    </Button>
                  )}
                </div>
                <PopoverContent align="start" className="w-auto p-0">
                  <Calendar
                    mode="single"
                    defaultMonth={
                      field.value ? parseISO(field.value) : undefined
                    }
                    captionLayout="dropdown"
                    startMonth={expirationMinDate}
                    endMonth={expirationMaxDate}
                    disabled={[
                      { before: expirationMinDate },
                      { after: expirationMaxDate },
                    ]}
                    selected={field.value ? parseISO(field.value) : undefined}
                    onSelect={(date) => {
                      field.onChange(date ? format(date, "yyyy-MM-dd") : "")
                      setIsExpirationPickerOpen(false)
                    }}
                    locale={locale === "ar" ? arabicDateLocale : enUS}
                    dir={locale === "ar" ? "rtl" : "ltr"}
                  />
                </PopoverContent>
              </Popover>
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(
          [
            ["track_inventory", "TRACK_INVENTORY"],
            ["is_active", "VARIANT_ACTIVE"],
          ] as const
        ).map(([key, labelKey]) => (
          <Controller
            key={key}
            name={`variants.${index}.${key}`}
            control={control}
            render={({ field }) => (
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-muted/15 px-3 py-2 text-xs font-medium">
                {t(labelKey)}
                <Switch
                  checked={Boolean(field.value)}
                  onCheckedChange={field.onChange}
                />
              </label>
            )}
          />
        ))}

        {tracksInventory && (
          <Controller
            name={`variants.${index}.low_stock_threshold`}
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel className="text-xs">
                  {t("LOW_STOCK_THRESHOLD")}
                </FieldLabel>
                <NumberInput
                  {...field}
                  emptyValue={0}
                  onValueChange={field.onChange}
                  step="1"
                  min="0"
                  inputMode="numeric"
                  className="h-8 text-xs"
                />
                {fieldState.invalid && (
                  <ProductFieldError error={fieldState.error} />
                )}
              </Field>
            )}
          />
        )}
      </div>

      <div className="mt-3 pt-1">
        <Controller
          name={`variants.${index}.attributes`}
          control={control}
          render={({ field }) => (
            <VariantAttributesManager
              attributes={field.value ?? {}}
              onChange={field.onChange}
            />
          )}
        />
      </div>
    </div>
  )
}

function VariantAttributesManager({
  attributes,
  onChange,
}: {
  attributes: Record<string, string>
  onChange: (attrs: Record<string, string>) => void
}) {
  const t = useTranslations("ProductForm")
  const [selectedKeyType, setSelectedKeyType] = React.useState<string>("color")
  const [customKey, setCustomKey] = React.useState("")
  const [attrVal, setAttrVal] = React.useState("")

  const isCustom = selectedKeyType === "custom"
  const addAttribute = () => {
    const finalKey = isCustom ? customKey.trim().toLowerCase() : selectedKeyType
    const finalVal = attrVal.trim()

    if (!finalKey || !finalVal) return

    onChange({
      ...attributes,
      [finalKey]: finalVal,
    })

    setAttrVal("")
    if (isCustom) setCustomKey("")
  }

  const removeAttribute = (key: string) => {
    const next = { ...attributes }
    delete next[key]
    onChange(next)
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-muted/15 p-3">
      <div className="flex items-center justify-between">
        <FieldLabel className="text-xs font-semibold text-foreground">
          {t("VARIANT_ATTRIBUTES")}
        </FieldLabel>
        <span className="text-[11px] text-muted-foreground">
          {t("ATTRIBUTES_ADDED", {
            count: Object.keys(attributes || {}).length,
          })}
        </span>
      </div>

      {Object.keys(attributes || {}).length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {Object.entries(attributes).map(([key, value]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-medium shadow-xs transition-colors hover:border-muted-foreground/30"
            >
              <span className="text-muted-foreground uppercase">
                {PRESET_ATTRIBUTE_KEYS.includes(key)
                  ? t(`ATTRIBUTE_${key.toUpperCase()}` as never)
                  : key}
                :
              </span>
              <span className="font-semibold text-foreground">{value}</span>
              <button
                type="button"
                onClick={() => removeAttribute(key)}
                aria-label={`${t("REMOVE_ATTRIBUTE")}: ${key}`}
                className="ms-0.5 cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Select
          value={selectedKeyType}
          onValueChange={(val) => {
            setSelectedKeyType(val)
          }}
        >
          <SelectTrigger className="h-8 w-36 bg-background text-xs">
            <SelectValue placeholder={t("SELECT_ATTRIBUTE")} />
          </SelectTrigger>
          <SelectContent>
            {PRESET_ATTRIBUTE_KEYS.map((key) => (
              <SelectItem key={key} value={key} className="text-xs">
                {t(`ATTRIBUTE_${key.toUpperCase()}`)}
              </SelectItem>
            ))}
            <SelectItem
              value="custom"
              className="text-xs font-medium text-primary"
            >
              {t("CUSTOM_ATTRIBUTE")}
            </SelectItem>
          </SelectContent>
        </Select>

        {isCustom && (
          <Input
            placeholder={t("ATTRIBUTE_NAME_PLACEHOLDER")}
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addAttribute()
              }
            }}
            className="h-8 w-32 bg-background text-xs"
            autoFocus
          />
        )}

        <Input
          placeholder={t("ATTRIBUTE_VALUE_PLACEHOLDER")}
          value={attrVal}
          onChange={(e) => setAttrVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              addAttribute()
            }
          }}
          className="h-8 min-w-30 flex-1 bg-background text-xs"
        />

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={addAttribute}
          className="h-8 shrink-0 cursor-pointer px-3 text-xs"
        >
          <PlusIcon className="me-1 size-3.5" />
          {t("ADD")}
        </Button>
      </div>
      {attrVal.trim() && (
        <p className="text-[11px] text-amber-600 dark:text-amber-500">
          {t("ATTRIBUTE_PENDING_HINT")}
        </p>
      )}
    </div>
  )
}
