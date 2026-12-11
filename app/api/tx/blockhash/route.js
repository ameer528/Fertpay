import { NextResponse } from 'next/server';
import { rpc } from '../../../../lib/solana';

export async function GET() {
  try {
    const r = await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]);
    return NextResponse.json({ blockhash: r.value.blockhash, lastValidBlockHeight: r.value.lastValidBlockHeight });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
