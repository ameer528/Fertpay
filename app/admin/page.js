'use client';
import { useState } from 'react';
import { formatUnits } from '../../lib/format';
import { fmtFiat } from '../../lib/currencies';

const LABEL = {
  refund_needed: 'Needs you',
  awaiting_deposit: 'Waiting for USDC',
  processing: 'Paying out',
  completed: 'Paid',
  refunded: 'Refunded',
};
const BADGE = { refund_needed: 'badge warn', completed: 'badge ok', refunded: 'badge ok' };

export default function AdminPage() {
  const [password, setPassword] = useState('');
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('attention');
  const [inputs, setInputs] = useState({});

  async function call(body) {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password, ...body }),
      });
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      return j;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    const j = await call({ action: 'list' });
    if (j) setOrders(j.orders);
  }

  async function act(orderId, action, extra = {}) {
    const j = await call({ action, orderId, ...extra });
    if (j) await load();
  }

  const setInput = (id, v) => setInputs((s) => ({ ...s, [id]: v }));
  const shown = orders ? (tab === 'attention' ? orders.filter((o) => o.status === 'refund_needed') : orders) : [];
  const attention = orders ? orders.filter((o) => o.status === 'refund_needed').length : 0;

  if (!orders) {
    return (
      <main className="wrap" style={{ paddingTop: 24 }}>
        <h1>FertPay admin</h1>
        <div className="card">
          <label htmlFor="pw">Admin password</label>
          <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="err">{error}</p>}
          <button className="btn full" disabled={busy || !password} onClick={load} style={{ marginTop: 12 }}>
            {busy ? 'Checking…' : 'Open'}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap" style={{ paddingTop: 16 }}>
      <h1>FertPay admin</h1>
      <div className="pills">
        <button className={'pill' + (tab === 'attention' ? ' on' : '')} onClick={() => setTab('attention')}>
          Needs you ({attention})
        </button>
        <button className={'pill' + (tab === 'all' ? ' on' : '')} onClick={() => setTab('all')}>
          All recent
        </button>
        <button className="pill" disabled={busy} onClick={load}>Refresh</button>
      </div>
      {error && <p className="err">{error}</p>}
      {shown.length === 0 && <p className="muted">{tab === 'attention' ? 'Nothing needs you right now.' : 'No orders yet.'}</p>}

      {shown.map((o) => (
        <div className="card" key={o.id}>
          <div className="row" style={{ border: 0, padding: 0 }}>
            <strong>{fmtFiat(o.amount, o.currency)}</strong>
            <span className={BADGE[o.status] || 'badge'}>{LABEL[o.status] || o.status}</span>
          </div>
          <p className="muted">{new Date(o.createdAt).toLocaleString()}</p>
          <p>
            To: {o.recipient.accountName}<br />
            {o.recipient.bankName} · {o.recipient.accountNumber}
          </p>
          <p className="muted" style={{ wordBreak: 'break-all' }}>
            Customer wallet: {o.wallet}<br />
            USDC due: {formatUnits(o.usdcRaw, 6)}
            {o.receivedRaw ? ` · received: ${formatUnits(o.receivedRaw, 6)}` : ''}
            <br />Order: {o.id}
            {o.depositSignature && <><br />Deposit: {o.depositSignature}</>}
            {o.retries > 0 && <><br />Retries: {o.retries}</>}
          </p>
          {o.error && <p className="err">{o.error}</p>}
          {o.note && <p className="muted">Note: {o.note}</p>}

          {o.status === 'refund_needed' && (
            <>
              <button className="btn full" disabled={busy} onClick={() => act(o.id, 'retry')}>Retry the bank payout</button>
              <p className="muted" style={{ marginTop: 14 }}>
                Or refund by hand: in Phantom, send {formatUnits(o.receivedRaw || o.usdcRaw, 6)} USDC from your treasury
                wallet to the customer wallet above, then mark it here.
              </p>
              <input
                placeholder="Note (e.g. refund transaction link)"
                value={inputs[o.id] || ''}
                onChange={(e) => setInput(o.id, e.target.value)}
              />
              <button
                className="btn ghost full"
                style={{ marginTop: 8 }}
                disabled={busy}
                onClick={() => act(o.id, 'refunded', { note: inputs[o.id] || '' })}
              >
                I refunded the customer
              </button>
            </>
          )}

          {o.status === 'awaiting_deposit' && (
            <>
              <p className="muted">
                If this customer says they paid but it never went through, find their USDC transfer to your treasury
                wallet in Phantom or Solscan and paste the transaction signature here.
              </p>
              <input
                placeholder="Transaction signature"
                value={inputs[o.id] || ''}
                onChange={(e) => setInput(o.id, e.target.value)}
              />
              <button
                className="btn ghost full"
                style={{ marginTop: 8 }}
                disabled={busy || !(inputs[o.id] || '').trim()}
                onClick={() => act(o.id, 'recheck', { signature: (inputs[o.id] || '').trim() })}
              >
                Check deposit and pay
              </button>
            </>
          )}
        </div>
      ))}
    </main>
  );
    }
