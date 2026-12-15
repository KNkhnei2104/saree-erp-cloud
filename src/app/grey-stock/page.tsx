'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';

export default function GreyStockPage() {
  const supabase = createClient();
  const [lots, setLots] = useState<any[]>([]);
  const [form, setForm] = useState({
    purchase_date: new Date().toISOString().slice(0, 10),
    supplier_name: '',
    invoice_number: '',
    fabric_name: 'Pure Organza Crepe Silk',
    fabric_type: 'Grey Unbleached',
    category: 'Digital Print Saree',
    total_qty: 100,
    rate_per_saree: 450,
    fabric_meters: 630,
    notes: '',
  });

  async function loadLots() {
    const { data } = await supabase.from('grey_purchases').select('*').order('created_at', { ascending: false });
    setLots(data || []);
  }

  useEffect(() => { loadLots(); }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const ctx = await ensureCompanyAndProfile();
    const seq = String(lots.length + 1).padStart(4, '0');
    const stockCode = `GRY-${seq}`;
    const lotNumber = `LOT-${form.purchase_date.replace(/-/g, '')}-${seq}`;
    const totalAmount = Number(form.total_qty) * Number(form.rate_per_saree);

    const { error } = await supabase.from('grey_purchases').insert({
      company_id: ctx?.profile.company_id,
      lot_number: lotNumber,
      stock_code: stockCode,
      qr_code: `SAREE:${stockCode}`,
      purchase_date: form.purchase_date,
      supplier_name: form.supplier_name,
      invoice_number: form.invoice_number,
      fabric_name: form.fabric_name,
      fabric_type: form.fabric_type,
      category: form.category,
      total_qty: Number(form.total_qty),
      available_grey_qty: Number(form.total_qty),
      rate_per_saree: Number(form.rate_per_saree),
      total_amount: totalAmount,
      fabric_meters: Number(form.fabric_meters),
      notes: form.notes,
      created_by: ctx?.user.id,
    });

    if (error) return alert(error.message);
    alert(`Saved! Generated Lot: ${lotNumber}, Stock Code: ${stockCode}`);
    loadLots();
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Grey Saree Bulk Purchase & Lot Generator</h1>
      <form onSubmit={handleSave} className="bg-white p-5 rounded-xl border shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
        <div><label className="text-xs font-semibold">Purchase Date</label><input type="date" className="w-full border rounded p-2" value={form.purchase_date} onChange={e => setForm({ ...form, purchase_date: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Supplier Name</label><input className="w-full border rounded p-2" placeholder="Surat Silk Mills" value={form.supplier_name} onChange={e => setForm({ ...form, supplier_name: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Purchase Invoice No</label><input className="w-full border rounded p-2" placeholder="INV-2026-88" value={form.invoice_number} onChange={e => setForm({ ...form, invoice_number: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Fabric Name</label><input className="w-full border rounded p-2" value={form.fabric_name} onChange={e => setForm({ ...form, fabric_name: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Fabric Type</label><input className="w-full border rounded p-2" value={form.fabric_type} onChange={e => setForm({ ...form, fabric_type: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Total Quantity (Sarees)</label><input type="number" min={1} className="w-full border rounded p-2" value={form.total_qty} onChange={e => setForm({ ...form, total_qty: Number(e.target.value) })} required /></div>
        <div><label className="text-xs font-semibold">Rate per Saree (₹)</label><input type="number" step="any" className="w-full border rounded p-2" value={form.rate_per_saree} onChange={e => setForm({ ...form, rate_per_saree: Number(e.target.value) })} required /></div>
        <div><label className="text-xs font-semibold">Total Fabric Meters</label><input type="number" step="any" className="w-full border rounded p-2" value={form.fabric_meters} onChange={e => setForm({ ...form, fabric_meters: Number(e.target.value) })} required /></div>
        <div className="md:col-span-3"><label className="text-xs font-semibold">Notes</label><input className="w-full border rounded p-2" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
        <div className="flex items-end"><button type="submit" className="w-full bg-amber-500 font-semibold py-2 rounded-lg">Add Grey Stock Lot</button></div>
      </form>

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Lot / Stock Code</th><th className="p-3">Supplier & Invoice</th><th className="p-3">Fabric</th>
              <th className="p-3 text-right">Purchased</th><th className="p-3 text-right">Grey Available</th><th className="p-3 text-right">Issued Print</th><th className="p-3 text-right">Total ₹</th>
            </tr>
          </thead>
          <tbody>
            {lots.map(l => (
              <tr key={l.id} className="border-t">
                <td className="p-3 font-bold">{l.stock_code}<div className="text-xs font-normal text-slate-500">{l.lot_number}</div></td>
                <td className="p-3">{l.supplier_name}<div className="text-xs text-slate-500">{l.invoice_number} · {l.purchase_date}</div></td>
                <td className="p-3">{l.fabric_name} ({l.fabric_meters}m)</td>
                <td className="p-3 text-right font-semibold">{l.total_qty}</td>
                <td className="p-3 text-right font-bold text-emerald-700">{l.available_grey_qty}</td>
                <td className="p-3 text-right text-amber-600 font-semibold">{l.issued_printing_qty}</td>
                <td className="p-3 text-right">₹{Number(l.total_amount).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
