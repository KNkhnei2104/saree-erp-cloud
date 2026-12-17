import { createClient } from '@/lib/supabase/client';

let pending: Promise<any> | null = null;

export async function ensureCompanyAndProfile() {
  if (pending) return pending;
  pending = (async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase.rpc('ensure_company_and_profile');
    if (error) {
      alert('Setup error: ' + error.message + '\n\nSupabase ma 002_permissions_rls.sql run karyu chhe?');
      return null;
    }
    return { user, profile: data.profile, company: data.company };
  })();
  try { return await pending; } finally { pending = null; }
}
