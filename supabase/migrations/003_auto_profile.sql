-- 003: auto-create company + owner profile when someone signs up (no app change needed).
-- Also fixes users who already registered but have no profile yet.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_company UUID;
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_profiles WHERE id = NEW.id) THEN RETURN NEW; END IF;
  INSERT INTO public.companies (name) VALUES ('Vishwas Prints') RETURNING id INTO v_company;
  INSERT INTO public.user_profiles (id, company_id, full_name, email, role)
  VALUES (NEW.id, v_company, COALESCE(NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''), 'Owner'), COALESCE(NEW.email, ''), 'Owner');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill: existing users without a profile
DO $$
DECLARE u RECORD; v_company UUID;
BEGIN
  FOR u IN SELECT id, email FROM auth.users WHERE id NOT IN (SELECT id FROM public.user_profiles) LOOP
    INSERT INTO public.companies (name) VALUES ('Vishwas Prints') RETURNING id INTO v_company;
    INSERT INTO public.user_profiles (id, company_id, full_name, email, role)
    VALUES (u.id, v_company, COALESCE(NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''), 'Owner'), COALESCE(u.email, ''), 'Owner');
  END LOOP;
END $$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
