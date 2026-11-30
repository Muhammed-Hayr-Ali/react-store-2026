/**
 * @file lib/actions/theme-provider/schemas.ts
 * @role Implements themeValueSchema, saveThemeSchema (theme-provider domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs themeValueSchema, saveThemeSchema, ThemeValue, SaveThemeInput
 */
import { z } from "zod"

/** القيم التي يقبلها مُزوّد السمة (next-themes) */
export const themeValueSchema = z.enum(["light", "dark", "system"])

export type ThemeValue = z.infer<typeof themeValueSchema>

export const saveThemeSchema = z.object({
  theme: themeValueSchema,
})

