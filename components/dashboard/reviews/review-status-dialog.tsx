"use client"

/**
 * @file components/dashboard/reviews/review-status-dialog.tsx
 * @role Provides the edit dialog for moderating a product review status.
 * @inputs open, review, onOpenChange, onSaved
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  LoaderCircleIcon,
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
import { Input } from "@/components/ui/input"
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

const emptyFormState: ReviewStatusFormState = {
  is_approved: false,
}

function makeFormState(review: ReviewWithUser | null): ReviewStatusFormState {
  return {
    is_approved: review?.is_approved ?? false,
  }
}

const commentBoxClassName =
  "flex min-h-9 w-full min-w-0 items-center rounded-3xl border border-transparent bg-input/50 px-3 py-1.5 text-base transition-[color,box-shadow,background-color] outline-none break-words whitespace-pre-wrap text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 md:text-sm"

export function ReviewStatusDialog({
  open,
  review,
  onOpenChange,
  onSaved,
}: ReviewStatusDialogProps) {
  const locale = useLocale()
  const t = useTranslations("ReviewsManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()
  const [copied, setCopied] = React.useState(false)

  const reviewerName = review?.user?.first_name
    ? `${review.user.first_name} ${review.user.last_name || ""}`.trim()
    : t("ANONYMOUS")
  const product = review?.product
  const reviewContent = review?.content ?? ""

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
    defaultValues: emptyFormState,
  })
  const { control, reset, handleSubmit: handleFormSubmit } = form

  React.useEffect(() => {
    if (!open) return
    reset(makeFormState(review))
  }, [review, open, reset])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isPending) {
      if (!nextOpen) setCopied(false)
      onOpenChange(nextOpen)
    }
  }

  const handleCopyContent = async () => {
    if (!reviewContent) return
    try {
      await navigator.clipboard.writeText(reviewContent)
      setCopied(true)
      toast.success(t("COPY_SUCCESS"))
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(t("COPY_ERROR"))
    }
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
        setCopied(false)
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
        className="flex h-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[88dvh] sm:w-full sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <ShieldCheckIcon className="size-4 text-primary" />
            </span>
            {t("FORM_EDIT_TITLE")}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t("FORM_EDIT_DESCRIPTION")}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            event.stopPropagation()
            void handleFormSubmit(handleSubmit)(event)
          }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            <FieldGroup className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="review-author" className="text-xs">
                    {t("AUTHOR_LABEL")}
                  </FieldLabel>
                  <Input
                    id="review-author"
                    value={reviewerName}
                    readOnly
                    className="h-9 text-xs"
                  />
                </Field>

                <Field>
                  <FieldLabel className="text-xs">
                    {t("RATING_LABEL")}
                  </FieldLabel>
                  <div className="flex h-9 items-center gap-1 rounded-md border border-input bg-transparent px-3 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <StarIcon
                        key={i}
                        className={`size-3.5 ${
                          i < (review?.rating || 0)
                            ? "fill-current"
                            : "text-muted opacity-30"
                        }`}
                      />
                    ))}
                    <span className="ms-1 text-xs font-semibold text-foreground tabular-nums">
                      ({review?.rating ?? 0})
                    </span>
                  </div>
                </Field>
              </div>

              {product && (
                <Field>
                  <FieldLabel className="text-xs">
                    {t("PRODUCT_LABEL")}
                  </FieldLabel>
                  <Link
                    href={`/${locale}/product/${product.slug}`}
                    onClick={() => handleOpenChange(false)}
                    className="inline-flex h-9 items-center justify-between gap-2 rounded-md border border-input px-3 text-xs font-medium text-primary underline-offset-4 hover:underline"
                  >
                    <span className="truncate">{product.name}</span>
                    <ExternalLinkIcon className="size-3.5 shrink-0" />
                  </Link>
                </Field>
              )}

              <Field>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel className="text-xs">
                    {t("CONTENT_LABEL")}
                  </FieldLabel>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyContent}
                    disabled={!reviewContent}
                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{t("COPIED_BUTTON")}</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="size-3.5" />
                        <span>{t("COPY_BUTTON")}</span>
                      </>
                    )}
                  </Button>
                </div>
                <div className={commentBoxClassName}>{reviewContent}</div>
              </Field>

              <Controller
                name="is_approved"
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel
                      htmlFor="review-approved"
                      className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border/70 px-3 text-xs"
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