import type { AuthenticatorAssuranceLevels } from "@supabase/supabase-js"

export interface MfaTotpEnrollmentData {
  factorId: string
  friendlyName: string | null
  qrCode: string
  secret: string
  uri: string
}

export interface MfaFactorSummary {
  id: string
  friendlyName: string | null
  factorType: string
  status: string
  createdAt: string
}

export interface MfaAssuranceStatus {
  currentLevel: AuthenticatorAssuranceLevels | null
  nextLevel: AuthenticatorAssuranceLevels | null
  requiresMfaChallenge: boolean
}