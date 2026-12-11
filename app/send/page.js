'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import WalletButton from '../../components/WalletButton';
import { TOKENS } from '../../lib/tokens';
import { formatUnits, toNumber, fmtNgn, fmtToken } from '../../lib/format';

const STEP_NAMES = ['Amount', 'Recipient', 'Pay with', 'Review'];

export default function SendPage() {
  const { publicKey } = useWallet();
  const address = publicKey ? publicKey.toBase58() : null;

  const [step, setStep] = useState(0);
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

  useEffect(() => {
    let live = true;
    const load = () =>
      fetch('/api/prices')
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
  }, []);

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

  const ngn = /^\d+$/.test(amount) ? Number(amount) : 0;
  const amountOk = ngn > 0;
  const recipientOk = bank.trim().length > 1 && /^\d{10}$/.test(accountNumber) && accountName.trim().length > 1;

  const token = TOKENS.find((t) => t.mint === mint) || null;
  const price = token && prices ? prices.find((p) => p.mint === token.mint) : null;
  const bal = token && balances ? balances.find((b) => b.mint === token.mint) : null;
  const balanceNum = bal ? toNumber(bal.raw, bal.decimals) : null;
  const estimate = price && price.ngn ? ngn / price.ngn : null;
  const enough = estimate != null && balanceNum != null && balanceNum >= estimate;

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
            <label htmlFor="amt">Recipient gets (Nigerian naira)</label>
            <input
              id="amt"
              className="big"
              inputMode="numeric"
              placeholder="50000"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
            />
            {amountOk && <p><strong>{fmtNgn(ngn)}</strong></p>}
            <p className="muted">Destination: Nigeria · NGN · bank account. Minimum and maximum limits will come from the payout partner.</p>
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
            <label htmlFor="acct">Account number (10 digits)</label>
            <input
              id="acct"
              inputMode="numeric"
              maxLength={10}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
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
                  const valueNgn = b && p && p.ngn ? toNumber(b.raw, b.decimals) * p.ngn : null;
                  return (
                    <button
                      key={t.mint}
                      className={'token' + (mint === t.mint ? ' sel' : '')}
                      onClick={() => setMint(t.mint)}
                    >
                      <div className="row">
                        <strong>{t.symbol} <span className="muted">{t.name}</span></strong>
                        <span className={t.status === 'enabled' ? 'badge ok' : 'badge warn'}>
                          {t.status === 'enabled' ? 'Eligible' : 'Preview'}
                        </span>
                      </div>
                      <span className="muted">
                        Balance: {b ? formatUnits(b.raw, b.decimals) : '—'} · ≈ {fmtNgn(valueNgn)}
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
              <button className="btn" disabled={!token || token.status !== 'enabled'} onClick={() => setStep(3)}>Continue</button>
            </div>
          </div>
        )}

        {step === 3 && token && (
          <div className="card">
            <h2>Review</h2>
            <div className="row"><span>Recipient gets</span><strong>{fmtNgn(ngn)}</strong></div>
            <div className="row"><span>Bank</span><span>{bank}</span></div>
            <div className="row"><span>Account</span><span>{accountName} · ••••••{accountNumber.slice(-4)}</span></div>
            <div className="row"><span>Pay with</span><span>{token.symbol}</span></div>
            <div className="row"><span>Estimated {token.symbol} needed</span><strong>{fmtToken(estimate)} {token.symbol}</strong></div>
            <div className="row"><span>Market rate</span><span>1 {token.symbol} = {fmtNgn(price ? price.ngn : null)}</span></div>
            <div className="row"><span>Fees</span><span className="muted">Not quoted yet</span></div>
            <div className="row">
              <span>Your balance</span>
              <span>
                {bal ? formatUnits(bal.raw, bal.decimals) : '—'}{' '}
                {estimate != null && balanceNum != null && (
                  <span className={enough ? 'badge ok' : 'badge warn'}>{enough ? 'Enough' : 'Not enough'}</span>
                )}
              </span>
            </div>
            <p className="attr">Rate from CoinGecko market data. This is an estimate, not an executable price. A real quote with swap, network and payout fees comes from the live conversion and payout providers.</p>
            <div className="notice">
              <strong>Payouts are not live yet.</strong> FertPay has no licensed payout partner connected, so this payment can't be sent. Nothing has been charged.
            </div>
            <div className="actions">
              <button className="btn ghost" onClick={() => setStep(2)}>Back</button>
              <button className="btn" disabled>Payouts not live yet</button>
            </div>
          </div>
        )}
      </main>
    </>
  );
      }
