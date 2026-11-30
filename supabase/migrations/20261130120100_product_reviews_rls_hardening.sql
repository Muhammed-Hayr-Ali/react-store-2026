-- =============================================================================
-- Marketna · product_reviews: stop public read of pending reviews and
-- self-approval by their authors
-- =============================================================================
-- Problems in the previous policy set
--   * SELECT ... USING (true) exposed every review — including
--     `is_approved = false` — to anon. The dashboard moderation queue was
--     effectively public.
--   * UPDATE ... (auth.uid() = user_id) let an author set `is_approved = true`
--     on their own review directly through PostgREST.
--
-- Fix
--   * Reads: approved reviews, the author's own rows, or `manage_reviews`.
--   * Inserts: only for the author, and only with `is_approved = false` unless
--     the caller holds `manage_reviews`.
--   * Updates/deletes: the author or `manage_reviews`, plus a trigger that
--     restores `is_approved` / `user_id` for non-moderators (WITH CHECK cannot
--     compare against OLD).
-- =============================================================================

BEGIN;

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "product_reviews_select_policy" ON public.product_reviews;
DROP POLICY IF EXISTS "product_reviews_insert_policy" ON public.product_reviews;
DROP POLICY IF EXISTS "product_reviews_update_policy" ON public.product_reviews;
DROP POLICY IF EXISTS "product_reviews_delete_policy" ON public.product_reviews;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.product_reviews;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.product_reviews;
DROP POLICY IF EXISTS "Enable update for users based on email" ON public.product_reviews;
DROP POLICY IF EXISTS "Enable delete for users based on user_id" ON public.product_reviews;

-- أ) القراءة: المعتمدة فقط للعامة، وصاحب التقييم يرى تقييمه، والمشرف يرى الكل
CREATE POLICY "product_reviews_select_policy" ON public.product_reviews
FOR SELECT
TO anon, authenticated
USING (
  is_approved = true
  OR auth.uid() = user_id
  OR public.has_permission('manage_reviews'::text)
);

-- ب) الإضافة: الكاتب نفسه فقط، وبحالة «قيد المراجعة» ما لم يكن مشرفاً
CREATE POLICY "product_reviews_insert_policy" ON public.product_reviews
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND (
    is_approved = false
    OR public.has_permission('manage_reviews'::text)
  )
);

-- ج) التعديل: الكاتب أو المشرف (قيمة is_approved محمية بالـ trigger)
CREATE POLICY "product_reviews_update_policy" ON public.product_reviews
FOR UPDATE
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_permission('manage_reviews'::text)
)
WITH CHECK (
  auth.uid() = user_id
  OR public.has_permission('manage_reviews'::text)
);

-- د) الحذف: الكاتب أو المشرف
CREATE POLICY "product_reviews_delete_policy" ON public.product_reviews
FOR DELETE
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_permission('manage_reviews'::text)
);

-- ---------------------------------------------------------------------------
-- منع الكاتب من اعتماد تقييمه أو تغيير كاتبه
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_review_approval_tampering()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_setting('request.jwt.claims', true) IS NULL THEN
    RETURN NEW;
  END IF;

  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF public.has_permission('manage_reviews'::text) THEN
    RETURN NEW;
  END IF;

  NEW.is_approved := OLD.is_approved;
  NEW.user_id := OLD.user_id;
  NEW.product_id := OLD.product_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_review_approval_tampering ON public.product_reviews;

CREATE TRIGGER prevent_review_approval_tampering
BEFORE UPDATE ON public.product_reviews
FOR EACH ROW
EXECUTE FUNCTION public.prevent_review_approval_tampering();

COMMIT;
