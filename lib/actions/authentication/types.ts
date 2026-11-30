/**
 * @file lib/actions/authentication/types.ts
 * @role Pure TypeScript types inferred from Zod schemas & presentation models.
 * @inputs None (types/schemas/re-exports only).
 * @outputs SignInWithPasswordInput, SignUpWithPasswordInput, RequestPasswordResetInput, ConfirmPasswordResetInput, AuthCallbackInput, AuthSignInResult, AuthenticatedUser
 */
import { z } from "zod"
import {
  signInWithPasswordSchema,
  signUpWithPasswordSchema,
  requestPasswordResetSchema,
  authCallbackSchema,
} from "./schemas"
 
export type { ApiResult } from "../types/utils"

export type SignInWithPasswordInput = z.infer<typeof signInWithPasswordSchema>
export type SignUpWithPasswordInput = z.infer<typeof signUpWithPasswordSchema>
export type RequestPasswordResetInput = z.infer<
  typeof requestPasswordResetSchema
>
export type AuthCallbackInput = z.infer<typeof authCallbackSchema>

export interface AuthSignInResult {
  url: string
}

