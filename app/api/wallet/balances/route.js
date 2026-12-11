import { NextResponse } from 'next/server';
import { TOKENS } from '../../../../lib/tokens';

const RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Solana RPC error (${res.status}).`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || 'Solana RPC error.');
  return j.result;
}

export async function GET(req) {
  const address = new URL(req.url).searchParams.get('address') || '';
  if (!BASE58.test(address)) {
    return NextResponse.json({ error: 'Invalid wallet address.' }, { status: 400 });
  }
  try {
    const balances = [];
    for (const t of TOKENS) {
      if (t.native) {
        const r = await rpc('getBalance', [address, { commitment: 'confirmed' }]);
        balances.push({ mint: t.mint, symbol: t.symbol, raw: String(r.value), decimals: 9 });
      } else {
        const r = await rpc('getTokenAccountsByOwner', [
          address,
          { mint: t.mint },
          { encoding: 'jsonParsed', commitment: 'confirmed' },
        ]);
        let total = BigInt(0);
        for (const acc of r.value) {
          total += BigInt(acc.account.data.parsed.info.tokenAmount.amount);
        }
        balances.push({ mint: t.mint, symbol: t.symbol, raw: total.toString(), decimals: t.decimals });
      }
    }
    return NextResponse.json({ address, balances });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
