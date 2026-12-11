import { NextResponse } from 'next/server';
import { getJson, setJson, setOnce } from '../../../../lib/payout/store';
import { verifyDeposit } from '../../../../lib/payout/verify';
import { createTransfer } from '../../../../lib/payout/flutterwave';
import { isPayoutCurrency } from '../../../../lib/payout/config';

export const maxDuration = 30;

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = null; }
  const id = b && String(b.orderId || '');
  const signature = b && String(b.signature || '');
  if (!/^[0-9a-f-]{36}$/.test(id || '') || !/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature || '')) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  try {
    const order = await getJson('order:' + id);
    if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    if (order.status !== 'awaiting_deposit') return NextResponse.json(publicView(order)); // already handled, safe to repeat
    if (!isPayoutCurrency(order.currency)) return NextResponse.json({ error: 'Payouts are not live for this currency.' }, { status: 400 });

    // Wait up to ~20s for the transaction to show up on Solana.
    let v = { state: 'pending' };
    for (let i = 0; i < 7; i++) {
      v = await verifyDeposit(order, signature);
      if (v.state !== 'pending') break;
      await new Promise((r) => setTimeout(r, 3000));
    }
    if (v.state === 'pending') return NextResponse.json({ status: 'waiting_chain' });
    if (v.state === 'invalid') return NextResponse.json({ error: v.reason }, { status: 400 });

    // Double-pay locks: one signature can only be used once, and one order can only be paid once.
    if (!(await setOnce('sig:' + signature, id))) {
      return NextResponse.json({ error: 'This transaction was already used.' }, { status: 409 });
    }
    if (!(await setOnce('paylock:' + id, '1'))) {
      return NextResponse.json({ status: 'processing' });
    }

    order.status = 'processing';
    order.depositSignature = signature;
    order.receivedRaw = v.received;
    await setJson('order:' + id, order);

    try {
      const t = await createTransfer({
        reference: 'fp_' + id,
        amount: order.amount,
        currency: order.currency,
        bankCode: order.recipient.bankCode,
        accountNumber: order.recipient.accountNumber,
        accountName: order.recipient.accountName,
      });
      order.transferId = t.id;
      order.transferStatus = t.status;
      if (t.status === 'FAILED') order.status = 'refund_needed';
    } catch (e) {
      // The USDC is already in the treasury but the payout was refused. A human must refund or retry this one.
      order.status = 'refund_needed';
      order.error = e.message;
    }
    await setJson('order:' + id, order);
    return NextResponse.json(publicView(order));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}

function publicView(o) {
  return {
    status: o.status,
    currency: o.currency,
    amount: o.amount,
    recipientName: o.recipient.accountName,
    bankName: o.recipient.bankName,
    last4: o.recipient.accountNumber.slice(-4),
    depositSignature: o.depositSignature || null,
    problem: o.status === 'refund_needed' ? (o.error || 'The payout was refused.') : null,
  };
                                                         }
