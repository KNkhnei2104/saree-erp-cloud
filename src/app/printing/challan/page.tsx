'use client';
import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import QRCode from 'qrcode';

function Challan() {
  const supabase = createClient();
  const id = useSearchParams().get('id');
  const [job, setJob] = useState<any>(null);
  const [company, setCompany] = useState<any>(null);
  const [err, setErr] = useState('');
  const [qr, setQr] = useState('');

  useEffect(() => {
    (async () => {
      const ctx = await ensureCompanyAndProfile();
      setCompany(ctx?.company);
      const { data, error } = await supabase.from('printing_jobs')
        .select('*, products(name, sku, colour, images), grey_purchases(stock_code, lot_number, fabric_name, fabric_meters)')
        .eq('id', id).single();
      if (error) setErr(error.message);
      else {
        setJob(data);
        setQr(await QRCode.toDataURL(`${window.location.origin}/printing/receive?id=${data.id}`, { width: 400, margin: 2 }));
      }
    })();
  }, [id]);

  if (err) return <div className="p-6 text-rose-700">{err}</div>;
  if (!job || !company) return <div className="p-6">Loading challan...</div>;
  const imgs: string[] = job.products?.images || [];
  const row = (k: string, v: any) => <tr><td className="py-1 pr-4 text-slate-500 w-44">{k}</td><td className="py-1 font-semibold">{v ?? '-'}</td></tr>;

  return (
    <div className="p-6 max-w-4xl mx-auto bg-white">
      <div className="flex justify-end mb-3 print:hidden">
        <button onClick={() => window.print()} className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-semibold">Print / Save PDF</button>
      </div>
      <div className="border-2 border-slate-800 p-6">
        <div className="text-center border-b-2 border-slate-800 pb-3 mb-4">
          <div className="text-2xl font-extrabold">{company.shop_name || company.name}</div>
          <div className="text-sm">{company.address}</div>
          <div className="text-sm">{company.mobile && `Mobile: ${company.mobile}`} {company.gst_number && ` | GST: ${company.gst_number}`}</div>
          <div className="mt-2 inline-block bg-slate-800 text-white px-4 py-1 font-bold tracking-wide">DIGITAL PRINTING CHALLAN</div>
        </div>
        <div className="grid grid-cols-3 gap-6">
          <table className="col-span-2 text-sm"><tbody>
            {row('Challan No', job.challan_number)}
            {row('Date', job.issue_date)}
            {row('Vendor / Printer', job.vendor_name)}
            {row('Design No', job.design_number)}
            {row('Saree / SKU', `${job.products?.name || ''} (${job.products?.sku || ''})`)}
            {row('Print Design', job.print_design)}
            {row('Colour', job.colour)}
            {row('Fabric', `${job.grey_purchases?.fabric_name || job.fabric_type}${job.grey_purchases?.fabric_meters ? ` (${job.grey_purchases.fabric_meters}m lot)` : ''}`)}
            {row('Grey Lot', job.grey_purchases?.stock_code)}
            {row('Quantity Issued', <span className="text-xl">{job.qty_issued} sarees</span>)}
            {row('Printing Charge', `Rs ${job.printing_charge_per_saree} / saree  =  Rs ${Number(job.total_printing_charge).toLocaleString('en-IN')}`)}
            {row('Expected Return', job.expected_delivery_date)}
            {job.linked_amazon_order_id && row('Amazon Order', `${job.linked_amazon_order_id}${job.order_country ? ' · ' + job.order_country : ''}${job.customer_name ? ' · ' + job.customer_name : ''}`)}
            {job.notes && row('Notes', job.notes)}
          </tbody></table>
          <div>
            {imgs[0] ? <img src={imgs[0]} alt="design" className="w-full border rounded object-contain max-h-80" /> : <div className="border rounded h-48 flex items-center justify-center text-slate-400 text-sm">No design photo</div>}
            <div className="text-center text-xs text-slate-500 mt-1">Design {job.design_number}</div>
          </div>
        </div>
        {imgs.length > 1 && (
          <div className="flex gap-3 mt-4">{imgs.slice(1).map(u => <img key={u} src={u} alt="" className="h-32 border rounded object-contain" />)}</div>
        )}
        <div className="flex items-center gap-4 mt-6 pt-4 border-t border-slate-300">
          {qr && <img src={qr} alt="QR" className="w-32 h-32" />}
          <div className="text-sm">
            <div className="font-bold text-base">Scan to Accept / Receive</div>
            <div className="text-slate-600">Saree print thai ne pacha aave tyare aa QR mobile ma scan karo ane <b>Accept</b> dabavo. Stock aapo-aap add thai jase.</div>
            <div className="text-xs text-slate-500 mt-1">{job.challan_number}</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-8 mt-10 text-center text-sm">
          <div className="border-t border-slate-800 pt-1">Issued By</div>
          <div className="border-t border-slate-800 pt-1">Printer Signature</div>
          <div className="border-t border-slate-800 pt-1">Received By</div>
        </div>
      </div>
    </div>
  );
}

export default function ChallanPage() {
  return <Suspense fallback={<div className="p-6">Loading...</div>}><Challan /></Suspense>;
}
