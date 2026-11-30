/**
 * @file lib/actions/newsletter_subscribers/index.ts
 * @role Public barrel for the newsletter_subscribers domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs createNewsletterSubscriber, unsubscribeNewsletter, updateNewsletterSubscriberStatus, deleteNewsletterSubscriber, sendNewsletterEmail, getNewsletterSubscribers, getNewsletterSubs...
 */
// Public mutations
export { createNewsletterSubscriber } from "./mutations/create-newsletter-subscriber"
export { unsubscribeNewsletter } from "./mutations/unsubscribe-newsletter"

// Admin mutations
export { updateNewsletterSubscriberStatus } from "./mutations/update-newsletter-subscriber"
export { deleteNewsletterSubscriber } from "./mutations/delete-newsletter-subscriber"
export { sendNewsletterEmail } from "./mutations/send-newsletter-email"
export type { SendNewsletterEmailResult } from "./mutations/send-newsletter-email"

// Queries
export { getNewsletterSubscribers } from "./queries/get-newsletter-subscribers"
export { getNewsletterSubscribersSummary } from "./queries/get-newsletter-subscribers-summary"
export { getSubscribersPageData } from "./queries/get-subscribers-page-data"
export type { SubscribersPageData } from "./queries/get-subscribers-page-data"

// Token helpers
export {
  createNewsletterUnsubscribeToken,
  NewsletterUnsubscribeConfigurationError,
  readNewsletterUnsubscribeToken,
} from "./unsubscribe-token"

// Schemas
export {
  NEWSLETTER_EMAIL_BATCH_LIMIT,
  NEWSLETTER_UNSUBSCRIBE_REASON_CODES,
  newsletterSubscriberIdSchema,
  newsletterSubscriberSchema,
  newsletterStatusSchema,
  newsletterUnsubscribeReasonSchema,
  sendNewsletterEmailSchema,
  unsubscribeNewsletterSchema,
  updateNewsletterSubscriberStatusSchema,
} from "./schemas"
export type {
  NewsletterStatus,
  NewsletterSubscriberIdInput,
  NewsletterSubscriberInput,
  UpdateNewsletterSubscriberStatusInput,
} from "./schemas"

// Types
export type {
  NewsletterSubscriber,
  NewsletterSubscribersSummary,
} from "./types"
