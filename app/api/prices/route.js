import { NextResponse } from 'next/server';
import { cg } from '../../../lib/coingecko';
import { TOKENS } from '../../../lib/tokens';
import { CURRENCIES } from '../../../lib/currencies';

export async function GET(req) {
  const wanted = (new URL(req.url).searchParams.get('currency') || 'ngn').toLowerCase();
  const cur = CURRENCIES.find((c) => c.code === wanted);
  if (!cur) return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 });
  try {
    const ids = TOKENS.map((t) => t.coingeckoId).join(',');
    const data = await cg(
      `/simple/price?ids=${ids}&vs_currencies=${cur.code},usd&include_24hr_change=true&include_last_updated_at=true`,
      60
    );
    const prices = TOKENS.map((t) => {
      const p = data[t.coingeckoId] || {};
      return {
        symbol: t.symbol,
        mint: t.mint,
        fiat: p[cur.code] ?? null,
        usd: p.usd ?? null,
        change24h: p[`${cur.code}_24h_change`] ?? null,
        updatedAt: p.last_updated_at ?? null,
      };
    });
    return NextResponse.json({ source: 'CoinGecko', currency: cur.code, prices });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
