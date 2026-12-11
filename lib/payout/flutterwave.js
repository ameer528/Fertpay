// Flutterwave v3 adapter (bank payouts). Docs: https://developer.flutterwave.com
// Using a TEST secret key (starts with FLWSECK_TEST) makes everything run in Flutterwave's sandbox.
const BASE = 'https://api.flutterwave.com/v3';

async function flw(path, options = {}) {
  const key = (process.env.FLW_SECRET_KEY || '').trim();
  if (!key) throw new Error('FLW_SECRET_KEY is not set.');
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      Authorization: `Bearer ${key}`,
      accept: 'application/json',
      'content-type': 'application/json',
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });
  let j = null;
  try { j = await res.json(); } catch {}
  if (!res.ok || !j || j.status === 'error') {
    throw new Error((j && j.message) || `Flutterwave error (${res.status}).`);
  }
  return j;
}

export async function listBanks(countryCode) {
  const j = await flw(`/banks/${countryCode}`);
  return (j.data || [])
    .map((b) => ({ code: String(b.code), name: b.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// What Flutterwave charges for one payout of this size (in the payout currency).
export async function transferFee(amount, currency) {
  const q = new URLSearchParams({ amount: String(amount), currency: currency.toUpperCase(), type: 'account' });
  const j = await flw(`/transfers/fee?${q}`);
  const row = (j.data || [])[0];
  const fee = row ? Number(row.fee) : NaN;
  if (!isFinite(fee)) throw new Error('Could not read the payout fee.');
  return fee;
}

// Sends the money. `reference` must be unique: Flutterwave refuses a second transfer with the same one.
export async function createTransfer({ reference, amount, currency, bankCode, accountNumber, accountName }) {
  const body = {
    account_bank: bankCode,
    account_number: accountNumber,
    amount,
    currency: currency.toUpperCase(),
    narration: 'FertPay payment',
    reference,
    beneficiary_name: accountName,
    callback_url: (process.env.PUBLIC_BASE_URL || '').trim()
      ? `${process.env.PUBLIC_BASE_URL.trim().replace(/\/$/, '')}/api/payout/webhook`
      : undefined,
    meta: [
      {
        sender: process.env.SENDER_NAME || 'FertPay',
        sender_country: process.env.SENDER_COUNTRY || 'NG',
      },
    ],
  };
  const debit = (process.env.FLW_DEBIT_CURRENCY || '').trim();
  if (debit) body.debit_currency = debit.toUpperCase();
  const j = await flw('/transfers', { method: 'POST', body: JSON.stringify(body) });
  return { id: j.data.id, status: j.data.status }; // NEW | PENDING | SUCCESSFUL | FAILED
}

export async function getTransfer(id) {
  const j = await flw(`/transfers/${id}`);
  return { id: j.data.id, status: j.data.status, message: j.data.complete_message || '', reference: j.data.reference };
}

// Flutterwave signs webhooks by sending your secret hash back in a header.
export function webhookOk(req) {
  const mine = (process.env.FLW_WEBHOOK_HASH || '').trim();
  const theirs = req.headers.get('verif-hash') || '';
  return !!mine && mine === theirs;
}
