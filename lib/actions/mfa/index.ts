/**
 * @file lib/actions/mfa/index.ts
 * @role Public barrel exports for MFA types, queries, and mutations.
 */

export type {
  MfaTotpEnrollmentData,
  MfaFactorSummary,
  MfaAssuranceStatus,
} from "./types"


export { getMfaStatus, type MfaStatusPayload } from "./queries/get-mfa-status"

export { enrollTotpFactor, type EnrollTotpInput } from "./mutations/enroll-totp"

export {
  verifyMfaCode,
  type VerifyMfaCodeInput,
} from "./mutations/verify-mfa-code"

export {
  unenrollMfaFactor,
  type UnenrollMfaFactorInput,
} from "./mutations/unenroll-mfa-factor"
