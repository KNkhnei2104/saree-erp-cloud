'use client';
import React, { useEffect, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import QRCode from 'qrcode';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function ScannerPage() {
  const supabase = createClient();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [result, setResult] = useState<any>(null);
  const [qrUrl, setQrUrl] = useState('');

  async function lookupCode(raw: string) {
    try {
      const u = new URL(raw.trim());
      if (u.pathname === '/printing/receive') { router.push(u.pathname + u.search); return; }
    } catch { /* not a link, continue as SKU / stock code */ }
    const clean = raw.replace(/^SAREE:/i, '').trim();
    setCode(clean);
    const [{ data: prod }, { data: grey }] = await Promise.all([
      supabase.from('products').select('*').is('deleted_at', null).or(`sku.eq.${clean},design_number.eq.${clean},barcode.eq.${clean}`).maybeSingle(),
      supabase.from('grey_purchases').select('*').is('deleted_at', null).or(`stock_code.eq.${clean},lot_number.eq.${clean}`).maybeSingle(),
    ]);

    if (prod) {
      const [{ data: jobs }, { data: orders }] = await Promise.all([
        supabase.from('printing_jobs').select('*').is('deleted_at', null).eq('product_id', prod.id),
        supabase.from('orders').select('*').is('deleted_at', null).eq('product_id', prod.id),
      ]);
      setResult({ type: 'PRODUCT', item: prod, jobs: jobs || [], orders: orders || [] });
      setQrUrl(await QRCode.toDataURL(`SAREE:${prod.sku}`, { width: 180 }));
    } else if (grey) {
      const { data: jobs } = await supabase.from('printing_jobs').select('*').is('deleted_at', null).eq('grey_purchase_id', grey.id);
      setResult({ type: 'GREY', item: grey, jobs: jobs || [] });
      setQrUrl(await QRCode.toDataURL(`SAREE:${grey.stock_code}`, { width: 180 }));
    } else {
      setResult({ type: 'NONE' });
    }
  }

  useEffect(() => {
    const scanner = new Html5QrcodeScanner('qr-reader', { fps: 10, qrbox: 220 }, false);
    scanner.render((txt) => lookupCode(txt), () => {});
    return () => { scanner.clear().catch(() => {}); };
  }, []);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Mobile Camera QR & Barcode Scanner</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-4 rounded-xl border">
          <div id="qr-reader" />
          <div className="mt-4 flex gap-2">
            <input className="flex-1 border rounded p-2" placeholder="Scan or type SKU / Design / Stock Code" value={code} onChange={e => setCode(e.target.value)} />
            <button onClick={() => lookupCode(code)} className="bg-amber-500 px-4 py-2 rounded font-semibold">Lookup</button>
          </div>
        </div>
        {result && result.type !== 'NONE' && (
          <div className="bg-white p-5 rounded-xl border space-y-4">
            <div className="flex justify-between">
              <div>
                <h2 className="text-xl font-bold">{result.item.name || result.item.fabric_name}</h2>
                <p className="text-sm text-slate-600">Code: <b>{result.item.sku || result.item.stock_code}</b></p>
              </div>
              {qrUrl && <div className="text-center"><img src={qrUrl} alt="QR" className="w-24 h-24 border" /><button onClick={() => window.print()} className="text-xs text-blue-600 underline">Print Label</button></div>}
            </div>
            <div className="text-sm">
              <b>Printing History:</b>
              {result.jobs.map((j: any) => (
                <div key={j.id} className="border-b py-1 text-xs">{j.challan_number} · {j.vendor_name} · Issued: {j.qty_issued}, Rec: {j.qty_received}, Pend: {j.qty_pending}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
