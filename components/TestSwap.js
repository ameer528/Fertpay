'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import { VersionedTransaction } from '@solana/web3.js';
import { formatUnits } from '../lib/format';
import { addHistory, updateHistory } from '../lib/storage';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const toB64 = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};

export default function TestSwap({ quote, token, expired, recipient }) {
  const { publicKey, signTransaction } = useWallet();
  const [phase, setPhase] = useState('idle'); // idle | checking | ready | signing | confirming | done | failed
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [signature, setSignature] = useState('');
  const [chain, setChain] = useState('');
  const [result, setResult] = useState(null);
  const [agree, setAgree] = useState(false);

  if (!quote || !token || !publicKey || token.mint === USDC_MINT) return null;

  async function preflight() {
    setPhase('checking');
    setError('');
    setOrder(null);
    try {
      const r = await fetch(
        `/api/swap/order?mint=${token.mint}&amount=${quote.inRaw}&taker=${publicKey.toBase58()}`
      );
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      if (!j.simulation.ok) throw new Error('Preflight failed: ' + j.simulation.error);
      setOrder(j);
      setPhase('ready');
    } catch (e) {
      setError(e.message);
      setPhase('failed');
    }
  }

  async function run() {
    setPhase('signing');
    setError('');
    try {
      if (!signTransaction) throw new Error('This wallet cannot sign transactions.');
      const tx = VersionedTransaction.deserialize(toBytes(order.transaction));
      const signed = await signTransaction(tx); // the wallet asks the user to approve
      setPhase('confirming');
      const r = await fetch('/api/swap/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          signedTransaction: toB64(signed.serialize()),
          requestId: order.requestId,
        }),
      });
      const j = await r.json();
      if (j.error) throw new Error(j.error);

      const ok = j.status === 'Success';
      if (j.signature) {
        setSignature(j.signature);
        addHistory({
          id: j.signature,
          signature: j.signature,
          createdAt: Date.now(),
          kind: 'swap_test',
          currency: quote.currency,
          recipientAmount: quote.recipientAmount,
          recipient: recipient
            ? { bank: recipient.bank, accountName: recipient.accountName, last4: String(recipient.accountNumber).slice(-4) }
            : null,
          symbol: quote.symbol,
          mint: token.mint,
          decimals: quote.decimals,
          inRaw: j.totalInputAmount || quote.inRaw,
          outRaw: j.totalOutputAmount || quote.outRaw,
          status: ok ? 'submitted' : 'failed',
        });
      }
      if (!ok) throw new Error(`Swap failed (code ${j.code}). Nothing was lost.`);
      setResult(j);

      // Independent on-chain confirmation.
      for (let i = 0; i < 20; i++) {
        const s = await (await fetch(`/api/tx/status?signature=${j.signature}`)).json();
        if (s.err) {
          updateHistory(j.signature, { status: 'failed' });
          throw new Error('The transaction failed on-chain.');
        }
        if (s.status === 'confirmed' || s.status === 'finalized') {
          setChain(s.status);
          updateHistory(j.signature, { status: 'confirmed', chain: s.status });
          break;
        }
        await sleep(2000);
      }
      setPhase('done');
    } catch (e) {
      setError(e.message || 'Cancelled.');
      setPhase('failed');
    }
  }

  const busy = phase === 'checking' || phase === 'signing' || phase === 'confirming';

  return (
    <div className="card" style={{ margin: '16px 0 0' }}>
      <h2>Try the real swap</h2>
      <p className="muted">
        This runs the real conversion on Solana, but the USDC lands in <strong>your own wallet</strong>.
        No bank payout happens. Start with the free preflight check.
      </p>

      {(phase === 'idle' || phase === 'failed') && (
        <button className="btn full" disabled={busy || expired} onClick={preflight}>
          {expired ? 'Refresh the quote first' : 'Run preflight check (free)'}
        </button>
      )}
      {phase === 'checking' && <p className="muted">Building and simulating the transaction…</p>}
      {error && <p className="err">{error}</p>}

      {phase === 'ready' && order && (
        <>
          <p><span className="badge ok">Preflight passed</span></p>
          <p className="muted">
            Simulation succeeded on Solana. You would swap {formatUnits(quote.inRaw, quote.decimals)} {quote.symbol} and
            receive about {formatUnits(order.outAmount, 6)} USDC in your own wallet.
          </p>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', color: '#0F172A' }}>
            <input
              type="checkbox"
              style={{ width: 20, marginTop: 2 }}
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
            />
            <span>I understand this swaps my {quote.symbol} into USDC in my own wallet. No one is paid.</span>
          </label>
          <div className="actions">
            <button className="btn" disabled={!agree || busy} onClick={run}>Sign in wallet and swap</button>
          </div>
        </>
      )}

      {phase === 'signing' && <p className="muted">Approve the transaction in your wallet…</p>}
      {phase === 'confirming' && <p className="muted">Submitted. Confirming on Solana…</p>}

      {phase === 'done' && result && (
        <>
          <p>
            <span className={chain ? 'badge ok' : 'badge warn'}>
              {chain ? `Confirmed on Solana (${chain})` : 'Submitted, awaiting confirmation'}
            </span>
          </p>
          <div className="row">
            <span>Swapped</span>
            <span>{formatUnits(result.totalInputAmount || quote.inRaw, quote.decimals)} {quote.symbol}</span>
          </div>
          <div className="row">
            <span>Received</span>
            <span>{formatUnits(result.totalOutputAmount || '0', 6)} USDC</span>
          </div>
          {signature && (
            <p>
              <Link className="btn full" href={`/history/${signature}`}>View receipt</Link>
            </p>
          )}
          <p className="muted">
            In production, this USDC would go to FertPay's settlement account and a bank payout would follow.
            That part is not live yet, so this is a swap test, not a payment.
          </p>
        </>
      )}
    </div>
  );
          }
