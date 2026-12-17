-- 007: delete a printing challan (stock numbers are reversed) and restore it later.
ALTER TABLE public.printing_jobs
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID;

CREATE OR REPLACE FUNCTION public.delete_printing_job(p_job_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE j public.printing_jobs%ROWTYPE; pr public.products%ROWTYPE;
BEGIN
  SELECT * INTO j FROM public.printing_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Challan malyo nahi'; END IF;
  IF j.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Aa challan pehla thi delete chhe'; END IF;
  SELECT * INTO pr FROM public.products WHERE id = j.product_id FOR UPDATE;
  IF pr.ready_qty < j.qty_received THEN
    RAISE EXCEPTION 'Aa challan na % saree Amazon orders ma reserve/dispatch thai gaya chhe. Pehla e orders cancel karo, pachhi challan delete karo.', j.qty_received;
  END IF;
  UPDATE public.products
     SET ready_qty = ready_qty - j.qty_received, damaged_qty = GREATEST(0, damaged_qty - j.qty_rejected)
   WHERE id = j.product_id;
  UPDATE public.grey_purchases
     SET available_grey_qty = available_grey_qty + j.qty_issued,
         issued_printing_qty = GREATEST(0, issued_printing_qty - j.qty_issued)
   WHERE id = j.grey_purchase_id;
  UPDATE public.printing_jobs SET deleted_at = NOW(), deleted_by = p_user_id WHERE id = p_job_id;
  INSERT INTO public.stock_movements (company_id, grey_purchase_id, product_id, printing_job_id, movement_type, qty, note, performed_by)
  VALUES (j.company_id, j.grey_purchase_id, j.product_id, p_job_id, 'CHALLAN_DELETED', -j.qty_issued, 'Challan ' || j.challan_number || ' deleted', p_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_printing_job(p_job_id UUID, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE j public.printing_jobs%ROWTYPE; g public.grey_purchases%ROWTYPE;
BEGIN
  SELECT * INTO j FROM public.printing_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Challan malyo nahi'; END IF;
  IF j.deleted_at IS NULL THEN RAISE EXCEPTION 'Aa challan delete nathi'; END IF;
  SELECT * INTO g FROM public.grey_purchases WHERE id = j.grey_purchase_id FOR UPDATE;
  IF g.available_grey_qty < j.qty_issued THEN
    RAISE EXCEPTION 'Grey lot ma have fakt % saree bachya chhe, aa challan ne % joiye. Pehla grey stock vadharo.', g.available_grey_qty, j.qty_issued;
  END IF;
  UPDATE public.grey_purchases
     SET available_grey_qty = available_grey_qty - j.qty_issued, issued_printing_qty = issued_printing_qty + j.qty_issued
   WHERE id = g.id;
  UPDATE public.products
     SET ready_qty = ready_qty + j.qty_received, damaged_qty = damaged_qty + j.qty_rejected
   WHERE id = j.product_id;
  UPDATE public.printing_jobs SET deleted_at = NULL, deleted_by = NULL WHERE id = p_job_id;
  INSERT INTO public.stock_movements (company_id, grey_purchase_id, product_id, printing_job_id, movement_type, qty, note, performed_by)
  VALUES (j.company_id, j.grey_purchase_id, j.product_id, p_job_id, 'CHALLAN_RESTORED', j.qty_issued, 'Challan ' || j.challan_number || ' restored', p_user_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_printing_job(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_printing_job(UUID, UUID) TO authenticated;
