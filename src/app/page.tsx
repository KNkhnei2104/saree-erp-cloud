'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { COUNTRIES, CountryCode } from '@/lib/calculations';
import { usePeriod } from '@/lib/period';

export default function DashboardPage() {
  const supabase = createClient();
  const [data, setData] = useState<any>({ grey: [], products: [], jobs: [], orders: [], expenses: [] });
  const [rates, setRates] = useState<Record<string, number>>({ USD: 84 });
  const [cur, setCur] = useState<'INR' | 'USD'>('INR');
  const { inRange, label } = usePeriod();

  useEffect(() => {
    (async () => {
      const ctx = await ensureCompanyAndProfile();
      if (ctx?.company?.rates) setRates(ctx.company.rates);
      try { if (localStorage.getItem('dash_cur') === 'USD') setCur('USD'); } catch {}
      const [{ data: grey }, { data: products }, { data: jobs }, { data: orders }, { data: expenses }] = await Promise.all([
        supabase.from('grey_purchases').select('*').is('deleted_at', null),
        supabase.from('products').select('*').is('deleted_at', null),
        supabase.from('printing_jobs').select('*').is('deleted_at', null),
        supabase.from('orders').select('*').is('deleted_at', null),
        supabase.from('expenses').select('*'),
      ]);
      setData({ grey: grey || [], products: products || [], jobs: jobs || [], orders: orders || [], expenses: expenses || [] });
    })();
  }, []);

  const ordersP = data.orders.filter((o: any) => inRange(o.order_date));
  const totalGreyPurchased = data.grey.filter((g: any) => inRange(g.purchase_date)).reduce((s: number, g: any) => s + g.total_qty, 0);
  const availGrey = data.grey.reduce((s: number, g: any) => s + g.available_grey_qty, 0);
  const pendingPrinter = data.jobs.reduce((s: number, j: any) => s + j.qty_pending, 0);
  const printedReceived = data.jobs.filter((j: any) => inRange(j.issue_date)).reduce((s: number, j: any) => s + j.qty_received, 0);
  const readyStock = data.products.reduce((s: number, p: any) => s + p.ready_qty, 0);
  const reservedStock = data.products.reduce((s: number, p: any) => s + p.reserved_qty, 0);
  const dispatchedStock = data.products.reduce((s: number, p: any) => s + p.dispatched_qty, 0);
  const damagedStock = data.products.reduce((s: number, p: any) => s + p.damaged_qty, 0);

  function chooseCur(c: 'INR' | 'USD') { setCur(c); try { localStorage.setItem('dash_cur', c); } catch {} }
  const usd = rates.USD || 84;
  const money = (inr: number) => {
    const a = Math.abs(inr);
    const t = cur === 'INR'
      ? `₹${Math.round(a).toLocaleString('en-IN')}`
      : `$${(a / usd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return inr < 0 ? `-${t}` : t;
  };
  const isSold = (o: any) => o.order_status === 'Shipped' || o.order_status === 'Delivered';
  const orderProfit = (o: any) => isSold(o) ? (o.cost_snapshot?.np || 0)
    : o.order_status === 'Returned' ? -((o.cost_snapshot?.ship || 0) + (o.cost_snapshot?.ads || 0)) : 0;
  const byCountry = (Object.keys(COUNTRIES) as CountryCode[]).map(k => {
    const all = ordersP.filter((o: any) => o.country === k);
    const sold = all.filter(isSold);
    return {
      k, qty: sold.reduce((s: number, o: any) => s + o.qty, 0),
      local: sold.reduce((s: number, o: any) => s + Number(o.selling_price_local) * o.qty, 0),
      sales: sold.reduce((s: number, o: any) => s + (o.cost_snapshot?.P || 0), 0),
      profit: all.reduce((s: number, o: any) => s + orderProfit(o), 0),
      count: all.length,
    };
  }).filter(c => c.count > 0);

  const soldOrders = ordersP.filter((o: any) => o.order_status === 'Shipped' || o.order_status === 'Delivered');
  const totalSales = soldOrders.reduce((s: number, o: any) => s + (o.cost_snapshot?.P || 0), 0);
  const netProfit = ordersP.reduce((s: number, o: any) => {
    if (o.order_status === 'Shipped' || o.order_status === 'Delivered') return s + (o.cost_snapshot?.np || 0);
    if (o.order_status === 'Returned') return s - ((o.cost_snapshot?.ship || 0) + (o.cost_snapshot?.ads || 0));
    return s;
  }, 0);

  const stockCards = [
    ['Total Grey Purchased (period)', totalGreyPurchased],
    ['Available Grey Stock', availGrey],
    ['Pending With Printers', pendingPrinter],
    ['Printed Received (period)', printedReceived],
    ['Ready Stock (Available)', readyStock],
    ['Reserved for Amazon', reservedStock],
    ['Dispatched Stock', dispatchedStock],
    ['Damaged / Rejected', damagedStock],
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Live Inventory & Global Profit Dashboard</h1>
        <div className="inline-flex rounded-lg overflow-hidden border border-slate-300 text-sm font-semibold" role="group" aria-label="Currency">
          <button type="button" onClick={() => chooseCur('INR')} className={`px-4 py-2 ${cur === 'INR' ? 'bg-amber-500 text-slate-900' : 'bg-white text-slate-600'}`}>₹ Rupees</button>
          <button type="button" onClick={() => chooseCur('USD')} className={`px-4 py-2 ${cur === 'USD' ? 'bg-amber-500 text-slate-900' : 'bg-white text-slate-600'}`}>$ Dollar</button>
        </div>
      </div>
      <div className="text-xs text-slate-500">Period: <b>{label}</b>. Sales, profit, grey purchased ane printed received = aa period nu. Baki stock cards = abhi nu balance.</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border shadow-sm"><div className="text-xs text-slate-500">Amazon Total Sales</div><div className="text-2xl font-bold mt-1">{money(totalSales)}</div></div>
        <div className="bg-white p-4 rounded-xl border shadow-sm"><div className="text-xs text-slate-500">Total Cost</div><div className="text-2xl font-bold mt-1">{money(totalSales - netProfit)}</div></div>
        <div className={`p-4 rounded-xl border shadow-sm ${netProfit >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
          <div className="text-xs text-slate-500">{netProfit >= 0 ? 'Net Profit' : 'Net Loss'}</div>
          <div className={`text-2xl font-bold mt-1 ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{money(netProfit)}</div>
          <div className="text-xs text-slate-500 mt-1">{cur === 'USD' ? `1 $ = ₹${usd}` : `Sales ma thi kharcha kadhi ne`}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {stockCards.map(([label, val]) => (
          <div key={String(label)} className="bg-white p-4 rounded-xl border shadow-sm">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-xl font-bold mt-1 text-slate-900">{val}</div>
          </div>
        ))}
      </div>

      {byCountry.length > 0 && (
        <div className="bg-white p-4 rounded-xl border shadow-sm overflow-x-auto">
          <h2 className="font-bold mb-3">Country-Wise Sales & Profit / Loss</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr><th className="p-2">Country</th><th className="p-2 text-right">Sold Qty</th><th className="p-2 text-right">Sales (local currency)</th><th className="p-2 text-right">Sales ({cur === 'INR' ? '₹' : '$'})</th><th className="p-2 text-right">Profit / Loss ({cur === 'INR' ? '₹' : '$'})</th></tr>
            </thead>
            <tbody>
              {byCountry.map(c => (
                <tr key={c.k} className="border-t">
                  <td className="p-2 font-medium">{COUNTRIES[c.k].name}</td>
                  <td className="p-2 text-right">{c.qty}</td>
                  <td className="p-2 text-right">{COUNTRIES[c.k].symbol}{c.local.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                  <td className="p-2 text-right">{money(c.sales)}</td>
                  <td className={`p-2 text-right font-bold ${c.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{money(c.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-4 rounded-xl border shadow-sm">
          <h2 className="font-bold mb-3">Design-Wise Ready & Reserved Stock</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr><th className="p-2">Design / SKU</th><th className="p-2 text-right">Ready</th><th className="p-2 text-right">Reserved</th><th className="p-2 text-right">Dispatched</th></tr>
            </thead>
            <tbody>
              {data.products.map((p: any) => (
                <tr key={p.id} className="border-t">
                  <td className="p-2 font-medium">{p.name} ({p.design_number})</td>
                  <td className="p-2 text-right font-bold text-emerald-700">{p.ready_qty}</td>
                  <td className="p-2 text-right text-amber-600">{p.reserved_qty}</td>
                  <td className="p-2 text-right">{p.dispatched_qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white p-4 rounded-xl border shadow-sm">
          <h2 className="font-bold mb-3">Vendor-Wise Pending Printing Stock</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr><th className="p-2">Vendor</th><th className="p-2">Challan</th><th className="p-2 text-right">Issued</th><th className="p-2 text-right">Pending</th></tr>
            </thead>
            <tbody>
              {data.jobs.filter((j: any) => j.qty_pending > 0).map((j: any) => (
                <tr key={j.id} className="border-t">
                  <td className="p-2 font-medium">{j.vendor_name}</td>
                  <td className="p-2">{j.challan_number}</td>
                  <td className="p-2 text-right">{j.qty_issued}</td>
                  <td className="p-2 text-right font-bold text-amber-700">{j.qty_pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
