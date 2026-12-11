import { NextResponse } from 'next/server';
import { cg } from '../../../lib/coingecko';
import { TOKENS } from '../../../lib/tokens';
import { CURRENCIES } from '../../../lib/currencies';

const JUP = 'https://api.jup.ag/swap/v2';
const USDC = TOKENS.find((t) => t.symbol === 'USDC');

// Asks Jupiter for a real route. No wallet is sent, so this only prices; it builds no transaction.
async function jupOrder(inputMint, outputMint, amount) {
  const headers = { accept: 'application/json' };
  const key = (process.env.JUPITER_API_KEY || '').trim();
  if (key) headers['x-api-key'] = key;
  const url =
    `${JUP}/order?` +
    new URLSearchParams({ inputMint, outputMint, amount: amount.toString() });
  const res = await fetch(url, { headers, cache: 'no-store' });
  if (!res.ok) {
    let d = '';
    try { d = (await res.text()).slice(0, 160); } catch {}
    throw new Error(`Jupiter quote failed (${res.status}). ${d}`);
  }
  const j = await res.json();
  if (!j.outAmount || j.outAmount === '0') {
    throw new Error('No swap route found for this token right now.');
  }
  return j;
}

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const token = TOKENS.find((t) => t.mint === sp.get('mint'));
  const cur = CURRENCIES.find((c) => c.code === (sp.get('currency') || '').toLowerCase());
  const amountStr = sp.get('amount') || '';

  if (!token || token.status !== 'enabled') {
    return NextResponse.json({ error: 'This token is not eligible.' }, { status: 400 });
  }
  if (!cur) return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 });
  if (!/^\d{1,12}$/.test(amountStr) || Number(amountStr) <= 0) {
    return NextResponse.json({ error: 'Invalid amount.' }, { status: 400 });
  }

  try {
    const amount = Number(amountStr);
    const data = await cg(
      `/simple/price?ids=${token.coingeckoId},usd-coin&vs_currencies=${cur.code}`,
      30
    );
    const tokenFiat = data[token.coingeckoId]?.[cur.code];
    const usdcFiat = data['usd-coin']?.[cur.code];
    if (!tokenFiat || !usdcFiat) throw new Error('Live rate unavailable for this pair.');

    // How much USDC must exist after the swap so the recipient amount is covered.
    // (Settlement-to-fiat rate is a CoinGecko estimate until a payout partner quotes it.)
    const targetUsdc = BigInt(Math.ceil((amount / usdcFiat) * 10 ** USDC.decimals));

    let quotedIn;
    let outRaw;
    let router = 'direct';
    let feeBps = null;

    if (token.symbol === 'USDC') {
      quotedIn = targetUsdc;
      outRaw = targetUsdc;
    } else {
      // Start from the market estimate, then let Jupiter's real quote correct it.
      let inRaw = BigInt(Math.ceil((amount / tokenFiat) * 10 ** token.decimals * 1.01));
      if (inRaw < BigInt(1)) inRaw = BigInt(1);
      let ok = false;
      let order = null;
      for (let i = 0; i < 4; i++) {
        order = await jupOrder(token.mint, USDC.mint, inRaw);
        outRaw = BigInt(order.outAmount);
        quotedIn = inRaw;
        if (outRaw >= targetUsdc && outRaw * BigInt(1000) <= targetUsdc * BigInt(1010)) {
          ok = true;
          break;
        }
        inRaw = (inRaw * targetUsdc * BigInt(1004)) / (outRaw * BigInt(1000)) + BigInt(1);
      }
      if (!ok && outRaw >= targetUsdc) ok = true; // over-delivers, still covers the recipient
      if (!ok) throw new Error('Could not build a quote that covers the full amount. Try again.');
      router = order.router || 'jupiter';
      feeBps = order.feeBps ?? null;
    }

    // Our own comparison: what the swap really costs versus CoinGecko's market price.
    const inValueUsdc =
      (Number(quotedIn) / 10 ** token.decimals) * (tokenFiat / usdcFiat);
    const outValueUsdc = Number(outRaw) / 10 ** USDC.decimals;
    const swapCostPct =
      token.symbol === 'USDC' ? 0 : ((inValueUsdc - outValueUsdc) / inValueUsdc) * 100;

    return NextResponse.json({
      currency: cur.code,
      recipientAmount: amount,
      symbol: token.symbol,
      inRaw: quotedIn.toString(),
      outRaw: outRaw.toString(),
      targetUsdcRaw: targetUsdc.toString(),
      router,
      feeBps,
      swapCostPct,
      usdcFiat,
      tokenFiat,
      validUntil: Date.now() + 30000,
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
