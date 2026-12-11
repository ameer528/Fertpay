import { NextResponse } from 'next/server';
import { cg } from '../../../lib/coingecko';
import { CURRENCIES } from '../../../lib/currencies';
import { getMintInfo, BASE58, USDC_MINT, USDC_DECIMALS } from '../../../lib/solana';
import { MIN_LIQUIDITY_USD, blockedReason } from '../../../lib/eligibility';

const JUP = 'https://api.jup.ag/swap/v2';

// Asks Jupiter for a real route. No wallet is sent: this only prices, it builds no transaction.
async function jupOrder(inputMint, outputMint, amount) {
  const headers = { accept: 'application/json' };
  const key = (process.env.JUPITER_API_KEY || '').trim();
  if (key) headers['x-api-key'] = key;
  const url =
    `${JUP}/order?` + new URLSearchParams({ inputMint, outputMint, amount: amount.toString() });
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
  const mint = sp.get('mint') || '';
  const cur = CURRENCIES.find((c) => c.code === (sp.get('currency') || '').toLowerCase());
  const amountStr = sp.get('amount') || '';

  if (!BASE58.test(mint)) return NextResponse.json({ error: 'Invalid token.' }, { status: 400 });
  if (!cur) return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 });
  if (!/^\d{1,12}$/.test(amountStr) || Number(amountStr) <= 0) {
    return NextResponse.json({ error: 'Invalid amount.' }, { status: 400 });
  }

  try {
    const amount = Number(amountStr);
    const isUsdc = mint === USDC_MINT;

    // Re-check eligibility on the server. We never trust the browser for this.
    const mintInfo = await getMintInfo(mint);
    const blocked = blockedReason(mintInfo);
    if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });

    const [rates, tokenData] = await Promise.all([
      cg(`/simple/price?ids=usd-coin&vs_currencies=${cur.code},usd`, 30),
      isUsdc ? Promise.resolve(null) : cg(`/onchain/networks/solana/tokens/${mint}`, 30),
    ]);
    const usdcFiat = rates['usd-coin'] && rates['usd-coin'][cur.code];
    const usdcUsd = rates['usd-coin'] && rates['usd-coin'].usd;
    if (!usdcFiat || !usdcUsd) throw new Error('Live rate unavailable for this currency.');

    let symbol = 'USDC';
    let tokenFiat = usdcFiat;
    if (!isUsdc) {
      const a = (tokenData && tokenData.data && tokenData.data.attributes) || {};
      const priceUsd = Number(a.price_usd);
      if (!priceUsd) throw new Error('No market price found for this token.');
      if (Number(a.total_reserve_in_usd || 0) < MIN_LIQUIDITY_USD) {
        throw new Error('This token does not have enough liquidity to swap safely.');
      }
      symbol = a.symbol || 'TOKEN';
      tokenFiat = priceUsd * (usdcFiat / usdcUsd);
    }

    // USDC that must exist after the swap so the recipient amount is covered.
    // (Settlement-to-fiat rate is a CoinGecko estimate until a payout partner quotes it.)
    const targetUsdc = BigInt(Math.ceil((amount / usdcFiat) * 10 ** USDC_DECIMALS));

    let quotedIn;
    let outRaw;
    let router = 'direct';
    let feeBps = null;

    if (isUsdc) {
      quotedIn = targetUsdc;
      outRaw = targetUsdc;
    } else {
      // Start from the market estimate, then let Jupiter's real quote correct it.
      let inRaw = BigInt(Math.ceil((amount / tokenFiat) * 10 ** mintInfo.decimals * 1.01));
      if (inRaw < BigInt(1)) inRaw = BigInt(1);
      let ok = false;
      let order = null;
      for (let i = 0; i < 4; i++) {
        order = await jupOrder(mint, USDC_MINT, inRaw);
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
    const inValueUsdc = (Number(quotedIn) / 10 ** mintInfo.decimals) * (tokenFiat / usdcFiat);
    const outValueUsdc = Number(outRaw) / 10 ** USDC_DECIMALS;
    const swapCostPct = isUsdc ? 0 : ((inValueUsdc - outValueUsdc) / inValueUsdc) * 100;

    return NextResponse.json({
      currency: cur.code,
      recipientAmount: amount,
      mint,
      symbol,
      decimals: mintInfo.decimals,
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
