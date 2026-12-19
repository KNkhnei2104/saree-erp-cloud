export type CountryCode = 'US' | 'UK' | 'AE' | 'CA' | 'AU';

export const COUNTRIES: Record<CountryCode, { name: string; currency: string; symbol: string }> = {
  US: { name: 'USA', currency: 'USD', symbol: '$' },
  UK: { name: 'UK', currency: 'GBP', symbol: '£' },
  AE: { name: 'UAE', currency: 'AED', symbol: 'AED ' },
  CA: { name: 'Canada', currency: 'CAD', symbol: 'C$' },
  AU: { name: 'Australia', currency: 'AUD', symbol: 'A$' },
};

export interface CountryConfig {
  m: 'DAP' | 'DDP';
  ref: number; fee: number; shD: number; shO: number;
  cr: number; du: number; fx: number; ad: number; mo: number;
}

export function calcManufacturingCost(p: any): number {
  return (
    (Number(p.fabric_rate_per_m) || 0) * (Number(p.fabric_meters) || 0) +
    (Number(p.print_rate_per_m) || 0) * (Number(p.fabric_meters) || 0) +
    (Number(p.blouse_cost) || 0) +
    (Number(p.stitching_cost) || 0) +
    (Number(p.packaging_cost) || 0) +
    (Number(p.labour_cost) || 0) +
    (Number(p.other_cost) || 0)
  );
}

export function calcCountryEconomics(
  p: any, country: CountryCode, priceLocal: number,
  rates: Record<string, number>, cfgMap: Record<CountryCode, CountryConfig>, targetMarginPct = 25
) {
  const c = cfgMap[country];
  const r = rates[COUNTRIES[country].currency] || 1;
  const dap = c.m === 'DAP';
  const P = priceLocal * r;
  const mfg = calcManufacturingCost(p);
  // Per-design average shipping (all-in) overrides the country default when set.
  const ship = Number(p.shipping_cost) > 0 ? Number(p.shipping_cost) : (dap ? c.shD : c.shO) + c.cr;
  const duty = dap ? 0 : (P * c.du) / 100;
  const fees = (P * (c.ref + c.fx)) / 100 + c.fee * r + c.mo;
  const ads = Number(p.ad_budget_override) || c.ad;
  const tot = mfg + ship + duty + fees + ads;
  const np = P - tot;
  const fxCost = mfg + ship + c.fee * r + c.mo + ads;
  const v = (c.ref + c.fx + (dap ? 0 : c.du)) / 100;

  return {
    P, r, mfg, ship, duty, fees, ads, tot, np,
    loc: np / r,
    mg: P ? (np / P) * 100 : 0,
    be: fxCost / Math.max(0.05, 1 - v) / r,
    rec: fxCost / Math.max(0.05, 1 - v - targetMarginPct / 100) / r,
  };
}
