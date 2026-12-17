-- 006: storage bucket for saree design photos (public read, only own company can upload/change).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('design-photos', 'design-photos', true, 8388608, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS design_photos_insert ON storage.objects;
DROP POLICY IF EXISTS design_photos_update ON storage.objects;
DROP POLICY IF EXISTS design_photos_delete ON storage.objects;
CREATE POLICY design_photos_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'design-photos' AND (storage.foldername(name))[1] = public.current_company_id()::text);
CREATE POLICY design_photos_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'design-photos' AND (storage.foldername(name))[1] = public.current_company_id()::text);
CREATE POLICY design_photos_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'design-photos' AND (storage.foldername(name))[1] = public.current_company_id()::text);
