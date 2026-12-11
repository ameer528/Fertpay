'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import TopNav from '../../components/TopNav';
import { getHistory } from '../../lib/storage';
import { fmtFiat } from '../../lib/currencies';
import { formatUnits } from '../../lib/format';

const FILTERS = ['all', 'confirmed', 'pending', 'failed'];

export default function HistoryPage() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => { setItems(getHistory()); }, []);

  const shown = (items || []).filter((e) =>
    filter === 'all' ? true : filter === 'pending' ? e.status === 'submitted' : e.status === filter
  );

  return (
    <>
      <TopNav />
      <main className="wrap">
        <h1 className="title">History</h1>
        <p className="muted">Your swap tests on this device. Nothing here is a bank payment: payouts are not live yet.</p>
        <div className="pills">
          {FILTERS.map((f) => (
            <button key={f} className={'pill' + (filter === f ? ' on' : '')} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        {items && shown.length === 0 && (
          <div className="card">
            <p className="muted">Nothing here yet. Run a test swap from the Send page and it will appear with a receipt.</p>
            <Link className="btn full" href="/send">Go to Send</Link>
          </div>
        )}
        {shown.map((e) => (
          <Link key={e.id} href={`/history/${e.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="card" style={{ margin: '10px 0' }}>
              <div className="row" style={{ borderBottom: 0, padding: 0 }}>
                <strong>{formatUnits(e.inRaw, e.decimals)} {e.symbol} → USDC</strong>
                <span className={'badge ' + (e.status === 'confirmed' ? 'ok' : e.status === 'failed' ? 'warn' : '')}>
                  {e.status === 'submitted' ? 'Pending' : e.status[0].toUpperCase() + e.status.slice(1)}
                </span>
              </div>
              <p className="muted" style={{ margin: '6px 0 0' }}>
                {new Date(e.createdAt).toLocaleString()} · Quoted for {fmtFiat(e.recipientAmount, e.currency)}
              </p>
            </div>
          </Link>
        ))}
      </main>
    </>
  );
    }
