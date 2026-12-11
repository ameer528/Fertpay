'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction, TransactionInstruction, VersionedTransaction } from '@solana/web3.js';
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { Buffer } from 'buffer';
import { fmtFiat } from '../lib/currencies';
import { formatUnits } from '../lib/format';
import { addHistory } from '../lib/storage';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const toB64 = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const getJson = async (url, opts) => {
  const r = await fetch(url, opts);
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
};
const post = (url, body) =>
  getJson(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Real payment: (1) lock the price, (2) swap to USDC if needed, (3) send USDC to FertPay, (4) bank payout.
export default function PayoutFlow({ token, currency, amount, recipient, treasury }) {
  const { publicKey, signTransaction } = useWallet();
  const wallet = publicKey ? publicKey.toBase58() : null;

  const [order, setOrder] = useState(null);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [agree, setAgree] = useState(false);
  const [phase, setPhase] = useState('review'); // review | swapping | sending | confirming | processing | done | failed
  const [swapped, setSwapped] = useState(false);
  const [final, setFinal] = useState(null);
  const orderRef = useRef(null);

  async function prepare() {
    setLoading(true);
    setError('');
    setOrder(null);
    setQuote(null);
    try {
      const o = await post('/api/payout/create', {
        currency,
        amount,
        wallet,
        bankCode: recipient.bankCode || 'INTL',
        intl: recipient.intl || undefined,
        bankName: recipient.bank,
        accountNumber: recipient.accountNumber,
        accountName: recipient.accountName,
      });
      orderRef.current = o;
      setOrder(o);
      // Slightly over-ask (0.3%) so swap rounding can never leave us short.
      const need = Math.ceil(o.grossFiat * 1.003);
      const q = await getJson(`/api/quote?mint=${token.mint}&currency=${currency}&amount=${need}`);
      setQuote(q);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (wallet && token) prepare();
    // eslint-disable-next-line
  }, [wallet, token && token.mint, currency, amount]);

  const isUsdc = token.mint === USDC_MINT;
  const enough = quote ? BigInt(token.raw) >= BigInt(quote.inRaw) : null;
  const quoteExpired = quote && Date.now() > quote.validUntil;

  async function pollTx(sig) {
    for (let i = 0; i < 25; i++) {
      const s = await getJson(`/api/tx/status?signature=${sig}`);
      if (s.err) throw new Error('The transaction failed on Solana.');
      if (s.status === 'confirmed' || s.status === 'finalized') return;
      await sleep(2000);
    }
    throw new Error('Solana is slow right now. Your funds are safe. Try again in a minute.');
  }

  async function doSwap() {
    let q = quote;
    if (Date.now() > q.validUntil) {
      const need = Math.ceil(orderRef.current.grossFiat * 1.003);
      q = await getJson(`/api/quote?mint=${token.mint}&currency=${currency}&amount=${need}`);
      setQuote(q);
    }
    const sw = await getJson(`/api/swap/order?mint=${token.mint}&amount=${q.inRaw}&taker=${wallet}`);
    if (!sw.simulation.ok) throw new Error('Preflight failed: ' + sw.simulation.error);
    const signed = await signTransaction(VersionedTransaction.deserialize(toBytes(sw.transaction)));
    const ex = await post('/api/swap/execute', { signedTransaction: toB64(signed.serialize()), requestId: sw.requestId });
    if (ex.status !== 'Success') throw new Error(`Swap failed (code ${ex.code}). Nothing was lost.`);
    await pollTx(ex.signature);
  }

  async function sendUsdc() {
    const o = orderRef.current;
    const owner = new PublicKey(wallet);
    const dest = new PublicKey(o.treasury);
    const mint = new PublicKey(USDC_MINT);
    const from = getAssociatedTokenAddressSync(mint, owner);
    const to = getAssociatedTokenAddressSync(mint, dest);
    const { blockhash } = await getJson('/api/tx/blockhash');

    const tx = new Transaction({ feePayer: owner, recentBlockhash: blockhash });
    // The order id goes into the transaction so the payment can be matched to this order only.
    tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [], data: Buffer.from(o.id) }));
    tx.add(createTransferCheckedInstruction(from, mint, to, owner, BigInt(o.usdcRaw), 6));

    const signed = await signTransaction(tx);
    const { signature } = await post('/api/tx/send', { signedTransaction: toB64(signed.serialize()) });
    return signature;
  }

  async function confirmPayout(signature) {
    for (let i = 0; i < 6; i++) {
      const r = await post('/api/payout/confirm', { orderId: orderRef.current.id, signature });
      if (r.status !== 'waiting_chain') return r;
    }
    throw new Error('Still waiting for Solana. Your USDC was sent. Reload this page in a minute and check History.');
  }

  async function pay() {
    setError('');
    try {
      if (!signTransaction) throw new Error('This wallet cannot sign transactions.');
      if (Date.now() > orderRef.current.expiresAt) throw new Error('This order expired. Refresh and start again.');

      if (!isUsdc && !swapped) {
        setPhase('swapping');
        await doSwap();
        setSwapped(true);
      }
      setPhase('sending');
      const signature = await sendUsdc();
      setPhase('confirming');
      let r = await confirmPayout(signature);

      addHistory({
        id: signature,
        signature,
        createdAt: Date.now(),
        kind: 'payout',
        orderId: orderRef.current.id,
        currency,
        recipientAmount: amount,
        recipient: { bank: recipient.bank, accountName: recipient.accountName, last4: recipient.accountNumber.slice(-4) },
        symbol: quote.symbol,
        mint: token.mint,
        decimals: quote.decimals,
        inRaw: quote.inRaw,
        outRaw: orderRef.current.usdcRaw,
        status: 'confirmed',
      });

      setPhase('processing');
      for (let i = 0; i < 30 && r.status === 'processing'; i++) {
        await sleep(4000);
        r = await getJson(`/api/payout/status?id=${orderRef.current.id}`);
      }
      setFinal(r);
      setPhase(r.status === 'refund_needed' ? 'failed' : 'done');
    } catch (e) {
      setError(e.message || 'Cancelled.');
      setPhase('review');
    }
  }

  const busy = ['swapping', 'sending', 'confirming', 'processing'].includes(phase);

  return (
    <div style={{ marginTop: 8 }}>
      <div className="quotehero">
        <div className="muted">They receive</div>
        <div className="bignum">{fmtFiat(amount, currency)}</div>
        <div className="muted">{recipient.accountName} · {recipient.bank} · ••••{recipient.accountNumber.slice(-4)}</div>
        <div className="dn">↓</div>
        <div className="muted">You pay</div>
        <div className="bignum blue">
          {quote ? `${formatUnits(quote.inRaw, quote.decimals)} ${quote.symbol}` : loading ? '…' : '—'}
        </div>
      </div>

      {loading && <p className="muted">Locking your price…</p>}
      {error && <p className="err">{error}</p>}

      {order && quote && (
        <div className="card">
          <div className="row"><span>Recipient gets</span><span>{fmtFiat(amount, currency)}</span></div>
          <div className="row"><span>Bank payout fee</span><span>{fmtFiat(order.feeFiat, currency)}</span></div>
          <div className="row"><span>Rate cushion</span><span>1%</span></div>
          <div className="row"><span>Swap cost vs market</span><span>{quote.swapCostPct.toFixed(2)}%</span></div>
          <div className="row"><span>1 USDC =</span><span>{fmtFiat(order.usdcFiat, currency)}</span></div>
          <div className="row"><span>USDC sent to FertPay</span><span>{formatUnits(order.usdcRaw, 6)} USDC</span></div>
          <div className="row">
            <span>Your balance</span>
            <span>
              {formatUnits(token.raw, token.decimals)}{' '}
              <span className={enough ? 'badge ok' : 'badge warn'}>{enough ? 'Enough' : 'Not enough'}</span>
            </span>
          </div>
          <p className="muted">Keep a little SOL in your wallet for network fees. Bank payments cannot be reversed, so double-check the account details.</p>
        </div>
      )}

      {phase === 'review' && order && quote && (
        <>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', color: '#C3CBD8', margin: '12px 0' }}>
            <input type="checkbox" style={{ width: 20, marginTop: 2 }} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>
              The account number and name are correct. I understand FertPay cannot check the name with the bank
              and that the payment can't be reversed.
            </span>
          </label>
          <button className="btn full" disabled={!agree || !enough || busy} onClick={pay}>
            {swapped ? 'Send USDC and pay' : 'Pay now'}
          </button>
          {swapped && <p className="muted">Your swap is done. Your USDC is in your wallet. Tap to finish the payment.</p>}
          {quoteExpired && <button className="btn ghost full" style={{ marginTop: 10 }} onClick={prepare}>Refresh price</button>}
        </>
      )}
      {phase === 'review' && !loading && (error || !order) && (
        <button className="btn ghost full" onClick={prepare}>Try again</button>
      )}

      {phase === 'swapping' && <p className="muted">Step 1 of 2: approve the swap in your wallet…</p>}
      {phase === 'sending' && <p className="muted">{isUsdc ? 'Approve' : 'Step 2 of 2: approve'} sending USDC in your wallet…</p>}
      {phase === 'confirming' && <p className="muted">Checking your payment on Solana…</p>}
      {phase === 'processing' && <p className="muted">USDC received. Sending money to the bank…</p>}

      {phase === 'done' && final && (
        <div className="card">
          <p>
            <span className={final.status === 'completed' ? 'badge ok' : 'badge warn'}>
              {final.status === 'completed' ? 'Paid' : 'Sent to the bank, waiting for final confirmation'}
            </span>
          </p>
          <p>{fmtFiat(final.amount, final.currency)} to {final.recipientName} · {final.bankName} · ••••{final.last4}</p>
          <Link className="btn full" href="/history">View history</Link>
        </div>
      )}
      {phase === 'failed' && final && (
        <div className="notice">
          <strong>Your USDC arrived but the bank payout did not go through.</strong> {final.problem}
          <br />Your money is safe. Contact FertPay support with order <code>{orderRef.current.id}</code> for a refund or retry.
        </div>
      )}
    </div>
  );
           }
