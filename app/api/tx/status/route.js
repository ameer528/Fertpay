import { NextResponse } from 'next/server';
import { rpc } from '../../../../lib/solana';

// Independent on-chain check of a transaction signature.
export async function GET(req) {
  const sig = new URL(req.url).searchParams.get('signature') || '';
  if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(sig)) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }
  try {
    const r = await rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: true }]);
    const s = r.value && r.value[0];
    if (!s) return NextResponse.json({ status: 'not_found', err: null });
    return NextResponse.json({ status: s.confirmationStatus || 'unknown', err: s.err || null });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
