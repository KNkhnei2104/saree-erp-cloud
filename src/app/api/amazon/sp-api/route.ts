import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { createdAfter } = await req.json();
    const tokenRes = await fetch('https://api.amazon.com/auth/o2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: process.env.AMAZON_REFRESH_TOKEN || '',
        client_id: process.env.AMAZON_LWA_CLIENT_ID || '',
        client_secret: process.env.AMAZON_LWA_CLIENT_SECRET || '',
      }),
    });
    if (!tokenRes.ok) return NextResponse.json({ error: 'Amazon LWA credentials missing or invalid' }, { status: 400 });
    const { access_token } = await tokenRes.json();

    const url = `https://sellingpartnerapi-na.amazon.com/orders/v0/orders?MarketplaceIds=ATVPDKIKX0DER&CreatedAfter=${encodeURIComponent(createdAfter)}`;
    const ordersRes = await fetch(url, { headers: { 'x-amz-access-token': access_token } });
    const data = await ordersRes.json();
    return NextResponse.json({ ok: true, orders: data?.payload?.Orders || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
