// UK / Europe / US bank payouts: shared rules. Safe to import in the browser AND on the server (no secrets here).
export const INTL_CURRENCIES = ['usd', 'gbp', 'eur'];
export const isIntl = (c) => INTL_CURRENCIES.includes(c);

export const INTL_DEFAULTS = {
  usd: { accountType: 'checking', country: 'US' },
  gbp: { accountType: 'personal', country: 'GB' },
  eur: { accountType: '', country: '' },
};

export const emptyIntl = (c) => ({
  routing: '', swift: '', street: '', city: '', postal: '',
  accountType: (INTL_DEFAULTS[c] || {}).accountType || '',
  country: (INTL_DEFAULTS[c] || {}).country || '',
});

const SWIFT = /^[A-Za-z]{4}[A-Za-z]{2}[A-Za-z0-9]{2}([A-Za-z0-9]{3})?$/;

// Returns '' when everything is fine, otherwise a plain-language problem.
export function validateIntl(currency, d) {
  const acct = String(d.accountNumber || '').toUpperCase();
  const swift = String(d.swift || '').trim();
  const text = (v, min, max) => String(v || '').trim().length >= min && String(v || '').trim().length <= max;

  if (!text(d.bankName, 2, 80)) return 'Enter the bank name.';
  if (currency === 'usd') {
    if (!/^\d{4,17}$/.test(acct)) return 'US account numbers are 4 to 17 digits.';
    if (!/^\d{9}$/.test(String(d.routing || ''))) return 'The routing number (ABA) has 9 digits.';
    if (!SWIFT.test(swift)) return 'Enter the bank SWIFT code (8 or 11 letters/numbers).';
    if (!['checking', 'depository'].includes(d.accountType)) return 'Choose the account type.';
  }
  if (currency === 'gbp') {
    const okAcct = /^\d{8}$/.test(acct) || /^GB\d{2}[A-Z0-9]{4}\d{14}$/.test(acct);
    if (!okAcct) return 'UK account numbers have 8 digits, or use the full IBAN starting GB.';
    if (!/^\d{6}$/.test(String(d.routing || ''))) return 'The sort code has 6 digits (no dashes).';
    if (swift && !SWIFT.test(swift)) return 'That SWIFT code does not look right.';
    if (!['personal', 'corporate'].includes(d.accountType)) return 'Choose personal or corporate.';
  }
  if (currency === 'eur') {
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(acct)) return 'Enter the full IBAN (starts with 2 letters).';
    if (!SWIFT.test(swift)) return 'Enter the bank BIC/SWIFT code (8 or 11 letters/numbers).';
  }
  if (!text(d.street, 2, 80)) return 'Enter the recipient street address.';
  if (!text(d.city, 2, 60)) return 'Enter the recipient city.';
  if (!text(d.postal, 2, 12)) return 'Enter the recipient postal code.';
  if (!/^[A-Za-z]{2}$/.test(String(d.country || ''))) return 'Enter the 2-letter country code (e.g. DE, FR, GB, US).';
  return '';
}

// "12 Baker Street" -> { number: '12', name: 'Baker Street' }
export function splitStreet(street) {
  const s = String(street || '').trim();
  const m = s.match(/^(\d+[A-Za-z]?)\s+(.+)$/) || s.match(/^(.+?)\s+(\d+[A-Za-z]?)$/);
  if (!m) return { number: '', name: s };
  return /^\d/.test(m[1]) ? { number: m[1], name: m[2] } : { number: m[2], name: m[1] };
}
