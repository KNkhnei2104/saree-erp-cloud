-- 008: delete + restore for orders, grey stock lots and saree designs (stock numbers stay correct).
ALTER TABLE public.orders         ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS deleted_by UUID;
ALTER TABLE public.grey_purchases ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS deleted_by UUID;
ALTER TABLE public.products       ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS deleted_by UUID;

-- ORDERS
CREATE OR REPLACE FUNCTION public.delete_amazon_order(p_order_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE o public.orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order malyo nahi'; END IF;
  IF o.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Aa order pehla thi delete chhe'; END IF;
  IF o.stock_reserved THEN
    UPDATE public.products SET reserved_qty = GREATEST(0, reserved_qty - o.qty), ready_qty = ready_qty + o.qty WHERE id = o.product_id;
  ELSIF o.order_status IN ('Shipped', 'Delivered') THEN
    UPDATE public.products SET dispatched_qty = GREATEST(0, dispatched_qty - o.qty), ready_qty = ready_qty + o.qty WHERE id = o.product_id;
  END IF;
  UPDATE public.orders SET deleted_at = NOW(), deleted_by = p_user_id WHERE id = p_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_amazon_order(p_order_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE o public.orders%ROWTYPE; pr public.products%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order malyo nahi'; END IF;
  IF o.deleted_at IS NULL THEN RAISE EXCEPTION 'Aa order delete nathi'; END IF;
  SELECT * INTO pr FROM public.products WHERE id = o.product_id FOR UPDATE;
  IF pr.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Aa order no design (%) delete chhe. Pehla design Restore karo.', pr.sku; END IF;
  IF o.stock_reserved OR o.order_status IN ('Shipped', 'Delivered') THEN
    IF pr.ready_qty < o.qty THEN
      RAISE EXCEPTION 'Ready stock ma fakt % saree chhe, aa order ne % joiye.', pr.ready_qty, o.qty;
    END IF;
    IF o.stock_reserved THEN
      UPDATE public.products SET ready_qty = ready_qty - o.qty, reserved_qty = reserved_qty + o.qty WHERE id = o.product_id;
    ELSE
      UPDATE public.products SET ready_qty = ready_qty - o.qty, dispatched_qty = dispatched_qty + o.qty WHERE id = o.product_id;
    END IF;
  END IF;
  UPDATE public.orders SET deleted_at = NULL, deleted_by = NULL WHERE id = p_order_id;
END;
$$;

-- GREY LOTS
CREATE OR REPLACE FUNCTION public.delete_grey_purchase(p_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE g public.grey_purchases%ROWTYPE; n INT;
BEGIN
  SELECT * INTO g FROM public.grey_purchases WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Grey lot malyo nahi'; END IF;
  IF g.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Aa lot pehla thi delete chhe'; END IF;
  SELECT count(*) INTO n FROM public.printing_jobs WHERE grey_purchase_id = p_id AND deleted_at IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'Aa lot na % printing challan chalu chhe. Pehla e challan delete karo.', n; END IF;
  UPDATE public.grey_purchases SET deleted_at = NOW(), deleted_by = p_user_id WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_grey_purchase(p_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.grey_purchases SET deleted_at = NULL, deleted_by = NULL WHERE id = p_id AND deleted_at IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Aa lot delete nathi'; END IF;
END;
$$;

-- DESIGNS
CREATE OR REPLACE FUNCTION public.delete_product(p_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE pr public.products%ROWTYPE; j INT; o INT;
BEGIN
  SELECT * INTO pr FROM public.products WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Design malyo nahi'; END IF;
  IF pr.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Aa design pehla thi delete chhe'; END IF;
  SELECT count(*) INTO j FROM public.printing_jobs WHERE product_id = p_id AND deleted_at IS NULL;
  SELECT count(*) INTO o FROM public.orders WHERE product_id = p_id AND deleted_at IS NULL;
  IF j > 0 OR o > 0 THEN
    RAISE EXCEPTION 'Aa design na % challan ane % orders chalu chhe. Pehla e delete karo, pachhi design delete karo.', j, o;
  END IF;
  UPDATE public.products SET deleted_at = NOW(), deleted_by = p_user_id WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_product(p_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.products SET deleted_at = NULL, deleted_by = NULL WHERE id = p_id AND deleted_at IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Aa design delete nathi'; END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_amazon_order(UUID, UUID), public.restore_amazon_order(UUID, UUID),
  public.delete_grey_purchase(UUID, UUID), public.restore_grey_purchase(UUID, UUID),
  public.delete_product(UUID, UUID), public.restore_product(UUID, UUID) TO authenticated;
