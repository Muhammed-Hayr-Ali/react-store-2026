"use client"

import { SendIcon } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Input } from "@/components/ui/input"
import {
  createNewsletterSubscriber,
  createNewsletterSubscriberSchema,
  type CreateNewsletterSubscriberInput,
} from "@/lib/actions/newsletter"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

export function NewsletterSection() {
  const t = useTranslations("NewsletterSection")
  const translateActionError = useActionErrorTranslator()
  const locale = useLocale()

  const form = useForm<CreateNewsletterSubscriberInput>({
    resolver: zodResolver(createNewsletterSubscriberSchema),
    defaultValues: { email: "" },
  })
  const { isSubmitting } = form.formState

  async function onSubmit(data: CreateNewsletterSubscriberInput) {
    try {
      const result = await createNewsletterSubscriber({
        email: data.email,
        ...(locale ? {} : {}),
      })

      if (result.success) {
        toast.success(t("SUBSCRIBE_SUCCESS"))
        form.reset()
        return
      }

      const validationMessage =
        result.error === "VALIDATION_ERROR" && result.fieldErrors
          ? Object.values(result.fieldErrors).flat()[0]
          : undefined
      toast.error(translateActionError(validationMessage ?? result.error))
    } catch {
      toast.error(t("UNEXPECTED_ERROR"))
    }
  }

  function onInvalid() {
    const message = form.formState.errors.email?.message
    toast.error(translateActionError(message))
  }

  return (
    <div className="flex flex-col gap-3 sm:col-span-2 lg:col-span-1">
      <div className="space-y-1">
        <h4 className="text-sm font-semibold tracking-tight text-foreground">
          {t("TITLE")}
        </h4>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("DESCRIPTION")}
        </p>
      </div>

      <form
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        className="flex items-center gap-1.5 pt-1"
        noValidate
      >
        <Input
          {...form.register("email")}
          type="email"
          placeholder={t("EMAIL_PLACEHOLDER")}
          autoComplete="email"
          disabled={isSubmitting}
          required
          aria-invalid={Boolean(form.formState.errors.email)}
          className="flex-1 border-0 bg-secondary text-secondary-foreground focus-visible:ring-0"
        />

        <Button
          type="submit"
          variant="secondary"
          size="icon"
          disabled={isSubmitting}
          aria-label={t("SUBSCRIBE_ARIA_LABEL")}
        >
          {isSubmitting ? (
            <Spinner />
          ) : (
            <SendIcon className="rtl:-scale-x-100" />
          )}
          <span className="sr-only">{t("SUBSCRIBE_BUTTON")}</span>
        </Button>
      </form>
    </div>
  )
}