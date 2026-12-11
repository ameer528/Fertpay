import { NextResponse } from 'next/server';
import { cg } from '../../../../lib/coingecko';
import { CURRENCIES } from '../../../../lib/currencies';
import {
  rpc, getMintInfo, BASE58, SOL_MINT, TOKEN_PROGRAM, TOKEN_2022_PROGRAM,
} from '../../../../lib/solana';
import { MIN_LIQUIDITY_USD, MIN_HOLD_USD, blockedReason } from '../../../../lib/eligibility';

const MAX_MINTS = 60;

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const address = sp.get('address') || '';
  const cur = CURRENCIES.find((c) => c.code === (sp.get('currency') || 'ngn').toLowerCase());
  if (!BASE58.test(address)) return NextResponse.json({ error: 'Invalid wallet address.' }, { status: 400 });
  if (!cur) return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 });

  try {
    // 1. Everything the wallet holds: SOL plus every token account.
    const holdings = new Map();
    const sol = await rpc('getBalance', [address, { commitment: 'confirmed' }]);
    if (sol.value > 0) {
      holdings.set(SOL_MINT, { mint: SOL_MINT, raw: BigInt(sol.value), decimals: 9, program: 'native' });
    }
    for (const programId of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
      const r = await rpc('getTokenAccountsByOwner', [
        address,
        { programId },
        { encoding: 'jsonParsed', commitment: 'confirmed' },
      ]);
      for (const acc of r.value) {
        const info = acc.account.data.parsed.info;
        const raw = BigInt(info.tokenAmount.amount);
        if (raw === BigInt(0)) continue;
        const prev = holdings.get(info.mint);
        holdings.set(info.mint, {
          mint: info.mint,
          raw: (prev ? prev.raw : BigInt(0)) + raw,
          decimals: info.tokenAmount.decimals,
          program: programId,
        });
      }
    }
    const list = Array.from(holdings.values()).slice(0, MAX_MINTS);

    // 2. CoinGecko market data for all of them (30 per request).
    const chunks = [];
    for (let i = 0; i < list.length; i += 30) chunks.push(list.slice(i, i + 30).map((h) => h.mint));
    const [rates, ...batches] = await Promise.all([
      cg(`/simple/price?ids=usd-coin&vs_currencies=${cur.code},usd`, 60),
      ...chunks.map((c) => cg(`/onchain/networks/solana/tokens/multi/${c.join(',')}`, 60)),
    ]);
    const market = {};
    for (const b of batches) {
      for (const t of b.data || []) market[t.attributes.address] = t.attributes;
    }
    const usdc = rates['usd-coin'] || {};
    const fiatPerUsd = usdc[cur.code] && usdc.usd ? usdc[cur.code] / usdc.usd : null;

    // 3. Decide eligibility for each token.
    const tokens = list.map((h) => {
      const a = market[h.mint] || null;
      const human = Number(h.raw) / 10 ** h.decimals;
      const priceUsd = a && a.price_usd ? Number(a.price_usd) : null;
      const liquidityUsd = a ? Number(a.total_reserve_in_usd || 0) : 0;
      const valueUsd = priceUsd != null ? human * priceUsd : null;
      let reason = null;
      if (!a || priceUsd == null) reason = 'No market data found for this token';
      else if (liquidityUsd < MIN_LIQUIDITY_USD) reason = 'Not enough trading liquidity to swap safely';
      else if (valueUsd != null && valueUsd < MIN_HOLD_USD) reason = 'Balance too small to use';
      return {
        mint: h.mint,
        program: h.program,
        symbol: h.mint === SOL_MINT ? 'SOL' : (a && a.symbol) || h.mint.slice(0, 4) + '…',
        name: h.mint === SOL_MINT ? 'Solana' : (a && a.name) || 'Unknown token',
        image: (a && a.image_url) || null,
        decimals: h.decimals,
        raw: h.raw.toString(),
        priceUsd,
        valueFiat: valueUsd != null && fiatPerUsd ? valueUsd * fiatPerUsd : null,
        liquidityUsd,
        eligible: reason === null,
        reason,
      };
    });

    // 4. Token-2022 tokens: read their features from the blockchain.
    await Promise.all(
      tokens
        .filter((t) => t.eligible && t.program === TOKEN_2022_PROGRAM)
        .map(async (t) => {
          try {
            const why = blockedReason(await getMintInfo(t.mint));
            if (why) { t.eligible = false; t.reason = why; }
          } catch {
            t.eligible = false;
            t.reason = 'Could not read this token on-chain';
          }
        })
    );

    const byValue = (x, y) => (y.valueFiat || 0) - (x.valueFiat || 0);
    const eligible = tokens.filter((t) => t.eligible).sort(byValue);
    const unavailable = tokens.filter((t) => !t.eligible).sort(byValue).slice(0, 15);
    return NextResponse.json({ address, currency: cur.code, tokens: [...eligible, ...unavailable] });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
                                                                     }
