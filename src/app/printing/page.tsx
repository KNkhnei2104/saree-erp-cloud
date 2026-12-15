'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';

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
  });
  const [returnInput, setReturnInput] = useState<Record<string, { good: number; rej: number }>>({});

  async function loadData() {
    const [{ data: g }, { data: p }, { data: j }] = await Promise.all([
      supabase.from('grey_purchases').select('*').order('created_at', { ascending: false }),
      supabase.from('products').select('*').order('name'),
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
    alert(`Challan ${form.challan_number} issued!`);
    loadData();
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
      <h1 className="text-2xl font-bold">Digital Printing Job Work Management</h1>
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
        <div><label className="text-xs font-semibold">Expected Return</label><input type="date" className="w-full border rounded p-2" value={form.expected_delivery_date} onChange={e => setForm({ ...form, expected_delivery_date: e.target.value })} /></div>
        <div className="md:col-span-2 flex items-end"><button type="submit" className="bg-amber-500 font-semibold px-6 py-2 rounded-lg">Issue Printing Challan</button></div>
      </form>

      <div className="bg-white rounded-xl border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100">
            <tr><th className="p-3">Challan</th><th className="p-3">Vendor</th><th className="p-3">Design</th><th className="p-3 text-right">Issued</th><th className="p-3 text-right">Rec</th><th className="p-3 text-right">Rej</th><th className="p-3 text-right">Pending</th><th className="p-3">Receive Return</th></tr>
          </thead>
          <tbody>
            {jobs.map(j => (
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
