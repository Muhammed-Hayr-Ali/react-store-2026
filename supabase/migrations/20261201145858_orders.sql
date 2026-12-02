CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE
    CHECK (length(btrim(order_number)) BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  payment_method text NOT NULL DEFAULT 'cash_on_delivery'
    CHECK (length(btrim(payment_method)) BETWEEN 1 AND 50),
  customer_name text,
  customer_email text,
  customer_phone text,
  shipping_address text,
  admin_notes text,
  currency_code text NOT NULL
    CHECK (currency_code ~ '^[A-Z]{3}$'),
  total_amount numeric(12, 2) NOT NULL
    CHECK (total_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  sku text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(12, 2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX orders_created_at_idx
  ON public.orders (created_at DESC);
CREATE INDEX orders_status_created_at_idx
  ON public.orders (status, created_at DESC);
CREATE INDEX orders_payment_status_created_at_idx
  ON public.orders (payment_status, created_at DESC);
CREATE INDEX order_items_order_id_idx
  ON public.order_items (order_id);
CREATE INDEX order_items_product_id_idx
  ON public.order_items (product_id)
  WHERE product_id IS NOT NULL;
CREATE INDEX order_items_variant_id_idx
  ON public.order_items (variant_id)
  WHERE variant_id IS NOT NULL;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.orders, public.order_items
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.orders, public.order_items TO authenticated;
GRANT UPDATE (status, admin_notes, updated_at) ON TABLE public.orders
  TO authenticated;
GRANT ALL ON TABLE public.orders, public.order_items TO service_role;

CREATE POLICY orders_manage_orders_read
  ON public.orders
  FOR SELECT
  TO authenticated
  USING ((SELECT public.has_permission('manage_orders')));

CREATE POLICY order_items_manage_orders_read
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING ((SELECT public.has_permission('manage_orders')));

CREATE POLICY orders_manage_orders_update
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.has_permission('manage_orders')))
  WITH CHECK ((SELECT public.has_permission('manage_orders')));

CREATE FUNCTION public.get_marketna_orders_dashboard_stats()
RETURNS TABLE (
  total_orders bigint,
  pending_orders bigint,
  in_progress_orders bigint,
  delivered_orders bigint,
  currency_code text,
  total_revenue numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH order_counts AS (
    SELECT
      count(*) AS total_orders,
      count(*) FILTER (WHERE o.status = 'pending') AS pending_orders,
      count(*) FILTER (WHERE o.status IN ('confirmed', 'processing', 'shipped'))
        AS in_progress_orders,
      count(*) FILTER (WHERE o.status = 'delivered') AS delivered_orders
    FROM public.orders AS o
    WHERE (SELECT public.has_permission('manage_orders'))
    HAVING (SELECT public.has_permission('manage_orders'))
  ),
  paid_revenue AS (
    SELECT
      o.currency_code,
      sum(o.total_amount) AS total_revenue
    FROM public.orders AS o
    WHERE o.payment_status = 'paid'
      AND (SELECT public.has_permission('manage_orders'))
    GROUP BY o.currency_code
  )
  SELECT
    order_counts.total_orders,
    order_counts.pending_orders,
    order_counts.in_progress_orders,
    order_counts.delivered_orders,
    paid_revenue.currency_code,
    COALESCE(paid_revenue.total_revenue, 0)
  FROM order_counts
  LEFT JOIN paid_revenue ON true
$$;

REVOKE ALL ON FUNCTION public.get_marketna_orders_dashboard_stats()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_marketna_orders_dashboard_stats()
  TO authenticated, service_role;