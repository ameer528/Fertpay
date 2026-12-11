'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import TopNav from '../../../components/TopNav';
import { getHistory, updateHistory } from '../../../lib/storage';
import { fmtFiat } from '../../../lib/currencies';
import { formatUnits } from '../../../lib/format';

export default function ReceiptPage() {
  const params = useParams();
  const id = decodeURIComponent(String(params.id || ''));
  const [entry, setEntry] = useState(undefined);
  const [msg, setMsg] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setEntry(getHistory().find((x) => x.id === id) || null);
  }, [id]);

  async function recheck() {
    setChecking(true);
    setMsg('');
    try {
      const s = await (await fetch(`/api/tx/status?signature=${entry.signature}`)).json();
      if (s.error) throw new Error(s.error);
      if (s.err) {
        updateHistory(entry.id, { status: 'failed' });
        setEntry({ ...entry, status: 'failed' });
        setMsg('The transaction failed on-chain.');
      } else if (s.status === 'confirmed' || s.status === 'finalized') {
        updateHistory(entry.id, { status: 'confirmed', chain: s.status });
        setEntry({ ...entry, status: 'confirmed', chain: s.status });
        setMsg('Confirmed on Solana.');
      } else {
        setMsg(`Not confirmed yet (${s.status}).`);
      }
    } catch {
      setMsg('Could not check right now. Try again.');
    }
    setChecking(false);
  }

  return (
    <>
      <TopNav />
      <main className="wrap">
        <Link href="/history" className="noprint muted">← Back to history</Link>
        {entry === undefined && <p className="muted">Loading…</p>}
        {entry === null && (
          <div className="card">
            <p>This receipt isn't on this device. History is stored only in the browser where the swap was made.</p>
          </div>
        )}
        {entry && (
          <div className="card">
            <h2>Swap test receipt</h2>
            <p>
              <span className={'badge ' + (entry.status === 'confirmed' ? 'ok' : entry.status === 'failed' ? 'warn' : '')}>
                {entry.status === 'submitted' ? 'Pending confirmation' : entry.status === 'confirmed' ? 'Confirmed on Solana' : 'Failed'}
              </span>
            </p>
            <div className="row"><span>Date</span><span>{new Date(entry.createdAt).toLocaleString()}</span></div>
            <div className="row"><span>Swapped</span><strong>{formatUnits(entry.inRaw, entry.decimals)} {entry.symbol}</strong></div>
            <div className="row"><span>Received in your wallet</span><strong>{formatUnits(entry.outRaw, 6)} USDC</strong></div>
            <div className="row"><span>Quoted for recipient amount</span><span>{fmtFiat(entry.recipientAmount, entry.currency)}</span></div>
            {entry.recipient && (
              <div className="row">
                <span>Intended recipient</span>
                <span>{entry.recipient.accountName} · {entry.recipient.bank} · ••••{entry.recipient.last4}</span>
              </div>
            )}
            <div className="row"><span>Network</span><span>Solana</span></div>
            <div className="row">
              <span>Transaction</span>
              <a href={`https://solscan.io/tx/${entry.signature}`} target="_blank" rel="noopener noreferrer">
                {entry.signature.slice(0, 8)}…{entry.signature.slice(-8)}
              </a>
            </div>
            <div className="row"><span>Bank payout</span><span>None: not live yet</span></div>
            <div className="notice">
              This is a record of a swap test on Solana. No money was sent to any bank account and no one was paid.
              It is not a bank statement.
            </div>
            {msg && <p className="muted">{msg}</p>}
            <div className="actions noprint">
              <button className="btn ghost" disabled={checking} onClick={recheck}>Check status</button>
              <button className="btn" onClick={() => window.print()}>Print / Save as PDF</button>
            </div>
          </div>
        )}
      </main>
    </>
  );
          }
