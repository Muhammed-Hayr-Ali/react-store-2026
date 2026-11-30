/**
 * @file lib/actions/theme-provider/index.ts
 * @role Public barrel for the theme-provider domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs saveTheme, saveThemeSchema, themeValueSchema, ThemeValue
 */

export { saveTheme } from "./save-theme"
export { saveThemeSchema, themeValueSchema } from "./schemas"
export type { ThemeValue } from "./types"
