"use client"

/**
 * @file components/dashboard/product/form-components/variant-attributes-manager.tsx
 * @description Key-value attribute editor for product variants with preset and custom attributes.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { Check, ChevronsUpDownIcon, PlusIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { PRESET_ATTRIBUTE_KEYS } from "./types"

export function VariantAttributesManager({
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
    <div className="space-y-2.5 rounded-2xl bg-background p-3">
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
              className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-2.5 py-1 text-xs font-medium"
            >
              <span className="text-muted-foreground">
                {getAttributeLabel(key)}:
              </span>
              <span className="font-semibold text-foreground">{value}</span>
              <button
                type="button"
                onClick={() => removeAttribute(key)}
                aria-label={`${t("REMOVE_ATTRIBUTE")}: ${key}`}
                className="ms-0.5 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
              variant="ghost"
              role="combobox"
              aria-expanded={attributeOpen}
              className="h-9 w-44 justify-between rounded-full bg-muted/60 px-3.5 text-xs font-normal hover:bg-muted"
            >
              <span className="truncate">{selectedAttributeLabel}</span>
              <ChevronsUpDownIcon className="ms-2 size-3.5 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>

          <PopoverContent align="start" className="w-56 rounded-2xl p-0">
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
                          className="rounded-xl text-xs"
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
                      className="rounded-xl text-xs"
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
            className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border w-32"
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
          className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border min-w-30 flex-1"
        />

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={addAttribute}
          className="h-9 shrink-0 cursor-pointer rounded-full px-4 text-xs shadow-none"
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