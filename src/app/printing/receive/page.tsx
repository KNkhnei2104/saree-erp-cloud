'use client';
import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';

function Receive() {
  const supabase = createClient();
  const id = useSearchParams().get('id');
  const [job, setJob] = useState<any>(null);
  const [err, setErr] = useState('');
  const [good, setGood] = useState<number | string>(0);
  const [rej, setRej] = useState<number | string>(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ good: number; rej: number } | null>(null);

  async function load() {
    await ensureCompanyAndProfile();
    const { data, error } = await supabase.from('printing_jobs')
      .select('*, products(name, sku, images), grey_purchases(stock_code)').eq('id', id).single();
    if (error) { setErr('Challan malyo nahi. Login karyu chhe? (' + error.message + ')'); return; }
    setJob(data); setGood(data.qty_pending); setRej(0);
  }
  useEffect(() => { load(); }, [id]);

  async function accept() {
    const g = Number(good), r = Number(rej);
    if (g < 0 || r < 0 || g + r <= 0) return alert('Good ke Rejected quantity lakho.');
    if (g + r > job.qty_pending) return alert(`Fakt ${job.qty_pending} saree pending chhe. Vadhare na lakhay.`);
    setBusy(true);
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('receive_printing_job', {
      p_job_id: job.id, p_good_qty: g, p_rejected_qty: r,
      p_return_date: new Date().toISOString().slice(0, 10), p_user_id: ctx?.user.id,
    });
    setBusy(false);
    if (error) return alert(error.message);
    setDone({ good: g, rej: r });
    load();
  }

  if (err) return <div className="p-6 text-rose-700">{err}</div>;
  if (!job) return <div className="p-6">Loading challan...</div>;
  const img = job.products?.images?.[0];
  const pending = job.qty_pending;

  return (
    <div className="p-4 md:p-6 max-w-xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Accept Printed Sarees</h1>

      {done && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl p-4">
          <div className="text-lg font-bold">Stock ma add thai gayu!</div>
          <div className="text-sm mt-1">Ready stock <b>+{done.good}</b>{done.rej > 0 && <> · Rejected <b>{done.rej}</b></>}</div>
          <div className="mt-3 flex gap-3 text-sm">
            <Link href="/scanner" className="underline font-semibold">Biju QR scan karo</Link>
            <Link href="/" className="underline font-semibold">Dashboard</Link>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border shadow-sm p-4 flex gap-4">
        {img ? <img src={img} alt="design" className="w-28 h-36 object-cover rounded border" /> : <div className="w-28 h-36 rounded border bg-slate-100" />}
        <div className="text-sm space-y-1">
          <div className="text-lg font-extrabold">{job.challan_number}</div>
          <div>{job.products?.name} <span className="text-slate-500">({job.products?.sku})</span></div>
          <div className="text-slate-600">Vendor: {job.vendor_name}</div>
          <div className="text-slate-600">Design: {job.design_number}</div>
          <div className="pt-1 grid grid-cols-2 gap-x-4">
            <span>Issued: <b>{job.qty_issued}</b></span><span>Pending: <b className="text-amber-700">{pending}</b></span>
            <span>Received: <b className="text-emerald-700">{job.qty_received}</b></span><span>Rejected: <b className="text-rose-600">{job.qty_rejected}</b></span>
          </div>
        </div>
      </div>

      {job.deleted_at ? (
        <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl p-4">Aa challan delete thayelo chhe. Pehla Printing page ma thi Restore karo.</div>
      ) : pending <= 0 ? (
        <div className="bg-slate-100 border rounded-xl p-4">Aa challan pehla thi <b>Completed</b> chhe. Badha saree aavi gaya chhe.</div>
      ) : (
        <div className="bg-white rounded-xl border shadow-sm p-4 space-y-4">
          <div className="text-sm text-slate-600">{pending} saree print thai ne pacha aavava na baki chhe. Badha saree saara hoy to seedhu <b>Accept</b> dabavo.</div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-semibold block mb-1">Good (stock ma add)</label><input type="number" min={0} max={pending} className="w-full border rounded-lg p-3 text-lg" value={good} onFocus={e => e.target.select()} onChange={e => setGood(e.target.value)} /></div>
            <div><label className="text-xs font-semibold block mb-1">Rejected / Damaged</label><input type="number" min={0} max={pending} className="w-full border rounded-lg p-3 text-lg" value={rej} onFocus={e => e.target.select()} onChange={e => setRej(e.target.value)} /></div>
          </div>
          <button type="button" disabled={busy} onClick={accept} className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-lg py-3 rounded-xl">
            {busy ? 'Saving...' : 'Accept & Add to Stock'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function ReceivePage() {
  return <Suspense fallback={<div className="p-6">Loading...</div>}><Receive /></Suspense>;
}
