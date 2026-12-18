/**
 * @file lib/actions/newsletter/index.ts
 * @role Unified exports for newsletter subscriber types, schemas, queries, and mutations.
 */

export * from "./types"
export * from "./schemas"
export { getNewsletterSubscribers } from "./queries/get-newsletter-subscribers"
export { getNewsletterSubscriberById } from "./queries/get-newsletter-subscriber-by-id"
export { createNewsletterSubscriber } from "./mutations/create-newsletter-subscriber"
export { updateNewsletterSubscriber } from "./mutations/update-newsletter-subscriber"
export { unsubscribeNewsletterSubscriber } from "./mutations/unsubscribe-newsletter-subscriber"
export { deleteNewsletterSubscriber } from "./mutations/delete-newsletter-subscriber"
export { sendNewsletterBroadcast } from "./mutations/send-newsletter-broadcast"