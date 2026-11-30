-- =============================================================================
-- Marketna · Prerequisites for every policy migration in this folder
-- =============================================================================
-- The base schema of this project (tables, the auth `profiles` sync trigger,
-- `public.has_permission(text)` and `public.check_user_permission(text)`) lives
-- in the hosted Supabase project and is NOT fully reproduced by these
-- migrations yet.
--
-- Every policy below depends on `public.has_permission(text)`. Instead of
-- guessing its implementation (and silently overwriting the real one), this
-- migration verifies that it exists and stops with an actionable message if it
-- does not.
--
-- To bootstrap a brand-new environment:
--   supabase db dump --schema public --data-only=false -f supabase/migrations/20261130000001_baseline_public_schema.sql
-- then run `supabase db reset`.
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'has_permission'
  ) THEN
    RAISE EXCEPTION
      'public.has_permission(text) is missing. Import the baseline public schema before applying the RLS hardening migrations.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'check_user_permission'
  ) THEN
    RAISE NOTICE
      'public.check_user_permission(text) was not found. lib/actions/role/permission-checker.ts will treat every permission check as denied.';
  END IF;
END
$$;
