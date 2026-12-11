import { NextResponse } from 'next/server';
import { cg } from '../../../../../lib/coingecko';
import { getMintInfo, BASE58, USDC_MINT } from '../../../../../lib/solana';
import { MIN_LIQUIDITY_USD, blockedReason } from '../../../../../lib/eligibility';

export async function GET(req, { params }) {
  const mint = params.mint;
  if (!BASE58.test(mint)) return NextResponse.json({ error: 'Invalid token address.' }, { status: 400 });
  try {
    const [info, tok, extra] = await Promise.all([
      getMintInfo(mint),
      cg(`/onchain/networks/solana/tokens/${mint}`, 300).catch(() => null),
      cg(`/onchain/networks/solana/tokens/${mint}/info`, 3600).catch(() => null),
    ]);
    const a = (tok && tok.data && tok.data.attributes) || {};
    const i = (extra && extra.data && extra.data.attributes) || {};
    const issuer = mint === USDC_MINT;
    const checks = [];

    const blocked = blockedReason(info);
    checks.push({
      label: 'Token features',
      level: blocked ? 'warn' : 'ok',
      detail: blocked || 'Standard token, safe to swap',
    });

    const liquidityUsd = Number(a.total_reserve_in_usd || 0);
    checks.push({
      label: 'DEX liquidity',
      level: liquidityUsd >= MIN_LIQUIDITY_USD ? 'ok' : 'warn',
      detail: tok ? `$${Math.round(liquidityUsd).toLocaleString('en-US')} in Solana pools` : 'No market data found',
    });

    const volume = Number((a.volume_usd && a.volume_usd.h24) || 0);
    checks.push({
      label: '24h trading volume',
      level: volume > 0 ? 'ok' : 'warn',
      detail: `$${Math.round(volume).toLocaleString('en-US')}`,
    });

    checks.push({
      label: 'Mint authority',
      level: !info.mintAuthority || issuer ? 'ok' : 'warn',
      detail: !info.mintAuthority
        ? 'Disabled: supply cannot be inflated'
        : issuer
        ? 'Held by issuer (expected for a regulated stablecoin)'
        : 'Active: new tokens can be created',
    });

    checks.push({
      label: 'Freeze authority',
      level: !info.freezeAuthority || issuer ? 'ok' : 'warn',
      detail: !info.freezeAuthority
        ? 'Disabled: wallets cannot be frozen'
        : issuer
        ? 'Held by issuer (expected for a regulated stablecoin)'
        : 'Active: holders can be frozen',
    });

    const top10 = i.holders && i.holders.distribution_percentage && i.holders.distribution_percentage.top_10;
    if (top10 != null) {
      const pct = Number(top10);
      checks.push({
        label: 'Top 10 holders',
        level: pct > 50 ? 'warn' : 'ok',
        detail: `${pct.toFixed(1)}% of supply`,
      });
    }

    const payable = !blocked && liquidityUsd >= MIN_LIQUIDITY_USD;
    return NextResponse.json({
      symbol: a.symbol || 'TOKEN',
      payable,
      statusText: payable
        ? 'Eligible: this token can be swapped for payment.'
        : 'Not eligible yet: it needs more liquidity or standard token features.',
      checks,
      source: 'CoinGecko on-chain data + Solana',
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
