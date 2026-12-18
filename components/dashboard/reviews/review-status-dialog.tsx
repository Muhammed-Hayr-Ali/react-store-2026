"use client"

/**
 * @file components/dashboard/reviews/review-status-dialog.tsx
 * @role Provides the edit dialog for moderating a product review status.
 * @inputs open, review, onOpenChange, onSaved
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  LoaderCircleIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  StarIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { updateReviewStatus } from "@/lib/actions/reviews/mutations/update-review-status"
import type { ReviewWithUser } from "@/lib/actions/reviews/types"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface ReviewStatusDialogProps {
  open: boolean
  review: ReviewWithUser | null
  onOpenChange: (open: boolean) => void
  onSaved: (review: ReviewWithUser) => void
}

interface ReviewStatusFormState {
  is_approved: boolean
}

export function ReviewStatusDialog({
  open,
  review,
  onOpenChange,
  onSaved,
}: ReviewStatusDialogProps) {
  const t = useTranslations("ReviewsManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()

  const reviewerName = review?.user?.first_name
    ? `${review.user.first_name} ${review.user.last_name || ""}`.trim()
    : t("ANONYMOUS")

  const formSchema = React.useMemo(
    () =>
      z.object({
        is_approved: z.boolean(),
      }),
    []
  )

  const form = useForm<ReviewStatusFormState>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: { is_approved: false },
  })
  const { control, reset, handleSubmit: handleFormSubmit } = form

  React.useEffect(() => {
    if (!open) return
    reset({
      is_approved: review?.is_approved ?? false,
    })
  }, [review, open, reset])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isPending) onOpenChange(nextOpen)
  }

  const handleSubmit = (formValues: ReviewStatusFormState) => {
    if (!review) return

    startTransition(async () => {
      try {
        // اعتماد/رفض التقييم إجراء منفصل محمي بصلاحية manage_reviews
        const result = await updateReviewStatus({
          id: review.id,
          is_approved: formValues.is_approved,
        })

        if (!result.success) {
          toast.error(
            result.error
              ? translateActionError(result.error)
              : t("SAVE_ERROR")
          )
          return
        }

        const updatedReview = { ...review, is_approved: formValues.is_approved }
        onSaved(updatedReview)
        onOpenChange(false)
        toast.success(t("UPDATE_SUCCESS"))
      } catch {
        toast.error(t("SAVE_ERROR"))
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <ShieldCheckIcon className="size-4 text-primary" />
            </span>
            {t("FORM_EDIT_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">{t("FORM_EDIT_DESCRIPTION")}</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            event.stopPropagation()
            void handleFormSubmit(handleSubmit)(event)
          }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5">
            {/* قسم عرض تفاصيل التقييم (للقراءة فقط) */}
            <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <MessageSquareIcon className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("REVIEW_DETAILS_SECTION")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("REVIEW_DETAILS_DESCRIPTION")}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-muted-foreground">
                    {t("AUTHOR_LABEL")}
                  </label>
                  <p className="text-sm font-medium text-foreground">
                    {reviewerName}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">
                    {t("RATING_LABEL")}
                  </label>
                  <div className="mt-1 flex items-center gap-1 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <StarIcon
                        key={i}
                        className={`size-4 ${i < (review?.rating || 0) ? "fill-current" : "text-muted opacity-30"}`}
                      />
                    ))}
                    <span className="ms-1 text-xs font-semibold text-foreground tabular-nums">
                      ({review?.rating})
                    </span>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">
                    {t("CONTENT_LABEL")}
                  </label>
                  <div className="mt-1 rounded-md border border-border/60 bg-muted/50 p-3 text-sm text-foreground">
                    {review?.content}
                  </div>
                </div>
              </div>
            </section>

            {/* قسم التحكم وتغيير الحالة (قابل للتعديل) */}
            <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
                <ShieldCheckIcon className="size-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-card-foreground">
                    {t("MODERATION_SECTION")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("MODERATION_DESCRIPTION")}
                  </p>
                </div>
              </div>
              <FieldGroup>
                <Controller
                  name="is_approved"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="review-approved"
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-border/60 p-3 text-xs transition-colors hover:bg-muted/50"
                      >
                        <Checkbox
                          id="review-approved"
                          checked={field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                          disabled={isPending}
                        />
                        {t("APPROVED_LABEL")}
                      </FieldLabel>
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
            </section>
          </div>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t border-border/60 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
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