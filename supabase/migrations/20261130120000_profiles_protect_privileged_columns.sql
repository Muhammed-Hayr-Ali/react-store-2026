-- =============================================================================
-- Marketna · profiles: protect privileged columns from self-service updates
-- =============================================================================
-- Problem
--   `profiles_update_policy` allowed a user to UPDATE their own row with no
--   column restriction. Because the anon key ships in the browser bundle, any
--   authenticated user could bypass the ban with:
--     supabase.from('profiles').update({ status: 'active' }).eq('id', myId)
--   and could also forge `email_verified` / `phone_verified`.
--
-- Fix
--   1. Keep row-level ownership for ordinary self-service updates.
--   2. Add a BEFORE UPDATE trigger that restores privileged columns unless the
--      caller is the service role, holds `manage_users`, or is a direct
--      database connection (migrations / psql).
--
-- The trigger is required because PostgreSQL RLS cannot restrict columns and
-- column-level GRANTs would also block the privileged server actions (they run
-- under the same `authenticated` role).
-- =============================================================================

BEGIN;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_delete_policy" ON public.profiles;

-- أ) القراءة: المستخدم يرى ملفه، أو من يملك إدارة المستخدمين يرى الكل
CREATE POLICY "profiles_select_policy" ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = id
  OR public.has_permission('manage_users'::text)
  OR public.has_permission('view_users_management'::text)
);

-- ب) الإدخال: السجل الذاتي عند التسجيل، أو إدارة المستخدمين
CREATE POLICY "profiles_insert_policy" ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = id
  OR public.has_permission('manage_users'::text)
);

-- ج) التحديث: ملكية الصف فقط (تعديل الأعمدة الحساسة يحكمه الـ trigger أدناه)
CREATE POLICY "profiles_update_policy" ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id OR public.has_permission('manage_users'::text))
WITH CHECK (auth.uid() = id OR public.has_permission('manage_users'::text));

-- د) الحذف: إدارة المستخدمين فقط
CREATE POLICY "profiles_delete_policy" ON public.profiles
FOR DELETE
TO authenticated
USING (public.has_permission('manage_users'::text));

-- ---------------------------------------------------------------------------
-- حماية الأعمدة الحساسة
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_profile_privileged_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- اتصال مباشر بقاعدة البيانات (migrations / psql / أدوات الصيانة): لا اعتراض
  IF current_setting('request.jwt.claims', true) IS NULL THEN
    RETURN NEW;
  END IF;

  -- service_role يتجاوز RLS ويتجاوز هذا الحرس أيضاً
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- من يملك manage_users يستطيع تغيير الحالة والحظر
  IF public.has_permission('manage_users'::text) THEN
    RETURN NEW;
  END IF;

  -- أي مستخدم آخر: تُعاد القيم المخزّنة بصمت بدل رفض الطلب كاملاً،
  -- حتى لا تتعطل نماذج الملف الشخصي التي ترسل الصف كاملاً.
  NEW.status := OLD.status;
  NEW.ban_reason := OLD.ban_reason;
  NEW.banned_at := OLD.banned_at;
  NEW.email_verified := OLD.email_verified;
  NEW.phone_verified := OLD.phone_verified;
  NEW.email := OLD.email;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_profile_privileged_updates ON public.profiles;

CREATE TRIGGER prevent_profile_privileged_updates
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_profile_privileged_updates();

COMMIT;
