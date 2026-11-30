/**
 * @file lib/actions/users/index.ts
 * @role Public barrel for the users domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs getCurrentUser, getAdminUsers, getUsersPageData, createUser, updateUser, deleteUser, updateUserStatus, createUserSchema
 */
// Queries
export { getCurrentUser } from "./queries/get-current-user"
export type { CurrentUser } from "./queries/get-current-user"
export { getAdminUsers } from "./queries/get-admin-users"
export { getUsersPageData } from "./queries/get-users-page-data"
export type { UsersPageData } from "./queries/get-users-page-data"

// Mutations
export { createUser } from "./mutations/create-user"
export { updateUser } from "./mutations/update-user"
export { deleteUser } from "./mutations/delete-user"
export { updateUserStatus } from "./mutations/update-user-status"

// Schemas
export {
  createUserSchema,
  getAdminUsersSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from "./schemas"
export type {
  CreateUserFormValues,
  GetAdminUsersInput,
  UpdateUserFormValues,
  UpdateUserStatusFormValues,
} from "./schemas"

// Types
export { isUserStatus } from "./types"
export type { AdminUserSummary, UserStatus } from "./types"
