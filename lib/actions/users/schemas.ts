/**
 * @file lib/actions/users/schemas.ts
 * @role مخططات التحقق من مدخلات إدارة المستخدمين.
 * @inputs None (types/schemas/re-exports only).
 * @outputs createUserSchema, updateUserSchema, updateUserStatusSchema, getAdminUsersSchema, CreateUserFormValues, UpdateUserFormValues, UpdateUserStatusFormValues, GetAdminUsersInput
 */
import { z } from "zod"

const optionalTrimmedString = z
  .string()
  .trim()
  .max(255)
  .nullable()
  .optional()

const optionalNullableString = z.string().trim().nullable().optional()

export const createUserSchema = z.object({
  email: z.string().trim().email("INVALID_USER_EMAIL"),
  password: z.string().min(6, "PASSWORD_TOO_SHORT_ERROR").optional(),
  firstName: optionalTrimmedString,
  lastName: optionalTrimmedString,
  phoneNumber: z.string().trim().max(50).nullable().optional(),
  gender: optionalTrimmedString,
  avatar: optionalNullableString,
})

export const updateUserSchema = z.object({
  userId: z.string().uuid("INVALID_UUID_ERROR"),
  firstName: optionalTrimmedString,
  lastName: optionalTrimmedString,
  phoneNumber: z.string().trim().max(50).nullable().optional(),
  gender: optionalTrimmedString,
  avatar: optionalNullableString,
  emailVerified: z.boolean().nullable().optional(),
  phoneVerified: z.boolean().nullable().optional(),
})

export const updateUserStatusSchema = z.object({
  userId: z.string().uuid("INVALID_UUID_ERROR"),
  status: z.enum(["active", "suspended", "banned"], {
    error: "INVALID_ACCOUNT_STATUS",
  }),
  banReason: z.string().trim().max(500).nullable().optional(),
})

export const getAdminUsersSchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(["active", "suspended", "banned"]).optional(),
})

export type CreateUserFormValues = z.infer<typeof createUserSchema>
export type UpdateUserFormValues = z.infer<typeof updateUserSchema>
export type UpdateUserStatusFormValues = z.infer<typeof updateUserStatusSchema>
export type GetAdminUsersInput = z.infer<typeof getAdminUsersSchema>