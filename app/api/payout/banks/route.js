import { NextResponse } from 'next/server';
import { isPayoutCurrency, FLW_COUNTRY } from '../../../../lib/payout/config';
import { listBanks } from '../../../../lib/payout/flutterwave';

export async function GET(req) {
  const currency = (new URL(req.url).searchParams.get('currency') || '').toLowerCase();
  if (!isPayoutCurrency(currency)) return NextResponse.json({ error: 'Payouts are not live for this currency.' }, { status: 400 });
  try {
    return NextResponse.json({ banks: await listBanks(FLW_COUNTRY[currency]) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
