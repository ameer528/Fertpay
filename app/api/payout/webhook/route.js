import { NextResponse } from 'next/server';
import { getJson, setJson } from '../../../../lib/payout/store';
import { getTransfer, webhookOk } from '../../../../lib/payout/flutterwave';

// Flutterwave calls this when a payout finishes. We re-check with Flutterwave before believing it.
export async function POST(req) {
  if (!webhookOk(req)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  let b;
  try { b = await req.json(); } catch { b = null; }
  const d = b && b.data;
  const ref = d && typeof d.reference === 'string' ? d.reference : '';
  if (!ref.startsWith('fp_') || !d.id) return NextResponse.json({ ok: true });

  try {
    const id = ref.slice(3, 39); // the order id is always 36 characters
    const o = await getJson('order:' + id);
    if (!o || o.status !== 'processing') return NextResponse.json({ ok: true });
    const t = await getTransfer(d.id);
    if (t.status === 'SUCCESSFUL') o.status = 'completed';
    else if (t.status === 'FAILED') { o.status = 'refund_needed'; o.error = t.message || 'The bank rejected the payout.'; }
    else return NextResponse.json({ ok: true });
    await setJson('order:' + id, o);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
