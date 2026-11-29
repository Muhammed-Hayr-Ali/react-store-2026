-- ============================================================================
-- 1. بناء هيكل الجداول (Tables Creation)
-- ============================================================================

-- جدول المنتجات (Products)
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  default_image_url TEXT NOT NULL,

  barcode VARCHAR(100),
  sku VARCHAR(100),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  compare_at_price NUMERIC(10, 2) CHECK (compare_at_price >= 0),
  default_price NUMERIC(10, 2),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  track_inventory BOOLEAN NOT NULL DEFAULT true,
  expiration_date DATE,
  
  meta_title VARCHAR(70),
  meta_description TEXT,
  
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- جدول الخيارات / المتغيرات (Product Variants)
CREATE TABLE IF NOT EXISTS product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT product_variants_id_product_id_key UNIQUE (id, product_id),
  
  sku VARCHAR(100) UNIQUE,
  barcode VARCHAR(100),
  name VARCHAR(255),
  attributes JSONB DEFAULT '{}'::jsonb, 
  image_url TEXT,
  
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  compare_at_price NUMERIC(10, 2) CHECK (compare_at_price >= 0),
  
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  track_inventory BOOLEAN NOT NULL DEFAULT true,
  low_stock_threshold INTEGER NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  expiration_date DATE NULL,
  
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,

  -- التأكد أن سعر الشطب دائماً أعلى من السعر الفعلي
  CONSTRAINT check_compare_price CHECK (
    compare_at_price IS NULL OR compare_at_price > price
  )
);

-- Add the nullable date column to existing installations as well.
ALTER TABLE product_variants
  ADD COLUMN IF NOT EXISTS expiration_date DATE NULL;

CREATE INDEX IF NOT EXISTS products_category_id_idx
  ON products (category_id);

CREATE INDEX IF NOT EXISTS products_brand_id_idx
  ON products (brand_id);

CREATE INDEX IF NOT EXISTS product_variants_product_id_idx
  ON product_variants (product_id);

DO $$
DECLARE
  conflicting_skus text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM product_variants
    WHERE btrim(sku) = ''
  ) THEN
    RAISE EXCEPTION
      'Cannot normalize product variant SKUs: at least one SKU is empty after trimming.';
  END IF;

  SELECT string_agg(
    format('%s (%s rows)', normalized_sku, duplicate_count),
    ', '
    ORDER BY normalized_sku
  )
  INTO conflicting_skus
  FROM (
    SELECT upper(btrim(sku)) AS normalized_sku, count(*) AS duplicate_count
    FROM product_variants
    WHERE sku IS NOT NULL
    GROUP BY upper(btrim(sku))
    HAVING count(*) > 1
  ) AS duplicates;

  IF conflicting_skus IS NOT NULL THEN
    RAISE EXCEPTION
      'Cannot normalize product variant SKUs: case-insensitive duplicates exist: %',
      conflicting_skus;
  END IF;
END;
$$;

UPDATE product_variants
SET sku = upper(btrim(sku))
WHERE sku IS DISTINCT FROM upper(btrim(sku));

CREATE UNIQUE INDEX IF NOT EXISTS product_variants_sku_case_insensitive_idx
  ON product_variants (upper(btrim(sku)));


-- ============================================================================
-- 2. تطبيق سياسات الأمان (RLS Policies) باستخدام الدالة المخصصة
-- (true للقراءة العامة، false لمنع الكتابة العامة)
-- ============================================================================

SELECT public.apply_table_rls('products', 'product', true, false);
SELECT public.apply_table_rls('product_variants', 'product_variant', true, false);
