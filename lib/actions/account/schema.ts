/**
 * @file lib/actions/account/schema.ts
 * @role Validation schema and inferred input type for account profile updates.
 * @inputs None.
 * @outputs Zod schema and AccountInput type.
 */

import { z } from "zod"

export const GENDER_VALUES = ["male", "female"] as const
export type GenderValue = (typeof GENDER_VALUES)[number]

export const accountSchema = z.object({
  firstName: z.string().trim().min(1, "FIRST_NAME_REQUIRED").max(60),
  lastName: z.string().trim().max(60),
  phone: z.string().trim().min(6, "PHONE_REQUIRED").max(20),
  gender: z.enum(GENDER_VALUES).nullable().optional(),
})

export type AccountInput = z.infer<typeof accountSchema>