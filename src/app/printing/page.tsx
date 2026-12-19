'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { confirmBox } from '@/lib/dialogs';
import { usePeriod } from '@/lib/period';
import { downloadWorkbook } from '@/lib/excel';
import { EditBtn, DeleteBtn, PrintLink, RestoreBtn, Actions } from '@/lib/rowButtons';
import { COUNTRIES, CountryCode } from '@/lib/calculations';

export default function PrintingJobWorkPage() {
  const supabase = createClient();
  const [greyLots, setGreyLots] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [form, setForm] = useState({
    challan_number: `CHL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    issue_date: new Date().toISOString().slice(0, 10),
    vendor_name: 'Digital Printing Vendor A',
    grey_purchase_id: '', product_id: '', design_number: '', fabric_type: '',
    print_design: '', colour: '', qty_issued: 20, printing_charge_per_saree: 180,
    expected_delivery_date: '', linked_amazon_order_id: '', notes: '',
    order_country: 'US', customer_name: '', order_price_local: '', order_qty: '',
  });
  const { inRange, label } = usePeriod();
  const [editJob, setEditJob] = useState<any>(null);
  const [returnInput, setReturnInput] = useState<Record<string, { good: number; rej: number }>>({});

  async function loadData() {
    const [{ data: g }, { data: p }, { data: j }] = await Promise.all([
      supabase.from('grey_purchases').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('products').select('*').is('deleted_at', null).order('name'),
      supabase.from('printing_jobs').select('*, grey_purchases(stock_code), products(name, sku)').order('created_at', { ascending: false }),
    ]);
    setGreyLots(g || []); setProducts(p || []); setJobs(j || []);
  }

  useEffect(() => { loadData(); }, []);

  async function handleIssueJob(e: React.FormEvent) {
    e.preventDefault();
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('issue_printing_job', {
      p_company_id: ctx?.profile.company_id, p_challan_number: form.challan_number,
      p_issue_date: form.issue_date, p_vendor_name: form.vendor_name,
      p_grey_purchase_id: form.grey_purchase_id, p_product_id: form.product_id,
      p_design_number: form.design_number, p_fabric_type: form.fabric_type,
      p_print_design: form.print_design, p_colour: form.colour,
      p_qty_issued: Number(form.qty_issued), p_charge_per_saree: Number(form.printing_charge_per_saree),
      p_expected_date: form.expected_delivery_date || null,
      p_linked_order_id: form.linked_amazon_order_id || null,
      p_notes: form.notes, p_user_id: ctx?.user.id,
    });
    if (error) return alert(error.message);
    if (form.linked_amazon_order_id) {
      const { error: e2 } = await supabase.from('printing_jobs').update({
        order_country: form.order_country,
        customer_name: form.customer_name || null,
        order_price_local: form.order_price_local === '' ? null : Number(form.order_price_local),
        order_qty: form.order_qty === '' ? null : Number(form.order_qty),
      }).eq('challan_number', form.challan_number);
      if (e2) return alert('Challan issued, pan order detail save na thai: ' + e2.message);
    }
    alert(`Challan ${form.challan_number} issued!`);
    loadData();
  }

  function exportJobs() {
    const rows = jobs.filter(j => !j.deleted_at && (inRange(j.issue_date) || j.qty_pending > 0));
    downloadWorkbook(`printing-challans.xlsx`, [{ name: 'Printing Challans', rows: [
      [`Digital printing job work: ${label}`], [],
      ['Challan', 'Date', 'Vendor', 'Design No', 'SKU', 'Qty Issued', 'Received (good)', 'Rejected', 'Pending', 'Charge / saree Rs', 'Total charge Rs', 'Amazon Order ID', 'Status'],
      ...rows.map(j => [j.challan_number, j.issue_date, j.vendor_name, j.design_number, j.products?.sku, j.qty_issued, j.qty_received, j.qty_rejected, j.qty_pending, Number(j.printing_charge_per_saree), Number(j.total_printing_charge), j.linked_amazon_order_id, j.status]),
      [], ['TOTAL', '', '', '', '', rows.reduce((s, j) => s + j.qty_issued, 0), rows.reduce((s, j) => s + j.qty_received, 0), rows.reduce((s, j) => s + j.qty_rejected, 0), rows.reduce((s, j) => s + j.qty_pending, 0), '', rows.reduce((s, j) => s + Number(j.total_printing_charge), 0)],
    ] }]);
  }

  async function deleteJob(j: any) {
    if (!(await confirmBox(`Challan ${j.challan_number} delete karvo?\n\nStock ni ginti aapo-aap sudhri jase. Tame pachho laavi shako chho (Restore).`))) return;
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('delete_printing_job', { p_job_id: j.id, p_user_id: ctx?.user.id });
    if (error) return alert(error.message);
    alert('Challan delete thai gayo. Niche "Deleted Challans" ma thi pacho laavi shakay.');
    loadData();
  }

  async function restoreJob(j: any) {
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('restore_printing_job', { p_job_id: j.id, p_user_id: ctx?.user.id });
    if (error) return alert(error.message);
    alert(`Challan ${j.challan_number} pacho aavi gayo!`);
    loadData();
  }

  function startEditJob(j: any) {
    setEditJob({
      id: j.id, challan_number: j.challan_number, old_qty: j.qty_issued, min_qty: j.qty_received + j.qty_rejected,
      qty_issued: j.qty_issued, vendor_name: j.vendor_name || '', printing_charge_per_saree: Number(j.printing_charge_per_saree || 0),
      expected_delivery_date: j.expected_delivery_date || '', notes: j.notes || '',
      linked_amazon_order_id: j.linked_amazon_order_id || '', order_country: j.order_country || 'US',
      customer_name: j.customer_name || '', order_price_local: j.order_price_local ?? '', order_qty: j.order_qty ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveEditJob(e: React.FormEvent) {
    e.preventDefault();
    const ctx = await ensureCompanyAndProfile();
    if (Number(editJob.qty_issued) !== editJob.old_qty) {
      const { error: qe } = await supabase.rpc('update_printing_job_qty', {
        p_job_id: editJob.id, p_new_qty: Number(editJob.qty_issued), p_user_id: ctx?.user.id,
      });
      if (qe) return alert(qe.message);
    }
    const { error } = await supabase.from('printing_jobs').update({
      vendor_name: editJob.vendor_name,
      printing_charge_per_saree: Number(editJob.printing_charge_per_saree),
      expected_delivery_date: editJob.expected_delivery_date || null,
      notes: editJob.notes,
      linked_amazon_order_id: editJob.linked_amazon_order_id || null,
      order_country: editJob.order_country,
      customer_name: editJob.customer_name || null,
      order_price_local: editJob.order_price_local === '' ? null : Number(editJob.order_price_local),
      order_qty: editJob.order_qty === '' ? null : Number(editJob.order_qty),
    }).eq('id', editJob.id);
    if (error) return alert(error.message);
    alert('Challan update thai gayo!');
    setEditJob(null); loadData();
  }

  async function handleReceiveReturn(jobId: string) {
    const entry = returnInput[jobId] || { good: 0, rej: 0 };
    const ctx = await ensureCompanyAndProfile();
    const { error } = await supabase.rpc('receive_printing_job', {
      p_job_id: jobId, p_good_qty: Number(entry.good), p_rejected_qty: Number(entry.rej),
      p_return_date: new Date().toISOString().slice(0, 10), p_user_id: ctx?.user.id,
    });
    if (error) return alert(error.message);
    alert('Return recorded & Ready Stock updated!');
    loadData();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Digital Printing Job Work Management</h1>
        <button type="button" onClick={() => exportJobs()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold print:hidden">Download Excel</button>
      </div>
      <form onSubmit={handleIssueJob} className="bg-white p-5 rounded-xl border shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
        <div><label className="text-xs font-semibold">Challan Number</label><input className="w-full border rounded p-2" value={form.challan_number} onChange={e => setForm({ ...form, challan_number: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Printing Vendor</label><input className="w-full border rounded p-2" value={form.vendor_name} onChange={e => setForm({ ...form, vendor_name: e.target.value })} required /></div>
        <div>
          <label className="text-xs font-semibold">Grey Stock Lot</label>
          <select className="w-full border rounded p-2" value={form.grey_purchase_id} onChange={e => {
            const lot = greyLots.find(x => x.id === e.target.value);
            setForm({ ...form, grey_purchase_id: e.target.value, fabric_type: lot?.fabric_type || '' });
          }} required>
            <option value="">Select Grey Lot</option>
            {greyLots.map(g => <option key={g.id} value={g.id}>{g.stock_code} (Avail: {g.available_grey_qty})</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold">Target Saree Design</label>
          <select className="w-full border rounded p-2" value={form.product_id} onChange={e => {
            const prod = products.find(x => x.id === e.target.value);
            setForm({ ...form, product_id: e.target.value, design_number: prod?.design_number || '', print_design: prod?.digital_print_design || '' });
          }} required>
            <option value="">Select Target Saree</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.design_number})</option>)}
          </select>
        </div>
        <div><label className="text-xs font-semibold">Design No</label><input className="w-full border rounded p-2" value={form.design_number} onChange={e => setForm({ ...form, design_number: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Print Design</label><input className="w-full border rounded p-2" value={form.print_design} onChange={e => setForm({ ...form, print_design: e.target.value })} required /></div>
        <div><label className="text-xs font-semibold">Qty Issued</label><input type="number" min={1} className="w-full border rounded p-2" value={form.qty_issued} onChange={e => setForm({ ...form, qty_issued: Number(e.target.value) })} required /></div>
        <div><label className="text-xs font-semibold">Printing Charge ₹/pc</label><input type="number" className="w-full border rounded p-2" value={form.printing_charge_per_saree} onChange={e => setForm({ ...form, printing_charge_per_saree: Number(e.target.value) })} /></div>
        <div><label className="text-xs font-semibold">Linked Amazon Order ID</label><input className="w-full border rounded p-2" value={form.linked_amazon_order_id} onChange={e => setForm({ ...form, linked_amazon_order_id: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Order Country</label><select className="w-full border rounded p-2" value={form.order_country} onChange={e => setForm({ ...form, order_country: e.target.value })}>{['US','UK','AE','CA','AU'].map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className="text-xs font-semibold">Customer Name</label><input className="w-full border rounded p-2" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Selling Price ({(COUNTRIES[form.order_country as CountryCode] || COUNTRIES.US).symbol.trim()} {(COUNTRIES[form.order_country as CountryCode] || COUNTRIES.US).currency})</label><input type="number" step="any" className="w-full border rounded p-2" value={form.order_price_local} onChange={e => setForm({ ...form, order_price_local: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Order Qty</label><input type="number" min={1} className="w-full border rounded p-2" value={form.order_qty} onChange={e => setForm({ ...form, order_qty: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Expected Return</label><input type="date" className="w-full border rounded p-2" value={form.expected_delivery_date} onChange={e => setForm({ ...form, expected_delivery_date: e.target.value })} /></div>
        <div className="md:col-span-2 flex items-end"><button type="submit" className="bg-amber-500 font-semibold px-6 py-2 rounded-lg">Issue Printing Challan</button></div>
      </form>

      {editJob && (
        <form onSubmit={saveEditJob} className="bg-amber-50 p-5 rounded-xl border border-amber-300 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="col-span-2 md:col-span-4 font-bold">Edit Challan {editJob.challan_number}</div>
          <div><label className="text-xs font-semibold">Qty Issued (min {editJob.min_qty})</label><input type="number" min={Math.max(1, editJob.min_qty)} className="w-full border rounded p-2" value={editJob.qty_issued} onChange={e => setEditJob({ ...editJob, qty_issued: e.target.value })} required /></div>
          <div><label className="text-xs font-semibold">Vendor</label><input className="w-full border rounded p-2" value={editJob.vendor_name} onChange={e => setEditJob({ ...editJob, vendor_name: e.target.value })} required /></div>
          <div><label className="text-xs font-semibold">Printing Charge ₹/pc</label><input type="number" step="any" className="w-full border rounded p-2" value={editJob.printing_charge_per_saree} onChange={e => setEditJob({ ...editJob, printing_charge_per_saree: e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Expected Return</label><input type="date" className="w-full border rounded p-2" value={editJob.expected_delivery_date} onChange={e => setEditJob({ ...editJob, expected_delivery_date: e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Amazon Order ID</label><input className="w-full border rounded p-2" value={editJob.linked_amazon_order_id} onChange={e => setEditJob({ ...editJob, linked_amazon_order_id: e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Order Country</label><select className="w-full border rounded p-2" value={editJob.order_country} onChange={e => setEditJob({ ...editJob, order_country: e.target.value })}>{['US','UK','AE','CA','AU'].map(c => <option key={c} value={c}>{c}</option>)}</select></div>
          <div><label className="text-xs font-semibold">Customer Name</label><input className="w-full border rounded p-2" value={editJob.customer_name} onChange={e => setEditJob({ ...editJob, customer_name: e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Selling Price ({(COUNTRIES[editJob.order_country as CountryCode] || COUNTRIES.US).symbol.trim()} {(COUNTRIES[editJob.order_country as CountryCode] || COUNTRIES.US).currency})</label><input type="number" step="any" className="w-full border rounded p-2" value={editJob.order_price_local} onChange={e => setEditJob({ ...editJob, order_price_local: e.target.value })} /></div>
          <div><label className="text-xs font-semibold">Order Qty</label><input type="number" min={1} className="w-full border rounded p-2" value={editJob.order_qty} onChange={e => setEditJob({ ...editJob, order_qty: e.target.value })} /></div>
          <div className="md:col-span-2"><label className="text-xs font-semibold">Notes</label><input className="w-full border rounded p-2" value={editJob.notes} onChange={e => setEditJob({ ...editJob, notes: e.target.value })} /></div>
          <div className="flex items-end gap-2"><button type="submit" className="bg-amber-500 font-semibold px-5 py-2 rounded-lg">Update Challan</button><button type="button" onClick={() => setEditJob(null)} className="border px-4 py-2 rounded-lg">Cancel</button></div>
        </form>
      )}

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr><th className="p-3">Challan</th><th className="p-3">Vendor</th><th className="p-3">Design</th><th className="p-3 text-right">Issued</th><th className="p-3 text-right">Rec</th><th className="p-3 text-right">Rej</th><th className="p-3 text-right">Pending</th><th className="p-3">Receive Return</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {jobs.filter(j => !j.deleted_at && (inRange(j.issue_date) || j.qty_pending > 0)).map(j => (
              <tr key={j.id} className="border-t">
                <td className="p-3 font-medium">{j.challan_number}</td>
                <td className="p-3">{j.vendor_name}</td>
                <td className="p-3">{j.design_number}</td>
                <td className="p-3 text-right">{j.qty_issued}</td>
                <td className="p-3 text-right text-emerald-700 font-bold">{j.qty_received}</td>
                <td className="p-3 text-right text-rose-600">{j.qty_rejected}</td>
                <td className="p-3 text-right text-amber-700 font-bold">{j.qty_pending}</td>
                <td className="p-3">
                  {j.qty_pending > 0 ? (
                    <div className="flex gap-1">
                      <input type="number" min={0} max={j.qty_pending} placeholder="Good" className="w-16 border rounded p-1" onChange={e => setReturnInput({ ...returnInput, [j.id]: { good: Number(e.target.value), rej: returnInput[j.id]?.rej || 0 } })} />
                      <input type="number" min={0} max={j.qty_pending} placeholder="Rej" className="w-16 border rounded p-1" onChange={e => setReturnInput({ ...returnInput, [j.id]: { good: returnInput[j.id]?.good || 0, rej: Number(e.target.value) } })} />
                      <button onClick={() => handleReceiveReturn(j.id)} className="bg-emerald-600 text-white px-2 py-1 rounded text-xs">Receive</button>
                    </div>
                  ) : 'Completed'}
                </td>
                <td className="p-3"><Actions><EditBtn onClick={() => startEditJob(j)} /><PrintLink href={`/printing/challan?id=${j.id}`} label="Print Challan" /><DeleteBtn onClick={() => deleteJob(j)} /></Actions></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {jobs.some(j => j.deleted_at && inRange(j.issue_date)) && (
        <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
          <div className="p-3 font-bold border-b text-slate-700">Deleted Challans (pacha laavi shakay)</div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100"><tr><th className="p-3">Challan</th><th className="p-3">Vendor</th><th className="p-3">Design</th><th className="p-3 text-right">Issued</th><th className="p-3">Deleted On</th><th className="p-3"></th></tr></thead>
            <tbody>
              {jobs.filter(j => j.deleted_at && inRange(j.issue_date)).map(j => (
                <tr key={j.id} className="border-t text-slate-500">
                  <td className="p-3 font-medium line-through">{j.challan_number}</td><td className="p-3">{j.vendor_name}</td><td className="p-3">{j.design_number}</td>
                  <td className="p-3 text-right">{j.qty_issued}</td><td className="p-3">{new Date(j.deleted_at).toLocaleDateString('en-IN')}</td>
                  <td className="p-3"><RestoreBtn onClick={() => restoreJob(j)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
