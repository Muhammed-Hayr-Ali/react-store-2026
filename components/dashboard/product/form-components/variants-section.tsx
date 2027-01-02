"use client"

/**
 * @file components/dashboard/product/form-components/variants-section.tsx
 * @description Optional product variants section with @dnd-kit drag-and-drop reordering.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  useFieldArray,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormSetValue,
  type UseFormTrigger,
} from "react-hook-form"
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { toast } from "sonner"
import { LayersIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { generateRandomSku } from "@/lib/actions/products/sku"
import {
  DEFAULT_VARIANT,
  normalizePricingCurrency,
  type FormInputValues,
  type FormOutputValues,
} from "./types"
import { VariantCard } from "./variant-card"

interface VariantsSectionProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  getValues: UseFormGetValues<FormInputValues>
  trigger: UseFormTrigger<FormInputValues>
  onVariantsCountChange?: (count: number) => void
}

export function VariantsSection({
  control,
  setValue,
  getValues,
  trigger,
  onVariantsCountChange,
}: VariantsSectionProps) {
  const t = useTranslations("ProductForm")

  const {
    fields: variantFields,
    append: appendVariant,
    remove: removeVariant,
    insert: insertVariant,
    move: moveVariant,
  } = useFieldArray({
    control,
    name: "variants",
  })

  React.useEffect(() => {
    onVariantsCountChange?.(variantFields.length)
  }, [variantFields.length, onVariantsCountChange])

  const variantSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const [numbering, setNumbering] = React.useState<{
    numbers: ReadonlyMap<string, number>
    restored: number | null
  }>({ numbers: new Map(), restored: null })

  let defaultNumbers = numbering.numbers
  if (variantFields.some((field) => !defaultNumbers.has(field.id))) {
    const numbers = new Map(defaultNumbers)
    let restored = numbering.restored
    for (const field of variantFields) {
      if (numbers.has(field.id)) continue
      numbers.set(field.id, restored ?? Math.max(0, ...numbers.values()) + 1)
      restored = null
    }
    defaultNumbers = numbers
    setNumbering({ numbers, restored: null })
  }

  const handleVariantDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = variantFields.findIndex((field) => field.id === active.id)
    const to = variantFields.findIndex((field) => field.id === over.id)
    if (from !== -1 && to !== -1) moveVariant(from, to)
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

  const currentProductName = useWatch({ control, name: "name" }) || ""
  const productPricingCurrency = normalizePricingCurrency(
    useWatch({ control, name: "pricing_currency" })
  )
  const productTracksInventory =
    useWatch({ control, name: "track_inventory" }) ?? false

  return (
    <div className="order-5 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
            <LayersIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("VARIANTS_PRICING")} ({t("OPTIONAL")})
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("VARIANTS_DESCRIPTION")}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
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
          className="h-8 cursor-pointer gap-1.5 rounded-full bg-muted/60 px-3.5 text-xs hover:bg-muted"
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
            <div className="space-y-3">
              {variantFields.map((field, index) => (
                <VariantCard
                  key={field.id}
                  sortableId={field.id}
                  index={index}
                  defaultNumber={defaultNumbers.get(field.id) ?? index + 1}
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
        <p className="rounded-2xl border border-dashed border-border/80 bg-muted/35 px-4 py-6 text-center text-xs text-muted-foreground">
          {t("VARIANTS_DESCRIPTION")}
        </p>
      )}
    </div>
  )
}