/**
 * @file lib/actions/staff-access/index.ts
 * @role Public barrel for the staff-access domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs assignRoleToUser, removeRoleFromUser, getStaffAccessPageData, getStaffAccessRoles, getStaffAccessSummary, getStaffAccessUsersWithRoles, assignUserRoleSchema
 */
// Mutations
export { assignRoleToUser } from "./mutations/assign-user-role"
export { removeRoleFromUser } from "./mutations/remove-user-role"

// Queries
export { getStaffAccessPageData } from "./queries/get-staff-access-page-data"
export { getStaffAccessRoles } from "./queries/get-staff-access-roles"
export { getStaffAccessSummary } from "./queries/get-staff-access-summary"
export { getStaffAccessUsersWithRoles } from "./queries/get-staff-access-users-with-roles"

// Schemas
export { assignUserRoleSchema } from "./schemas"
export type { AssignUserRoleInput } from "./schemas"

// Types
export type {
  StaffAccessPageData,
  StaffAccessRole,
  UserWithRoles,
} from "./types"
