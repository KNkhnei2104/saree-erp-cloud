'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureCompanyAndProfile } from '@/lib/bootstrap';
import { migrateLegacySareeLedgerJson } from '@/lib/migration-importer';

export default function SettingsPage() {
  const supabase = createClient();
  const [company, setCompany] = useState<any>(null);

  useEffect(() => {
    ensureCompanyAndProfile().then(ctx => setCompany(ctx?.company));
  }, []);

  async function saveCompany(e: React.FormEvent) {
    e.preventDefault();
    await supabase.from('companies').update({
      name: company.name, shop_name: company.shop_name, brand_name: company.brand_name,
      address: company.address, mobile: company.mobile, email: company.email, gst_number: company.gst_number
    }).eq('id', company.id);
    alert('Company & Brand settings saved to cloud!');
  }

  async function handleJsonMigrate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    const text = await file.text();
    const res = await migrateLegacySareeLedgerJson(text, company.id);
    alert(`Migration Complete! Imported ${res.migratedProducts} products and ${res.migratedOrders} orders.`);
  }

  if (!company) return <div className="p-6">Loading...</div>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Company Branding, Roles & Legacy Migration</h1>
      <form onSubmit={saveCompany} className="bg-white p-5 rounded-xl border shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
        <div><label className="text-xs font-semibold">Company Name</label><input className="w-full border rounded p-2" value={company.name || ''} onChange={e => setCompany({ ...company, name: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Shop Name</label><input className="w-full border rounded p-2" value={company.shop_name || ''} onChange={e => setCompany({ ...company, shop_name: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Brand Name</label><input className="w-full border rounded p-2" value={company.brand_name || ''} onChange={e => setCompany({ ...company, brand_name: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Mobile</label><input className="w-full border rounded p-2" value={company.mobile || ''} onChange={e => setCompany({ ...company, mobile: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">Email</label><input className="w-full border rounded p-2" value={company.email || ''} onChange={e => setCompany({ ...company, email: e.target.value })} /></div>
        <div><label className="text-xs font-semibold">GST Number</label><input className="w-full border rounded p-2" value={company.gst_number || ''} onChange={e => setCompany({ ...company, gst_number: e.target.value })} /></div>
        <div className="md:col-span-3"><label className="text-xs font-semibold">Address</label><input className="w-full border rounded p-2" value={company.address || ''} onChange={e => setCompany({ ...company, address: e.target.value })} /></div>
        <button type="submit" className="bg-amber-500 font-semibold py-2 px-4 rounded-lg w-fit">Save Branding</button>
      </form>

      <div className="bg-white p-5 rounded-xl border shadow-sm space-y-2">
        <h2 className="font-bold">Import Old Saree Ledger JSON Backup</h2>
        <p className="text-xs text-slate-600">Upload your existing <code>saree-ledger-backup.json</code> file to migrate all products, stock, orders, and exchange rates into PostgreSQL.</p>
        <input type="file" accept=".json" onChange={handleJsonMigrate} className="border rounded p-2 text-sm" />
      </div>
    </div>
  );
}
