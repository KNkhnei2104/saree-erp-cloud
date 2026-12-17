import { createClient } from '@/lib/supabase/client';

// Shrink phone photos (often 5-10 MB) to a print-friendly ~300 KB JPEG before upload.
export async function compressImage(file: File, maxSide = 1400): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) =>
    c.toBlob(b => (b ? res(b) : rej(new Error('Photo compress na thai'))), 'image/jpeg', 0.85)
  );
}

export async function uploadDesignPhoto(file: File, companyId: string): Promise<string> {
  const supabase = createClient();
  const blob = await compressImage(file);
  const path = `${companyId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from('design-photos')
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return supabase.storage.from('design-photos').getPublicUrl(path).data.publicUrl;
}
