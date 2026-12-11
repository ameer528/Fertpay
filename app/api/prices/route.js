import { NextResponse } from 'next/server';
import { cg } from '../../../lib/coingecko';
import { TOKENS } from '../../../lib/tokens';

export async function GET() {
  try {
    const ids = TOKENS.map((t) => t.coingeckoId).join(',');
    const data = await cg(
      `/simple/price?ids=${ids}&vs_currencies=ngn,usd&include_24hr_change=true&include_last_updated_at=true`,
      60
    );
    const prices = TOKENS.map((t) => {
      const p = data[t.coingeckoId] || {};
      return {
        symbol: t.symbol,
        mint: t.mint,
        ngn: p.ngn ?? null,
        usd: p.usd ?? null,
        change24h: p.ngn_24h_change ?? null,
        updatedAt: p.last_updated_at ?? null,
      };
    });
    return NextResponse.json({ source: 'CoinGecko', prices });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
