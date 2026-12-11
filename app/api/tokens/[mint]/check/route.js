import { NextResponse } from 'next/server';
import { cg } from '../../../../../lib/coingecko';
import { TOKENS } from '../../../../../lib/tokens';

const MIN_LIQUIDITY_USD = 100000;

function authority(v) {
  if (v == null) return 'unknown';
  if (v === 'no' || v === false) return 'none';
  return 'active';
}

export async function GET(req, { params }) {
  const token = TOKENS.find((t) => t.mint === params.mint);
  if (!token) {
    return NextResponse.json({ error: 'This token is not on the FertPay allowlist.' }, { status: 404 });
  }
  try {
    const [tok, info] = await Promise.all([
      cg(`/onchain/networks/solana/tokens/${token.mint}`, 300),
      cg(`/onchain/networks/solana/tokens/${token.mint}/info`, 3600).catch(() => null),
    ]);
    const a = tok?.data?.attributes || {};
    const i = info?.data?.attributes || {};
    const issuer = token.symbol === 'USDC';
    const checks = [];

    const liquidityUsd = Number(a.total_reserve_in_usd || 0);
    checks.push({
      label: 'DEX liquidity',
      level: liquidityUsd >= MIN_LIQUIDITY_USD ? 'ok' : 'warn',
      detail: `$${Math.round(liquidityUsd).toLocaleString('en-US')} in Solana pools`,
    });

    const volume = Number(a.volume_usd?.h24 || 0);
    checks.push({
      label: '24h trading volume',
      level: volume > 0 ? 'ok' : 'warn',
      detail: `$${Math.round(volume).toLocaleString('en-US')}`,
    });

    const mintA = authority(i.mint_authority);
    checks.push({
      label: 'Mint authority',
      level: mintA === 'unknown' ? 'info' : mintA === 'none' || issuer ? 'ok' : 'warn',
      detail:
        mintA === 'none' ? 'Disabled: supply cannot be inflated'
        : mintA === 'active' ? (issuer ? 'Held by issuer (expected for a regulated stablecoin)' : 'Active: new tokens can be created')
        : 'Not reported',
    });

    const freezeA = authority(i.freeze_authority);
    checks.push({
      label: 'Freeze authority',
      level: freezeA === 'unknown' ? 'info' : freezeA === 'none' || issuer ? 'ok' : 'warn',
      detail:
        freezeA === 'none' ? 'Disabled: wallets cannot be frozen'
        : freezeA === 'active' ? (issuer ? 'Held by issuer (expected for a regulated stablecoin)' : 'Active: holders can be frozen')
        : 'Not reported',
    });

    const top10 = i.holders?.distribution_percentage?.top_10;
    if (top10 != null) {
      const pct = Number(top10);
      checks.push({
        label: 'Top 10 holders',
        level: pct > 50 ? 'warn' : 'ok',
        detail: `${pct.toFixed(1)}% of supply`,
      });
    }

    return NextResponse.json({
      symbol: token.symbol,
      payable: token.status === 'enabled',
      statusText:
        token.status === 'enabled'
          ? 'Eligible on FertPay'
          : 'Preview: payments with this token stay disabled until a swap route is validated',
      checks,
      source: 'CoinGecko on-chain data',
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
        }
