-- =============================================================================
-- Marketna · newsletter_subscribers: close the open UPDATE policy
-- =============================================================================
-- Problem
--   `newsletter_update_policy` was `FOR UPDATE TO public USING (true)
--   WITH CHECK (true)`. Every visitor (anon included) could rewrite any row of
--   the list — re-pointing emails or unsubscribing everyone.
--
-- Fix
--   * No public INSERT/UPDATE: all writes go through Server Actions that use
--     the service-role client (subscribe) or a signed token (unsubscribe).
--   * UPDATE is limited to `manage_newsletter` or the owner of the email.
-- =============================================================================

BEGIN;

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "newsletter_select_policy" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_insert_policy" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_update_policy" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "newsletter_delete_policy" ON public.newsletter_subscribers;

-- أ) القراءة: إدارة النشرة، أو صاحب البريد نفسه
CREATE POLICY "newsletter_select_policy" ON public.newsletter_subscribers
FOR SELECT
TO authenticated
USING (
  public.has_permission('manage_newsletter'::text)
  OR auth.email() = email
);

-- لا سياسة INSERT للعامة: الاشتراك يمر عبر Server Action بمفتاح service_role.
-- (بقاء الصف بلا سياسة = رفض الكتابة المباشرة من المتصفح.)

-- ب) التحديث: إدارة النشرة، أو صاحب البريد
CREATE POLICY "newsletter_update_policy" ON public.newsletter_subscribers
FOR UPDATE
TO authenticated
USING (
  public.has_permission('manage_newsletter'::text)
  OR auth.email() = email
)
WITH CHECK (
  public.has_permission('manage_newsletter'::text)
  OR auth.email() = email
);

-- ج) الحذف: إدارة النشرة فقط
CREATE POLICY "newsletter_delete_policy" ON public.newsletter_subscribers
FOR DELETE
TO authenticated
USING (public.has_permission('manage_newsletter'::text));

COMMIT;
