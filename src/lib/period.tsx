'use client';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';

export type PeriodKey = 'month' | 'lastmonth' | '6m' | '1y' | 'custom';
const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDate = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d} ${MON[+m - 1]} ${y}`; };

export function computeRange(key: PeriodKey, cf: string, ct: string) {
  const now = new Date(); const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  if (key === 'month') return { from: fmt(new Date(y, m, 1)), to: fmt(new Date(y, m + 1, 0)) };
  if (key === 'lastmonth') return { from: fmt(new Date(y, m - 1, 1)), to: fmt(new Date(y, m, 0)) };
  if (key === '6m') return { from: fmt(new Date(y, m - 6, d + 1)), to: fmt(now) };
  if (key === 'custom' && cf && ct) return cf <= ct ? { from: cf, to: ct } : { from: ct, to: cf };
  return { from: fmt(new Date(y - 1, m, d + 1)), to: fmt(now) }; // default: last 1 year
}

type Ctx = {
  key: PeriodKey; from: string; to: string; label: string; customFrom: string; customTo: string;
  setKey: (k: PeriodKey) => void; setCustom: (f: string, t: string) => void; inRange: (d?: string | null) => boolean;
};
const PeriodContext = createContext<Ctx>({
  key: '1y', from: '', to: '', label: '', customFrom: '', customTo: '', setKey: () => {}, setCustom: () => {}, inRange: () => true,
} as any);
export const usePeriod = () => useContext(PeriodContext);

export function PeriodProvider({ children }: { children: React.ReactNode }) {
  const [key, setKeyState] = useState<PeriodKey>('1y');
  const [cf, setCf] = useState('');
  const [ct, setCt] = useState('');

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem('period_v1') || 'null');
      if (s?.key) { setKeyState(s.key); setCf(s.cf || ''); setCt(s.ct || ''); }
    } catch { /* ignore */ }
  }, []);
  const save = (k: PeriodKey, f: string, t: string) => { try { localStorage.setItem('period_v1', JSON.stringify({ key: k, cf: f, ct: t })); } catch { /* ignore */ } };

  const value = useMemo<Ctx>(() => {
    const { from, to } = computeRange(key, cf, ct);
    return {
      key, from, to, label: `${niceDate(from)} - ${niceDate(to)}`, customFrom: cf, customTo: ct,
      setKey: (k) => { setKeyState(k); save(k, cf, ct); },
      setCustom: (f, t) => { setCf(f); setCt(t); setKeyState('custom'); save('custom', f, t); },
      inRange: (d) => { if (!d) return false; const s = String(d).slice(0, 10); return s >= from && s <= to; },
    };
  }, [key, cf, ct]);

  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>;
}

const SHOW_ON = ['/', '/grey-stock', '/printing', '/orders', '/reports', '/finance'];
const OPTIONS: [PeriodKey, string][] = [['month', 'This Month'], ['lastmonth', 'Last Month'], ['6m', '6 Months'], ['1y', '1 Year'], ['custom', 'Custom']];

export function PeriodBar() {
  const pathname = usePathname();
  const p = usePeriod();
  if (!SHOW_ON.includes(pathname)) return null;
  return (
    <div className="bg-white border-b px-4 md:px-6 py-3 flex flex-wrap items-center gap-2 print:hidden">
      <span className="text-xs font-semibold text-slate-500 mr-1">Period:</span>
      {OPTIONS.map(([k, label]) => (
        <button key={k} type="button" onClick={() => p.setKey(k)}
          className={`px-3 py-1.5 rounded-full text-sm font-semibold border ${p.key === k ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}`}>
          {label}
        </button>
      ))}
      {p.key === 'custom' && (
        <span className="flex items-center gap-2 text-sm">
          <input type="date" value={p.customFrom} onChange={e => p.setCustom(e.target.value, p.customTo)} className="border rounded p-1.5" />
          <span>to</span>
          <input type="date" value={p.customTo} onChange={e => p.setCustom(p.customFrom, e.target.value)} className="border rounded p-1.5" />
        </span>
      )}
      <span className="ml-auto text-sm text-slate-600">{p.label}</span>
    </div>
  );
}
