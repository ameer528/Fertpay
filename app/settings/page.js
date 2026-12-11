'use client';
import { useEffect, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import TopNav from '../../components/TopNav';
import WalletButton from '../../components/WalletButton';
import { getHistory, getRecipients, clearHistory, clearRecipients } from '../../lib/storage';

export default function SettingsPage() {
  const { publicKey, wallet, disconnect } = useWallet();
  const [counts, setCounts] = useState({ h: 0, r: 0 });

  const refresh = () => setCounts({ h: getHistory().length, r: getRecipients().length });
  useEffect(refresh, []);

  const address = publicKey ? publicKey.toBase58() : null;

  return (
    <>
      <TopNav />
      <main className="wrap">
        <h1 className="title">Settings</h1>

        <div className="card">
          <h2>Wallet</h2>
          {address ? (
            <>
              <div className="row"><span>Connected</span><span>{wallet ? wallet.adapter.name : 'Wallet'}</span></div>
              <div className="row"><span>Address</span><span>{address.slice(0, 6)}…{address.slice(-6)}</span></div>
              <div className="row"><span>Network</span><span>Solana mainnet</span></div>
              <div className="actions"><button className="btn ghost" onClick={() => disconnect()}>Disconnect</button></div>
            </>
          ) : (
            <>
              <p className="muted">No wallet connected.</p>
              <WalletButton />
            </>
          )}
        </div>

        <div className="card">
          <h2>Account and verification</h2>
          <div className="row"><span>Account</span><span>Wallet only (no sign-in yet)</span></div>
          <div className="row"><span>Identity verification</span><span className="badge">Not required in preview</span></div>
          <p className="muted">Identity checks will be required before real bank payouts are enabled.</p>
        </div>

        <div className="card">
          <h2>Data on this device</h2>
          <div className="row"><span>Swap history</span><span>{counts.h} saved</span></div>
          <div className="row"><span>Saved recipients</span><span>{counts.r} saved</span></div>
          <p className="muted">This data lives only in this browser. FertPay's servers do not store it.</p>
          <div className="actions">
            <button
              className="btn danger"
              onClick={() => { if (confirm('Delete all swap history on this device?')) { clearHistory(); refresh(); } }}
            >
              Clear history
            </button>
            <button
              className="btn danger"
              onClick={() => { if (confirm('Delete all saved recipients on this device?')) { clearRecipients(); refresh(); } }}
            >
              Clear recipients
            </button>
          </div>
        </div>

        <div className="card">
          <h2>Privacy</h2>
          <p className="muted">
            FertPay never asks for your seed phrase or private key. Bank details you type stay in your browser. Market data
            comes from CoinGecko and swap routes from Jupiter.
          </p>
        </div>
      </main>
    </>
  );
    }
