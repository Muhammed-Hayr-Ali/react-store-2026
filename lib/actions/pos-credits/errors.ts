export const ACTION_ERRORS = new Set([
  // General & validation
  "INVALID_INPUT",
  "UNEXPECTED_ERROR"
] as const)

export type ActionError =
  typeof ACTION_ERRORS extends Set<infer T> ? T : string

export function getActionError(
  error?: string | null
): ActionError {
  return error && ACTION_ERRORS.has(error as ActionError)
    ? (error as ActionError)
    : "UNEXPECTED_ERROR"
}