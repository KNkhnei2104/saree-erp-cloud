-- 002: Data API permissions + row level security + safe first-time setup.
-- Needed because new Supabase projects no longer auto-grant access to new tables.
-- Safe to run more than once.

-- 1) Helper: which company does the logged-in user belong to?
CREATE OR REPLACE FUNCTION public.current_company_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT company_id FROM public.user_profiles WHERE id = auth.uid()
$$;

-- 2) First login: create company + owner profile (runs with full rights, only for the caller).
CREATE OR REPLACE FUNCTION public.ensure_company_and_profile()
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := COALESCE(auth.jwt() ->> 'email', '');
  v_profile public.user_profiles%ROWTYPE;
  v_company public.companies%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not logged in'; END IF;

  SELECT * INTO v_profile FROM public.user_profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    INSERT INTO public.companies (name) VALUES ('Vishwas Prints') RETURNING * INTO v_company;
    INSERT INTO public.user_profiles (id, company_id, full_name, email, role)
    VALUES (v_uid, v_company.id, COALESCE(NULLIF(split_part(v_email, '@', 1), ''), 'Owner'), v_email, 'Owner')
    RETURNING * INTO v_profile;
  ELSE
    SELECT * INTO v_company FROM public.companies WHERE id = v_profile.company_id;
  END IF;

  RETURN json_build_object('profile', to_jsonb(v_profile), 'company', to_jsonb(v_company));
END;
$$;

-- 3) Turn on row level security everywhere.
DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- 4) Policies: a user only sees and edits rows of their own company.
DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN
    SELECT c.table_name FROM information_schema.columns c
    WHERE c.table_schema = 'public' AND c.column_name = 'company_id'
      AND c.table_name NOT IN ('user_profiles')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS company_isolation ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY company_isolation ON public.%I FOR ALL TO authenticated
         USING (company_id = public.current_company_id())
         WITH CHECK (company_id = public.current_company_id())', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS own_company_select ON public.companies;
DROP POLICY IF EXISTS own_company_update ON public.companies;
CREATE POLICY own_company_select ON public.companies FOR SELECT TO authenticated
  USING (id = public.current_company_id());
CREATE POLICY own_company_update ON public.companies FOR UPDATE TO authenticated
  USING (id = public.current_company_id()) WITH CHECK (id = public.current_company_id());

DROP POLICY IF EXISTS profiles_select ON public.user_profiles;
DROP POLICY IF EXISTS profiles_update ON public.user_profiles;
CREATE POLICY profiles_select ON public.user_profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR company_id = public.current_company_id());
CREATE POLICY profiles_update ON public.user_profiles FOR UPDATE TO authenticated
  USING (company_id = public.current_company_id()) WITH CHECK (company_id = public.current_company_id());

-- 5) Explicit permissions (only logged-in users; never anonymous visitors).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
