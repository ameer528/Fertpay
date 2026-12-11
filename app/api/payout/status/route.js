import { NextResponse } from 'next/server';
import { getJson, setJson } from '../../../../lib/payout/store';
import { getTransfer } from '../../../../lib/payout/flutterwave';

function view(o) {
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

export async function GET(req) {
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
  try {
    const o = await getJson('order:' + id);
    if (!o) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    if (o.status === 'processing' && o.transferId) {
      const t = await getTransfer(o.transferId);
      if (t.status === 'SUCCESSFUL') o.status = 'completed';
      if (t.status === 'FAILED') { o.status = 'refund_needed'; o.error = t.message || 'The bank rejected the payout.'; }
      if (o.status !== 'processing') await setJson('order:' + id, o);
    }
    return NextResponse.json(view(o));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
