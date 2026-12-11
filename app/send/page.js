'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import WalletButton from '../../components/WalletButton';
import { TOKENS } from '../../lib/tokens';
import { CURRENCIES, fmtFiat } from '../../lib/currencies';
import { formatUnits, toNumber } from '../../lib/format';

const STEP_NAMES = ['Amount', 'Recipient', 'Pay with', 'Quote'];

export default function SendPage() {
  const { publicKey } = useWallet();
  const address = publicKey ? publicKey.toBase58() : null;

  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState('ngn');
  const [amount, setAmount] = useState('');
  const [bank, setBank] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [prices, setPrices] = useState(null);
  const [priceError, setPriceError] = useState('');
  const [balances, setBalances] = useState(null);
  const [balanceError, setBalanceError] = useState('');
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
    setPrices(null);
    setPriceError('');
    let live = true;
    const load = () =>
      fetch(`/api/prices?currency=${currency}`)
        .then((r) => r.json())
        .then((j) => {
          if (!live) return;
          if (j.error) setPriceError(j.error);
          else { setPrices(j.prices); setPriceError(''); }
        })
        .catch(() => live && setPriceError('Could not load prices.'));
    load();
    const id = setInterval(load, 60000);
    return () => { live = false; clearInterval(id); };
  }, [currency]);

  useEffect(() => {
    setBalances(null);
    setBalanceError('');
    if (!address) return;
    let live = true;
    fetch(`/api/wallet/balances?address=${address}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        if (j.error) setBalanceError(j.error);
        else setBalances(j.balances);
      })
      .catch(() => live && setBalanceError('Could not load wallet balances.'));
    return () => { live = false; };
  }, [address]);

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

  const token = TOKENS.find((t) => t.mint === mint) || null;
  const bal = token && balances ? balances.find((b) => b.mint === token.mint) : null;
  const enough = bal && quote ? BigInt(bal.raw) >= BigInt(quote.inRaw) : null;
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
                <p className="muted">Connect your Solana wallet to see what you can pay with. FertPay never asks for your seed phrase.</p>
                <WalletButton />
              </>
            )}
            {address && (
              <>
                {priceError && <p className="err">{priceError}</p>}
                {balanceError && <p className="err">{balanceError}</p>}
                {!balances && !balanceError && <p className="muted">Reading your wallet…</p>}
                {TOKENS.map((t) => {
                  const b = balances ? balances.find((x) => x.mint === t.mint) : null;
                  const p = prices ? prices.find((x) => x.mint === t.mint) : null;
                  const value = b && p && p.fiat ? toNumber(b.raw, b.decimals) * p.fiat : null;
                  return (
                    <button
                      key={t.mint}
                      className={'token' + (mint === t.mint ? ' sel' : '')}
                      onClick={() => setMint(t.mint)}
                    >
                      <div className="row">
                        <strong>{t.symbol} <span className="muted">{t.name}</span></strong>
                        <span className="badge ok">Eligible</span>
                      </div>
                      <span className="muted">
                        Balance: {b ? formatUnits(b.raw, b.decimals) : '—'} · ≈ {fmtFiat(value, currency)}
                      </span>
                    </button>
                  );
                })}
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
                  <strong>{formatUnits(quote.inRaw, token.decimals)} {token.symbol}</strong>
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
                    {bal ? formatUnits(bal.raw, bal.decimals) : '—'}{' '}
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
