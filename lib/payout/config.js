// Server-only payout settings. Everything comes from environment variables (set in Vercel).
// Payouts stay OFF until PAYOUTS_LIVE=true AND every required key below is filled in.

import { isIntl } from './intl';

// Which Flutterwave country code serves each currency (used to load the bank list).
export const FLW_COUNTRY = { ghs: 'GH', kes: 'KE', zar: 'ZA' };

export const PAYOUT_CURRENCIES = (process.env.PAYOUT_CURRENCIES || 'ghs,kes,zar')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((c) => FLW_COUNTRY[c] || isIntl(c));

export const TREASURY = (process.env.TREASURY_WALLET || '').trim();
export const MAX_PAYOUT_USD = Number(process.env.MAX_PAYOUT_USD || 50); // per payment, keep small while testing
export const MARGIN_BPS = Number(process.env.PAYOUT_MARGIN_BPS || 100); // 1% cushion for rate moves
export const ORDER_MINUTES = 15;
export const DEPOSIT_TOLERANCE_BPS = 20; // accept deposits up to 0.2% under (rounding)

export function missingSetup() {
  const need = {
    PAYOUTS_LIVE: process.env.PAYOUTS_LIVE === 'true',
    TREASURY_WALLET: !!TREASURY,
    FLW_SECRET_KEY: !!(process.env.FLW_SECRET_KEY || '').trim(),
    FLW_WEBHOOK_HASH: !!(process.env.FLW_WEBHOOK_HASH || '').trim(),
    UPSTASH_REDIS_REST_URL: !!(process.env.UPSTASH_REDIS_REST_URL || '').trim(),
    UPSTASH_REDIS_REST_TOKEN: !!(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim(),
  };
  return Object.keys(need).filter((k) => !need[k]);
}

export const payoutsLive = () => missingSetup().length === 0;
export const isPayoutCurrency = (c) => payoutsLive() && PAYOUT_CURRENCIES.includes(c);
