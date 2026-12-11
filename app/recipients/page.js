'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import TopNav from '../../components/TopNav';
import { CURRENCIES } from '../../lib/currencies';
import { getRecipients, addRecipient, removeRecipient } from '../../lib/storage';

export default function RecipientsPage() {
  const [list, setList] = useState(null);
  const [currency, setCurrency] = useState('ngn');
  const [bank, setBank] = useState('');
  const [acct, setAcct] = useState('');
  const [name, setName] = useState('');

  const isNgn = currency === 'ngn';
  const acctOk = isNgn ? /^\d{10}$/.test(acct) : /^[A-Za-z0-9]{6,34}$/.test(acct);
  const ok = bank.trim().length > 1 && acctOk && name.trim().length > 1;

  useEffect(() => { setList(getRecipients()); }, []);

  function add() {
    addRecipient({ currency, bank: bank.trim(), accountNumber: acct, accountName: name.trim() });
    setList(getRecipients());
    setBank(''); setAcct(''); setName('');
  }
  function remove(id) {
    removeRecipient(id);
    setList(getRecipients());
  }

  return (
    <>
      <TopNav />
      <main className="wrap">
        <h1 className="title">Saved recipients</h1>
        <p className="muted">Stored only on this device. Saved details are not bank-verified, and they appear as quick picks on the Send page.</p>

        {list && list.length === 0 && <div className="card"><p className="muted">No saved recipients yet.</p></div>}
        {list && list.map((r) => (
          <div className="card" key={r.id} style={{ margin: '10px 0' }}>
            <div className="row" style={{ borderBottom: 0, padding: 0 }}>
              <span>
                <strong>{r.accountName}</strong><br />
                <span className="muted">{r.bank} · ••••{r.accountNumber.slice(-4)} · {r.currency.toUpperCase()}</span>
              </span>
              <span className="badge warn">Not verified</span>
            </div>
            <div className="actions">
              <Link className="btn ghost" href="/send">Pay</Link>
              <button className="btn danger" onClick={() => remove(r.id)}>Remove</button>
            </div>
          </div>
        ))}

        <div className="card">
          <h2>Add a recipient</h2>
          <label htmlFor="rc">Currency</label>
          <select id="rc" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.code.toUpperCase()} · {c.name}</option>
            ))}
          </select>
          <label htmlFor="rb">Bank name</label>
          <input id="rb" value={bank} onChange={(e) => setBank(e.target.value)} />
          <label htmlFor="ra">{isNgn ? 'Account number (10 digits)' : 'Account number or IBAN'}</label>
          <input
            id="ra"
            maxLength={isNgn ? 10 : 34}
            value={acct}
            onChange={(e) => setAcct(e.target.value.replace(isNgn ? /\D/g : /[^A-Za-z0-9]/g, ''))}
          />
          <label htmlFor="rn">Account name</label>
          <input id="rn" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="actions">
            <button className="btn" disabled={!ok} onClick={add}>Save recipient</button>
          </div>
        </div>
      </main>
    </>
  );
    }
