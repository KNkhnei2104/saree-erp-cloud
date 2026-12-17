'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';

export default function DashboardPage() {
  const supabase = createClient();
  const [data, setData] = useState<any>({ grey: [], products: [], jobs: [], orders: [], expenses: [] });

  useEffect(() => {
    (async () => {
      await ensureCompanyAndProfile();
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

  const totalGreyPurchased = data.grey.reduce((s: number, g: any) => s + g.total_qty, 0);
  const availGrey = data.grey.reduce((s: number, g: any) => s + g.available_grey_qty, 0);
  const pendingPrinter = data.jobs.reduce((s: number, j: any) => s + j.qty_pending, 0);
  const printedReceived = data.jobs.reduce((s: number, j: any) => s + j.qty_received, 0);
  const readyStock = data.products.reduce((s: number, p: any) => s + p.ready_qty, 0);
  const reservedStock = data.products.reduce((s: number, p: any) => s + p.reserved_qty, 0);
  const dispatchedStock = data.products.reduce((s: number, p: any) => s + p.dispatched_qty, 0);
  const damagedStock = data.products.reduce((s: number, p: any) => s + p.damaged_qty, 0);

  const soldOrders = data.orders.filter((o: any) => o.order_status === 'Shipped' || o.order_status === 'Delivered');
  const totalSales = soldOrders.reduce((s: number, o: any) => s + (o.cost_snapshot?.P || 0), 0);
  const netProfit = data.orders.reduce((s: number, o: any) => {
    if (o.order_status === 'Shipped' || o.order_status === 'Delivered') return s + (o.cost_snapshot?.np || 0);
    if (o.order_status === 'Returned') return s - ((o.cost_snapshot?.ship || 0) + (o.cost_snapshot?.ads || 0));
    return s;
  }, 0);

  const stockCards = [
    ['Total Grey Purchased', totalGreyPurchased],
    ['Available Grey Stock', availGrey],
    ['Pending With Printers', pendingPrinter],
    ['Printed Received', printedReceived],
    ['Ready Stock (Available)', readyStock],
    ['Reserved for Amazon', reservedStock],
    ['Dispatched Stock', dispatchedStock],
    ['Damaged / Rejected', damagedStock],
    ['Amazon Total Sales', `₹${Math.round(totalSales).toLocaleString('en-IN')}`],
    ['Amazon Net Profit', `₹${Math.round(netProfit).toLocaleString('en-IN')}`],
  ];

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Live Inventory & Global Profit Dashboard</h1>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {stockCards.map(([label, val]) => (
          <div key={String(label)} className="bg-white p-4 rounded-xl border shadow-sm">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-xl font-bold mt-1 text-slate-900">{val}</div>
          </div>
        ))}
      </div>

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
