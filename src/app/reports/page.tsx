'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { COUNTRIES, CountryCode } from '@/lib/calculations';

const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const csvCell = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function ReportsPage() {
  const supabase = createClient();
  const [company, setCompany] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    (async () => {
      const ctx = await ensureCompanyAndProfile();
      setCompany(ctx?.company);
      const [{ data: j }, { data: o }] = await Promise.all([
        supabase.from('printing_jobs').select('*, products(name, sku, images)').is('deleted_at', null).order('issue_date', { ascending: false }),
        supabase.from('orders').select('*, products(name, sku, images)').is('deleted_at', null).order('order_date', { ascending: false }),
      ]);
      setJobs(j || []); setOrders(o || []);
    })();
  }, []);

  const mj = useMemo(() => jobs.filter(j => (j.issue_date || '').startsWith(month)), [jobs, month]);
  const mo = useMemo(() => orders.filter(o => (o.order_date || '').startsWith(month)), [orders, month]);
  const sum = (a: any[], f: (x: any) => number) => a.reduce((s, x) => s + (f(x) || 0), 0);
  const t = {
    issued: sum(mj, j => j.qty_issued), rec: sum(mj, j => j.qty_received), rej: sum(mj, j => j.qty_rejected),
    pend: sum(mj, j => j.qty_pending), charge: sum(mj, j => Number(j.total_printing_charge)),
    oq: sum(mo, o => o.qty), profit: sum(mo, o => Number(o.cost_snapshot?.np)),
  };
  const monthLabel = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  function downloadCsv() {
    const rows: any[][] = [
      ['PRINTING CHALLANS - ' + monthLabel],
      ['Challan', 'Date', 'Vendor', 'Design', 'SKU', 'Issued', 'Received', 'Rejected', 'Pending', 'Charge Rs', 'Photo link'],
      ...mj.map(j => [j.challan_number, j.issue_date, j.vendor_name, j.design_number, j.products?.sku, j.qty_issued, j.qty_received, j.qty_rejected, j.qty_pending, j.total_printing_charge, j.products?.images?.[0] || '']),
      [],
      ['AMAZON ORDERS - ' + monthLabel],
      ['Order ID', 'Date', 'Customer', 'Country', 'SKU', 'Qty', 'Price (local)', 'Profit Rs', 'Status'],
      ...mo.map(o => [o.amazon_order_id, o.order_date, o.customer_name, o.country, o.products?.sku || o.amazon_sku, o.qty, o.selling_price_local, Math.round(o.cost_snapshot?.np || 0), o.order_status]),
    ];
    const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `saree-erp-report-${month}.csv`;
    a.click();
  }

  const thumb = (p: any) => p?.images?.[0]
    ? <img src={p.images[0]} alt="" className="w-14 h-14 object-cover rounded border" />
    : <div className="w-14 h-14 rounded border bg-slate-100" />;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3 print:hidden">
        <h1 className="text-2xl font-bold">ERP Reports (Monthly)</h1>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="border rounded p-2 text-sm" />
          <button onClick={downloadCsv} className="bg-amber-500 px-4 py-2 rounded-lg font-semibold text-sm">Export Excel (CSV)</button>
          <button onClick={() => window.print()} className="bg-slate-800 text-white px-4 py-2 rounded-lg font-semibold text-sm">Print / Save PDF</button>
        </div>
      </div>

      <div className="text-center border-b-2 border-slate-800 pb-3">
        <div className="text-2xl font-extrabold">{company?.shop_name || company?.name}</div>
        <div className="text-sm text-slate-600">{company?.address} {company?.mobile && `| ${company.mobile}`}</div>
        <div className="mt-1 font-bold">Monthly Report: {monthLabel}</div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[['Challans', mj.length], ['Issued to printers', t.issued], ['Received (good)', t.rec], ['Rejected', t.rej], ['Pending', t.pend], ['Printing charges', inr(t.charge)], ['Amazon orders', `${mo.length} (qty ${t.oq})`], ['Amazon profit', inr(t.profit)]].map(([k, v]) => (
          <div key={String(k)} className="bg-white border rounded-lg p-3"><div className="text-xs text-slate-500">{k}</div><div className="text-xl font-bold">{v}</div></div>
        ))}
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        <div className="p-3 font-bold border-b">Digital Printing Challans</div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100"><tr><th className="p-2">Photo</th><th className="p-2">Challan</th><th className="p-2">Date</th><th className="p-2">Vendor</th><th className="p-2">Design / SKU</th><th className="p-2 text-right">Issued</th><th className="p-2 text-right">Rec</th><th className="p-2 text-right">Rej</th><th className="p-2 text-right">Pending</th><th className="p-2 text-right">Charge</th></tr></thead>
          <tbody>
            {mj.map(j => (
              <tr key={j.id} className="border-t">
                <td className="p-2">{thumb(j.products)}</td><td className="p-2 font-medium">{j.challan_number}</td><td className="p-2">{j.issue_date}</td><td className="p-2">{j.vendor_name}</td>
                <td className="p-2">{j.design_number}<div className="text-xs text-slate-500">{j.products?.sku}</div></td>
                <td className="p-2 text-right">{j.qty_issued}</td><td className="p-2 text-right text-emerald-700 font-bold">{j.qty_received}</td><td className="p-2 text-right text-rose-600">{j.qty_rejected}</td><td className="p-2 text-right text-amber-700 font-bold">{j.qty_pending}</td><td className="p-2 text-right">{inr(Number(j.total_printing_charge))}</td>
              </tr>
            ))}
            {mj.length === 0 && <tr><td colSpan={10} className="p-4 text-center text-slate-500">Aa mahina ma koi challan nathi.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        <div className="p-3 font-bold border-b">Amazon Orders</div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100"><tr><th className="p-2">Photo</th><th className="p-2">Order ID</th><th className="p-2">Date</th><th className="p-2">Customer</th><th className="p-2">Country</th><th className="p-2">SKU</th><th className="p-2 text-right">Qty</th><th className="p-2 text-right">Price (local)</th><th className="p-2 text-right">Profit</th><th className="p-2">Status</th></tr></thead>
          <tbody>
            {mo.map(o => (
              <tr key={o.id} className="border-t">
                <td className="p-2">{thumb(o.products)}</td><td className="p-2 font-medium">{o.amazon_order_id}</td><td className="p-2">{o.order_date}</td><td className="p-2">{o.customer_name || '-'}</td><td className="p-2">{o.country}</td><td className="p-2">{o.products?.sku || o.amazon_sku}</td>
                <td className="p-2 text-right">{o.qty}</td><td className="p-2 text-right">{(COUNTRIES[o.country as CountryCode] || COUNTRIES.US).symbol}{o.selling_price_local}</td><td className={`p-2 text-right font-bold ${Number(o.cost_snapshot?.np || 0) < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{Number(o.cost_snapshot?.np || 0) < 0 ? '-' : ''}{inr(Math.abs(Number(o.cost_snapshot?.np || 0)))}</td><td className="p-2">{o.order_status}</td>
              </tr>
            ))}
            {mo.length === 0 && <tr><td colSpan={10} className="p-4 text-center text-slate-500">Aa mahina ma koi order nathi.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
