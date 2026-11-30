/**
 * @file lib/actions/authentication/schemas.ts
 * @role مخططات التحقق من مدخلات المصادقة واستعادة كلمة المرور.
 * @inputs None (types/schemas/re-exports only).
 * @outputs signInWithPasswordSchema, signUpWithPasswordSchema, requestPasswordResetSchema, confirmPasswordResetSchema, authCallbackSchema
 */
import { boolean, z } from "zod"

export const signInWithPasswordSchema = z.object({
  email: z.string().trim().min(1, "EMAIL_REQUIRED").email("INVALID_EMAIL"),
  password: z.string().min(1, "PASSWORD_REQUIRED"),
})

export const signUpWithPasswordSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "FIRST_NAME_REQUIRED")
    .min(2, "NAME_TOO_SHORT"),
  lastName: z
    .string()
    .trim()
    .min(1, "LAST_NAME_REQUIRED")
    .min(2, "NAME_TOO_SHORT"),
  email: z.string().trim().min(1, "EMAIL_REQUIRED").email("INVALID_EMAIL"),
  password: z.string().min(8, "PASSWORD_TOO_SHORT"),
  phone: z.string().nullable().optional(),
  phone_verified: boolean().default(false).optional(),
  locale: z.string().optional(),
})

export const requestPasswordResetSchema = z.object({
  email: z.string().trim().min(1, "EMAIL_REQUIRED").email("INVALID_EMAIL"),
  locale: z.string().optional(),
})

export const confirmPasswordResetSchema = z
  .object({
    token: z.string().min(1, "TOKEN_REQUIRED"),
    password: z.string().min(8, "PASSWORD_TOO_SHORT"),
    confirmPassword: z.string().min(1, "CONFIRM_PASSWORD_REQUIRED"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "PASSWORDS_DO_NOT_MATCH",
    path: ["confirmPassword"],
  })

export const authCallbackSchema = z.object({
  code: z.string().min(1, "CODE_REQUIRED"),
})
