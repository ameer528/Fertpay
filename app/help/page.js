'use client';
import { useState } from 'react';
import TopNav from '../../components/TopNav';
import { SUPPORT_EMAIL } from '../../lib/config';

const FAQ = [
  ['What is FertPay?', 'FertPay lets you pay someone in their local currency using crypto you already own. They receive money in a bank account, not crypto.'],
  ['Can I really send money today?', 'Not yet. Bank payouts need a licensed payout partner, which is not connected. Today you can see live rates, check tokens, get real Jupiter quotes and run a test swap on Solana.'],
  ['Which tokens can I use?', 'Any Solana token in your wallet with enough trading liquidity and standard token features. Tokens that cannot be used show the reason on the Send page.'],
  ['What does the test swap do?', 'It converts your token into USDC inside your own wallet. No one else is paid and nothing goes to a bank.'],
  ['Does FertPay hold my crypto or keys?', 'No. You approve every transaction in your own wallet. FertPay never asks for a seed phrase or private key.'],
  ['Where is my history stored?', 'Only in this browser, on this device. Clearing browser data or switching device removes it.'],
];

export default function HelpPage() {
  const [sig, setSig] = useState('');
  const [res, setRes] = useState('');
  const [busy, setBusy] = useState(false);

  async function lookup() {
    setBusy(true);
    setRes('');
    try {
      const s = await (await fetch(`/api/tx/status?signature=${sig.trim()}`)).json();
      if (s.error) setRes(s.error);
      else if (s.status === 'not_found') setRes('Solana has no record of this transaction.');
      else if (s.err) setRes('The transaction failed on-chain.');
      else setRes(`Status on Solana: ${s.status}.`);
    } catch {
      setRes('Could not check right now.');
    }
    setBusy(false);
  }

  return (
    <>
      <TopNav />
      <main className="wrap">
        <h1 className="title">Help</h1>
        <div className="card">
          <h2>Common questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <div className="card">
          <h2>Look up a transaction</h2>
          <p className="muted">Paste a Solana transaction signature to check it on the blockchain.</p>
          <input placeholder="Transaction signature" value={sig} onChange={(e) => setSig(e.target.value)} />
          <div className="actions">
            <button className="btn" disabled={busy || sig.trim().length < 80} onClick={lookup}>Check status</button>
          </div>
          {res && <p>{res}</p>}
        </div>
        <div className="card">
          <h2>Report a problem</h2>
          {SUPPORT_EMAIL ? (
            <p>
              Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your transaction signature and what went wrong.
            </p>
          ) : (
            <p className="muted">Support contact is coming soon.</p>
          )}
        </div>
      </main>
    </>
  );
    }
