-- =============================================================================
-- Marketna · storefront search indexes
-- =============================================================================
-- Supports `lib/actions/store/search-products` which filters with ILIKE on
-- products.name / products.sku. The trigram indexes keep that fast once the
-- catalog grows.
--
-- `pg_trgm` may not be installable on every plan, so both the extension and the
-- indexes are best-effort: a failure raises a NOTICE instead of aborting the
-- migration.
-- =============================================================================

DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE NOTICE 'pg_trgm could not be installed; falling back to sequential scans for product search.';
    WHEN feature_not_supported THEN
      RAISE NOTICE 'pg_trgm is not available on this deployment; falling back to sequential scans for product search.';
  END;

  BEGIN
    CREATE INDEX IF NOT EXISTS products_name_trgm_idx
      ON public.products USING gin (name extensions.gin_trgm_ops);
  EXCEPTION
    WHEN undefined_object THEN
      RAISE NOTICE 'Skipping products_name_trgm_idx: pg_trgm is not installed.';
  END;

  BEGIN
    CREATE INDEX IF NOT EXISTS products_sku_trgm_idx
      ON public.products USING gin (sku extensions.gin_trgm_ops);
  EXCEPTION
    WHEN undefined_object THEN
      RAISE NOTICE 'Skipping products_sku_trgm_idx: pg_trgm is not installed.';
  END;
END
$$;

-- ترتيب النتائج وترقيم الصفحات يعتمد على created_at
CREATE INDEX IF NOT EXISTS products_active_created_at_idx
  ON public.products (created_at DESC)
  WHERE is_active = true;
