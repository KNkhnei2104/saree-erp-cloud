'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { confirmBox } from '@/lib/dialogs';
import { usePeriod } from '@/lib/period';
import { downloadWorkbook } from '@/lib/excel';
import { EditBtn, DeleteBtn, PrintLink, RestoreBtn, Actions } from '@/lib/rowButtons';

export default function GreyStockPage() {
  const supabase = createClient();
  const [lots, setLots] = useState<any[]>([]);
  const { inRange, label } = usePeriod();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [delLots, setDelLots] = useState<any[]>([]);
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
    const { data } = await supabase.from('grey_purchases').select('*').is('deleted_at', null).order('created_at', { ascending: false });
    setLots(data || []);
    const { data: d } = await supabase.from('grey_purchases').select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false });
    setDelLots(d || []);
  }

  useEffect(() => { loadLots(); }, []);

  const emptyForm = {
    purchase_date: new Date().toISOString().slice(0, 10), supplier_name: '', invoice_number: '',
    fabric_name: 'Pure Organza Crepe Silk', fabric_type: 'Grey Unbleached', category: 'Digital Print Saree',
    total_qty: 100, rate_per_saree: 450, fabric_meters: 630, notes: '',
  };
  function exportGrey() {
    const rows = lots.filter(l => inRange(l.purchase_date));
    downloadWorkbook(`grey-purchases.xlsx`, [{ name: 'Grey Purchases', rows: [
      [`Grey purchases: ${label}`], [],
      ['Date', 'Supplier', 'Invoice No', 'Stock Code', 'Lot No', 'Fabric', 'Qty (sarees)', 'Rate / saree Rs', 'Total Rs', 'Meters', 'Issued to printing', 'Available'],
      ...rows.map(l => [l.purchase_date, l.supplier_name, l.invoice_number, l.stock_code, l.lot_number, l.fabric_name, l.total_qty, Number(l.rate_per_saree), Number(l.total_amount), Number(l.fabric_meters), l.issued_printing_qty, l.available_grey_qty]),
      [], ['TOTAL', '', '', '', '', '', rows.reduce((s, l) => s + l.total_qty, 0), '', rows.reduce((s, l) => s + Number(l.total_amount), 0)],
    ] }]);
  }

  function resetForm() { setForm(emptyForm); }
  async function deleteLot(l: any) {
    if (!(await confirmBox(`Grey lot ${l.stock_code} (${l.supplier_name}) delete karvo?\n\nTame pachho laavi shako chho (Restore).`))) return;
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('delete_grey_purchase', { p_id: l.id, p_user_id: ctx?.user.id });
    if (error) return alert(error.message);
    alert('Grey lot delete thai gayo. Niche "Deleted Grey Lots" ma thi pacho laavi shakay.');
    loadLots();
  }

  async function restoreItem(l: any) {
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('restore_grey_purchase', { p_id: l.id, p_user_id: ctx?.user.id });
    if (error) return alert(error.message);
    alert(`Grey lot ${l.stock_code} pacho aavi gayo!`);
    loadLots();
  }

  function startEdit(l: any) {
    setEditingId(l.id);
    setForm({
      purchase_date: l.purchase_date, supplier_name: l.supplier_name || '', invoice_number: l.invoice_number || '',
      fabric_name: l.fabric_name || '', fabric_type: l.fabric_type || '', category: l.category || 'Digital Print Saree',
      total_qty: l.total_qty, rate_per_saree: Number(l.rate_per_saree), fabric_meters: Number(l.fabric_meters), notes: l.notes || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const ctx = await ensureCompanyAndProfile();
    if (!ctx) return;
    if (editingId) {
      const lot = lots.find(x => x.id === editingId);
      const issued = lot?.issued_printing_qty || 0;
      if (Number(form.total_qty) < issued) return alert(`${issued} saree printing ma issue thai gaya chhe, etle Total Quantity ${issued} thi ochhi na thay.`);
      const { error: ue } = await supabase.from('grey_purchases').update({
        purchase_date: form.purchase_date, supplier_name: form.supplier_name, invoice_number: form.invoice_number,
        fabric_name: form.fabric_name, fabric_type: form.fabric_type, category: form.category,
        total_qty: Number(form.total_qty), available_grey_qty: Number(form.total_qty) - issued,
        rate_per_saree: Number(form.rate_per_saree), total_amount: Number(form.total_qty) * Number(form.rate_per_saree),
        fabric_meters: Number(form.fabric_meters), notes: form.notes,
      }).eq('id', editingId);
      if (ue) return alert(ue.message);
      alert('Grey stock lot update thai gayo!');
      setEditingId(null); resetForm(); loadLots();
      return;
    }
    const totalAmount = Number(form.total_qty) * Number(form.rate_per_saree);
    const maxNo = lots.reduce((m, l) => Math.max(m, parseInt(String(l.stock_code || '').replace(/\D/g, ''), 10) || 0), 0);

    let error: any = null, stockCode = '', lotNumber = '';
    for (let attempt = 0; attempt < 20; attempt++) {
      const seq = String(maxNo + 1 + attempt).padStart(4, '0');
      stockCode = `GRY-${seq}`;
      lotNumber = `LOT-${form.purchase_date.replace(/-/g, '')}-${seq}`;
      const res = await supabase.from('grey_purchases').insert({
        company_id: ctx.profile.company_id,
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
        created_by: ctx.user.id,
      });
      error = res.error;
      if (!error || error.code !== '23505') break;
    }

    if (error) return alert(error.message);
    alert(`Saved! Generated Lot: ${lotNumber}, Stock Code: ${stockCode}`);
    loadLots();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Grey Saree Bulk Purchase & Lot Generator</h1>
        <button type="button" onClick={() => exportGrey()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold print:hidden">Download Excel</button>
      </div>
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
        <div className="flex items-end"><button type="submit" className="w-full bg-amber-500 font-semibold py-2 rounded-lg">{editingId ? 'Update Grey Stock Lot' : 'Add Grey Stock Lot'}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); resetForm(); }} className="ml-2 border px-3 rounded-lg">Cancel</button>}</div>
      </form>

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Lot / Stock Code</th><th className="p-3">Supplier & Invoice</th><th className="p-3">Fabric</th>
              <th className="p-3 text-right">Purchased</th><th className="p-3 text-right">Grey Available</th><th className="p-3 text-right">Issued Print</th><th className="p-3 text-right">Total ₹</th><th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {lots.filter(l => inRange(l.purchase_date)).map(l => (
              <tr key={l.id} className="border-t">
                <td className="p-3 font-bold">{l.stock_code}<div className="text-xs font-normal text-slate-500">{l.lot_number}</div></td>
                <td className="p-3">{l.supplier_name}<div className="text-xs text-slate-500">{l.invoice_number} · {l.purchase_date}</div></td>
                <td className="p-3">{l.fabric_name} ({l.fabric_meters}m)</td>
                <td className="p-3 text-right font-semibold">{l.total_qty}</td>
                <td className="p-3 text-right font-bold text-emerald-700">{l.available_grey_qty}</td>
                <td className="p-3 text-right text-amber-600 font-semibold">{l.issued_printing_qty}</td>
                <td className="p-3 text-right">₹{Number(l.total_amount).toLocaleString('en-IN')}</td>
                <td className="p-3"><Actions><EditBtn onClick={() => startEdit(l)} /><DeleteBtn onClick={() => deleteLot(l)} /></Actions></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {delLots.filter(x => inRange(x.purchase_date)).length > 0 && (
        <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
          <div className="p-3 font-bold border-b text-slate-700">Deleted Grey Lots (pacha laavi shakay)</div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100"><tr><th className="p-3">Stock Code</th><th className="p-3">Supplier</th><th className="p-3 text-right">Qty</th><th className="p-3">Deleted On</th><th className="p-3"></th></tr></thead>
            <tbody>
              {delLots.filter(x => inRange(x.purchase_date)).map(x => (
                <tr key={x.id} className="border-t text-slate-500">
                  <td className="p-3 font-medium line-through">{x.stock_code}</td><td className="p-3">{x.supplier_name}</td><td className="p-3 text-right">{x.total_qty}</td>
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
