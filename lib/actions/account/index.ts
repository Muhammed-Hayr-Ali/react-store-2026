/**
 * @file lib/actions/account/index.ts
 * @role Public barrel exports for account schemas, types, and mutations.
 * @inputs None.
 * @outputs Exported account actions, schema, and types.
 */

export { accountSchema, type AccountInput } from "./schema"
export type { ProfileRow, UploadedAvatarResult } from "./types"
export { updateAccount } from "./mutations/update-account"
export { uploadAvatar } from "./mutations/upload-avatar"
export { deleteAccount } from "./mutations/delete-account"