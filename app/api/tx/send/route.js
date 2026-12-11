import { NextResponse } from 'next/server';
import { rpc } from '../../../../lib/solana';

// Relays a transaction the USER already signed. FertPay never signs anything.
export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = null; }
  const tx = b && b.signedTransaction;
  if (typeof tx !== 'string' || tx.length > 4000 || !/^[A-Za-z0-9+/=]+$/.test(tx)) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  try {
    const signature = await rpc('sendTransaction', [tx, { encoding: 'base64', preflightCommitment: 'confirmed' }]);
    return NextResponse.json({ signature });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
