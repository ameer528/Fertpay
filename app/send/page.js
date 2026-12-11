'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import WalletButton from '../../components/WalletButton';
import { CURRENCIES, fmtFiat } from '../../lib/currencies';
import { formatUnits } from '../../lib/format';
import TestSwap from '../../components/TestSwap';

const STEP_NAMES = ['Amount', 'Recipient', 'Pay with', 'Quote'];
const SOL_MINT = 'So11111111111111111111111111111111111111112';

function Logo({ src, symbol }) {
  const box = { width: 28, height: 28, borderRadius: 14, flexShrink: 0 };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" style={{ ...box, objectFit: 'cover' }} />;
  }
  return (
    <span style={{ ...box, background: '#E2E8F0', color: '#334155', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      {String(symbol).slice(0, 2).toUpperCase()}
    </span>
  );
}

export default function SendPage() {
  const { publicKey } = useWallet();
  const address = publicKey ? publicKey.toBase58() : null;

  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState('ngn');
  const [amount, setAmount] = useState('');
  const [bank, setBank] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [tokens, setTokens] = useState(null);
  const [tokensError, setTokensError] = useState('');
  const [search, setSearch] = useState('');
  const [mint, setMint] = useState(null);
  const [check, setCheck] = useState(null);
  const [checkError, setCheckError] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [now, setNow] = useState(Date.now());

  const cur = CURRENCIES.find((c) => c.code === currency);
  const isNgn = currency === 'ngn';

  useEffect(() => {
    setTokens(null);
    setTokensError('');
    if (!address) return;
    let live = true;
    fetch(`/api/wallet/tokens?address=${address}&currency=${currency}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        if (j.error) setTokensError(j.error);
        else setTokens(j.tokens);
      })
      .catch(() => live && setTokensError('Could not read your wallet.'));
    return () => { live = false; };
  }, [address, currency]);

  useEffect(() => {
    setCheck(null);
    setCheckError('');
    if (!mint) return;
    let live = true;
    fetch(`/api/tokens/${mint}/check`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        if (j.error) setCheckError(j.error);
        else setCheck(j);
      })
      .catch(() => live && setCheckError('Could not run the token check.'));
    return () => { live = false; };
  }, [mint]);

  function getQuote() {
    setQuoting(true);
    setQuoteError('');
    fetch(`/api/quote?mint=${mint}&currency=${currency}&amount=${amount}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.error) { setQuote(null); setQuoteError(j.error); }
        else setQuote(j);
      })
      .catch(() => setQuoteError('Could not get a quote.'))
      .finally(() => setQuoting(false));
  }

  useEffect(() => {
    if (step !== 3 || !mint) return;
    setQuote(null);
    getQuote();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step, mint, currency, amount]);

  const amt = /^\d+$/.test(amount) ? Number(amount) : 0;
  const amountOk = amt > 0;
  const acctOk = isNgn ? /^\d{10}$/.test(accountNumber) : /^[A-Za-z0-9]{6,34}$/.test(accountNumber);
  const recipientOk = bank.trim().length > 1 && acctOk && accountName.trim().length > 1;

  const token = tokens && mint ? tokens.find((t) => t.mint === mint && t.eligible) || null : null;
  const q = search.trim().toLowerCase();
  const matches = (t) =>
    !q || t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.mint.toLowerCase() === q;
  const eligible = tokens ? tokens.filter((t) => t.eligible && matches(t)) : [];
  const unavailable = tokens ? tokens.filter((t) => !t.eligible && matches(t)) : [];

  // Keep a little SOL back for network fees.
  const reserve = token && token.mint === SOL_MINT ? BigInt(10000000) : BigInt(0);
  const enough = token && quote ? BigInt(token.raw) - reserve >= BigInt(quote.inRaw) : null;
  const secondsLeft = quote ? Math.max(0, Math.ceil((quote.validUntil - now) / 1000)) : 0;
  const expired = quote && secondsLeft === 0;

  return (
    <>
      <nav className="nav">
        <Link href="/" className="logo">Fert<span>Pay</span></Link>
        <WalletButton />
      </nav>
      <main className="wrap">
        <div className="steps">
          {STEP_NAMES.map((s, i) => <div key={s} className={i <= step ? 'on' : ''} />)}
        </div>
        <p className="muted">Step {step + 1} of 4 · {STEP_NAMES[step]}</p>

        {step === 0 && (
          <div className="card">
            <h2>How much should they receive?</h2>
            <label htmlFor="cur">Recipient currency</label>
            <select
              id="cur"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              style={{ width: '100%', padding: 14, borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 16 }}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code.toUpperCase()} · {c.name} ({c.country})
                </option>
              ))}
            </select>
            <p>
              <span className={cur.payout === 'planned' ? 'badge' : 'badge warn'}>
                {cur.payout === 'planned' ? 'First payout corridor (partner needed)' : 'Live rate only · payout coming soon'}
              </span>
            </p>
            <label htmlFor="amt">Recipient gets ({cur.code.toUpperCase()})</label>
            <input
              id="amt"
              className="big"
              inputMode="numeric"
              placeholder="50000"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
            />
            {amountOk && <p><strong>{fmtFiat(amt, currency)}</strong></p>}
            <div className="actions">
              <button className="btn full" disabled={!amountOk} onClick={() => setStep(1)}>Continue</button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="card">
            <h2>Who are you paying?</h2>
            <label htmlFor="bank">Bank name</label>
            <input id="bank" placeholder="e.g. GTBank" value={bank} onChange={(e) => setBank(e.target.value)} />
            <label htmlFor="acct">{isNgn ? 'Account number (10 digits)' : 'Account number or IBAN'}</label>
            <input
              id="acct"
              maxLength={isNgn ? 10 : 34}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(isNgn ? /\D/g : /[^A-Za-z0-9]/g, ''))}
            />
            <label htmlFor="name">Account name</label>
            <input id="name" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            <p><span className="badge warn">Not verified</span></p>
            <p className="muted">Bank account lookup needs a payout partner, which isn't connected yet. FertPay will never show "verified" until the bank confirms it. These details stay in your browser and are not saved.</p>
            <div className="actions">
              <button className="btn ghost" onClick={() => setStep(0)}>Back</button>
              <button className="btn" disabled={!recipientOk} onClick={() => setStep(2)}>Continue</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="card">
            <h2>Pay with</h2>
            {!address && (
              <>
                <p className="muted">Connect your Solana wallet. FertPay finds every token you hold and shows which ones can be used. It never asks for your seed phrase.</p>
                <WalletButton />
              </>
            )}
            {address && (
              <>
                {tokensError && <p className="err">{tokensError}</p>}
                {!tokens && !tokensError && <p className="muted">Scanning your wallet…</p>}
                {tokens && (
                  <>
                    <input
                      placeholder="Search by name, symbol or token address"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {eligible.length === 0 && <p className="muted">No usable tokens found{q ? ' for that search' : ' in this wallet'}.</p>}
                    {eligible.map((t) => (
                      <button
                        key={t.mint}
                        className={'token' + (mint === t.mint ? ' sel' : '')}
                        onClick={() => setMint(t.mint)}
                      >
                        <div className="row">
                          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Logo src={t.image} symbol={t.symbol} />
                            <strong>{t.symbol} <span className="muted">{t.name}</span></strong>
                          </span>
                          <span className="badge ok">Eligible</span>
                        </div>
                        <span className="muted">
                          Balance: {formatUnits(t.raw, t.decimals)} · ≈ {fmtFiat(t.valueFiat, currency)}
                        </span>
                      </button>
                    ))}
                    {unavailable.length > 0 && (
                      <>
                        <p className="muted" style={{ marginTop: 16 }}>Not available right now</p>
                        {unavailable.map((t) => (
                          <div key={t.mint} className="row">
                            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <Logo src={t.image} symbol={t.symbol} />
                              <span>{t.symbol}<br /><span className="muted">{t.reason}</span></span>
                            </span>
                            <span className="badge warn">Unavailable</span>
                          </div>
                        ))}
                      </>
                    )}
                  </>
                )}
                {token && (
                  <div className="card" style={{ margin: '12px 0 0' }}>
                    <h2>{token.symbol} safety check</h2>
                    {checkError && <p className="err">{checkError}</p>}
                    {!check && !checkError && <p className="muted">Checking on-chain data…</p>}
                    {check && (
                      <>
                        {check.checks.map((c) => (
                          <div className="row" key={c.label}>
                            <span>{c.label}<br /><span className="muted">{c.detail}</span></span>
                            <span className={'badge ' + (c.level === 'ok' ? 'ok' : c.level === 'warn' ? 'warn' : '')}>
                              {c.level === 'ok' ? 'OK' : c.level === 'warn' ? 'Caution' : 'Info'}
                            </span>
                          </div>
                        ))}
                        <p className="muted">{check.statusText}</p>
                        <p className="attr">On-chain data by <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">CoinGecko</a></p>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
            <div className="actions">
              <button className="btn ghost" onClick={() => setStep(1)}>Back</button>
              <button className="btn" disabled={!token} onClick={() => setStep(3)}>Get quote</button>
            </div>
          </div>
        )}

        {step === 3 && token && (
          <div className="card">
            <h2>Your quote</h2>
            {quoting && !quote && <p className="muted">Asking Jupiter for the best route…</p>}
            {quoteError && <p className="err">{quoteError}</p>}
            <div className="row"><span>Recipient gets</span><strong>{fmtFiat(amt, currency)}</strong></div>
            <div className="row"><span>Bank</span><span>{bank}</span></div>
            <div className="row"><span>Account</span><span>{accountName} · ••••{accountNumber.slice(-4)}</span></div>
            {quote && (
              <>
                <div className="row">
                  <span>You pay</span>
                  <strong>{formatUnits(quote.inRaw, quote.decimals)} {quote.symbol}</strong>
                </div>
                <div className="row">
                  <span>Swap route</span>
                  <span>{quote.router === 'direct' ? 'No swap needed' : `Jupiter · ${quote.router}`}</span>
                </div>
                <div className="row">
                  <span>Converted to</span>
                  <span>{formatUnits(quote.outRaw, 6)} USDC</span>
                </div>
                <div className="row">
                  <span>Swap cost vs market</span>
                  <span>{quote.swapCostPct.toFixed(2)}%</span>
                </div>
                <div className="row">
                  <span>1 USDC =</span>
                  <span>{fmtFiat(quote.usdcFiat, currency)}</span>
                </div>
                <div className="row"><span>Payout partner fee</span><span className="muted">Not quoted yet</span></div>
                <div className="row"><span>FertPay fee</span><span className="muted">None yet</span></div>
                <div className="row"><span>Network fee</span><span className="muted">Shown when you sign</span></div>
                <div className="row">
                  <span>Your balance</span>
                  <span>
                    {formatUnits(token.raw, token.decimals)}{' '}
                    {enough != null && (
                      <span className={enough ? 'badge ok' : 'badge warn'}>{enough ? 'Enough' : 'Not enough'}</span>
                    )}
                  </span>
                </div>
                <p className="muted">
                  {expired ? 'This quote has expired.' : `Quote valid for ${secondsLeft}s`}
                </p>
              </>
            )}
            <p className="attr">
              Swap quote from Jupiter. "Swap cost vs market" compares Jupiter's real route to the{' '}
              <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">CoinGecko</a>{' '}
              market price. The USDC-to-{cur.code.toUpperCase()} rate is a CoinGecko estimate until a payout partner gives a firm rate.
            </p>
            <TestSwap quote={quote} token={token} expired={expired} />
            <div className="notice">
              <strong>Payouts are not live yet.</strong> No licensed payout partner is connected, so this payment can't be sent. Nothing has been charged.
            </div>
            <div className="actions">
              <button className="btn ghost" onClick={() => setStep(2)}>Back</button>
              {(expired || quoteError) ? (
                <button className="btn" disabled={quoting} onClick={getQuote}>Refresh quote</button>
              ) : (
                <button className="btn" disabled>Payouts not live yet</button>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
                 }
