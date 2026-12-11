import Link from 'next/link';
import WalletButton from '../components/WalletButton';
import LivePrices from '../components/LivePrices';

export default function Home() {
  return (
    <>
      <nav className="nav">
        <Link href="/" className="logo">Fert<span>Pay</span></Link>
        <WalletButton />
      </nav>
      <section className="hero">
        <h1>Spend crypto.<br />Send fiat.</h1>
        <p>Pay anyone in their local currency using the crypto you already own, including memecoins. They receive money in their bank account, not cryptocurrency.</p>
        <Link href="/send" className="btn">Start paying</Link>{' '}
        <a href="#how" className="btn ghost" style={{ color: '#fff', borderColor: '#334155' }}>How it works</a>
      </section>
      <main className="wrap">
        <div className="notice">
          <strong>Early preview.</strong> Live rates, wallet balances, token safety checks and Jupiter swap quotes are real.
          Bank payouts are <strong>not live yet</strong>: no licensed payout partner is connected, so no money can be sent today.
        </div>
        <LivePrices />
        <div className="card" id="how">
          <h2>How it works</h2>
          <div className="row"><span>1. Choose the currency and how much they should receive</span></div>
          <div className="row"><span>2. Add their bank account</span></div>
          <div className="row"><span>3. Pick SOL, USDC or a memecoin like BONK or WIF</span></div>
          <div className="row"><span>4. See a live quote, then approve in your own wallet</span></div>
        </div>
        <div className="card">
          <h2>Built to be safe</h2>
          <p className="muted">FertPay never asks for your seed phrase or private key. You approve every payment in your own wallet. A payment is only marked complete after the bank payout is confirmed, never just because the crypto moved.</p>
        </div>
        <div className="card">
          <h2>FAQ</h2>
          <p><strong>Does the recipient need crypto?</strong><br /><span className="muted">No. They receive local currency in a normal bank account.</span></p>
          <p><strong>Which currencies?</strong><br /><span className="muted">Naira (Nigeria) is first. Other currencies show live rates now and become payable only when a payout partner supports them.</span></p>
          <p><strong>Can I pay with memecoins?</strong><br /><span className="muted">Yes. BONK, WIF and POPCAT get a real Jupiter swap quote and a live safety check before you pay.</span></p>
        </div>
      </main>
      <footer className="attr" style={{ padding: 24 }}>© 2026 FertPay · Market data by CoinGecko · Swap routes by Jupiter</footer>
    </>
  );
            }
