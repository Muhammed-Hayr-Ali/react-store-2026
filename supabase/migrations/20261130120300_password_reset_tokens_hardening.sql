-- =============================================================================
-- Marketna · password_reset_tokens: hashed OTPs + attempt throttling
-- =============================================================================
-- The previous flow stored the 6-digit OTP in plain text (`otp_code`) and
-- verified it with an unthrottled equality check, so any caller of
-- /api/auth/mobile/verify-reset-otp could brute-force a reset code.
--
-- This migration adds:
--   otp_hash        – SHA-256 of the OTP (never the OTP itself)
--   attempts        – failed verification counter
--   last_attempt_at – for time-window based throttling
--   locked_until    – hard lock after too many failures
--
-- `otp_code` is kept (nullable) so old rows do not break, but the application
-- no longer writes or compares it. Rows without `otp_hash` are unusable and
-- force the user to request a new code.
-- =============================================================================

BEGIN;

ALTER TABLE public.password_reset_tokens
  ADD COLUMN IF NOT EXISTS otp_hash text,
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS locked_until timestamp with time zone;

-- لم يعد الرمز يُخزَّن كنص صريح
ALTER TABLE public.password_reset_tokens
  ALTER COLUMN otp_code DROP NOT NULL;

CREATE INDEX IF NOT EXISTS password_reset_tokens_email_active_idx
  ON public.password_reset_tokens (email)
  WHERE used_at IS NULL;

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_active_idx
  ON public.password_reset_tokens (user_id)
  WHERE used_at IS NULL;

COMMIT;
