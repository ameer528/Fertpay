import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { getJson, setJson, setOnce, listOrderKeys, getManyJson } from '../../../lib/payout/store';
import { createTransfer } from '../../../lib/payout/flutterwave';
import { verifyDeposit } from '../../../lib/payout/verify';
import { isPayoutCurrency } from '../../../lib/payout/config';

export const maxDuration = 30;

function passwordOk(p) {
  const mine = process.env.ADMIN_PASSWORD || '';
  if (mine.length < 12) return false;
  const a = Buffer.from(String(p || ''));
  const b = Buffer.from(mine);
  return a.length === b.length && timingSafeEqual(a, b);
}

const summary = (o) => ({
  id: o.id,
  createdAt: o.createdAt,
  status: o.status,
  currency: o.currency,
  amount: o.amount,
  usdcRaw: o.usdcRaw,
  receivedRaw: o.receivedRaw || null,
  wallet: o.wallet,
  recipient: {
    bankName: o.recipient.bankName,
    accountNumber: o.recipient.accountNumber,
    accountName: o.recipient.accountName,
  },
  depositSignature: o.depositSignature || null,
  error: o.error || null,
  transferId: o.transferId || null,
  retries: o.retries || 0,
  note: o.note || null,
});

async function sendPayout(order, reference) {
  try {
    const t = await createTransfer({
      reference,
      amount: order.amount,
      currency: order.currency,
      bankCode: order.recipient.bankCode,
      accountNumber: order.recipient.accountNumber,
      accountName: order.recipient.accountName,
      intl: order.recipient.intl,
    });
    order.transferId = t.id;
    order.transferStatus = t.status;
    order.error = null;
    order.status = t.status === 'FAILED' ? 'refund_needed' : 'processing';
  } catch (e) {
    order.status = 'refund_needed';
    order.error = e.message;
  }
}

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = null; }
  if (!b) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  if ((process.env.ADMIN_PASSWORD || '').length < 12) {
    return NextResponse.json({ error: 'Set ADMIN_PASSWORD in Vercel first (at least 12 characters).' }, { status: 503 });
  }
  if (!(process.env.UPSTASH_REDIS_REST_URL || '').trim() || !(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()) {
    return NextResponse.json({ error: 'The database is not connected. Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in Vercel, then redeploy.' }, { status: 503 });
  }

  try {
    if (!(await setOnce('adminthrottle', '1', 1))) {
      return NextResponse.json({ error: 'Too many tries. Wait a second.' }, { status: 429 });
    }
    if (!passwordOk(b.password)) return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });

    if (b.action === 'list') {
      const keys = await listOrderKeys();
      const orders = (await getManyJson(keys)).filter(Boolean).sort((x, y) => y.createdAt - x.createdAt).slice(0, 100);
      return NextResponse.json({ orders: orders.map(summary) });
    }

    const id = String(b.orderId || '');
    if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Invalid order.' }, { status: 400 });
    const order = await getJson('order:' + id);
    if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

    if (b.action === 'retry') {
      if (order.status !== 'refund_needed') return NextResponse.json({ error: 'This order is not waiting for a retry.' }, { status: 400 });
      if (!isPayoutCurrency(order.currency)) return NextResponse.json({ error: 'Payouts are not live for this currency.' }, { status: 400 });
      const n = (order.retries || 0) + 1;
      if (!(await setOnce(`retry:${id}:${n}`, '1'))) return NextResponse.json({ error: 'Already retrying. Refresh.' }, { status: 409 });
      order.retries = n;
      await sendPayout(order, `fp_${id}_r${n}`);
      await setJson('order:' + id, order);
      return NextResponse.json({ order: summary(order) });
    }

    if (b.action === 'refunded') {
      if (order.status !== 'refund_needed') return NextResponse.json({ error: 'Only failed payouts can be marked refunded.' }, { status: 400 });
      order.status = 'refunded';
      order.note = String(b.note || '').slice(0, 300) || 'Refunded manually.';
      await setJson('order:' + id, order);
      return NextResponse.json({ order: summary(order) });
    }

    if (b.action === 'recheck') {
      // For a customer who sent USDC but the app never confirmed it (e.g. they closed the page).
      const signature = String(b.signature || '').trim();
      if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature)) return NextResponse.json({ error: 'That does not look like a Solana transaction signature.' }, { status: 400 });
      if (order.status !== 'awaiting_deposit') return NextResponse.json({ error: 'This order was already handled.' }, { status: 400 });
      if (!isPayoutCurrency(order.currency)) return NextResponse.json({ error: 'Payouts are not live for this currency.' }, { status: 400 });
      const v = await verifyDeposit(order, signature);
      if (v.state === 'pending') return NextResponse.json({ error: 'Solana cannot find that transaction yet.' }, { status: 400 });
      if (v.state === 'invalid') return NextResponse.json({ error: v.reason }, { status: 400 });
      if (!(await setOnce('sig:' + signature, id))) return NextResponse.json({ error: 'This transaction was already used.' }, { status: 409 });
      if (!(await setOnce('paylock:' + id, '1'))) return NextResponse.json({ error: 'This order is already being paid.' }, { status: 409 });
      order.depositSignature = signature;
      order.receivedRaw = v.received;
      await sendPayout(order, 'fp_' + id);
      await setJson('order:' + id, order);
      return NextResponse.json({ order: summary(order) });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
        }
