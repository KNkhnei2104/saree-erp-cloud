'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { usePeriod } from '@/lib/period';
import { downloadWorkbook } from '@/lib/excel';

export default function FinancePage() {
  const supabase = createClient();
  const { inRange, label } = usePeriod();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState('Digital printing');
  const [amt, setAmt] = useState(0);

  async function load() {
    const { data } = await supabase.from('expenses').select('*').order('entry_date', { ascending: false });
    setExpenses(data || []);
  }
  useEffect(() => { load(); }, []);

  function exportExpenses() {
    const rows = expenses.filter(x => inRange(x.entry_date));
    downloadWorkbook(`expenses.xlsx`, [{ name: 'Expenses', rows: [
      [`Expenses: ${label}`], [], ['Date', 'Category', 'Description', 'Amount Rs', 'Payment'],
      ...rows.map(x => [x.entry_date, x.category, x.description, Number(x.amount_inr), x.payment_status]),
      [], ['TOTAL', '', '', rows.reduce((s, x) => s + Number(x.amount_inr), 0)],
    ] }]);
  }

  async function addExp(e: React.FormEvent) {
    e.preventDefault();
    const ctx = await ensureCompanyAndProfile();
    await supabase.from('expenses').insert({
      company_id: ctx?.profile.company_id, entry_date: new Date().toISOString().slice(0, 10),
      category: cat, description: desc, amount_inr: amt, payment_status: 'Paid', created_by: ctx?.user.id
    });
    setDesc(''); setAmt(0); load();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold">Expenses, Ledger, Settlements & Advertising</h1>
        <button type="button" onClick={() => exportExpenses()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold print:hidden">Download Excel</button>
      </div>
      <form onSubmit={addExp} className="bg-white p-4 rounded-xl border flex flex-wrap gap-3">
        <select className="border rounded p-2" value={cat} onChange={e => setCat(e.target.value)}>
          {['Initial investment', 'Fabric purchase', 'Digital printing', 'Packaging', 'Shipping', 'Advertising', 'Amazon fees', 'Other'].map(c => <option key={c}>{c}</option>)}
        </select>
        <input placeholder="Description" className="border rounded p-2 flex-1" value={desc} onChange={e => setDesc(e.target.value)} required />
        <input type="number" placeholder="Amount ₹" className="border rounded p-2 w-36" value={amt || ''} onChange={e => setAmt(+e.target.value)} required />
        <button type="submit" className="bg-amber-500 px-4 py-2 rounded font-semibold">Save Entry</button>
      </form>
      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-100"><tr><th className="p-3">Date</th><th className="p-3">Category</th><th className="p-3">Description</th><th className="p-3 text-right">Amount ₹</th></tr></thead>
          <tbody>{expenses.filter(x => inRange(x.entry_date)).map(x => <tr key={x.id} className="border-t"><td className="p-3">{x.entry_date}</td><td className="p-3">{x.category}</td><td className="p-3">{x.description}</td><td className="p-3 text-right font-semibold">₹{x.amount_inr}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
