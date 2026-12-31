"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon, Settings2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { upsertStoreSetting } from "@/lib/actions/settings/mutations/update-settings"
import type {
  SettingValueType,
  StoreSettingItem,
} from "@/lib/actions/settings/types"

interface SettingFormProps {
  open: boolean
  setting: StoreSettingItem | null
  onOpenChange: (open: boolean) => void
  onSaved: (item: StoreSettingItem) => void
  trigger?: React.ReactElement
}

interface SettingFormState {
  key: string
  group_name: string
  value_type: SettingValueType
  value_text: string
  is_public: boolean
  description: string
}

function formatValueForEditor(value: unknown, type: SettingValueType): string {
  if (type === "string" && typeof value === "string") return value
  if (type === "number" && typeof value === "number") return String(value)
  if (type === "boolean" && typeof value === "boolean") return String(value)
  return JSON.stringify(value, null, 2)
}

function makeFormState(setting: StoreSettingItem | null): SettingFormState {
  if (!setting) {
    return {
      key: "",
      group_name: "general",
      value_type: "string",
      value_text: "",
      is_public: true,
      description: "",
    }
  }

  return {
    key: setting.key,
    group_name: setting.groupName,
    value_type: setting.valueType,
    value_text: formatValueForEditor(setting.value, setting.valueType),
    is_public: setting.isPublic,
    description: setting.description ?? "",
  }
}

function parseEditorValue(
  text: string,
  type: SettingValueType
): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim()

  if (type === "string") {
    return { ok: true, value: text }
  }

  if (type === "number") {
    const num = Number(trimmed)
    if (!trimmed || Number.isNaN(num) || !Number.isFinite(num)) {
      return { ok: false }
    }
    return { ok: true, value: num }
  }

  if (type === "boolean") {
    if (trimmed === "true") return { ok: true, value: true }
    if (trimmed === "false") return { ok: true, value: false }
    return { ok: false }
  }

  try {
    return { ok: true, value: JSON.parse(trimmed || "{}") }
  } catch {
    return { ok: false }
  }
}

export function SettingForm({
  open,
  setting,
  onOpenChange,
  onSaved,
  trigger,
}: SettingFormProps) {
  const t = useTranslations("SettingsManagement")
  const errorT = useTranslations("ActionErrors")
  const [isPending, startTransition] = React.useTransition()
  const isEditing = Boolean(setting)

  const formSchema = React.useMemo(
    () =>
      z.object({
        key: z
          .string()
          .trim()
          .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/, t("INVALID_KEY_ERROR")),
        group_name: z
          .string()
          .trim()
          .regex(/^[a-z0-9_-]+$/, t("INVALID_GROUP_ERROR")),
        value_type: z.enum(["string", "number", "boolean", "json"]),
        value_text: z.string(),
        is_public: z.boolean(),
        description: z.string().max(500),
      }),
    [t]
  )

  const form = useForm<SettingFormState>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: makeFormState(null),
  })

  React.useEffect(() => {
    if (!open) return
    form.reset(makeFormState(setting))
  }, [setting, open, form])

  const handleSubmit = (values: SettingFormState) => {
    const parsedValue = parseEditorValue(values.value_text, values.value_type)
    if (!parsedValue.ok) {
      form.setError("value_text", { message: t("INVALID_VALUE_ERROR") })
      return
    }

    startTransition(async () => {
      const result = await upsertStoreSetting({
        key: values.key.trim(),
        group_name: values.group_name.trim(),
        value: parsedValue.value,
        value_type: values.value_type,
        is_public: values.is_public,
        description: values.description.trim() || null,
      })

      if (!result.success) {
        toast.error(errorT(getActionErrorKey(result.error)))
        return
      }

      onSaved({
        key: values.key.trim(),
        groupName: values.group_name.trim(),
        value: parsedValue.value as StoreSettingItem["value"],
        valueType: values.value_type,
        isPublic: values.is_public,
        description: values.description.trim() || null,
        updatedAt: new Date().toISOString(),
      })
      onOpenChange(false)
      toast.success(t("SAVE_SUCCESS"))
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen)
      }}
    >
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <Settings2Icon className="size-4 text-primary" />
            </span>
            {isEditing ? t("FORM_EDIT_TITLE") : t("FORM_CREATE_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {isEditing ? t("FORM_EDIT_DESC") : t("FORM_CREATE_DESC")}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            <FieldGroup className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Controller
                  name="key"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="setting-key" className="text-xs">
                        {t("COLUMN_KEY")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="setting-key"
                        dir="ltr"
                        disabled={isPending || isEditing}
                        placeholder="general.site_name"
                        className="h-9 font-mono text-xs"
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />

                <Controller
                  name="group_name"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="setting-group" className="text-xs">
                        {t("COLUMN_GROUP")}
                      </FieldLabel>
                      <Input
                        {...field}
                        id="setting-group"
                        dir="ltr"
                        disabled={isPending}
                        placeholder="general"
                        className="h-9 font-mono text-xs"
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </div>

              <Controller
                name="value_type"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="setting-type" className="text-xs">
                      {t("COLUMN_TYPE")}
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={(val: SettingValueType) =>
                        field.onChange(val)
                      }
                      disabled={isPending}
                    >
                      <SelectTrigger
                        id="setting-type"
                        className="h-9 w-full text-xs"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="string">string</SelectItem>
                        <SelectItem value="number">number</SelectItem>
                        <SelectItem value="boolean">boolean</SelectItem>
                        <SelectItem value="json">json</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />

              <Controller
                name="value_text"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="setting-value" className="text-xs">
                      {t("COLUMN_VALUE")}
                    </FieldLabel>
                    <Textarea
                      {...field}
                      id="setting-value"
                      rows={4}
                      disabled={isPending}
                      className="font-mono text-xs"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="description"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel
                      htmlFor="setting-description"
                      className="text-xs"
                    >
                      {t("COLUMN_DESCRIPTION")}
                    </FieldLabel>
                    <Input
                      {...field}
                      id="setting-description"
                      disabled={isPending}
                      className="h-9 text-xs"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="is_public"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel
                      htmlFor="setting-public"
                      className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/70 px-3 text-xs"
                    >
                      <Checkbox
                        id="setting-public"
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                        disabled={isPending}
                      />
                      {t("IS_PUBLIC_LABEL")}
                    </FieldLabel>
                  </Field>
                )}
              />
            </FieldGroup>
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="h-9 w-full text-xs sm:w-auto"
            >
              {t("CANCEL_BUTTON")}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="h-9 w-full gap-1.5 text-xs sm:w-auto"
            >
              {isPending && (
                <LoaderCircleIcon className="size-3.5 animate-spin" />
              )}
              {isPending ? t("SAVING_BUTTON") : t("SAVE_BUTTON")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}