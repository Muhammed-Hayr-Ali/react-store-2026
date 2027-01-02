"use client"

/**
 * @file components/dashboard/product/form-components/sidebar-sections.tsx
 * @description Sidebar cards for ProductForm: status toggles, category/brand pickers with CRUD modals, SEO generator, and save/print/discard actions.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import {
  Controller,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormSetValue,
} from "react-hook-form"
import { toast } from "sonner"
import {
  BadgeCheck,
  Check,
  ChevronsUpDownIcon,
  CornerDownRightIcon,
  GlobeIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  SaveIcon,
  TagIcon,
  Trash2Icon,
  Wand2Icon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupTextarea } from "@/components/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { CategoryForm } from "@/components/dashboard/categories/category-form"
import { DeleteCategoryDialog } from "@/components/dashboard/categories/delete-category-dialog"
import { BrandFormSheet } from "@/components/dashboard/brands/brand-form"
import { DeleteBrandDialog } from "@/components/dashboard/brands/delete-brand-dialog"
import { MoreVerticalIcon } from "@/components/shared/icons"
import type { Category } from "@/lib/actions/categories"
import type { BrandRecord } from "@/lib/actions/brands/types"
import { cn } from "@/lib/utils"
import { ProductFieldError } from "./shared-controls"
import type {
  CategoryTreeRow,
  FormInputValues,
  FormOutputValues,
} from "./types"

interface SidebarSectionsProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  getValues: UseFormGetValues<FormInputValues>
  setFocus: (name: keyof FormInputValues) => void
  setErrorMessage: (msg: string | null) => void
  categoriesList: Category[]
  categoryTree: CategoryTreeRow[]
  brandsList: BrandRecord[]
  isEditing: boolean
  isBusy: boolean
  isPrintingLabel: boolean
  onPrintLabel: () => void
  onDiscard: () => void
}

export function SidebarSections({
  control,
  setValue,
  getValues,
  setFocus,
  setErrorMessage,
  categoriesList,
  categoryTree,
  brandsList,
  isEditing,
  isBusy,
  isPrintingLabel,
  onPrintLabel,
  onDiscard,
}: SidebarSectionsProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations("ProductForm")

  const [categoryOpen, setCategoryOpen] = React.useState(false)
  const [brandOpen, setBrandOpen] = React.useState(false)
  const [brandModal, setBrandModal] = React.useState<{
    type: "create" | "update" | "delete" | null
    data: BrandRecord | null
  }>({ type: null, data: null })
  const [categoryModal, setCategoryModal] = React.useState<{
    type: "create" | "update" | "delete" | null
    data: Category | null
  }>({ type: null, data: null })

  const currentProductName = useWatch({ control, name: "name" }) || ""
  const descriptionValue = useWatch({ control, name: "description" }) || ""
  const selectedBrandId = useWatch({ control, name: "brand_id" })
  const selectedCategoryId = useWatch({ control, name: "category_id" })

  const selectedCategoryObject =
    categoriesList.find((cat) => cat.id === selectedCategoryId) || null
  const selectedBrandObject =
    brandsList.find((b) => b.id === selectedBrandId) || null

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

  return (
    <div className="contents lg:col-span-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-3 lg:self-stretch">
      <div className="order-6 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
        <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
            <BadgeCheck className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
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
              <div className="flex items-center justify-between rounded-2xl bg-muted/40 p-3.5">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold">{t("ACTIVE")}</span>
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
              <div className="flex items-center justify-between rounded-2xl bg-muted/40 p-3.5">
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

      <div className="order-7 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
        <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
            <TagIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("ORGANIZATION")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("ORGANIZATION_DESCRIPTION")}
            </p>
          </div>
        </div>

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
                          variant="ghost"
                          role="combobox"
                          aria-expanded={categoryOpen}
                          aria-invalid={fieldState.invalid}
                          className={cn(
                            "h-9 min-w-0 flex-1 justify-between rounded-full bg-muted/60 px-3.5 text-xs font-normal hover:bg-muted",
                            !selectedCategoryObject && "text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{selectedLabel}</span>
                          <ChevronsUpDownIcon className="ms-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>

                      <PopoverContent
                        align="start"
                        className="w-fit rounded-2xl p-0"
                      >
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
                                  className="rounded-xl text-xs text-muted-foreground"
                                >
                                  <Check
                                    className={cn(
                                      "me-2 size-3.5",
                                      !field.value
                                        ? "opacity-100"
                                        : "opacity-0"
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
                                      className="rounded-xl text-xs"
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
                          variant="ghost"
                          title={t("CATEGORY")}
                          aria-label={t("CATEGORY")}
                          className="size-9 shrink-0 cursor-pointer rounded-full bg-muted/60 hover:bg-muted"
                        >
                          <MoreVerticalIcon className="size-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="min-w-36 rounded-2xl"
                      >
                        <DropdownMenuItem
                          onSelect={() =>
                            setCategoryModal({ type: "create", data: null })
                          }
                          className="cursor-pointer gap-2 rounded-xl text-xs"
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
                          className="cursor-pointer gap-2 rounded-xl text-xs"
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
                          className="cursor-pointer gap-2 rounded-xl text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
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
                            categoryModal.data?.id ===
                              selectedCategoryObject.id
                          }
                          category={selectedCategoryObject}
                          categories={categoriesList}
                          onOpenChange={(open) =>
                            setCategoryModal(
                              open
                                ? {
                                    type: "update",
                                    data: selectedCategoryObject,
                                  }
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
                            categoryModal.data?.id ===
                              selectedCategoryObject.id
                          }
                          onOpenChange={(open) =>
                            setCategoryModal(
                              open
                                ? {
                                    type: "delete",
                                    data: selectedCategoryObject,
                                  }
                                : { type: null, data: null }
                            )
                          }
                          onDeleted={(deletedCategory) => {
                            if (
                              getValues("category_id") === deletedCategory.id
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
                          variant="ghost"
                          role="combobox"
                          aria-expanded={brandOpen}
                          aria-invalid={fieldState.invalid}
                          className={cn(
                            "h-9 min-w-0 flex-1 justify-between rounded-full bg-muted/60 px-3.5 text-xs font-normal hover:bg-muted",
                            !selectedBrandObject && "text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{selectedLabel}</span>
                          <ChevronsUpDownIcon className="ms-2 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>

                      <PopoverContent
                        align="start"
                        className="w-(--radix-popover-trigger-width) rounded-2xl p-0"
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
                                  const searchValue = [
                                    brand.name,
                                    brand.name_ar,
                                  ]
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
                                      className="rounded-xl text-xs"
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
                          variant="ghost"
                          title={t("BRAND")}
                          aria-label={t("BRAND")}
                          className="size-9 shrink-0 cursor-pointer rounded-full bg-muted/60 hover:bg-muted"
                        >
                          <MoreVerticalIcon className="size-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="min-w-36 rounded-2xl"
                      >
                        <DropdownMenuItem
                          onSelect={() =>
                            setBrandModal({ type: "create", data: null })
                          }
                          className="cursor-pointer gap-2 rounded-xl text-xs"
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
                          className="cursor-pointer gap-2 rounded-xl text-xs"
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
                          className="cursor-pointer gap-2 rounded-xl text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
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
                            if (getValues("brand_id") === deletedBrand.id) {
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
      </div>

      <div className="order-8 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
              <GlobeIcon className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {t("SEO_DETAILS")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("SEO_DESCRIPTION")}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleGenerateAllSeo}
            className="h-8 cursor-pointer gap-1.5 rounded-full bg-muted/60 px-3 text-[11px] font-medium text-primary hover:bg-muted hover:text-primary"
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
                  className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                  <FieldLabel htmlFor="meta-description" className="text-xs">
                    {t("META_DESCRIPTION")}
                  </FieldLabel>
                  <span
                    className={`text-[10px] tabular-nums ${(field.value ?? "").length > 160 ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    {(field.value ?? "").length}/160
                  </span>
                </div>
                <InputGroup className="rounded-2xl border-0 bg-muted/60 shadow-none">
                  <InputGroupTextarea
                    {...field}
                    id="meta-description"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value || null)}
                    placeholder={t("META_DESCRIPTION_PLACEHOLDER")}
                    rows={3}
                    maxLength={160}
                    className="resize-y border-0 bg-transparent text-xs shadow-none focus-visible:ring-0"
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

      <div className="order-9 min-w-0 rounded-3xl bg-background p-5 lg:sticky lg:top-18 lg:z-10 lg:order-0">
        <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
            <SaveIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("ACTIONS")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("ACTIONS_DESCRIPTION")}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            disabled={isBusy}
            className="h-9 w-full cursor-pointer rounded-full text-xs shadow-none"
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
            onClick={onPrintLabel}
            className="h-9 w-full cursor-pointer rounded-full text-xs shadow-none"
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
            variant="ghost"
            disabled={isBusy}
            onClick={onDiscard}
            className="h-9 w-full rounded-full bg-muted/60 text-xs hover:bg-muted"
          >
            {t("DISCARD_CHANGES")}
          </Button>
        </div>
      </div>
    </div>
  )
}