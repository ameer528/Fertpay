import { NextResponse } from 'next/server';
import { JUP_BASE, jupHeaders } from '../../../../lib/jupiter';

// Relays a transaction the USER already signed in their own wallet. FertPay never holds keys.
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { body = null; }
  const signedTransaction = body && body.signedTransaction;
  const requestId = body && body.requestId;

  if (
    typeof signedTransaction !== 'string' ||
    signedTransaction.length > 4000 ||
    !/^[A-Za-z0-9+/=]+$/.test(signedTransaction) ||
    typeof requestId !== 'string' ||
    requestId.length > 200
  ) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  try {
    const res = await fetch(`${JUP_BASE}/execute`, {
      method: 'POST',
      headers: jupHeaders({ 'content-type': 'application/json' }),
      body: JSON.stringify({ signedTransaction, requestId }),
      cache: 'no-store',
    });
    if (!res.ok) {
      let d = '';
      try { d = (await res.text()).slice(0, 160); } catch {}
      throw new Error(`Jupiter execute failed (${res.status}). ${d}`);
    }
    const j = await res.json();
    return NextResponse.json({
      status: j.status,
      code: j.code,
      signature: j.signature || null,
      totalInputAmount: j.totalInputAmount || null,
      totalOutputAmount: j.totalOutputAmount || null,
      error: j.error || undefined,
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
