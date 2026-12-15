'use client';
import React, { useEffect, useState } from 'react';
import Papa from 'papaparse';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { COUNTRIES, CountryCode, calcCountryEconomics } from '@/lib/calculations';

export default function OrdersPage() {
  const supabase = createClient();
  const [company, setCompany] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [form, setForm] = useState({
    amazon_order_id: '', order_date: new Date().toISOString().slice(0, 10),
    product_id: '', country: 'US' as CountryCode, qty: 1, selling_price_local: 49.99, payment_status: 'No'
  });

  async function load() {
    const ctx = await ensureCompanyAndProfile();
    setCompany(ctx?.company);
    const [{ data: p }, { data: o }] = await Promise.all([
      supabase.from('products').select('*'),
      supabase.from('orders').select('*, products(name, sku)').order('order_date', { ascending: false }),
    ]);
    setProducts(p || []); setOrders(o || []);
  }

  useEffect(() => { load(); }, []);

  async function addOrder(e: React.FormEvent) {
    e.preventDefault();
    const prod = products.find(x => x.id === form.product_id);
    if (!prod || !company) return alert('Select a product');
    const eco = calcCountryEconomics(prod, form.country, form.selling_price_local, company.rates, company.country_cfg);
    ['P', 'mfg', 'ship', 'duty', 'fees', 'ads', 'tot', 'np'].forEach((k: any) => (eco as any)[k] *= form.qty);

    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('create_amazon_order', {
      p_company_id: company.id, p_amazon_order_id: form.amazon_order_id,
      p_order_date: form.order_date, p_product_id: prod.id, p_country: form.country,
      p_qty: form.qty, p_selling_price_local: form.selling_price_local,
      p_taxes_local: 0, p_received_local: 0, p_payment_status: form.payment_status,
      p_cost_snapshot: eco, p_user_id: ctx?.user.id
    });
    if (error) return alert(error.message);
    alert('Order saved! Ready stock reserved automatically if available.');
    load();
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const ctx = await ensureCompanyAndProfile();
        let imported = 0;
        for (const row of results.data as any[]) {
          const orderId = row['order-id'] || row['Amazon Order ID'] || row['order_id'];
          const sku = row['sku'] || row['Amazon SKU'];
          const country = (row['country'] || 'US').toUpperCase() as CountryCode;
          const qty = Number(row['quantity-purchased'] || row['qty'] || 1);
          const price = Number(row['item-price'] || row['price'] || 0);
          const date = (row['purchase-date'] || new Date().toISOString()).slice(0, 10);
          const prod = products.find(p => p.sku === sku);
          if (!orderId || !prod) continue;

          const eco = calcCountryEconomics(prod, country, price / Math.max(1, qty), company.rates, company.country_cfg);
          ['P', 'mfg', 'ship', 'duty', 'fees', 'ads', 'tot', 'np'].forEach((k: any) => (eco as any)[k] *= qty);

          const { error } = await supabase.rpc('create_amazon_order', {
            p_company_id: company.id, p_amazon_order_id: orderId, p_order_date: date,
            p_product_id: prod.id, p_country: country, p_qty: qty,
            p_selling_price_local: price / Math.max(1, qty), p_taxes_local: 0,
            p_received_local: 0, p_payment_status: 'No', p_cost_snapshot: eco, p_user_id: ctx?.user.id
          });
          if (!error) imported++;
        }
        alert(`Imported ${imported} Amazon orders.`);
        load();
      }
    });
  }

  async function changeStatus(orderId: string, newStatus: string) {
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('update_amazon_order_status', {
      p_order_id: orderId, p_new_status: newStatus, p_user_id: ctx?.user.id
    });
    if (error) return alert(error.message);
    load();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">Amazon Global Orders (USA, UK, UAE, CA, AU)</h1>
        <label className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm cursor-pointer">
          Import Amazon CSV
          <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} />
        </label>
      </div>

      <form onSubmit={addOrder} className="bg-white p-5 rounded-xl border shadow-sm grid grid-cols-2 md:grid-cols-6 gap-3">
        <input placeholder="Amazon Order ID" className="border rounded p-2" value={form.amazon_order_id} onChange={e => setForm({ ...form, amazon_order_id: e.target.value })} required />
        <select className="border rounded p-2" value={form.product_id} onChange={e => setForm({ ...form, product_id: e.target.value })} required>
          <option value="">Select Saree SKU</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.sku} (Ready: {p.ready_qty})</option>)}
        </select>
        <select className="border rounded p-2" value={form.country} onChange={e => setForm({ ...form, country: e.target.value as CountryCode })}>
          {(Object.keys(COUNTRIES) as CountryCode[]).map(k => <option key={k} value={k}>{COUNTRIES[k].name}</option>)}
        </select>
        <input type="number" min={1} placeholder="Qty" className="border rounded p-2" value={form.qty} onChange={e => setForm({ ...form, qty: +e.target.value })} />
        <input type="number" step="any" placeholder="Price (Local)" className="border rounded p-2" value={form.selling_price_local} onChange={e => setForm({ ...form, selling_price_local: +e.target.value })} />
        <button type="submit" className="bg-amber-500 font-semibold rounded-lg">Add Order</button>
      </form>

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr><th className="p-3">Order ID</th><th className="p-3">Date</th><th className="p-3">SKU</th><th className="p-3">Country</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Profit ₹</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id} className="border-t">
                <td className="p-3 font-medium">{o.amazon_order_id}</td>
                <td className="p-3">{o.order_date}</td>
                <td className="p-3">{o.amazon_sku}</td>
                <td className="p-3">{COUNTRIES[o.country as CountryCode]?.name}</td>
                <td className="p-3 text-right">{o.qty}</td>
                <td className="p-3 text-right font-bold text-emerald-700">₹{Math.round(o.cost_snapshot?.np || 0)}</td>
                <td className="p-3">
                  <select className="border rounded p-1" value={o.order_status} onChange={e => changeStatus(o.id, e.target.value)}>
                    {['Pending', 'Printing Required', 'Shipped', 'Delivered', 'Returned', 'Cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
