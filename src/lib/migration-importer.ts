import { createClient } from '@/lib/supabase/client';
import { calcCountryEconomics, CountryCode } from './calculations';

export async function migrateLegacySareeLedgerJson(fileText: string, companyId: string) {
  const legacy = JSON.parse(fileText);
  if (!Array.isArray(legacy.p) || !Array.isArray(legacy.o)) {
    throw new Error('Invalid Saree Ledger JSON backup file.');
  }
  const supabase = createClient();
  const idMap = new Map<string, string>();

  if (legacy.co || legacy.rates || legacy.cfg) {
    await supabase.from('companies').update({
      name: legacy.co?.n || 'Vishwas Prints',
      address: legacy.co?.ad || '',
      mobile: legacy.co?.ph || '',
      email: legacy.co?.em || '',
      gst_number: legacy.co?.gst || '',
      target_margin: legacy.tm ?? 25,
      low_stock_threshold: legacy.low ?? 5,
      rates: legacy.rates,
      country_cfg: legacy.cfg,
      opening_balances: legacy.ob || {},
    }).eq('id', companyId);
  }

  for (const p of legacy.p) {
    const stockIn = (legacy.sl || []).filter((x: any) => x.p === p.id && x.t === 'in').reduce((s: number, x: any) => s + (Number(x.q) || 0), 0);
    const stockDmg = (legacy.sl || []).filter((x: any) => x.p === p.id && x.t === 'dmg').reduce((s: number, x: any) => s + (Number(x.q) || 0), 0);
    const soldQty = (legacy.o || []).filter((o: any) => o.p === p.id && (o.s === 'Shipped' || o.s === 'Delivered')).reduce((s: number, o: any) => s + (Number(o.q) || 1), 0);
    const pendingQty = (legacy.o || []).filter((o: any) => o.p === p.id && o.s === 'Pending').reduce((s: number, o: any) => s + (Number(o.q) || 1), 0);
    const sku = p.sku || `SKU-${p.id.toUpperCase()}`;

    const { data: inserted } = await supabase.from('products').upsert({
      company_id: companyId, legacy_id: p.id, name: p.n, sku, design_number: sku,
      qr_code: `SAREE:${sku}`, barcode: sku.replace(/[^A-Z0-9]/gi, '').toUpperCase(),
      fabric_name: p.fb || 'Silk / Crepe', fabric_rate_per_m: p.fab || 0, fabric_meters: p.m || 6.3,
      print_rate_per_m: p.pr || 0, blouse_cost: p.bl || 0, stitching_cost: p.st || 0,
      packaging_cost: p.pk || 0, labour_cost: p.lb || 0, other_cost: p.ot || 0,
      ad_budget_override: p.ad || 0, target_margin: p.tm || legacy.tm || 25,
      launch_qty: p.q || 50, prices: p.px || {},
      ready_qty: Math.max(0, stockIn - stockDmg - soldQty - pendingQty),
      reserved_qty: pendingQty, dispatched_qty: soldQty, damaged_qty: stockDmg,
    }, { onConflict: 'sku' }).select('id').single();

    if (inserted) idMap.set(p.id, inserted.id);
  }

  for (const o of legacy.o) {
    const newProdId = idMap.get(o.p);
    if (!newProdId) continue;
    await supabase.from('orders').upsert({
      company_id: companyId, amazon_order_id: o.id, order_date: o.d, product_id: newProdId,
      amazon_sku: o.id, country: o.k as CountryCode, qty: o.q || 1,
      selling_price_local: o.pl || 0, taxes_local: o.tx || 0, received_local: o.rc || 0,
      order_status: o.s || 'Pending', stock_reserved: o.s === 'Pending', payment_status: o.pd || 'No',
      cost_snapshot: o.c || calcCountryEconomics({}, o.k, o.pl, legacy.rates, legacy.cfg),
    }, { onConflict: 'company_id,amazon_order_id,product_id' });
  }

  return { migratedProducts: idMap.size, migratedOrders: legacy.o.length };
}
