'use client';
import './globals.css';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { DICT, Lang } from '@/lib/i18n';
import { DialogHost } from '@/lib/dialogs';
import { PeriodProvider, PeriodBar } from '@/lib/period';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const supabase = createClient();
  const [lang, setLang] = useState<Lang>('en');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserEmail(data.user?.email || null));
  }, []);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    const res = isSignUp
      ? await supabase.auth.signUp({ email: authEmail, password: authPass })
      : await supabase.auth.signInWithPassword({ email: authEmail, password: authPass });
    if (res.error) return alert(res.error.message);
    window.location.reload();
  }

  const navItems = [
    { href: '/', label: DICT[lang].dash },
    { href: '/grey-stock', label: DICT[lang].grey },
    { href: '/printing', label: DICT[lang].printing },
    { href: '/products', label: DICT[lang].products },
    { href: '/scanner', label: DICT[lang].scanner },
    { href: '/orders', label: DICT[lang].orders },
    { href: '/finance', label: DICT[lang].finance },
    { href: '/reports', label: DICT[lang].reports },
    { href: '/settings', label: DICT[lang].settings },
  ];

  return (
    <html lang={lang}>
      <body className="min-h-screen flex flex-col md:flex-row">
        <nav className="w-full md:w-64 bg-[#0b3d4f] text-white p-4 flex flex-col justify-between shrink-0">
          <div>
            <div className="mb-6 border-b border-white/15 pb-4">
              <div className="text-lg font-bold text-amber-400">Vishwas Prints ERP</div>
              <div className="text-xs text-slate-300">Amazon Global Cloud System</div>
              <button onClick={() => setLang(lang === 'en' ? 'gu' : 'en')}
                className="mt-2 text-xs bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded">
                {lang === 'en' ? 'ગુજરાતીમાં જુઓ' : 'Switch to English'}
              </button>
            </div>
            <div className="flex md:flex-col gap-1 overflow-x-auto">
              {navItems.map(item => (
                <Link key={item.href} href={item.href}
                  className={`px-3 py-2 rounded-lg text-sm whitespace-nowrap ${pathname === item.href ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-200 hover:bg-white/10'}`}>
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
          {userEmail && (
            <div className="mt-6 pt-4 border-t border-white/15 text-xs">
              <div className="truncate text-slate-300">{userEmail}</div>
              <button onClick={async () => { await supabase.auth.signOut(); window.location.reload(); }}
                className="mt-2 bg-rose-600/80 px-3 py-1 rounded text-white">Sign Out</button>
            </div>
          )}
        </nav>

        <main className="flex-1 min-w-0">
          {!userEmail ? (
            <div className="min-h-screen flex items-center justify-center p-4">
              <form onSubmit={handleAuth} className="bg-white p-6 rounded-xl border shadow-md w-full max-w-sm space-y-4">
                <h2 className="text-xl font-bold text-[#0b3d4f]">{isSignUp ? 'Create Cloud ERP Account' : 'Sign In to Saree ERP'}</h2>
                <input type="email" required placeholder="Email" className="w-full border rounded p-2" value={authEmail} onChange={e => setAuthEmail(e.target.value)} />
                <input type="password" required minLength={6} placeholder="Password" className="w-full border rounded p-2" value={authPass} onChange={e => setAuthPass(e.target.value)} />
                <button type="submit" className="w-full bg-amber-500 font-semibold py-2 rounded-lg">{isSignUp ? 'Register' : 'Login'}</button>
                <button type="button" onClick={() => setIsSignUp(!isSignUp)} className="w-full text-xs text-slate-500 underline">
                  {isSignUp ? 'Already have an account? Sign In' : 'First time? Create Owner Account'}
                </button>
              </form>
            </div>
          ) : (
            <PeriodProvider>
              <PeriodBar />
              {children}
            </PeriodProvider>
          )}
        </main>
      <DialogHost />
      </body>
    </html>
  );
}
