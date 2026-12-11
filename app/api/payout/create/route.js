import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { cg } from '../../../../lib/coingecko';
import { BASE58, USDC_DECIMALS } from '../../../../lib/solana';
import { isPayoutCurrency, TREASURY, MAX_PAYOUT_USD, MARGIN_BPS, ORDER_MINUTES } from '../../../../lib/payout/config';
import { transferFee } from '../../../../lib/payout/flutterwave';
import { setJson, setOnce } from '../../../../lib/payout/store';
import { isIntl, validateIntl } from '../../../../lib/payout/intl';

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = null; }
  if (!b) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const currency = String(b.currency || '').toLowerCase();
  const amount = Number(b.amount);
  const wallet = String(b.wallet || '');
  const intlMode = isIntl(currency);
  const bankCode = intlMode ? 'INTL' : String(b.bankCode || '');
  const bankName = String(b.bankName || '').slice(0, 80);
  const accountNumber = String(b.accountNumber || '');
  const accountName = String(b.accountName || '').trim().slice(0, 80);

  if (!isPayoutCurrency(currency)) return NextResponse.json({ error: 'Payouts are not live for this currency.' }, { status: 400 });
  if (!Number.isInteger(amount) || amount <= 0) return NextResponse.json({ error: 'Invalid amount.' }, { status: 400 });
  if (!BASE58.test(wallet)) return NextResponse.json({ error: 'Invalid wallet.' }, { status: 400 });
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(bankCode)) return NextResponse.json({ error: 'Choose a bank.' }, { status: 400 });
  if (!/^[A-Za-z0-9]{6,34}$/.test(accountNumber)) return NextResponse.json({ error: 'Invalid account number.' }, { status: 400 });
  if (accountName.length < 2) return NextResponse.json({ error: 'Enter the account name.' }, { status: 400 });

  let intl = null;
  if (intlMode) {
    const i = b.intl || {};
    const clean = (v, n) => String(v || '').trim().slice(0, n);
    intl = {
      bankName,
      routing: clean(i.routing, 12),
      swift: clean(i.swift, 11).toUpperCase(),
      accountType: clean(i.accountType, 12).toLowerCase(),
      street: clean(i.street, 80),
      city: clean(i.city, 60),
      postal: clean(i.postal, 12),
      country: clean(i.country, 2).toUpperCase(),
    };
    const problem = validateIntl(currency, { ...intl, accountNumber });
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  try {
    // One new order per wallet every 10 seconds (basic abuse guard).
    if (!(await setOnce('rl:' + wallet, '1', 10))) {
      return NextResponse.json({ error: 'Please wait a few seconds and try again.' }, { status: 429 });
    }

    const rates = await cg(`/simple/price?ids=usd-coin&vs_currencies=${currency},usd`, 30);
    const usdcFiat = rates['usd-coin'] && rates['usd-coin'][currency];
    const usdcUsd = rates['usd-coin'] && rates['usd-coin'].usd;
    if (!usdcFiat || !usdcUsd) throw new Error('Live rate unavailable for this currency.');

    const maxFiat = (MAX_PAYOUT_USD / usdcUsd) * usdcFiat;
    if (amount > maxFiat) {
      return NextResponse.json(
        { error: `The limit during testing is about $${MAX_PAYOUT_USD} per payment.` },
        { status: 400 }
      );
    }

    const feeFiat = await transferFee(amount, currency);
    // Customer pays the payout fee and a small cushion, so the recipient always gets the full amount.
    const grossFiat = Math.ceil((amount + feeFiat) * (1 + MARGIN_BPS / 10000));
    const usdcRaw = BigInt(Math.ceil((grossFiat / usdcFiat) * 10 ** USDC_DECIMALS));

    const order = {
      id: randomUUID(),
      createdAt: Date.now(),
      expiresAt: Date.now() + ORDER_MINUTES * 60000,
      status: 'awaiting_deposit', // awaiting_deposit | processing | completed | failed | refund_needed
      currency,
      amount,
      feeFiat,
      grossFiat,
      usdcRaw: usdcRaw.toString(),
      usdcFiat,
      wallet,
      recipient: { bankCode, bankName, accountNumber: accountNumber.toUpperCase(), accountName, intl },
    };
    await setJson('order:' + order.id, order);

    return NextResponse.json({
      id: order.id,
      expiresAt: order.expiresAt,
      treasury: TREASURY,
      amount,
      feeFiat,
      grossFiat,
      usdcRaw: order.usdcRaw,
      usdcFiat,
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
