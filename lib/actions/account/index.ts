/**
 * @file lib/actions/account/index.ts
 * @role Public barrel exports for account schemas, types, and mutations.
 * @inputs None.
 * @outputs Exported account actions, schema, and types.
 */

export type { ProfileRow, UploadedAvatarResult } from "./types"
export { updateAccount } from "./mutations/update-account"
export { uploadAvatar } from "./mutations/upload-avatar"
export { deleteAccount } from "./mutations/delete-account"

export { accountSchema, GENDER_VALUES } from "./schema"
export type { AccountInput, GenderValue } from "./schema"