-- MVP Live Shop: richer product cards for the public live storefront.
-- Safe to run more than once.
ALTER TABLE public.mls_products
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS badge text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS mls_products_featured_idx
  ON public.mls_products (shop_id, is_featured, created_at)
  WHERE archived = false;
