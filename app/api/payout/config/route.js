import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
import { payoutsLive, PAYOUT_CURRENCIES, TREASURY, MAX_PAYOUT_USD } from '../../../../lib/payout/config';

// Tells the app which currencies can really be paid out right now.
export async function GET() {
  const live = payoutsLive();
  return NextResponse.json({
    live,
    currencies: live ? PAYOUT_CURRENCIES : [],
    treasury: live ? TREASURY : null,
    maxUsd: MAX_PAYOUT_USD,
  });
}
