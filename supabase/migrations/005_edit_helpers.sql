-- 005: safe edit of printing challan quantity (keeps grey stock numbers correct).
CREATE OR REPLACE FUNCTION public.update_printing_job_qty(p_job_id UUID, p_new_qty INT, p_user_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  j public.printing_jobs%ROWTYPE;
  g public.grey_purchases%ROWTYPE;
  d INT;
BEGIN
  IF p_new_qty IS NULL OR p_new_qty <= 0 THEN RAISE EXCEPTION 'Quantity 1 thi vadhare joiye'; END IF;
  SELECT * INTO j FROM public.printing_jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Challan malyo nahi'; END IF;
  IF p_new_qty < j.qty_received + j.qty_rejected THEN
    RAISE EXCEPTION 'Already % saree received/rejected chhe, quantity ethi ochhi na thay', j.qty_received + j.qty_rejected;
  END IF;
  d := p_new_qty - j.qty_issued;
  IF d = 0 THEN RETURN; END IF;
  SELECT * INTO g FROM public.grey_purchases WHERE id = j.grey_purchase_id FOR UPDATE;
  IF d > g.available_grey_qty THEN
    RAISE EXCEPTION 'Grey lot ma fakt % saree available chhe (vadhare % joiye)', g.available_grey_qty, d;
  END IF;
  UPDATE public.grey_purchases
     SET available_grey_qty = available_grey_qty - d, issued_printing_qty = issued_printing_qty + d
   WHERE id = g.id;
  UPDATE public.printing_jobs
     SET qty_issued = p_new_qty,
         status = CASE
           WHEN j.qty_received + j.qty_rejected = 0 THEN 'Issued'
           WHEN p_new_qty - j.qty_received - j.qty_rejected = 0 THEN 'Completed'
           ELSE 'Partial Return' END
   WHERE id = p_job_id;
  INSERT INTO public.stock_movements (company_id, grey_purchase_id, product_id, printing_job_id, movement_type, qty, note, performed_by)
  VALUES (j.company_id, j.grey_purchase_id, j.product_id, p_job_id, 'CHALLAN_QTY_EDITED', d,
          'Challan ' || j.challan_number || ' qty ' || j.qty_issued || ' -> ' || p_new_qty, p_user_id);
END;
$$;
GRANT EXECUTE ON FUNCTION public.update_printing_job_qty(UUID, INT, UUID) TO authenticated;
