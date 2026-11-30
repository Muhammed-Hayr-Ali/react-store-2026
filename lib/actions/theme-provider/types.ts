/**
 * @file lib/actions/theme-provider/types.ts
 * @role Re-exports the theme action types so consumers can import them from the
 *       domain barrel without reaching into `schemas.ts`.
 * @inputs None (types/schemas/re-exports only).
 * @outputs ThemeValue
 */

export type { ThemeValue } from "./schemas"
