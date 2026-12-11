// Currencies FertPay can show live rates for.
// payout: 'planned' = intended first corridor, needs a payout partner to confirm.
//         'rate-only' = live rate only, no payout yet.
export const CURRENCIES = [
  { code: 'ngn', name: 'Nigerian naira', country: 'Nigeria', payout: 'planned' },
  { code: 'ghs', name: 'Ghanaian cedi', country: 'Ghana', payout: 'rate-only' },
  { code: 'kes', name: 'Kenyan shilling', country: 'Kenya', payout: 'rate-only' },
  { code: 'zar', name: 'South African rand', country: 'South Africa', payout: 'rate-only' },
  { code: 'usd', name: 'US dollar', country: 'United States', payout: 'rate-only' },
  { code: 'gbp', name: 'British pound', country: 'United Kingdom', payout: 'rate-only' },
  { code: 'eur', name: 'Euro', country: 'Eurozone', payout: 'rate-only' },
  { code: 'inr', name: 'Indian rupee', country: 'India', payout: 'rate-only' },
  { code: 'php', name: 'Philippine peso', country: 'Philippines', payout: 'rate-only' },
];

export function fmtFiat(n, code) {
  if (n == null || !isFinite(n)) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: String(code).toUpperCase(),
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: n >= 1 ? 2 : 6,
    }).format(n);
  } catch {
    return n + ' ' + String(code).toUpperCase();
  }
}
