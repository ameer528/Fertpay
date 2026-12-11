'use client';
import { useEffect, useState } from 'react';
import { fmtFiat } from '../lib/currencies';

export default function LivePrices() {
  const [prices, setPrices] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/prices?currency=ngn')
      .then((r) => r.json())
      .then((j) => (j.error ? setError(j.error) : setPrices(j.prices)))
      .catch(() => setError('Could not load prices.'));
  }, []);

  return (
    <div className="card">
      <h2>Live prices in naira</h2>
      {error && <p className="err">{error}</p>}
      {!prices && !error && <p className="muted">Loading…</p>}
      {prices &&
        prices.map((p) => (
          <div className="row" key={p.mint}>
            <strong>{p.symbol}</strong>
            <span>
              {fmtFiat(p.fiat, 'ngn')}{' '}
              {p.change24h != null && (
                <span className={p.change24h >= 0 ? 'badge ok' : 'badge warn'}>
                  {p.change24h >= 0 ? '+' : ''}
                  {p.change24h.toFixed(2)}%
                </span>
              )}
            </span>
          </div>
        ))}
      <p className="attr">
        Price data by{' '}
        <a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">CoinGecko</a>
      </p>
    </div>
  );
}
