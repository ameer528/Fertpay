// Exact display of on-chain integer amounts (no floating point).
export function formatUnits(raw, decimals, maxFrac = 6) {
  const s = String(raw).padStart(decimals + 1, '0');
  const whole = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals).slice(0, maxFrac).replace(/0+$/, '');
  const w = BigInt(whole).toLocaleString('en-US');
  return frac ? `${w}.${frac}` : w;
}

// Approximate number, used ONLY for display estimates, never to move money.
export function toNumber(raw, decimals) {
  return Number(raw) / 10 ** decimals;
}

export function fmtNgn(n) {
  if (n == null || !isFinite(n)) return '—';
  const opts = n >= 1 ? { maximumFractionDigits: 2 } : { maximumSignificantDigits: 4 };
  return '₦' + n.toLocaleString('en-US', opts);
}

export function fmtToken(n) {
  if (n == null || !isFinite(n)) return '—';
  const opts = n >= 1 ? { maximumFractionDigits: 6 } : { maximumSignificantDigits: 6 };
  return n.toLocaleString('en-US', opts);
}
