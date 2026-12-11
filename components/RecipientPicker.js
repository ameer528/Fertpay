'use client';
import { useEffect, useState } from 'react';
import { getRecipients, addRecipient } from '../lib/storage';

// mode "pick": shows saved recipients for this currency. mode "save": a save button.
export default function RecipientPicker({ mode, currency, current, valid, onPick }) {
  const [list, setList] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setList(getRecipients().filter((r) => r.currency === currency));
    setSaved(false);
  }, [currency]);

  function save() {
    addRecipient({
      currency,
      bank: current.bank.trim(),
      accountNumber: current.accountNumber,
      accountName: current.accountName.trim(),
    });
    setSaved(true);
  }

  if (mode === 'pick') {
    if (list.length === 0) return null;
    return (
      <div>
        <label>Saved recipients</label>
        {list.map((r) => (
          <button key={r.id} className="token" onClick={() => onPick(r)}>
            <strong>{r.accountName}</strong>
            <br />
            <span className="muted">{r.bank} · ••••{r.accountNumber.slice(-4)}</span>
          </button>
        ))}
      </div>
    );
  }

  return valid ? (
    <button className="btn ghost full" disabled={saved} onClick={save}>
      {saved ? 'Saved on this device' : 'Save this recipient'}
    </button>
  ) : null;
          }
