'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { COUNTRIES, CountryCode, calcManufacturingCost, calcCountryEconomics } from '@/lib/calculations';

export default function ProductsPage() {
  const supabase = createClient();
  const [company, setCompany] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [form, setForm] = useState<any>({
    name: '', sku: '', design_number: '', fabric_name: 'Organza Crepe Silk',
    colour: 'Peach Floral', digital_print_design: 'Floral Blossom',
    fabric_rate_per_m: 120, fabric_meters: 6.3, print_rate_per_m: 45,
    blouse_cost: 80, stitching_cost: 60, packaging_cost: 45, labour_cost: 50, other_cost: 20,
    ad_budget_override: 0, target_margin: 25, launch_qty: 50,
    prices: { US: 49.99, UK: 39.99, AE: 179, CA: 64.99, AU: 74.99 }
  });

  async function load() {
    const ctx = await ensureCompanyAndProfile();
    setCompany(ctx?.company);
    const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false });
    setProducts(data || []);
  }

  useEffect(() => { load(); }, []);

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('products').upsert({
      company_id: company.id,
      ...form,
      qr_code: `SAREE:${form.sku}`,
      barcode: form.sku.replace(/[^A-Z0-9]/gi, '').toUpperCase(),
    }, { onConflict: 'sku' });
    if (error) return alert(error.message);
    alert('Saree Design & Costing Saved!');
    load();
  }

  const mfg = calcManufacturingCost(form);

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Saree Designs & Global Costing Calculator</h1>
      <form onSubmit={saveProduct} className="bg-white p-5 rounded-xl border shadow-sm space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div><label className="text-xs font-semibold">Saree Name</label><input className="w-full border rounded p-2" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="text-xs font-semibold">SKU</label><input className="w-full border rounded p-2" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} required /></div>
          <div><label className="text-xs font-semibold">Design Number</label><input className="w-full border rounded p-2" value={form.design_number} onChange={e => setForm({ ...form, design_number: e.target.value })} required /></div>
          <div><label className="text-xs font-semibold">Fabric & Colour</label><input className="w-full border rounded p-2" value={form.colour} onChange={e => setForm({ ...form, colour: e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Fabric ₹/m</label><input type="number" className="w-full border rounded p-2" value={form.fabric_rate_per_m} onChange={e => setForm({ ...form, fabric_rate_per_m: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Meters</label><input type="number" step="any" className="w-full border rounded p-2" value={form.fabric_meters} onChange={e => setForm({ ...form, fabric_meters: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Digital Print ₹/m</label><input type="number" className="w-full border rounded p-2" value={form.print_rate_per_m} onChange={e => setForm({ ...form, print_rate_per_m: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Blouse ₹</label><input type="number" className="w-full border rounded p-2" value={form.blouse_cost} onChange={e => setForm({ ...form, blouse_cost: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Stitching ₹</label><input type="number" className="w-full border rounded p-2" value={form.stitching_cost} onChange={e => setForm({ ...form, stitching_cost: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Packaging ₹</label><input type="number" className="w-full border rounded p-2" value={form.packaging_cost} onChange={e => setForm({ ...form, packaging_cost: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Labour ₹</label><input type="number" className="w-full border rounded p-2" value={form.labour_cost} onChange={e => setForm({ ...form, labour_cost: +e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Other Cost ₹</label><input type="number" className="w-full border rounded p-2" value={form.other_cost} onChange={e => setForm({ ...form, other_cost: +e.target.value })} /></div>
        </div>

        <div className="grid grid-cols-5 gap-3 pt-2 border-t">
          {(Object.keys(COUNTRIES) as CountryCode[]).map(k => (
            <div key={k}>
              <label className="text-xs font-semibold">{COUNTRIES[k].name} Price ({COUNTRIES[k].currency})</label>
              <input type="number" step="any" className="w-full border rounded p-2" value={form.prices[k] || 0}
                onChange={e => setForm({ ...form, prices: { ...form.prices, [k]: +e.target.value } })} />
            </div>
          ))}
        </div>

        {company && (
          <div className="bg-slate-50 p-3 rounded-lg text-sm">
            <div className="mb-2">Total Manufacturing Cost: <b>₹{mfg.toFixed(2)}</b> / saree</div>
            <div className="grid grid-cols-5 gap-2 text-xs">
              {(Object.keys(COUNTRIES) as CountryCode[]).map(k => {
                const eco = calcCountryEconomics(form, k, form.prices[k] || 0, company.rates, company.country_cfg, form.target_margin);
                return (
                  <div key={k} className="bg-white p-2 rounded border">
                    <div className="font-bold">{COUNTRIES[k].name}</div>
                    <div className={eco.np >= 0 ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>Profit: ₹{Math.round(eco.np)} ({eco.mg.toFixed(1)}%)</div>
                    <div>Break-even: {COUNTRIES[k].symbol}{eco.be.toFixed(2)}</div>
                    <div>Suggested: {COUNTRIES[k].symbol}{eco.rec.toFixed(2)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button type="submit" className="bg-amber-500 font-semibold px-6 py-2 rounded-lg">Save Saree Design</button>
      </form>

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr><th className="p-3">Design / SKU</th><th className="p-3">Name</th><th className="p-3 text-right">Mfg ₹</th><th className="p-3 text-right">Ready</th><th className="p-3 text-right">Reserved</th><th className="p-3 text-right">Dispatched</th></tr>
          </thead>
          <tbody>
            {products.map(p => (
              <tr key={p.id} className="border-t">
                <td className="p-3 font-bold">{p.design_number}<div className="text-xs font-normal text-slate-500">{p.sku}</div></td>
                <td className="p-3">{p.name}</td>
                <td className="p-3 text-right">₹{calcManufacturingCost(p).toFixed(0)}</td>
                <td className="p-3 text-right font-bold text-emerald-700">{p.ready_qty}</td>
                <td className="p-3 text-right text-amber-600">{p.reserved_qty}</td>
                <td className="p-3 text-right">{p.dispatched_qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
