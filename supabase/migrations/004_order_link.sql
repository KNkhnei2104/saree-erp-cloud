-- 004: link printing jobs to Amazon order details (country, customer, price, qty).
ALTER TABLE public.printing_jobs
  ADD COLUMN IF NOT EXISTS order_country TEXT,
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS order_price_local NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS order_qty INT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
