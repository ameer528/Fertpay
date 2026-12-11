import { NextResponse } from 'next/server';
import { JUP_BASE, jupHeaders } from '../../../../lib/jupiter';
import { rpc, getMintInfo, BASE58, USDC_MINT } from '../../../../lib/solana';
import { blockedReason } from '../../../../lib/eligibility';

// Builds the real swap transaction for the user's wallet, then simulates it on Solana.
// Nothing is signed or sent here.
export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const mint = sp.get('mint') || '';
  const amount = sp.get('amount') || '';
  const taker = sp.get('taker') || '';

  if (!BASE58.test(mint) || !BASE58.test(taker)) {
    return NextResponse.json({ error: 'Invalid token or wallet address.' }, { status: 400 });
  }
  if (!/^\d{1,30}$/.test(amount) || /^0+$/.test(amount)) {
    return NextResponse.json({ error: 'Invalid amount.' }, { status: 400 });
  }
  if (mint === USDC_MINT) {
    return NextResponse.json({ error: 'USDC needs no swap.' }, { status: 400 });
  }

  try {
    const mintInfo = await getMintInfo(mint);
    const blocked = blockedReason(mintInfo);
    if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });

    const url =
      `${JUP_BASE}/order?` +
      new URLSearchParams({ inputMint: mint, outputMint: USDC_MINT, amount, taker });
    const res = await fetch(url, { headers: jupHeaders(), cache: 'no-store' });
    if (!res.ok) {
      let d = '';
      try { d = (await res.text()).slice(0, 160); } catch {}
      throw new Error(`Jupiter order failed (${res.status}). ${d}`);
    }
    const order = await res.json();
    if (!order.transaction) {
      throw new Error(order.errorMessage || 'Jupiter could not build this swap right now.');
    }

    // Free dry run on Solana: would this transaction succeed right now?
    const sim = await rpc('simulateTransaction', [
      order.transaction,
      { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' },
    ]);
    const err = sim.value && sim.value.err;

    return NextResponse.json({
      transaction: order.transaction,
      requestId: order.requestId,
      outAmount: order.outAmount,
      router: order.router,
      simulation: {
        ok: !err,
        error: err ? JSON.stringify(err) : null,
        unitsConsumed: (sim.value && sim.value.unitsConsumed) || null,
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
                        }
