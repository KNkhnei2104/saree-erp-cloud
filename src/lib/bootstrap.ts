import { createClient } from '@/lib/supabase/client';

export async function ensureCompanyAndProfile() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  let { data: profile } = await supabase.from('user_profiles').select('*').eq('id', user.id).maybeSingle();
  if (!profile) {
    const { data: co } = await supabase.from('companies').insert({ name: 'Vishwas Prints' }).select('*').single();
    const { data: newProf } = await supabase.from('user_profiles').insert({
      id: user.id,
      company_id: co.id,
      full_name: user.email?.split('@')[0] || 'Owner',
      email: user.email!,
      role: 'Owner'
    }).select('*').single();
    profile = newProf;
  }
  const { data: company } = await supabase.from('companies').select('*').eq('id', profile.company_id).single();
  return { user, profile, company };
}
