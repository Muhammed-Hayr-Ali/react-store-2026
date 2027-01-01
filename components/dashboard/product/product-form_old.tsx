"use client"

/**
 * @file components/dashboard/product/product-form.tsx
 * @role Form component for creating and updating products and optional variants
 *       with strict typing, explicit pricing currency (SYP/USD), pack/cost fields,
 *       local/remote image support, and i18n errors.
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Controller,
  useForm,
  useFieldArray,
  Control,
  useWatch,
  useFormState,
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
  GlobeIcon,
  TagIcon,
  Wand2Icon,
  PencilIcon,
  AlertCircleIcon,
  CornerDownRightIcon,
  ImageOffIcon,
  BarcodeIcon,
  ScanBarcodeIcon,
  FolderOpenIcon,
  DollarSignIcon,
  BoxesIcon,
  ChevronsUpDownIcon,
  Check,
  PrinterIcon,
  GripVerticalIcon,
  BadgeCheck,
} from "lucide-react"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

import { createProduct } from "@/lib/actions/products/mutations/create"
import { updateProduct } from "@/lib/actions/products/mutations/update"

import type {
  CreateProductInput,
  PricingCurrency,
  ProductWithRelations,
  ProductAssistantDraft,
} from "@/lib/actions/products/types"
import { createProductSchema } from "@/lib/actions/products/schemas"
import { generateRandomSku } from "@/lib/actions/products/sku"
import {
  createEmptyProductAssistantDraft,
  resolveProductPrice,
  type ProductAssistantValueField,
} from "@/lib/actions/products/assistant/draft-helpers"
import { PRODUCT_ASSISTANT_VARIANTS_MAX } from "@/lib/actions/products/assistant/schemas"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

import { Category } from "@/lib/actions/categories"
import type { BrandRecord } from "@/lib/actions/brands/types"

import { CategoryForm } from "@/components/dashboard/categories/category-form"
import { DeleteCategoryDialog } from "@/components/dashboard/categories/delete-category-dialog"
import { BrandFormSheet } from "@/components/dashboard/brands/brand-form"
import { DeleteBrandDialog } from "@/components/dashboard/brands/delete-brand-dialog"
import { SmartProductInput } from "@/components/dashboard/product/assistant"
import { BucketImagePicker } from "@/components/shared/bucket-image-picker"
import { StorageImage } from "@/components/shared/storage-image"

import { AspectRatio } from "@/components/ui/aspect-ratio"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { MoreVerticalIcon } from "@/components/shared/icons"
import { cn } from "@/lib/utils"
import { InlineScanner } from "./inline-scanner"
import { LabelData, printLabel } from "@/components/pos/mobile/print-label"
import { useCurrency } from "@/lib/context/currency-context"

type FormInputValues = z.input<typeof createProductSchema>
type FormOutputValues = z.output<typeof createProductSchema>

type ProductVariantRecord = {
  id: string
  sku?: string | null
  barcode?: string | null
  name?: string | null
  attributes?: Record<string, string> | null
  image_url?: string | null
  pricing_currency?: PricingCurrency | string | null
  price: number | string
  compare_at_price?: number | string | null
  pack_cost?: number | string | null
  units_per_pack?: number | null
  unit_cost?: number | string | null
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

function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
  title,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
  title: string
}) {
  const isAr = useLocale().startsWith("ar")
  const [torchSlot, setTorchSlot] = React.useState<HTMLDivElement | null>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir={isAr ? "rtl" : "ltr"} className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <div className="flex min-h-8 items-center gap-3 pe-8">
            <DialogTitle className="flex items-center gap-2 text-sm">
              <ScanBarcodeIcon className="size-4 text-primary" />
              <span>{title}</span>
            </DialogTitle>
            {/* The scanner renders its torch button here. */}
            <div ref={setTorchSlot} />
          </div>
          <DialogDescription className="text-xs">
            {isAr
              ? "وجّه الكاميرا نحو الباركود ليتم التقاطه تلقائياً."
              : "Point the camera at the barcode to capture it automatically."}
          </DialogDescription>
        </DialogHeader>

        {/* Same decoder as the POS: works without the browser's BarcodeDetector. */}
        <InlineScanner
          active={open}
          torchSlot={torchSlot}
          onStop={() => onOpenChange(false)}
          onDetected={(code) => {
            onDetected(code)
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

function parseMoneyInputToStored(
  raw: string,
  currency: PricingCurrency,
  emptyValue: number | null
): number | null {
  const trimmed = raw.trim()
  if (trimmed === "") return emptyValue
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) return emptyValue
  if (currency === "USD") {
    return Math.round(Number((parsed * 100).toFixed(6)))
  }
  return Math.round(parsed)
}

function formatStoredMoneyForInput(
  value: string | number | bigint | null | undefined,
  currency: PricingCurrency
): string {
  if (value === null || value === undefined || value === "") return ""
  const numeric =
    typeof value === "bigint" ? Number(value) : Number(String(value).trim())
  if (!Number.isFinite(numeric)) return ""
  if (currency === "USD") {
    return String(Number((numeric / 100).toFixed(2)))
  }
  return String(Math.round(numeric))
}

function getMoneyInputProps(currency: PricingCurrency): {
  step: "0.01" | "1"
  inputMode: "decimal" | "numeric"
} {
  return currency === "USD"
    ? { step: "0.01", inputMode: "decimal" }
    : { step: "1", inputMode: "numeric" }
}

function computeUnitCostStored(
  packCost: string | number | bigint | null | undefined,
  unitsPerPack: number | string | bigint | null | undefined
): number | null {
  if (packCost === null || packCost === undefined || packCost === "") {
    return null
  }
  const cost =
    typeof packCost === "bigint" ? Number(packCost) : Number(packCost)
  const units =
    typeof unitsPerPack === "bigint"
      ? Number(unitsPerPack)
      : Number(unitsPerPack ?? 1)
  if (
    !Number.isFinite(cost) ||
    cost < 0 ||
    !Number.isFinite(units) ||
    units <= 0
  ) {
    return null
  }
  return Math.round(cost / units)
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

/** اختيار عملة التسعير: زر صغير في رأس القسم. */
function CurrencyPicker({
  value,
  onChange,
  disabled,
}: {
  value: PricingCurrency
  onChange: (value: PricingCurrency) => void
  disabled?: boolean
}) {
  const t = useTranslations("ProductForm")
  const [open, setOpen] = React.useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          aria-label={t("PRICING_CURRENCY")}
          className="h-8 shrink-0 cursor-pointer gap-1.5 px-2.5 text-xs"
        >
          {value}
          <ChevronsUpDownIcon className="size-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-40 gap-0 p-1">
        {(["SYP", "USD"] as const).map((currency) => (
          <Button
            key={currency}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={value === currency}
            onClick={() => {
              onChange(currency)
              setOpen(false)
            }}
            className={cn(
              "h-8 w-full cursor-pointer justify-start text-xs",
              value === currency && "bg-muted font-semibold"
            )}
          >
            {t(`CURRENCY_${currency}`)}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}

/** تكلفة القطعة ومقدار الربح ونسبته، بنفس شكل الإضافة السريعة في نقطة البيع. */
function PricingSummary({
  price,
  packCost,
  unitsPerPack,
  currency,
}: {
  price: number
  packCost: unknown
  unitsPerPack: unknown
  currency: PricingCurrency
}) {
  const t = useTranslations("POS")
  if (packCost === null || packCost === undefined || packCost === "")
    return null

  const cost = Number(packCost)
  if (!Number.isFinite(cost) || cost < 0) return null

  // القيم المخزنة بالدولار تكون بالسنت
  const scale = currency === "USD" ? 100 : 1
  const unitCost = cost / scale / Math.max(1, Number(unitsPerPack) || 1)
  const profit = price / scale - unitCost
  const percent = unitCost > 0 ? (profit / unitCost) * 100 : null
  const isLoss = profit < 0
  const format = (value: number, digits = currency === "USD" ? 2 : 1) =>
    String(Number(value.toFixed(digits)))
  const sign = (value: number) => (value > 0 ? "+" : "")
  const chip =
    "inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-2 py-2 text-center font-semibold"

  return (
    <div className="col-span-2 grid grid-cols-3 gap-2 py-1 text-xs tabular-nums">
      <span
        className={cn(chip, "bg-blue-500/10 text-blue-700 dark:text-blue-400")}
      >
        <span>{t("QUICK_ADD.UNIT_COST_LABEL")}</span>
        <bdi dir="ltr">
          {format(unitCost)} {currency}
        </bdi>
      </span>

      {price > 0 && (
        <>
          <span
            className={cn(
              chip,
              isLoss
                ? "bg-destructive/10 text-destructive"
                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            )}
          >
            <span>
              {t(isLoss ? "QUICK_ADD.LOSS_LABEL" : "QUICK_ADD.PROFIT_LABEL")}
            </span>
            <bdi dir="ltr">
              {sign(profit)}
              {format(profit)} {currency}
            </bdi>
          </span>

          {percent !== null && (
            <span
              className={cn(
                chip,
                isLoss
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : "bg-violet-500/10 text-violet-700 dark:text-violet-400"
              )}
            >
              <span>{t("QUICK_ADD.MARGIN_LABEL")}</span>
              <bdi dir="ltr">
                {sign(percent)}
                {format(percent, 1)}%
              </bdi>
            </span>
          )}
        </>
      )}
    </div>
  )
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
  pricing_currency: "SYP",
  price: 0,
  compare_at_price: null,
  pack_cost: null,
  units_per_pack: 1,
  stock_quantity: 0,
  track_inventory: false,
  low_stock_threshold: 5,
  expiration_date: "",
  is_active: true,
  sort_order: 1,
}

const PRESET_ATTRIBUTE_KEYS = [
  "color",
  "size",
  "weight",
  "shape",
  "dimensions",
  "length",
  "width",
  "height",
  "fit",
  "style",
  "pattern",
  "material",
  "fabric",
  "finish",
  "coating",
  "flavor",
  "scent",
  "volume",
  "capacity",
  "pack_size",
  "roast",
  "strength",
  "storage",
  "ram",
  "edition",
  "model",
  "voltage",
  "power",
  "connectivity",
  "compatibility",
  "skin_type",
  "hair_type",
  "spf",
  "shade",
  "gender",
  "age_group",
  "warranty",
  "origin",
]

function parseIntegerFieldValue(
  raw: string,
  emptyValue: number | null
): number | null {
  const trimmed = raw.trim()
  if (trimmed === "") return emptyValue
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? Math.round(parsed) : emptyValue
}

function normalizeMoneyAmount(
  value: number | string | bigint | null | undefined
): number | null {
  if (value === null || value === undefined) return null
  const parsed =
    typeof value === "bigint" ? Number(value) : Number(String(value).trim())
  if (!Number.isFinite(parsed)) return null
  const rounded = Math.round(parsed)
  return rounded === 0 ? 0 : rounded
}

function buildInitialVariants(
  product?: ProductWithRelations | null
): NonNullable<FormInputValues["variants"]> {
  const rawVariants = (product?.product_variants ??
    []) as ProductVariantRecord[]

  if (rawVariants.length === 0) return []

  const sortedVariants = [...rawVariants].sort(
    (a: ProductVariantRecord, b: ProductVariantRecord) =>
      // غير المرتّب (NULL) يأتي في النهاية، كما في فهرس قاعدة البيانات
      (a.sort_order ?? Number.MAX_SAFE_INTEGER) -
      (b.sort_order ?? Number.MAX_SAFE_INTEGER)
  )

  return sortedVariants.map((v: ProductVariantRecord, idx: number) => ({
    id: v.id,
    sku: v.sku ? String(v.sku).toUpperCase() : "",
    barcode: v.barcode ?? "",
    name: v.name || "",
    attributes: (v.attributes ?? {}) as Record<string, string>,
    image_url: v.image_url ?? "",
    pricing_currency: normalizePricingCurrency(v.pricing_currency),
    price: normalizeMoneyAmount(v.price) ?? 0,
    compare_at_price: normalizeMoneyAmount(v.compare_at_price),
    pack_cost: normalizeMoneyAmount(v.pack_cost),
    units_per_pack: Number(v.units_per_pack ?? 1) || 1,
    stock_quantity: Number(v.stock_quantity ?? 0),
    track_inventory: Boolean(v.track_inventory),
    low_stock_threshold: Number(v.low_stock_threshold ?? 5),
    expiration_date: v.expiration_date ?? "",
    is_active: Boolean(v.is_active),
    sort_order: v.sort_order || idx + 1,
  }))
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

  const { toSypPrice } = useCurrency()

  const translateActionError = useActionErrorTranslator()
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isRedirecting, setIsRedirecting] = React.useState(false)
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = React.useState(false)
  const [pendingHref, setPendingHref] = React.useState<string | null>(null)
  const [isExpirationPickerOpen, setIsExpirationPickerOpen] =
    React.useState(false)
  const [isImagePickerOpen, setIsImagePickerOpen] = React.useState(false)
  const [failedDefaultImageUrl, setFailedDefaultImageUrl] = React.useState<
    string | null
  >(null)
  const [assistantCreatedCategories, setAssistantCreatedCategories] =
    React.useState<Category[]>([])
  const [assistantCreatedBrands, setAssistantCreatedBrands] = React.useState<
    BrandRecord[]
  >([])
  const formRef = React.useRef<HTMLFormElement>(null)
  const [hasPendingAssistantDraft, setHasPendingAssistantDraft] =
    React.useState(false)
  const [barcodeScannerOpen, setBarcodeScannerOpen] = React.useState(false)

  const expirationMinDate = startOfToday()
  const expirationMaxDate = addYears(expirationMinDate, 10)

  const isEditing = Boolean(product)
  const productRecord = product as
    (ProductWithRelations & { pricing_currency?: unknown }) | null | undefined

  const [categoryOpen, setCategoryOpen] = React.useState(false)
  const [brandOpen, setBrandOpen] = React.useState(false)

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

  const initialVariants = React.useMemo(
    () => buildInitialVariants(product),
    [product]
  )

  const [isPrintingLabel, setIsPrintingLabel] = React.useState(false)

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
    move: moveVariant,
  } = useFieldArray({
    control,
    name: "variants",
  })

  const variantSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  // الرقم الافتراضي يبقى مع الخيار أثناء السحب، بخلاف ترتيبه الحالي
  const [numbering, setNumbering] = React.useState<{
    numbers: ReadonlyMap<string, number>
    restored: number | null
  }>({ numbers: new Map(), restored: null })

  let defaultNumbers = numbering.numbers
  if (variantFields.some((field) => !defaultNumbers.has(field.id))) {
    const numbers = new Map(defaultNumbers)
    // التراجع عن الحذف يعيد للخيار رقمه السابق
    let restored = numbering.restored
    for (const field of variantFields) {
      if (numbers.has(field.id)) continue
      numbers.set(field.id, restored ?? Math.max(0, ...numbers.values()) + 1)
      restored = null
    }
    defaultNumbers = numbers
    // تحديث الحالة أثناء الرندر: يعيد React الرندر فوراً قبل عرض الشاشة
    setNumbering({ numbers, restored: null })
  }

  const handleVariantDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = variantFields.findIndex((field) => field.id === active.id)
    const to = variantFields.findIndex((field) => field.id === over.id)
    if (from !== -1 && to !== -1) moveVariant(from, to)
  }

  const descriptionValue = useWatch({ control, name: "description" }) || ""
  const currentProductName = useWatch({ control, name: "name" }) || ""
  const defaultImageUrl = useWatch({ control, name: "default_image_url" }) || ""
  const productPricingCurrency = normalizePricingCurrency(
    useWatch({ control, name: "pricing_currency" })
  )
  const productMoneyInputProps = getMoneyInputProps(productPricingCurrency)
  const productPrice = Number(useWatch({ control, name: "price" }) ?? 0)
  const productPackCost = useWatch({ control, name: "pack_cost" })
  const productUnitsPerPack = useWatch({ control, name: "units_per_pack" })
  const productUnitCostStored = computeUnitCostStored(
    productPackCost,
    productUnitsPerPack
  )
  const isProductPriceBelowCost =
    productUnitCostStored !== null && productPrice < productUnitCostStored

  const productTracksInventory =
    useWatch({ control, name: "track_inventory" }) ?? false
  const selectedBrandId = useWatch({ control, name: "brand_id" })
  const selectedCategoryId = useWatch({ control, name: "category_id" })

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

  const packFollowersRef = React.useRef<number[]>([])

  const capturePackFollowers = (name: "pack_cost" | "units_per_pack") => {
    const productValue = getValues(name) ?? null
    const currency = normalizePricingCurrency(getValues("pricing_currency"))
    packFollowersRef.current = (getValues("variants") ?? []).flatMap(
      (variant, index) =>
        (variant[name] ?? null) === productValue &&
        (name === "units_per_pack" ||
          normalizePricingCurrency(variant.pricing_currency) === currency)
          ? [index]
          : []
    )
  }

  const syncPackFollowers = (
    name: "pack_cost" | "units_per_pack",
    value: number | null
  ) => {
    packFollowersRef.current.forEach((index) =>
      setValue(`variants.${index}.${name}`, value as never, {
        shouldValidate: true,
        shouldDirty: true,
      })
    )
  }

  const handleRemoveVariant = (index: number) => {
    const removed = getValues(`variants.${index}`)
    const removedNumber = defaultNumbers.get(variantFields[index].id) ?? null
    removeVariant(index)

    if (!removed) return

    toast(t("VARIANT_REMOVED"), {
      action: {
        label: t("UNDO"),
        onClick: () => {
          setNumbering((current) => ({
            ...current,
            restored: removedNumber,
          }))
          insertVariant(index, removed)
        },
      },
    })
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
    if (changed.has("image_url")) setFailedDefaultImageUrl(null)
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

      // قائمة جديدة من المساعد: يبدأ الترقيم من 1
      setNumbering({ numbers: new Map(), restored: null })
      replaceVariants(
        (draft.variants ?? []).map((variant, index) => {
          const vPrice = Math.round(variant.price ?? productPriceValue ?? 0)
          const currency = normalizePricingCurrency(
            variant.pricing_currency ?? productCurrency
          )
          const followsCost =
            currency === productCurrency &&
            (variant.pack_cost == null ||
              variant.pack_cost === previousPackCost)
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
      )
    }
  }

  const renderOrganizationFields = () => (
    <FieldGroup className="space-y-3.5">
      <Controller
        name="category_id"
        control={control}
        render={({ field, fieldState }) => {
          const selectedLabel = selectedCategoryObject
            ? locale === "ar" && selectedCategoryObject.name_ar
              ? selectedCategoryObject.name_ar
              : selectedCategoryObject.name
            : t("SELECT_CATEGORY")

          return (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("CATEGORY")} <span className="text-destructive">*</span>
              </FieldLabel>

              <div className="flex items-center gap-1.5">
                <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={categoryOpen}
                      aria-invalid={fieldState.invalid}
                      className={cn(
                        "min-w-0 flex-1 justify-between px-3 text-xs font-normal",
                        !selectedCategoryObject && "text-muted-foreground"
                      )}
                    >
                      <span className="truncate">{selectedLabel}</span>
                      <ChevronsUpDownIcon className="ms-2 size-3.5 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>

                  <PopoverContent align="start" className="w-fit p-0">
                    <Command>
                      <CommandInput
                        placeholder={t("SEARCH_CATEGORY")}
                        className="text-xs"
                      />

                      <CommandList className="max-h-none overflow-hidden p-0">
                        <ScrollArea className="h-60">
                          <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">
                            {t("NO_RESULTS")}
                          </CommandEmpty>
                          <CommandGroup className="p-1">
                            <CommandItem
                              value="none"
                              onSelect={() => {
                                field.onChange("")
                                setCategoryOpen(false)
                              }}
                              className="text-xs text-muted-foreground"
                            >
                              <Check
                                className={cn(
                                  "me-2 size-3.5",
                                  !field.value ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {t("SELECT_CATEGORY")}
                            </CommandItem>

                            {categoryTree.map(({ category, depth }) => {
                              const displayName =
                                locale === "ar" && category.name_ar
                                  ? category.name_ar
                                  : category.name
                              const searchValue = [
                                category.name,
                                category.name_ar,
                              ]
                                .filter(Boolean)
                                .join(" ")

                              return (
                                <CommandItem
                                  key={category.id}
                                  value={searchValue}
                                  disabled={category.is_active !== true}
                                  onSelect={() => {
                                    field.onChange(category.id)
                                    setCategoryOpen(false)
                                  }}
                                  style={{
                                    paddingInlineStart: `${8 + depth * 16}px`,
                                  }}
                                  className="text-xs"
                                >
                                  <Check
                                    className={cn(
                                      "me-2 size-3.5 shrink-0",
                                      field.value === category.id
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  {depth > 0 && (
                                    <CornerDownRightIcon
                                      className="me-1 size-3 shrink-0 text-muted-foreground rtl:-scale-x-100"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="truncate">
                                    {displayName}
                                  </span>
                                  {category.is_active !== true && (
                                    <span className="ms-1 text-muted-foreground">
                                      ({t("INACTIVE_CATEGORY")})
                                    </span>
                                  )}
                                </CommandItem>
                              )
                            })}
                          </CommandGroup>
                        </ScrollArea>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      title={t("CATEGORY")}
                      aria-label={t("CATEGORY")}
                      className="shrink-0 cursor-pointer"
                    >
                      <MoreVerticalIcon className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-36">
                    <DropdownMenuItem
                      onSelect={() =>
                        setCategoryModal({ type: "create", data: null })
                      }
                      className="cursor-pointer gap-2 text-xs"
                    >
                      <PlusIcon className="size-3.5" />
                      <span>{t("CREATE_CATEGORY")}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!selectedCategoryObject}
                      onSelect={() => {
                        if (selectedCategoryObject) {
                          setCategoryModal({
                            type: "update",
                            data: selectedCategoryObject,
                          })
                        }
                      }}
                      className="cursor-pointer gap-2 text-xs"
                    >
                      <PencilIcon className="size-3.5" />
                      <span>{t("EDIT_CATEGORY")}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={!selectedCategoryObject}
                      onSelect={() => {
                        if (selectedCategoryObject) {
                          setCategoryModal({
                            type: "delete",
                            data: selectedCategoryObject,
                          })
                        }
                      }}
                      className="cursor-pointer gap-2 text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                      <Trash2Icon className="size-3.5" />
                      <span>{t("DELETE_CATEGORY")}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <CategoryForm
                  open={categoryModal.type === "create"}
                  category={null}
                  categories={categoriesList}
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
                />

                {selectedCategoryObject && (
                  <>
                    <CategoryForm
                      open={
                        categoryModal.type === "update" &&
                        categoryModal.data?.id === selectedCategoryObject.id
                      }
                      category={selectedCategoryObject}
                      categories={categoriesList}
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
                    />
                  </>
                )}
              </div>

              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )
        }}
      />

      <Controller
        name="brand_id"
        control={control}
        render={({ field, fieldState }) => {
          const selectedLabel = selectedBrandObject
            ? locale === "ar" && selectedBrandObject.name_ar
              ? selectedBrandObject.name_ar
              : selectedBrandObject.name
            : t("SELECT_BRAND")

          return (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="text-xs">
                {t("BRAND")} <span className="text-destructive">*</span>
              </FieldLabel>

              <div className="flex items-center gap-1.5">
                <Popover open={brandOpen} onOpenChange={setBrandOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={brandOpen}
                      aria-invalid={fieldState.invalid}
                      className={cn(
                        "min-w-0 flex-1 justify-between px-3 text-xs font-normal",
                        !selectedBrandObject && "text-muted-foreground"
                      )}
                    >
                      <span className="truncate">{selectedLabel}</span>
                      <ChevronsUpDownIcon className="ms-2 size-3.5 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>

                  <PopoverContent
                    align="start"
                    className="w-(--radix-popover-trigger-width) p-0"
                  >
                    <Command>
                      <CommandInput
                        placeholder={t("SEARCH_BRAND")}
                        className="text-xs"
                      />
                      <CommandList className="max-h-none overflow-hidden p-0">
                        <ScrollArea className="h-60">
                          <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">
                            {t("NO_RESULTS")}
                          </CommandEmpty>
                          <CommandGroup className="p-1">
                            {brandsList.map((brand) => {
                              const displayBrandName =
                                locale === "ar" && brand.name_ar
                                  ? brand.name_ar
                                  : brand.name
                              const searchValue = [brand.name, brand.name_ar]
                                .filter(Boolean)
                                .join(" ")

                              return (
                                <CommandItem
                                  key={brand.id}
                                  value={searchValue}
                                  onSelect={() => {
                                    field.onChange(brand.id)
                                    setBrandOpen(false)
                                  }}
                                  className="text-xs"
                                >
                                  <Check
                                    className={cn(
                                      "me-2 size-3.5 shrink-0",
                                      field.value === brand.id
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  <span className="truncate">
                                    {displayBrandName}
                                  </span>
                                </CommandItem>
                              )
                            })}
                          </CommandGroup>
                        </ScrollArea>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      title={t("BRAND")}
                      aria-label={t("BRAND")}
                      className="shrink-0 cursor-pointer"
                    >
                      <MoreVerticalIcon className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-36">
                    <DropdownMenuItem
                      onSelect={() =>
                        setBrandModal({ type: "create", data: null })
                      }
                      className="cursor-pointer gap-2 text-xs"
                    >
                      <PlusIcon className="size-3.5" />
                      <span>{t("CREATE_BRAND")}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!selectedBrandObject}
                      onSelect={() => {
                        if (selectedBrandObject) {
                          setBrandModal({
                            type: "update",
                            data: selectedBrandObject,
                          })
                        }
                      }}
                      className="cursor-pointer gap-2 text-xs"
                    >
                      <PencilIcon className="size-3.5" />
                      <span>{t("EDIT_BRAND")}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={!selectedBrandObject}
                      onSelect={() => {
                        if (selectedBrandObject) {
                          setBrandModal({
                            type: "delete",
                            data: selectedBrandObject,
                          })
                        }
                      }}
                      className="cursor-pointer gap-2 text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                      <Trash2Icon className="size-3.5" />
                      <span>{t("DELETE_BRAND")}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <BrandFormSheet
                  open={brandModal.type === "create"}
                  brand={null}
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
                />

                {selectedBrandObject && (
                  <>
                    <BrandFormSheet
                      open={
                        brandModal.type === "update" &&
                        brandModal.data?.id === selectedBrandObject.id
                      }
                      brand={selectedBrandObject}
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
                    />
                  </>
                )}
              </div>
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )
        }}
      />
    </FieldGroup>
  )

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
              className="absolute inset-e-3 top-3 cursor-pointer text-muted-foreground hover:text-foreground"
              aria-label={t("CLOSE_ERROR_ALERT")}
            >
              <XIcon className="size-4" />
            </button>
          </Alert>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          {/* Main Column (2/3) */}
          <div className="contents lg:col-span-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            {/* 1. Smart Product Assistant */}
            <div className="order-0 min-w-0 lg:order-0">
              <SmartProductInput
                mode={isEditing ? "edit" : "create"}
                categories={assistantCategories}
                brands={brandsList}
                getFormDraft={getAssistantDraft}
                variantsLocked={
                  variantFields.length > PRODUCT_ASSISTANT_VARIANTS_MAX
                }
                onApply={handleApplyProductAssistantDraft}
                onPendingChange={setHasPendingAssistantDraft}
                disabled={isBusy}
              />
            </div>

            {/* 2. Basic Information */}
            <div className="order-1 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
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
                      <InputGroup>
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

            {/* 3. Media */}
            <div className="order-2 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <ImageIcon className="size-4 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold text-card-foreground">
                      {t("MEDIA")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("MEDIA_DESCRIPTION")}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => setIsImagePickerOpen((prev) => !prev)}
                  className="h-8 cursor-pointer gap-1.5 px-2.5 text-xs"
                >
                  <FolderOpenIcon className="size-3.5" />
                  {t(
                    isImagePickerOpen
                      ? "HIDE_MEDIA_LIBRARY"
                      : "BROWSE_OR_UPLOAD"
                  )}
                </Button>
              </div>

              <div className="space-y-3">
                <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/10 p-4 sm:flex-row">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background text-muted-foreground">
                    <AspectRatio
                      ratio={1 / 1}
                      className="flex w-full items-center justify-center"
                    >
                      {hasDefaultImageError ? (
                        <ImageOffIcon className="size-6 stroke-[1.5] text-destructive" />
                      ) : defaultImageUrl ? (
                        <StorageImage
                          key={defaultImageUrl}
                          src={defaultImageUrl}
                          bucket="public"
                          alt={t("IMAGE_PREVIEW")}
                          nativeImg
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
                            placeholder="https://example.com/images/product.jpg or /site-assets/products/item.png"
                            className="h-8 text-xs"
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

                {isImagePickerOpen && (
                  <div className="rounded-lg border border-border/80 bg-background p-3">
                    <BucketImagePicker
                      bucket="public"
                      folder="products"
                      prefix="product"
                      value={defaultImageUrl || null}
                      cropOptions={{
                        maxSize: 1024,
                        quality: 0.85,
                        fileNamePrefix: "product",
                      }}
                      onChange={(url) => {
                        setFailedDefaultImageUrl(null)
                        setValue("default_image_url", url ?? "", {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }}
                      onError={(_code, translatedMessage) =>
                        toast.error(translatedMessage)
                      }
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 4. Pricing & Packaging Cost */}
            <div className="order-3 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <DollarSignIcon className="size-4 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold text-card-foreground">
                      {t("PRICING")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("PRICING_DESCRIPTION")}
                    </p>
                  </div>
                </div>

                <Controller
                  name="pricing_currency"
                  control={control}
                  render={({ field }) => (
                    <CurrencyPicker
                      value={normalizePricingCurrency(field.value)}
                      onChange={field.onChange}
                      disabled={isBusy}
                    />
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Controller
                  name="pack_cost"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="product-pack-cost"
                        className="text-xs"
                      >
                        {t("PACK_COST")} ({productPricingCurrency})
                      </FieldLabel>
                      <Input
                        id="product-pack-cost"
                        type="number"
                        min="0"
                        step={productMoneyInputProps.step}
                        inputMode={productMoneyInputProps.inputMode}
                        placeholder={t("OPTIONAL")}
                        className="h-8 text-xs tabular-nums"
                        value={formatStoredMoneyForInput(
                          field.value,
                          productPricingCurrency
                        )}
                        onChange={(e) => {
                          const next = parseMoneyInputToStored(
                            e.target.value,
                            productPricingCurrency,
                            null
                          )
                          field.onChange(next)
                          syncPackFollowers("pack_cost", next)
                        }}
                        onFocus={(e) => {
                          capturePackFollowers("pack_cost")
                          e.target.select()
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="units_per_pack"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="product-units-per-pack"
                        className="text-xs"
                      >
                        {t("UNITS_PER_PACK")}
                      </FieldLabel>
                      <Input
                        id="product-units-per-pack"
                        type="number"
                        step="1"
                        min="1"
                        inputMode="numeric"
                        className="h-8 text-xs tabular-nums"
                        value={
                          field.value === null || field.value === undefined
                            ? ""
                            : String(field.value)
                        }
                        onChange={(e) => {
                          const next = parseIntegerFieldValue(e.target.value, 1)
                          field.onChange(next)
                          syncPackFollowers("units_per_pack", next)
                        }}
                        onFocus={(e) => {
                          capturePackFollowers("units_per_pack")
                          e.target.select()
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="price"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="product-price" className="text-xs">
                        {t("PRICE")} ({productPricingCurrency}){" "}
                        <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Input
                        id="product-price"
                        type="number"
                        min="0"
                        step={productMoneyInputProps.step}
                        inputMode={productMoneyInputProps.inputMode}
                        aria-invalid={fieldState.invalid}
                        className="h-8 text-xs tabular-nums"
                        value={formatStoredMoneyForInput(
                          field.value,
                          productPricingCurrency
                        )}
                        onChange={(e) => {
                          field.onChange(
                            parseMoneyInputToStored(
                              e.target.value,
                              productPricingCurrency,
                              0
                            )
                          )
                          void trigger("compare_at_price")
                        }}
                        onFocus={(e) => e.target.select()}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                      {isProductPriceBelowCost && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-500">
                          {t("PRICE_BELOW_UNIT_COST")}
                        </p>
                      )}
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="compare_at_price"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="product-compare-at-price"
                        className="text-xs"
                      >
                        {t("COMPARE_AT_PRICE")} ({productPricingCurrency})
                      </FieldLabel>
                      <Input
                        id="product-compare-at-price"
                        type="number"
                        min="0"
                        step={productMoneyInputProps.step}
                        inputMode={productMoneyInputProps.inputMode}
                        placeholder={t("OPTIONAL")}
                        className="h-8 text-xs tabular-nums"
                        value={formatStoredMoneyForInput(
                          field.value,
                          productPricingCurrency
                        )}
                        onChange={(e) =>
                          field.onChange(
                            parseMoneyInputToStored(
                              e.target.value,
                              productPricingCurrency,
                              null
                            )
                          )
                        }
                        onFocus={(e) => e.target.select()}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                      {fieldState.invalid && (
                        <ProductFieldError error={fieldState.error} />
                      )}
                    </Field>
                  )}
                />

                <PricingSummary
                  price={productPrice}
                  packCost={productPackCost}
                  unitsPerPack={productUnitsPerPack}
                  currency={productPricingCurrency}
                />
              </div>
            </div>

            {/* 5. Inventory & Codes */}
            <div className="order-4 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <BoxesIcon className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("INVENTORY_AND_CODES")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("INVENTORY_AND_CODES_DESCRIPTION")}
                  </p>
                </div>
              </div>

              <FieldGroup className="space-y-4">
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
                          <span>{t("BARCODE")}</span>
                        </FieldLabel>
                        <div className="relative" dir="ltr">
                          <Input
                            {...field}
                            id="product-barcode"
                            value={field.value ?? ""}
                            placeholder="6210000000000"
                            className="pe-9 font-mono text-xs"
                            dir="ltr"
                          />
                          <div className="pointer-events-none absolute inset-y-0 inset-e-1 flex items-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setBarcodeScannerOpen(true)}
                              title={
                                locale.startsWith("ar")
                                  ? "مسح الباركود بالكاميرا"
                                  : "Scan barcode"
                              }
                              aria-label={
                                locale.startsWith("ar")
                                  ? "مسح الباركود بالكاميرا"
                                  : "Scan barcode"
                              }
                              className="pointer-events-auto size-7 cursor-pointer text-muted-foreground transition-none hover:text-primary"
                            >
                              <ScanBarcodeIcon className="size-4" />
                            </Button>
                          </div>
                        </div>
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

                <div className="space-y-3">
                  <Controller
                    name="track_inventory"
                    control={control}
                    render={({ field }) => (
                      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-muted/15 px-3.5 py-2.5 text-xs font-medium">
                        <span>{t("TRACK_INVENTORY")}</span>
                        <Switch
                          checked={Boolean(field.value)}
                          onCheckedChange={(checked) => {
                            field.onChange(checked)
                            if (!checked) {
                              setValue("low_stock_threshold", 0, {
                                shouldDirty: true,
                              })
                            }
                          }}
                        />
                      </label>
                    )}
                  />

                  {productTracksInventory && (
                    <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/70 bg-muted/10 p-3.5 sm:grid-cols-3">
                      <Controller
                        name="stock_quantity"
                        control={control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <FieldLabel
                              htmlFor="product-stock-quantity"
                              className="text-xs"
                            >
                              {t("STOCK_QUANTITY")}{" "}
                              <span className="text-destructive">*</span>
                            </FieldLabel>
                            <Input
                              id="product-stock-quantity"
                              type="number"
                              step="1"
                              min="0"
                              inputMode="numeric"
                              className="h-8 text-xs tabular-nums"
                              value={
                                field.value === null ||
                                field.value === undefined
                                  ? ""
                                  : String(field.value)
                              }
                              onChange={(e) =>
                                field.onChange(
                                  parseIntegerFieldValue(e.target.value, 0)
                                )
                              }
                              onFocus={(e) => e.target.select()}
                              onWheel={(e) => e.currentTarget.blur()}
                            />
                            {fieldState.invalid && (
                              <ProductFieldError error={fieldState.error} />
                            )}
                          </Field>
                        )}
                      />

                      <Controller
                        name="low_stock_threshold"
                        control={control}
                        render={({ field, fieldState }) => (
                          <Field data-invalid={fieldState.invalid}>
                            <FieldLabel
                              htmlFor="product-low-stock-threshold"
                              className="text-xs"
                            >
                              {t("LOW_STOCK_THRESHOLD")}
                            </FieldLabel>
                            <Input
                              id="product-low-stock-threshold"
                              type="number"
                              step="1"
                              min="0"
                              inputMode="numeric"
                              className="h-8 text-xs tabular-nums"
                              value={
                                field.value === null ||
                                field.value === undefined
                                  ? ""
                                  : String(field.value)
                              }
                              onChange={(e) =>
                                field.onChange(
                                  parseIntegerFieldValue(e.target.value, 0)
                                )
                              }
                              onFocus={(e) => e.target.select()}
                              onWheel={(e) => e.currentTarget.blur()}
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
                                      ? format(
                                          parseISO(field.value),
                                          "d/M/yyyy"
                                        )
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
                              <PopoverContent
                                align="start"
                                className="w-auto p-0"
                              >
                                <Calendar
                                  mode="single"
                                  defaultMonth={
                                    field.value
                                      ? parseISO(field.value)
                                      : undefined
                                  }
                                  captionLayout="dropdown"
                                  startMonth={expirationMinDate}
                                  endMonth={expirationMaxDate}
                                  disabled={[
                                    { before: expirationMinDate },
                                    { after: expirationMaxDate },
                                  ]}
                                  selected={
                                    field.value
                                      ? parseISO(field.value)
                                      : undefined
                                  }
                                  onSelect={(date) => {
                                    field.onChange(
                                      date ? format(date, "yyyy-MM-dd") : ""
                                    )
                                    setIsExpirationPickerOpen(false)
                                  }}
                                  locale={
                                    locale === "ar" ? arabicDateLocale : enUS
                                  }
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
                  )}
                </div>
              </FieldGroup>
            </div>

            {/* 6. Optional Variants */}
            <div className="order-5 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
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
                      sku: generateRandomSku(currentProductName),
                      pack_cost: getValues("pack_cost") ?? null,
                      units_per_pack: getValues("units_per_pack") ?? 1,
                      pricing_currency: productPricingCurrency,
                      price: getValues("price") ?? 0,
                      track_inventory: productTracksInventory,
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
                <DndContext
                  id="product-variants"
                  sensors={variantSensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleVariantDragEnd}
                >
                  <SortableContext
                    items={variantFields.map((field) => field.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-4">
                      {variantFields.map((field, index) => (
                        <VariantCard
                          key={field.id}
                          sortableId={field.id}
                          index={index}
                          defaultNumber={
                            defaultNumbers.get(field.id) ?? index + 1
                          }
                          control={control}
                          setValue={setValue}
                          trigger={trigger}
                          onRemove={() => handleRemoveVariant(index)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                  {t("VARIANTS_DESCRIPTION")}
                </p>
              )}
            </div>
          </div>

          {/* Sidebar Column (1/3) */}
          <div className="contents lg:col-span-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-6 lg:self-stretch">
            <div className="order-6 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <BadgeCheck className="size-4 text-primary" />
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

            <div className="order-7 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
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

            <div className="order-8 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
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
                      <InputGroup>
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

            <div className="order-9 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:sticky lg:top-18 lg:z-10 lg:order-0">
              <div className="mb-4 border-b border-border/60 pb-3">
                <h2 className="text-sm font-semibold text-card-foreground">
                  {t("ACTIONS")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("ACTIONS_DESCRIPTION")}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  type="submit"
                  disabled={isBusy}
                  className="w-full cursor-pointer text-xs shadow-xs"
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

                <Button
                  type="button"
                  variant="secondary"
                  disabled={isBusy || isPrintingLabel}
                  onClick={() => void handlePrintLabel()}
                  className="w-full cursor-pointer text-xs"
                >
                  {isPrintingLabel ? (
                    <Spinner className="me-2 size-4" />
                  ) : (
                    <PrinterIcon className="me-2 size-4" />
                  )}
                  {t("PRINT_LABEL")}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={handleDiscard}
                  className="w-full text-xs"
                >
                  {t("DISCARD_CHANGES")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>

      <BarcodeScannerDialog
        open={barcodeScannerOpen}
        onOpenChange={setBarcodeScannerOpen}
        title={
          locale.startsWith("ar") ? "مسح باركود المنتج" : "Scan Product Barcode"
        }
        onDetected={(code) => {
          setValue("barcode", code, {
            shouldValidate: true,
            shouldDirty: true,
          })
          toast.success(
            locale.startsWith("ar")
              ? `تم التقاط الباركود: ${code}`
              : `Barcode scanned: ${code}`
          )
        }}
      />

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
  sortableId: string
  index: number
  defaultNumber: number
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  trigger: UseFormTrigger<FormInputValues>
  onRemove: () => void
}

function VariantCard({
  sortableId,
  index,
  defaultNumber,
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
  const [variantScannerOpen, setVariantScannerOpen] = React.useState(false)
  const [moreValue, setMoreValue] = React.useState("")
  const {
    attributes: dragAttributes,
    listeners: dragListeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isSorting,
    newIndex,
  } = useSortable({ id: sortableId })
  // نفتح الأكورديون إن كان فيه خطأ حتى لا يبقى مخفياً
  const { errors: formErrors } = useFormState({ control, name: "variants" })
  const variantErrors = formErrors.variants?.[index]
  const hasHiddenError = (
    [
      "name",
      "barcode",
      "sku",
      "pricing_currency",
      "price",
      "compare_at_price",
      "pack_cost",
      "units_per_pack",
    ] as const
  ).some((key) => Boolean(variantErrors?.[key]))

  // أثناء السحب نعرض الموضع الذي سيصل إليه الخيار عند الإفلات
  const position = (isSorting ? newIndex : index) + 1
  const orderLabel = locale.startsWith("ar")
    ? "الترتيب الحالي"
    : "Current position"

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
  const variantCurrency = normalizePricingCurrency(
    useWatch({ control, name: `variants.${index}.pricing_currency` })
  )
  const variantMoneyInputProps = getMoneyInputProps(variantCurrency)
  const variantPrice = Number(
    useWatch({ control, name: `variants.${index}.price` }) ?? 0
  )
  const variantPackCost = useWatch({
    control,
    name: `variants.${index}.pack_cost`,
  })
  const variantUnitsPerPack = useWatch({
    control,
    name: `variants.${index}.units_per_pack`,
  })
  const variantUnitCostStored = computeUnitCostStored(
    variantPackCost,
    variantUnitsPerPack
  )
  const isVariantPriceBelowCost =
    variantUnitCostStored !== null && variantPrice < variantUnitCostStored

  const tracksInventory = useWatch({
    control,
    name: `variants.${index}.track_inventory`,
  })

  const previewUrl = variantImageUrl || defaultProductImageUrl || ""
  const hasVariantImageError =
    Boolean(previewUrl) && failedVariantImageUrl === previewUrl

  const allVariants = useWatch({ control, name: "variants" })
  const usedAttributeKeys = [
    ...new Set(
      (allVariants ?? []).flatMap((item) => Object.keys(item.attributes ?? {}))
    ),
  ]

  const handleGenerateSku = () => {
    const newSku = generateRandomSku(productName, variantName ?? "")
    setValue(`variants.${index}.sku`, newSku, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  return (
    <div
      ref={setNodeRef}
      // حركة عمودية فقط، وبدون تمديد البطاقات ذات الارتفاعات المختلفة
      style={{
        transform: CSS.Translate.toString(
          transform ? { ...transform, x: 0 } : null
        ),
        transition,
      }}
      className={cn(
        "relative rounded-lg border border-border bg-muted/10 p-4 transition-colors hover:border-muted-foreground/30",
        isDragging && "z-20 border-primary/50 bg-card shadow-lg"
      )}
    >
      <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2">
        <div className="flex items-center gap-2">
          <Button
            ref={setActivatorNodeRef}
            type="button"
            variant="ghost"
            size="icon"
            {...dragAttributes}
            {...dragListeners}
            title={
              locale.startsWith("ar")
                ? "اسحب لإعادة الترتيب"
                : "Drag to reorder"
            }
            aria-label={
              locale.startsWith("ar")
                ? "اسحب لإعادة الترتيب"
                : "Drag to reorder"
            }
            className="size-7 cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
          >
            <GripVerticalIcon className="size-4" />
          </Button>
          <span
            title={orderLabel}
            aria-label={`${orderLabel}: ${position}`}
            className={cn(
              "flex size-5 items-center justify-center rounded-full text-[11px] font-bold",
              position === defaultNumber
                ? "bg-primary/10 text-primary"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
            )}
          >
            {position}
          </span>
          <span className="text-xs font-semibold">
            {variantName || t("VARIANT_NUMBER", { number: defaultNumber })}
          </span>
          {variantName && (
            <bdi className="text-[11px] text-muted-foreground">
              #{defaultNumber}
            </bdi>
          )}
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

      <div className="mb-3">
        <Controller
          name={`variants.${index}.attributes`}
          control={control}
          render={({ field }) => (
            <VariantAttributesManager
              attributes={field.value ?? {}}
              suggestedKeys={usedAttributeKeys}
              onChange={field.onChange}
            />
          )}
        />
      </div>
      <div className="flex flex-col gap-3 rounded-md border border-border/70 bg-background/60 p-3 sm:flex-row">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background text-muted-foreground">
          <AspectRatio
            ratio={1 / 1}
            className="flex w-full items-center justify-center"
          >
            {hasVariantImageError ? (
              <ImageOffIcon className="size-5 stroke-[1.5] text-destructive" />
            ) : previewUrl ? (
              <StorageImage
                key={previewUrl}
                src={previewUrl}
                bucket="public"
                alt={t("IMAGE_PREVIEW")}
                nativeImg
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
                  placeholder="https://example.com/images/variant.jpg or /site-assets/products/variant.png"
                  className="h-8 text-xs"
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

      <Accordion
        type="single"
        collapsible
        value={hasHiddenError ? "more" : moreValue}
        onValueChange={setMoreValue}
        className="mt-3"
      >
        <AccordionItem value="more" className="">
          <AccordionTrigger className="cursor-pointer py-2.5 text-xs font-semibold">
            {t("MORE_VARIANT_OPTIONS")}
          </AccordionTrigger>
          <AccordionContent className="overflow-visible px-0.5 pt-1 pb-3 data-[state=closed]:overflow-hidden">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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

              <Controller
                name={`variants.${index}.barcode`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("BARCODE")} ({t("OPTIONAL")})
                    </FieldLabel>
                    <div className="relative" dir="ltr">
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="6210000000000"
                        className="h-8 pe-8 font-mono text-xs"
                        dir="ltr"
                      />
                      <div className="pointer-events-none absolute inset-y-0 inset-e-0.5 flex items-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setVariantScannerOpen(true)}
                          title={
                            locale.startsWith("ar")
                              ? "مسح الباركود بالكاميرا"
                              : "Scan barcode"
                          }
                          aria-label={
                            locale.startsWith("ar")
                              ? "مسح الباركود بالكاميرا"
                              : "Scan barcode"
                          }
                          className="pointer-events-auto size-6 cursor-pointer text-muted-foreground transition-none hover:text-primary"
                        >
                          <ScanBarcodeIcon className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />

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

            <div className="mt-4 mb-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
              <h3 className="text-xs font-semibold">{t("PRICING")}</h3>
              <Controller
                name={`variants.${index}.pricing_currency`}
                control={control}
                render={({ field }) => (
                  <CurrencyPicker
                    value={normalizePricingCurrency(field.value)}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name={`variants.${index}.pack_cost`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("PACK_COST")} ({variantCurrency})
                    </FieldLabel>
                    <Input
                      type="number"
                      min="0"
                      step={variantMoneyInputProps.step}
                      inputMode={variantMoneyInputProps.inputMode}
                      placeholder={t("OPTIONAL")}
                      className="h-8 text-xs tabular-nums"
                      value={formatStoredMoneyForInput(
                        field.value,
                        variantCurrency
                      )}
                      onChange={(e) =>
                        field.onChange(
                          parseMoneyInputToStored(
                            e.target.value,
                            variantCurrency,
                            null
                          )
                        )
                      }
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name={`variants.${index}.units_per_pack`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("UNITS_PER_PACK")}
                    </FieldLabel>
                    <Input
                      type="number"
                      step="1"
                      min="1"
                      inputMode="numeric"
                      className="h-8 text-xs tabular-nums"
                      value={
                        field.value === null || field.value === undefined
                          ? ""
                          : String(field.value)
                      }
                      onChange={(e) =>
                        field.onChange(
                          parseIntegerFieldValue(e.target.value, 1)
                        )
                      }
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name={`variants.${index}.price`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("PRICE")} ({variantCurrency}){" "}
                      <span className="text-destructive">*</span>
                    </FieldLabel>
                    <Input
                      type="number"
                      min="0"
                      step={variantMoneyInputProps.step}
                      inputMode={variantMoneyInputProps.inputMode}
                      aria-invalid={fieldState.invalid}
                      className="h-8 text-xs tabular-nums"
                      value={formatStoredMoneyForInput(
                        field.value,
                        variantCurrency
                      )}
                      onChange={(e) => {
                        field.onChange(
                          parseMoneyInputToStored(
                            e.target.value,
                            variantCurrency,
                            0
                          )
                        )
                        void trigger(`variants.${index}.compare_at_price`)
                      }}
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {isVariantPriceBelowCost && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-500">
                        {t("PRICE_BELOW_UNIT_COST")}
                      </p>
                    )}
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name={`variants.${index}.compare_at_price`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("COMPARE_AT_PRICE")} ({variantCurrency})
                    </FieldLabel>
                    <Input
                      type="number"
                      min="0"
                      step={variantMoneyInputProps.step}
                      inputMode={variantMoneyInputProps.inputMode}
                      placeholder={t("OPTIONAL")}
                      className="h-8 text-xs tabular-nums"
                      value={formatStoredMoneyForInput(
                        field.value,
                        variantCurrency
                      )}
                      onChange={(e) =>
                        field.onChange(
                          parseMoneyInputToStored(
                            e.target.value,
                            variantCurrency,
                            null
                          )
                        )
                      }
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <div className="sm:col-span-2">
                <PricingSummary
                  price={variantPrice}
                  packCost={variantPackCost}
                  unitsPerPack={variantUnitsPerPack}
                  currency={variantCurrency}
                />
              </div>
            </div>

            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Controller
                  name={`variants.${index}.track_inventory`}
                  control={control}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-muted/15 px-3 py-2 text-xs font-medium">
                      {t("TRACK_INVENTORY")}
                      <Switch
                        checked={Boolean(field.value)}
                        onCheckedChange={(checked) => {
                          field.onChange(checked)
                          if (!checked) {
                            setValue(
                              `variants.${index}.low_stock_threshold`,
                              0,
                              { shouldDirty: true }
                            )
                          }
                        }}
                      />
                    </label>
                  )}
                />

                <Controller
                  name={`variants.${index}.is_active`}
                  control={control}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-muted/15 px-3 py-2 text-xs font-medium">
                      {t("VARIANT_ACTIVE")}
                      <Switch
                        checked={Boolean(field.value)}
                        onCheckedChange={field.onChange}
                      />
                    </label>
                  )}
                />
              </div>

              {tracksInventory && (
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-border/70 bg-background/60 p-3 sm:grid-cols-3">
                  <Controller
                    name={`variants.${index}.stock_quantity`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("STOCK_QUANTITY")}{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          inputMode="numeric"
                          className="h-8 text-xs tabular-nums"
                          value={
                            field.value === null || field.value === undefined
                              ? ""
                              : String(field.value)
                          }
                          onChange={(e) =>
                            field.onChange(
                              parseIntegerFieldValue(e.target.value, 0)
                            )
                          }
                          onFocus={(e) => e.target.select()}
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  <Controller
                    name={`variants.${index}.low_stock_threshold`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("LOW_STOCK_THRESHOLD")}
                        </FieldLabel>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          inputMode="numeric"
                          className="h-8 text-xs tabular-nums"
                          value={
                            field.value === null || field.value === undefined
                              ? ""
                              : String(field.value)
                          }
                          onChange={(e) =>
                            field.onChange(
                              parseIntegerFieldValue(e.target.value, 0)
                            )
                          }
                          onFocus={(e) => e.target.select()}
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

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
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <BarcodeScannerDialog
        open={variantScannerOpen}
        onOpenChange={setVariantScannerOpen}
        title={
          locale.startsWith("ar")
            ? `مسح باركود الخيار #${defaultNumber}`
            : `Scan Variant #${defaultNumber} Barcode`
        }
        onDetected={(code) => {
          setValue(`variants.${index}.barcode`, code, {
            shouldValidate: true,
            shouldDirty: true,
          })
          toast.success(
            locale.startsWith("ar")
              ? `تم التقاط الباركود: ${code}`
              : `Barcode scanned: ${code}`
          )
        }}
      />
    </div>
  )
}

function VariantAttributesManager({
  attributes,
  suggestedKeys,
  onChange,
}: {
  attributes: Record<string, string>
  suggestedKeys: string[]
  onChange: (attrs: Record<string, string>) => void
}) {
  const pro_att = useTranslations("product_attributes")
  const t = useTranslations("ProductForm")

  const [attributeOpen, setAttributeOpen] = React.useState(false)
  const [chosenKey, setSelectedKeyType] = React.useState<string | null>(null)
  const [customKey, setCustomKey] = React.useState("")
  const [attrVal, setAttrVal] = React.useState("")

  const selectedKeyType =
    chosenKey ??
    suggestedKeys.find((key) => !(key in (attributes ?? {}))) ??
    suggestedKeys[0] ??
    "color"
  const isCustom = selectedKeyType === "custom"
  const attributeKeys = [
    ...new Set([...suggestedKeys, ...PRESET_ATTRIBUTE_KEYS]),
  ]

  const getAttributeLabel = (key: string) => {
    const normalized = key.trim().toLowerCase()
    if (!normalized) return ""
    if (PRESET_ATTRIBUTE_KEYS.includes(normalized) && pro_att.has(normalized)) {
      return pro_att(normalized as never)
    }
    return key.replace(/[_-]+/g, " ")
  }

  const selectedAttributeLabel = isCustom
    ? t("CUSTOM_ATTRIBUTE")
    : getAttributeLabel(selectedKeyType) || t("SELECT_ATTRIBUTE")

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
    setSelectedKeyType(isCustom ? "custom" : null)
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
              <span className="text-muted-foreground">
                {getAttributeLabel(key)}:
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
        <Popover open={attributeOpen} onOpenChange={setAttributeOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={attributeOpen}
              className="h-8 w-44 justify-between px-3 text-xs font-normal"
            >
              <span className="truncate">{selectedAttributeLabel}</span>
              <ChevronsUpDownIcon className="ms-2 size-3.5 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>

          <PopoverContent align="start" className="w-56 p-0">
            <Command>
              <CommandInput
                placeholder={t("SEARCH_ATTRIBUTE")}
                className="text-xs"
              />
              <CommandList className="max-h-none overflow-hidden p-0">
                <ScrollArea className="h-56">
                  <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">
                    {t("NO_RESULTS")}
                  </CommandEmpty>
                  <CommandGroup className="p-1">
                    {attributeKeys.map((key) => {
                      const label = getAttributeLabel(key)
                      const searchValue = `${key} ${label}`

                      return (
                        <CommandItem
                          key={key}
                          value={searchValue}
                          onSelect={() => {
                            setSelectedKeyType(key)
                            setAttributeOpen(false)
                          }}
                          className="text-xs"
                        >
                          <Check
                            className={cn(
                              "me-2 size-3.5 shrink-0",
                              selectedKeyType === key
                                ? "opacity-100"
                                : "opacity-0"
                            )}
                          />
                          <span className="truncate">{label}</span>
                        </CommandItem>
                      )
                    })}

                    <CommandItem
                      value={`custom ${t("CUSTOM_ATTRIBUTE")}`}
                      onSelect={() => {
                        setSelectedKeyType("custom")
                        setAttributeOpen(false)
                      }}
                      className="text-xs"
                    >
                      <Check
                        className={cn(
                          "me-2 size-3.5 shrink-0",
                          isCustom ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span className="truncate">{t("CUSTOM_ATTRIBUTE")}</span>
                    </CommandItem>
                  </CommandGroup>
                </ScrollArea>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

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
            className="h-8 w-32 text-xs"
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
          className="h-8 min-w-30 flex-1 text-xs"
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
