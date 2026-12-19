-- 009: average shipping cost per saree for each design (default Rs 2700). Used in profit calculation.
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS shipping_cost NUMERIC(12,2) NOT NULL DEFAULT 2700;
