'use client';
import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function ReportsPage() {
  const supabase = createClient();
  const [jobs, setJobs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: j }, { data: o }] = await Promise.all([
        supabase.from('printing_jobs').select('*'),
        supabase.from('orders').select('*'),
      ]);
      setJobs(j || []); setOrders(o || []);
    })();
  }, []);

  function downloadCsv() {
    const rows = [
      ['Challan', 'Vendor', 'Design', 'Issued', 'Received', 'Rejected', 'Pending'],
      ...jobs.map(j => [j.challan_number, j.vendor_name, j.design_number, j.qty_issued, j.qty_received, j.qty_rejected, j.qty_pending])
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'saree-erp-report.csv';
    a.click();
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">ERP Reports & CSV / PDF Export</h1>
        <div className="flex gap-2">
          <button onClick={downloadCsv} className="bg-amber-500 px-4 py-2 rounded-lg font-semibold text-sm">Export Excel (CSV)</button>
          <button onClick={() => window.print()} className="bg-slate-800 text-white px-4 py-2 rounded-lg font-semibold text-sm">Print / Save PDF</button>
        </div>
      </div>
      <div className="bg-white p-4 rounded-xl border">
        <h2 className="font-bold mb-2">Vendor-Wise Printing & Pending Summary ({jobs.length} Challans)</h2>
        <p className="text-sm text-slate-600">Total Amazon Orders Recorded: <b>{orders.length}</b></p>
      </div>
    </div>
  );
}
