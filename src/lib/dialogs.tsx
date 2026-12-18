'use client';
import React, { useEffect, useState } from 'react';

// In-page confirm box + toast messages. Browser pop-ups (alert/confirm) get blocked by Chrome
// after the first one, which made buttons like Delete silently stop working.
let askFn: ((message: string) => Promise<boolean>) | null = null;

export function confirmBox(message: string): Promise<boolean> {
  return askFn ? askFn(message) : Promise.resolve(false);
}

type Toast = { id: number; text: string; bad: boolean };
const GOOD = /saved|issued|recorded|update thai|thai gayo|thai gayu|pacho aavi|pacha laavi|generated/i;
const ERR = /error|violat|fail|na thay|not logged|permission|duplicate/i;

export function DialogHost() {
  const [ask, setAsk] = useState<{ message: string; resolve: (v: boolean) => void } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    askFn = (message: string) => new Promise<boolean>(resolve => setAsk({ message, resolve }));
    const nativeAlert = window.alert;
    let n = 0;
    window.alert = (m?: any) => {
      const text = String(m ?? '');
      const id = ++n;
      setToasts(t => [...t.slice(-3), { id, text, bad: ERR.test(text) || !GOOD.test(text) }]);
      setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 7000);
    };
    return () => { askFn = null; window.alert = nativeAlert; };
  }, []);

  const close = (v: boolean) => { ask?.resolve(v); setAsk(null); };

  return (
    <>
      {ask && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4 print:hidden" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="whitespace-pre-line text-slate-800 text-sm leading-relaxed">{ask.message}</div>
            <div className="flex justify-end gap-3 mt-5">
              <button type="button" onClick={() => close(false)} className="border px-4 py-2 rounded-lg text-sm font-semibold">Cancel</button>
              <button type="button" onClick={() => close(true)} autoFocus className="bg-rose-600 text-white px-5 py-2 rounded-lg text-sm font-semibold">OK</button>
            </div>
          </div>
        </div>
      )}
      <div className="fixed bottom-4 right-4 z-[90] space-y-2 max-w-sm print:hidden">
        {toasts.map(t => (
          <div key={t.id} className={`rounded-lg shadow-lg px-4 py-3 text-sm border ${t.bad ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-emerald-50 border-emerald-300 text-emerald-900'}`}>
            <div className="flex justify-between gap-3">
              <span className="whitespace-pre-line">{t.text}</span>
              <button type="button" onClick={() => setToasts(x => x.filter(y => y.id !== t.id))} className="font-bold text-slate-500">x</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
