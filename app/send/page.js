'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import WalletButton from '../../components/WalletButton';
import RecipientPicker from '../../components/RecipientPicker';
import TestSwap from '../../components/TestSwap';
import PayoutFlow from '../../components/PayoutFlow';
import IntlFields from '../../components/IntlFields';
import { isIntl, validateIntl, emptyIntl } from '../../lib/payout/intl';
import { CURRENCIES, fmtFiat } from '../../lib/currencies';
import { formatUnits } from '../../lib/format';

const STEP_NAMES = ['Amount', 'Recipient', 'Pay with', 'Review'];
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const PRESETS = { ngn: [5000, 20000, 50000, 100000] };
const DEFAULT_PRESETS = [50, 100, 500, 1000];

function symbolOf(code) {
  try {
    const p = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code.toUpperCase(),
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0).find((x) => x.type === 'currency');
    return p ? p.value : code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function Logo({ src, symbol }) {
  const box = { width: 30, height: 30, borderRadius: 15, flexShrink: 0 };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" style={{ ...box, objectFit: 'cover' }} />;
  }
  return (
    <span style={{ ...box, background: '#232730', color: '#C3CBD8', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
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
  const [bankCode, setBankCode] = useState('');
  const [banks, setBanks] = useState([]);
  const [banksError, setBanksError] = useState('');
  const [payCfg, setPayCfg] = useState({ live: false, currencies: [], treasury: null, maxUsd: 0 });
  const [intl, setIntl] = useState(emptyIntl('usd'));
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
  const payoutLive = payCfg.live && payCfg.currencies.includes(currency);
  const intlMode = payoutLive && isIntl(currency);

  useEffect(() => {
    fetch('/api/payout/config').then((r) => r.json()).then(setPayCfg).catch(() => {});
  }, []);

  useEffect(() => {
    setBanks([]);
    setBanksError('');
    setBankCode('');
    if (!payoutLive || isIntl(currency)) return;
    let live = true;
    fetch(`/api/payout/banks?currency=${currency}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        if (j.error) setBanksError(j.error);
        else setBanks(j.banks);
      })
      .catch(() => live && setBanksError('Could not load the bank list.'));
    return () => { live = false; };
  }, [currency, payoutLive]);

  useEffect(() => { setIntl(emptyIntl(currency)); }, [currency]);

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
    if (step !== 3 || !mint || payoutLive) return;
    setQuote(null);
    getQuote();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step, mint, currency, amount]);

  const amt = /^\d+$/.test(amount) ? Number(amount) : 0;
  const amountOk = amt > 0;
  const acctOk = isNgn ? /^\d{10}$/.test(accountNumber) : /^[A-Za-z0-9]{6,34}$/.test(accountNumber);
  const intlProblem = intlMode ? validateIntl(currency, { ...intl, bankName: bank, accountNumber }) : '';
  const recipientOk =
    bank.trim().length > 1 && acctOk && accountName.trim().length > 1 &&
    (!payoutLive || (isIntl(currency) ? !intlProblem : !!bankCode));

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

  const back =
    step === 0 ? (
      <Link href="/" className="back" aria-label="Back">←</Link>
    ) : (
      <button className="back" onClick={() => setStep(step - 1)} aria-label="Back">←</button>
    );

  return (
    <main className="wrap" style={{ paddingTop: 16 }}>
      <div className="flowhead">
        {back}
        <div>
          <div className="flowtitle">{STEP_NAMES[step]}</div>
          <div className="muted">Step {step + 1} of 4</div>
        </div>
      </div>
      <div className="steps">
        {STEP_NAMES.map((s, i) => <div key={s} className={i <= step ? 'on' : ''} />)}
      </div>

      {step === 0 && (
        <>
          <div className="pills scroll">
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                className={'pill' + (currency === c.code ? ' on' : '')}
                onClick={() => setCurrency(c.code)}
              >
                {c.code.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="amountbox">
            <div className="muted">They receive · {cur.name}</div>
            <div className="amountline">
              <span className="sym">{symbolOf(currency)}</span>
              <input
                className="amountinput"
                inputMode="numeric"
                placeholder="0"
                value={amount ? Number(amount).toLocaleString('en-US') : ''}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 12))}
              />
            </div>
            <div className="chips">
              {(PRESETS[currency] || DEFAULT_PRESETS).map((n) => (
                <button key={n} className="chip" onClick={() => setAmount(String(n))}>
                  {n.toLocaleString('en-US')}
                </button>
              ))}
            </div>
            <span className={payoutLive ? 'badge ok' : cur.payout === 'planned' ? 'badge' : 'badge warn'}>
              {payoutLive
                ? `${cur.country} · bank payouts live (limit about $${payCfg.maxUsd})`
                : cur.payout === 'planned' ? `${cur.country} · first payout corridor` : `${cur.country} · live rate only, payout coming soon`}
            </span>
          </div>
          <button className="btn full" disabled={!amountOk} onClick={() => setStep(1)}>Continue</button>
        </>
      )}

      {step === 1 && (
        <>
          <div className="summary">They receive <strong>{fmtFiat(amt, currency)}</strong></div>
          <div className="card" style={{ marginTop: 0 }}>
            <RecipientPicker
              mode="pick"
              currency={currency}
              onPick={(r) => {
                setBank(r.bank); setAccountNumber(r.accountNumber); setAccountName(r.accountName);
                const m = banks.find((b) => b.name.toLowerCase() === String(r.bank).toLowerCase());
                setBankCode(m ? m.code : '');
              }}
            />
            <label htmlFor="bank">Bank name</label>
            {payoutLive && !isIntl(currency) ? (
              <>
                <select
                  id="bank"
                  value={bankCode}
                  onChange={(e) => {
                    const b = banks.find((x) => x.code === e.target.value);
                    setBankCode(b ? b.code : '');
                    setBank(b ? b.name : '');
                  }}
                >
                  <option value="">{banks.length ? 'Choose a bank' : 'Loading banks…'}</option>
                  {banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                </select>
                {banksError && <p className="err">{banksError}</p>}
              </>
            ) : (
              <input id="bank" placeholder="e.g. GTBank" value={bank} onChange={(e) => setBank(e.target.value)} />
            )}
            <label htmlFor="acct">{isNgn ? 'Account number (10 digits)' : 'Account number or IBAN'}</label>
            <input
              id="acct"
              maxLength={isNgn ? 10 : 34}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(isNgn ? /\D/g : /[^A-Za-z0-9]/g, ''))}
            />
            <label htmlFor="name">Account name</label>
            <input id="name" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            {intlMode && <IntlFields currency={currency} value={intl} onChange={setIntl} />}
            {intlMode && accountNumber && intlProblem && <p className="err">{intlProblem}</p>}
            <p><span className="badge warn">Not verified</span></p>
            <RecipientPicker mode="save" currency={currency} current={{ bank, accountNumber, accountName }} valid={recipientOk} />
            <p className="muted">{payoutLive ? "FertPay can't check the account name with the bank for this country. Double-check it before paying." : "Bank lookup needs a payout partner, which isn't connected yet. FertPay will never show \"verified\" until the bank confirms it."}</p>
          </div>
          <button className="btn full" disabled={!recipientOk} onClick={() => setStep(2)}>Continue</button>
        </>
      )}

      {step === 2 && (
        <>
          <div className="summary">
            <strong>{fmtFiat(amt, currency)}</strong> to {accountName} · {bank}
          </div>
          {!address && (
            <div className="card" style={{ marginTop: 0 }}>
              <h2>Connect your wallet</h2>
              <p className="muted">FertPay finds every token you hold and shows which ones can be used. It never asks for your seed phrase.</p>
              <WalletButton />
            </div>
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
                  {eligible.length === 0 && (
                    <p className="muted">No usable tokens found{q ? ' for that search' : ' in this wallet'}.</p>
                  )}
                  {eligible.map((t) => (
                    <button
                      key={t.mint}
                      className={'token' + (mint === t.mint ? ' sel' : '')}
                      onClick={() => setMint(t.mint)}
                    >
                      <div className="row" style={{ border: 0, padding: 0 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Logo src={t.image} symbol={t.symbol} />
                          <strong>{t.symbol} <span className="muted">{t.name}</span></strong>
                        </span>
                        <span className="badge ok">Eligible</span>
                      </div>
                      <span className="muted">
                        Balance {formatUnits(t.raw, t.decimals)} · ≈ {fmtFiat(t.valueFiat, currency)}
                      </span>
                    </button>
                  ))}
                  {unavailable.length > 0 && (
                    <>
                      <p className="muted" style={{ marginTop: 18 }}>Not available right now</p>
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
                <div className="card">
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
          <button className="btn full" style={{ marginTop: 14 }} disabled={!token} onClick={() => setStep(3)}>
            Get quote
          </button>
        </>
      )}

      {step === 3 && token && payoutLive && (
        <PayoutFlow
          key={token.mint + currency + amount}
          token={token}
          currency={currency}
          amount={amt}
          recipient={{ bank, bankCode, accountNumber, accountName, intl: intlMode ? { ...intl, bankName: bank } : null }}
          treasury={payCfg.treasury}
        />
      )}

      {step === 3 && token && !payoutLive && (
        <>
          <div className="quotehero">
            <div className="muted">They receive</div>
            <div className="bignum">{fmtFiat(amt, currency)}</div>
            <div className="muted">{accountName} · {bank} · ••••{accountNumber.slice(-4)}</div>
            <div className="dn">↓</div>
            <div className="muted">You pay</div>
            <div className="bignum blue">
              {quote ? `${formatUnits(quote.inRaw, quote.decimals)} ${quote.symbol}` : quoting ? '…' : '—'}
            </div>
          </div>

          {quote && !expired && <div className="timer"><div style={{ width: (secondsLeft / 30) * 100 + '%' }} /></div>}
          {quoting && !quote && <p className="muted">Asking Jupiter for the best route…</p>}
          {quoteError && <p className="err">{quoteError}</p>}

          {quote && (
            <div className="card">
              <div className="row">
                <span>Swap route</span>
                <span>{quote.router === 'direct' ? 'No swap needed' : `Jupiter · ${quote.router}`}</span>
              </div>
              <div className="row"><span>Converted to</span><span>{formatUnits(quote.outRaw, 6)} USDC</span></div>
              <div className="row"><span>Swap cost vs market</span><span>{quote.swapCostPct.toFixed(2)}%</span></div>
              <div className="row"><span>1 USDC =</span><span>{fmtFiat(quote.usdcFiat, currency)}</span></div>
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
              <p className="muted">{expired ? 'This quote has expired. Refresh it.' : `Quote valid for ${secondsLeft}s`}</p>
              <p className="attr">
                Swap quote from Jupiter. "Swap cost vs market" compares it to the{' '}
                <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">CoinGecko</a>{' '}
                price. The USDC-to-{cur.code.toUpperCase()} rate is a CoinGecko estimate until a payout partner gives a firm rate.
              </p>
            </div>
          )}

          <TestSwap
            quote={quote}
            token={token}
            expired={expired}
            recipient={{ bank, accountName, accountNumber }}
          />

          <div className="notice">
            <strong>Payouts are not live yet.</strong> No licensed payout partner is connected, so this payment can't be sent. Nothing has been charged.
          </div>
          {(expired || quoteError) ? (
            <button className="btn full" disabled={quoting} onClick={getQuote}>Refresh quote</button>
          ) : (
            <button className="btn full" disabled>Payouts not live yet</button>
          )}
        </>
      )}
    </main>
  );
  }
