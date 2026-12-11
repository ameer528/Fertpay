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
        <p>Pay anyone in their local currency using the crypto you already own. They receive money in their bank account, not cryptocurrency.</p>
        <Link href="/send" className="btn">Start paying</Link>{' '}
        <a href="#how" className="btn ghost" style={{ color: '#fff', borderColor: '#334155' }}>How it works</a>
      </section>
      <main className="wrap">
        <div className="notice">
          <strong>Early preview.</strong> Live prices, wallet balances and token safety checks are real.
          Bank payouts are <strong>not live yet</strong>: no licensed payout partner is connected, so no money can be sent today.
        </div>
        <LivePrices />
        <div className="card" id="how">
          <h2>How it works</h2>
          <div className="row"><span>1. Enter how much naira they should receive</span></div>
          <div className="row"><span>2. Add their Nigerian bank account</span></div>
          <div className="row"><span>3. Pick SOL or USDC from your wallet</span></div>
          <div className="row"><span>4. Approve in your own wallet. They get naira in their bank</span></div>
        </div>
        <div className="card">
          <h2>Built to be safe</h2>
          <p className="muted">FertPay never asks for your seed phrase or private key. You approve every payment in your own wallet. A payment is only marked complete after the bank payout is confirmed, never just because the crypto moved.</p>
        </div>
        <div className="card">
          <h2>FAQ</h2>
          <p><strong>Does the recipient need crypto?</strong><br /><span className="muted">No. They receive naira in a normal bank account.</span></p>
          <p><strong>Which countries?</strong><br /><span className="muted">Nigeria (NGN) first. Other countries will only appear once a payout partner supports them.</span></p>
          <p><strong>Can I pay with memecoins?</strong><br /><span className="muted">BONK is in preview with live safety checks. It becomes payable only after its swap route is validated.</span></p>
        </div>
      </main>
      <footer className="attr" style={{ padding: 24 }}>© 2026 FertPay · Nigeria first · Market data by CoinGecko</footer>
    </>
  );
    }
