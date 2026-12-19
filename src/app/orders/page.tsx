'use client';
import React, { useEffect, useState } from 'react';
import Papa from 'papaparse';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { confirmBox } from '@/lib/dialogs';
import { usePeriod } from '@/lib/period';
import { downloadWorkbook } from '@/lib/excel';
import { EditBtn, DeleteBtn, PrintLink, RestoreBtn, Actions } from '@/lib/rowButtons';
import { COUNTRIES, CountryCode, calcCountryEconomics } from '@/lib/calculations';

export default function OrdersPage() {
  const supabase = createClient();
  const [company, setCompany] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [delOrders, setDelOrders] = useState<any[]>([]);
  const { inRange, label } = usePeriod();
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [pendingStatus, setPendingStatus] = useState<Record<string, string>>({});
  const STATUSES = ['Pending', 'Printing Required', 'Shipped', 'Delivered', 'Returned', 'Cancelled'];
  const STATUS_COLOR: Record<string, string> = {
    'Pending': 'bg-amber-100 text-amber-800 border-amber-300', 'Printing Required': 'bg-purple-100 text-purple-800 border-purple-300',
    'Shipped': 'bg-blue-100 text-blue-800 border-blue-300', 'Delivered': 'bg-emerald-100 text-emerald-800 border-emerald-300',
    'Returned': 'bg-orange-100 text-orange-800 border-orange-300', 'Cancelled': 'bg-rose-100 text-rose-800 border-rose-300',
  };
  const [editOrd, setEditOrd] = useState<any>(null);
  const [form, setForm] = useState({
    amazon_order_id: '', order_date: new Date().toISOString().slice(0, 10),
    product_id: '', country: 'US' as CountryCode, qty: 1, selling_price_local: 49.99, payment_status: 'No', customer_name: ''
  });

  async function load() {
    const ctx = await ensureCompanyAndProfile();
    setCompany(ctx?.company);
    const [{ data: p }, { data: o }, { data: j }, { data: d }] = await Promise.all([
      supabase.from('products').select('*').is('deleted_at', null),
      supabase.from('orders').select('*, products(name, sku)').is('deleted_at', null).order('order_date', { ascending: false }),
      supabase.from('printing_jobs').select('id, linked_amazon_order_id, product_id, order_country, customer_name, order_price_local, order_qty, products(name, sku)').is('deleted_at', null).not('linked_amazon_order_id', 'is', null).order('created_at', { ascending: false }),
      supabase.from('orders').select('*, products(name, sku)').not('deleted_at', 'is', null).order('deleted_at', { ascending: false }),
    ]);
    setProducts(p || []); setOrders(o || []); setJobs(j || []); setDelOrders(d || []);
  }

  useEffect(() => { load(); }, []);

  async function deleteOrder(o: any) {
    const note = o.stock_reserved ? 'Reserved saree pacha ready stock ma jase.'
      : ['Shipped', 'Delivered'].includes(o.order_status) ? 'Aa order Shipped/Delivered chhe, delete karta saree pacha ready stock ma jase (jane order thayo j nahi).'
      : 'Stock ma koi pherfar nahi thay.';
    if (!(await confirmBox(`Order ${o.amazon_order_id} delete karvo?\n\n${note}\nTame pachho laavi shako chho (Restore).`))) return;
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('delete_amazon_order', { p_order_id: o.id, p_user_id: ctx?.user.id });
    if (error) return alert(error.message);
    alert('Order delete thai gayo. Niche "Deleted Orders" ma thi pacho laavi shakay.');
    load();
  }

  async function restoreItem(o: any) {
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('restore_amazon_order', { p_order_id: o.id, p_user_id: ctx?.user.id });
    if (error) return alert(error.message);
    alert(`Order ${o.amazon_order_id} pacho aavi gayo!`);
    load();
  }

  function startEditOrder(o: any) {
    setEditOrd({ id: o.id, label: `${o.amazon_order_id} · ${o.products?.sku || o.amazon_sku} · qty ${o.qty}`,
      product_id: o.product_id, qty: o.qty, customer_name: o.customer_name || '', country: o.country,
      selling_price_local: Number(o.selling_price_local), order_date: o.order_date, payment_status: o.payment_status });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveEditOrder(e: React.FormEvent) {
    e.preventDefault();
    const prod = products.find(x => x.id === editOrd.product_id);
    if (!prod || !company) return alert('Product malyo nahi');
    const eco = calcCountryEconomics(prod, editOrd.country, Number(editOrd.selling_price_local), company.rates, company.country_cfg);
    ['P', 'mfg', 'ship', 'duty', 'fees', 'ads', 'tot', 'np'].forEach((k: any) => (eco as any)[k] *= editOrd.qty);
    const { error } = await supabase.from('orders').update({
      customer_name: editOrd.customer_name || null, country: editOrd.country,
      selling_price_local: Number(editOrd.selling_price_local), order_date: editOrd.order_date,
      payment_status: editOrd.payment_status, cost_snapshot: eco,
    }).eq('id', editOrd.id);
    if (error) return alert(error.message);
    alert('Order update thai gayo!');
    setEditOrd(null); load();
  }

  function pickJob(id: string) {
    const j = jobs.find(x => x.id === id);
    if (!j) return;
    setForm({
      ...form,
      amazon_order_id: j.linked_amazon_order_id || '',
      product_id: j.product_id || '',
      country: (j.order_country || 'US') as CountryCode,
      qty: j.order_qty || 1,
      selling_price_local: j.order_price_local != null ? Number(j.order_price_local) : form.selling_price_local,
      customer_name: j.customer_name || '',
    });
  }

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
    if (form.customer_name) {
      await supabase.from('orders').update({ customer_name: form.customer_name })
        .eq('amazon_order_id', form.amazon_order_id).eq('product_id', prod.id);
    }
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
    setPendingStatus(prev => { const n = { ...prev }; delete n[orderId]; return n; });
    load();
  }

  const periodOrders = orders.filter(o => inRange(o.order_date) || ['Pending', 'Printing Required', 'Shipped'].includes(o.order_status));
  const shownOrders = statusFilter === 'All' ? periodOrders : periodOrders.filter(o => o.order_status === statusFilter);

  function exportOrders() {
    downloadWorkbook(`amazon-orders.xlsx`, [{ name: 'Amazon Orders', rows: [
      [`Amazon orders: ${label}`], [],
      ['Date', 'Order ID', 'Customer', 'Country', 'Currency', 'SKU', 'Qty', 'Price / unit (local)', 'Total (local)', 'Sales Rs', 'Total cost Rs', 'Profit / Loss Rs', 'Status'],
      ...shownOrders.map(o => [o.order_date, o.amazon_order_id, o.customer_name, o.country, (COUNTRIES[o.country as CountryCode] || COUNTRIES.US).currency, o.products?.sku || o.amazon_sku, o.qty, Number(o.selling_price_local), Number((Number(o.selling_price_local) * o.qty).toFixed(2)), Math.round(o.cost_snapshot?.P || 0), Math.round(o.cost_snapshot?.tot || 0), Math.round(o.cost_snapshot?.np || 0), o.order_status]),
    ] }]);
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">Amazon Global Orders (USA, UK, UAE, CA, AU)</h1>
        <button type="button" onClick={() => exportOrders()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold print:hidden">Download Excel</button>
        <label className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm cursor-pointer">
          Import Amazon CSV
          <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} />
        </label>
      </div>

      <form onSubmit={addOrder} className="bg-white p-5 rounded-xl border shadow-sm grid grid-cols-2 md:grid-cols-6 gap-3">
        <select className="border rounded p-2 col-span-2 md:col-span-6 bg-amber-50" defaultValue="" onChange={e => pickJob(e.target.value)}>
          <option value="">Printing ma nakhel Amazon ID select karo (badhi detail aapo-aap aavse)</option>
          {jobs.filter(j => !orders.some(o => o.amazon_order_id === j.linked_amazon_order_id && o.product_id === j.product_id)).map(j => (
            <option key={j.id} value={j.id}>{j.linked_amazon_order_id} · {j.products?.sku || ''} · {j.order_country || ''} · {j.customer_name || ''} · qty {j.order_qty || ''}{j.order_price_local != null ? ` · ${(COUNTRIES[(j.order_country || 'US') as CountryCode] || COUNTRIES.US).symbol.trim()}${j.order_price_local}` : ''}</option>
          ))}
        </select>
        <input placeholder="Amazon Order ID" className="border rounded p-2" value={form.amazon_order_id} onChange={e => setForm({ ...form, amazon_order_id: e.target.value })} required />
        <select className="border rounded p-2" value={form.product_id} onChange={e => setForm({ ...form, product_id: e.target.value })} required>
          <option value="">Select Saree SKU</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.sku} (Ready: {p.ready_qty})</option>)}
        </select>
        <select className="border rounded p-2" value={form.country} onChange={e => setForm({ ...form, country: e.target.value as CountryCode })}>
          {(Object.keys(COUNTRIES) as CountryCode[]).map(k => <option key={k} value={k}>{COUNTRIES[k].name}</option>)}
        </select>
        <input type="number" min={1} placeholder="Qty" className="border rounded p-2" value={form.qty} onChange={e => setForm({ ...form, qty: +e.target.value })} />
        <input placeholder="Customer Name" className="border rounded p-2" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} />
        <div className="relative"><span className="absolute left-2 top-2.5 text-xs font-bold text-slate-500 pointer-events-none">{COUNTRIES[form.country as CountryCode].symbol.trim()}</span><input type="number" step="any" placeholder="Price (Local)" className="border rounded p-2 w-full pl-12" value={form.selling_price_local} onChange={e => setForm({ ...form, selling_price_local: +e.target.value })} /></div>
        <button type="submit" className="bg-amber-500 font-semibold rounded-lg">Add Order</button>
      </form>

      {editOrd && (
        <form onSubmit={saveEditOrder} className="bg-amber-50 p-5 rounded-xl border border-amber-300 shadow-sm grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="col-span-2 md:col-span-6 font-bold">Edit Order {editOrd.label} <span className="text-xs font-normal text-slate-500">(Qty ke SKU badalva hoy to order Cancel karine navo banavo)</span></div>
          <input placeholder="Customer Name" className="border rounded p-2" value={editOrd.customer_name} onChange={e => setEditOrd({ ...editOrd, customer_name: e.target.value })} />
          <select className="border rounded p-2" value={editOrd.country} onChange={e => setEditOrd({ ...editOrd, country: e.target.value })}>
            {(Object.keys(COUNTRIES) as CountryCode[]).map(k => <option key={k} value={k}>{COUNTRIES[k].name}</option>)}
          </select>
          <div className="relative"><span className="absolute left-2 top-2.5 text-xs font-bold text-slate-500 pointer-events-none">{COUNTRIES[editOrd.country as CountryCode].symbol.trim()}</span><input type="number" step="any" placeholder="Price (Local)" className="border rounded p-2 w-full pl-12" value={editOrd.selling_price_local} onChange={e => setEditOrd({ ...editOrd, selling_price_local: e.target.value })} /></div>
          <input type="date" className="border rounded p-2" value={editOrd.order_date} onChange={e => setEditOrd({ ...editOrd, order_date: e.target.value })} />
          <select className="border rounded p-2" value={editOrd.payment_status} onChange={e => setEditOrd({ ...editOrd, payment_status: e.target.value })}><option value="No">Payment: No</option><option value="Yes">Payment: Yes</option></select>
          <div className="flex gap-2"><button type="submit" className="bg-amber-500 font-semibold px-4 rounded-lg">Update</button><button type="button" onClick={() => setEditOrd(null)} className="border px-3 rounded-lg">Cancel</button></div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {['All', ...STATUSES].map(st => {
          const n = st === 'All' ? periodOrders.length : periodOrders.filter(o => o.order_status === st).length;
          const on = statusFilter === st;
          return (
            <button key={st} type="button" onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full border text-sm font-semibold ${on ? 'bg-slate-800 text-white border-slate-800' : (STATUS_COLOR[st] || 'bg-white text-slate-700 border-slate-300')}`}>
              {st} ({n})
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr><th className="p-3">Order ID</th><th className="p-3">Date</th><th className="p-3">SKU</th><th className="p-3">Customer</th><th className="p-3">Country</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Profit ₹</th><th className="p-3">Status</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {shownOrders.map(o => (
              <tr key={o.id} className="border-t">
                <td className="p-3 font-medium">{o.amazon_order_id}</td>
                <td className="p-3">{o.order_date}</td>
                <td className="p-3">{o.amazon_sku}</td>
                <td className="p-3">{o.customer_name || '-'}</td>
                <td className="p-3">{COUNTRIES[o.country as CountryCode]?.name}</td>
                <td className="p-3 text-right">{o.qty}</td>
                <td className={`p-3 text-right font-bold ${(o.cost_snapshot?.np || 0) < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{(o.cost_snapshot?.np || 0) < 0 ? '-' : ''}₹{Math.abs(Math.round(o.cost_snapshot?.np || 0)).toLocaleString('en-IN')}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <select className="border rounded p-1" value={pendingStatus[o.id] ?? o.order_status} onChange={e => setPendingStatus(prev => ({ ...prev, [o.id]: e.target.value }))}>
                      {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                    </select>
                    {pendingStatus[o.id] && pendingStatus[o.id] !== o.order_status && (
                      <>
                        <button type="button" onClick={() => changeStatus(o.id, pendingStatus[o.id])} className="bg-emerald-600 text-white px-3 py-1 rounded text-xs font-semibold">Confirm</button>
                        <button type="button" onClick={() => setPendingStatus(prev => { const n = { ...prev }; delete n[o.id]; return n; })} className="border px-2 py-1 rounded text-xs">Cancel</button>
                      </>
                    )}
                  </div>
                </td>
                <td className="p-3"><Actions><EditBtn onClick={() => startEditOrder(o)} /><DeleteBtn onClick={() => deleteOrder(o)} /></Actions></td>
              </tr>
            ))}
            {shownOrders.length === 0 && <tr><td colSpan={10} className="p-6 text-center text-slate-500">Aa status ma koi order nathi.</td></tr>}
          </tbody>
        </table>
      </div>

      {delOrders.filter(x => inRange(x.order_date)).length > 0 && (
        <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
          <div className="p-3 font-bold border-b text-slate-700">Deleted Orders (pacha laavi shakay)</div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100"><tr><th className="p-3">Order ID</th><th className="p-3">SKU</th><th className="p-3 text-right">Qty</th><th className="p-3">Deleted On</th><th className="p-3"></th></tr></thead>
            <tbody>
              {delOrders.filter(x => inRange(x.order_date)).map(x => (
                <tr key={x.id} className="border-t text-slate-500">
                  <td className="p-3 font-medium line-through">{x.amazon_order_id}</td><td className="p-3">{x.products?.sku || x.amazon_sku}</td><td className="p-3 text-right">{x.qty}</td>
                  <td className="p-3">{new Date(x.deleted_at).toLocaleDateString('en-IN')}</td>
                  <td className="p-3"><RestoreBtn onClick={() => restoreItem(x)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
