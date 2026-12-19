import { COUNTRIES, CountryCode } from '@/lib/calculations';
import type { Sheet, Cell } from '@/lib/excel';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// GST portal offline-tool date format: dd-Mon-yy
export const gstDate = (iso?: string | null) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}-${MON[+m - 1]}-${y.slice(2)}`;
};
const sum = (a: any[], f: (x: any) => number) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const isSold = (o: any) => o.order_status === 'Shipped' || o.order_status === 'Delivered';

export type CaData = {
  company: any; from: string; to: string;
  orders: any[]; jobs: any[]; lots: any[]; expenses: any[]; settlements: any[]; ledger: any[]; ads: any[];
};

export function buildCaSheets(d: CaData): Sheet[] {
  const c = d.company || {};
  const period = `${gstDate(d.from)} to ${gstDate(d.to)}`;
  const sold = d.orders.filter(isSold);
  const salesInr = sum(sold, o => o.cost_snapshot?.P);
  const returned = d.orders.filter(o => o.order_status === 'Returned' || o.order_status === 'Cancelled');
  const profit = sum(d.orders, o => isSold(o) ? o.cost_snapshot?.np : o.order_status === 'Returned' ? -((o.cost_snapshot?.ship || 0) + (o.cost_snapshot?.ads || 0)) : 0);

  const summary: Cell[][] = [
    ['ACCOUNTS PACK FOR CA'], [],
    ['Business', c.shop_name || c.name], ['GSTIN', c.gst_number || 'NOT SET (add in Company settings)'],
    ['Address', c.address || ''], ['Period', period], ['Generated on', gstDate(new Date().toISOString())], [],
    ['SALES (Amazon exports)'],
    ['Invoices / orders (Shipped + Delivered)', sold.length], ['Quantity sold (sarees)', sum(sold, o => o.qty)], ['Sales value Rs (export turnover)', Math.round(salesInr)],
    ['Returned / Cancelled orders (not in GSTR-1 sheet)', returned.length], [],
    ['PURCHASES & COSTS'],
    ['Grey saree purchase bills', d.lots.length], ['Grey purchase value Rs', Math.round(sum(d.lots, l => l.total_amount))],
    ['Printing job-work challans', d.jobs.length], ['Printing job-work charges Rs', Math.round(sum(d.jobs, j => j.total_printing_charge))],
    ['Expenses entries', d.expenses.length], ['Expenses Rs', Math.round(sum(d.expenses, e => e.amount_inr))], [],
    ['Net profit / loss on Amazon orders (as per app) Rs', Math.round(profit)], [],
    ['NOTES FOR CA - PLEASE VERIFY'],
    ['1', 'GSTR-1 sheet lists Amazon orders shipped/delivered in the period as EXPORT invoices (Table 6A). Taxable value = sales value in Rs as calculated by the app (selling price x exchange rate).'],
    ['2', 'Export Type is pre-filled WOPAY (export without payment of tax, i.e. under LUT) and Rate 0. Change to WPAY / correct rate if you file with IGST.'],
    ['3', 'Invoice Number is the Amazon Order ID used as reference. If separate GST invoice numbers are issued, replace them before upload.'],
    ['4', 'Port Code, Shipping Bill No / Date and HSN code are not stored in the app. Fill them before uploading.'],
    ['5', 'Grey purchase and printing sheets have empty GST columns because supplier GSTIN / GST amount are not stored in the app. Fill from the actual purchase bills for input-tax-credit.'],
    ['6', 'Exchange rate shown per order is sales Rs divided by sales in foreign currency. Use actual bank realisation / FIRC values if required.'],
  ];

  const gstr1: Cell[][] = [
    [`GSTR-1 Table 6A - Exports (${period}) - GSTIN ${c.gst_number || 'NOT SET'}`], [],
    ['Export Type', 'Invoice Number', 'Invoice date', 'Invoice Value', 'Port Code', 'Shipping Bill Number', 'Shipping Bill Date', 'Rate', 'Applicable % of Tax Rate', 'Taxable Value', 'Cess Amount', 'HSN (fill)', 'Country', 'Customer'],
    ...sold.map(o => {
      const v = Math.round((o.cost_snapshot?.P || 0) * 100) / 100;
      return ['WOPAY', o.amazon_order_id, gstDate(o.order_date), v, '', '', '', 0, '', v, 0, '', o.country, o.customer_name || ''] as Cell[];
    }),
    [], ['TOTAL', '', '', Math.round(salesInr * 100) / 100, '', '', '', '', '', Math.round(salesInr * 100) / 100],
  ];

  const salesDetail: Cell[][] = [
    [`Sales detail - all orders (${period})`], [],
    ['Order Date', 'Amazon Order ID', 'Customer', 'Country', 'Currency', 'SKU', 'Qty', 'Price / unit (foreign)', 'Total (foreign)', 'Exchange rate (Rs per unit)', 'Sales Rs', 'Total cost Rs', 'Profit / Loss Rs', 'Status'],
    ...d.orders.map(o => {
      const cur = (COUNTRIES[o.country as CountryCode] || COUNTRIES.US).currency;
      const foreign = Number(o.selling_price_local) * o.qty;
      const sales = o.cost_snapshot?.P || 0;
      return [gstDate(o.order_date), o.amazon_order_id, o.customer_name || '', o.country, cur, o.products?.sku || o.amazon_sku, o.qty, Number(o.selling_price_local), Math.round(foreign * 100) / 100, foreign ? Math.round((sales / foreign) * 100) / 100 : '', Math.round(sales), Math.round(o.cost_snapshot?.tot || 0), Math.round(o.cost_snapshot?.np || 0), o.order_status] as Cell[];
    }),
  ];

  const purchases: Cell[][] = [
    [`Grey saree purchases (${period})`], [],
    ['Date', 'Supplier', 'Supplier GSTIN (fill)', 'Invoice No', 'Fabric', 'Qty (sarees)', 'Meters', 'Rate / saree Rs', 'Taxable value Rs', 'GST rate % (fill)', 'GST amount Rs (fill)', 'Stock code'],
    ...d.lots.map(l => [gstDate(l.purchase_date), l.supplier_name, '', l.invoice_number, l.fabric_name, l.total_qty, Number(l.fabric_meters), Number(l.rate_per_saree), Number(l.total_amount), '', '', l.stock_code] as Cell[]),
    [], ['TOTAL', '', '', '', '', sum(d.lots, l => l.total_qty), '', '', sum(d.lots, l => l.total_amount)],
  ];

  const printing: Cell[][] = [
    [`Digital printing job work (${period})`], [],
    ['Challan', 'Date', 'Vendor', 'Vendor GSTIN (fill)', 'Design No', 'Qty issued', 'Received', 'Rejected', 'Charge / saree Rs', 'Taxable value Rs', 'GST rate % (fill)', 'GST amount Rs (fill)'],
    ...d.jobs.map(j => [j.challan_number, gstDate(j.issue_date), j.vendor_name, '', j.design_number, j.qty_issued, j.qty_received, j.qty_rejected, Number(j.printing_charge_per_saree), Number(j.total_printing_charge), '', ''] as Cell[]),
    [], ['TOTAL', '', '', '', '', sum(d.jobs, j => j.qty_issued), sum(d.jobs, j => j.qty_received), sum(d.jobs, j => j.qty_rejected), '', sum(d.jobs, j => j.total_printing_charge)],
  ];

  const expenses: Cell[][] = [
    [`Expenses (${period})`], [], ['Date', 'Category', 'Description', 'Amount Rs', 'Payment status'],
    ...d.expenses.map(e => [gstDate(e.entry_date), e.category, e.description, Number(e.amount_inr), e.payment_status] as Cell[]),
    [], ['TOTAL', '', '', sum(d.expenses, e => e.amount_inr)],
  ];

  const settlements: Cell[][] = [
    [`Amazon settlements (${period})`], [],
    ['Settlement date', 'Settlement ID', 'Country', 'Sales (foreign)', 'Fees (foreign)', 'Ads (foreign)', 'Refunds (foreign)', 'Adjustments (foreign)', 'Bank credited Rs', 'Bank credit date'],
    ...d.settlements.map(s => [gstDate(s.settlement_date), s.settlement_id, s.country, Number(s.sales_local), Number(s.fees_local), Number(s.ads_local), Number(s.refunds_local), Number(s.adjustments_local), Number(s.bank_credited_inr), gstDate(s.bank_credit_date)] as Cell[]),
    [], ['TOTAL', '', '', sum(d.settlements, s => s.sales_local), sum(d.settlements, s => s.fees_local), sum(d.settlements, s => s.ads_local), sum(d.settlements, s => s.refunds_local), sum(d.settlements, s => s.adjustments_local), sum(d.settlements, s => s.bank_credited_inr)],
  ];

  const ledger: Cell[][] = [
    [`Ledger (${period})`], [], ['Date', 'Scope', 'Category', 'Dr / Cr', 'Description', 'Amount Rs'],
    ...d.ledger.map(l => [gstDate(l.entry_date), l.ledger_scope, l.category, l.entry_type, l.description, Number(l.amount_inr)] as Cell[]),
  ];

  const ads: Cell[][] = [
    [`Advertising spend (${period})`], [], ['Date', 'Campaign', 'Country', 'Spend (foreign)', 'Ad sales (foreign)', 'Orders'],
    ...d.ads.map(a => [gstDate(a.spend_date), a.campaign_name, a.country, Number(a.actual_spend_local), Number(a.ad_sales_local), a.orders_count] as Cell[]),
  ];

  return [
    { name: 'Summary & Notes', rows: summary }, { name: 'GSTR-1 Exports 6A', rows: gstr1 }, { name: 'Sales Detail', rows: salesDetail },
    { name: 'Purchases Grey', rows: purchases }, { name: 'Printing Job Work', rows: printing }, { name: 'Expenses', rows: expenses },
    { name: 'Amazon Settlements', rows: settlements }, { name: 'Ledger', rows: ledger }, { name: 'Ad Spend', rows: ads },
  ];
}
