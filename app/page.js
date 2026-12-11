import Link from 'next/link';
import TopNav from '../components/TopNav';
import LivePrices from '../components/LivePrices';

export default function Home() {
  return (
    <>
      <TopNav />
      <section className="hero">
        <span className="eyebrow">Solana · Nigeria first</span>
        <h1>Spend crypto.<br /><span className="grad">Send fiat.</span></h1>
        <p>Pay anyone in their local currency using the crypto you already own, memecoins included. They get money in their bank, not crypto.</p>
        <Link href="/send" className="btn">Start paying</Link>{' '}
        <a href="#how" className="btn ghost">How it works</a>
        <div className="flowstrip">
          <span className="node">Your token</span><span className="arr">→</span>
          <span className="node">Swapped to USDC</span><span className="arr">→</span>
          <span className="node">Their bank</span>
        </div>
      </section>
      <main className="wrap" style={{ paddingTop: 0 }}>
        <div className="notice">
          <strong>Early preview.</strong> Live rates, wallet scans, token safety checks and Jupiter swap quotes are real.
          Bank payouts are <strong>not live yet</strong>: no licensed payout partner is connected, so no money can be sent today.
        </div>

        <div className="card" id="how">
          <h2>How it works</h2>
          <div className="stepcard"><span className="n">1</span><div><strong>Pick the currency and amount</strong><br /><span className="muted">Enter exactly what they should receive.</span></div></div>
          <div className="stepcard"><span className="n">2</span><div><strong>Add their bank account</strong><br /><span className="muted">Save people you pay often.</span></div></div>
          <div className="stepcard"><span className="n">3</span><div><strong>Choose any eligible token</strong><br /><span className="muted">FertPay scans your wallet and shows what works.</span></div></div>
          <div className="stepcard"><span className="n">4</span><div><strong>Review a live quote and approve</strong><br /><span className="muted">You sign in your own wallet. They get paid.</span></div></div>
        </div>

        <div className="card">
          <h2>Any token. Checked automatically.</h2>
          <p className="muted">There is no hand-picked list. Every token in your wallet is tested before you can use it:</p>
          <div className="row"><span>Real trading liquidity</span><span className="badge ok">CoinGecko</span></div>
          <div className="row"><span>Standard, safe token features</span><span className="badge ok">Solana</span></div>
          <div className="row"><span>A live swap route</span><span className="badge ok">Jupiter</span></div>
        </div>

        <LivePrices />

        <div className="card">
          <h2>Built to be safe</h2>
          <p className="muted">FertPay never asks for your seed phrase or private key. You approve every payment in your own wallet. A payment is only marked complete after the bank payout is confirmed, never just because the crypto moved.</p>
        </div>

        <div className="card">
          <h2>FAQ</h2>
          <details><summary>Does the recipient need crypto?</summary><p>No. They receive local currency in a normal bank account.</p></details>
          <details><summary>Which currencies?</summary><p>Naira (Nigeria) is first. Other currencies show live rates now and become payable only when a payout partner supports them.</p></details>
          <details><summary>Can I pay with memecoins?</summary><p>Yes. Any token in your wallet works if it has enough liquidity to swap. Every token gets a live safety check and a real Jupiter quote first.</p></details>
        </div>
      </main>
      <footer className="foot">© 2026 FertPay · Market data by CoinGecko · Swap routes by Jupiter</footer>
    </>
  );
            }
