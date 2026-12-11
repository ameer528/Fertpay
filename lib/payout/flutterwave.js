// Flutterwave v3 adapter (bank payouts). Docs: https://developer.flutterwave.com
// Using a TEST secret key (starts with FLWSECK_TEST) makes everything run in Flutterwave's sandbox.
import { isIntl, splitStreet } from './intl';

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

function debitFor(currency) {
  const own = (process.env['FLW_DEBIT_CURRENCY_' + currency.toUpperCase()] || '').trim();
  return (own || process.env.FLW_DEBIT_CURRENCY || '').trim();
}

// Sends the money. `reference` must be unique: Flutterwave refuses a second transfer with the same one.
export async function createTransfer({ reference, amount, currency, bankCode, accountNumber, accountName, intl }) {
  const sender = process.env.SENDER_NAME || 'FertPay';
  const senderCountry = process.env.SENDER_COUNTRY || 'NG';
  const callback = (process.env.PUBLIC_BASE_URL || '').trim()
    ? `${process.env.PUBLIC_BASE_URL.trim().replace(/\/$/, '')}/api/payout/webhook`
    : undefined;

  let body;
  if (isIntl(currency)) {
    // US / UK / Europe: all bank details go inside "meta" (no bank list, no top-level account fields).
    const st = splitStreet(intl.street);
    const country = String(intl.country).toUpperCase();
    body = {
      amount,
      currency: currency.toUpperCase(),
      narration: 'FertPay payment',
      reference,
      beneficiary_name: accountName,
      callback_url: callback,
      meta: [
        {
          account_number: String(accountNumber).toUpperCase(),
          routing_number: currency === 'eur' ? String(intl.swift).toUpperCase() : String(intl.routing),
          swift_code: String(intl.swift || '').toUpperCase() || undefined,
          bank_name: intl.bankName,
          beneficiary_name: accountName,
          beneficiary_address: `${intl.street}, ${intl.city}, ${intl.postal}`,
          beneficiary_country: currency === 'gbp' && country === 'GB' ? 'UK' : country,
          postal_code: intl.postal,
          street_number: st.number,
          street_name: st.name,
          city: intl.city,
          account_type: intl.accountType || undefined,
          sender,
          sender_country: senderCountry,
        },
      ],
    };
  } else {
    body = {
      account_bank: bankCode,
      account_number: accountNumber,
      amount,
      currency: currency.toUpperCase(),
      narration: 'FertPay payment',
      reference,
      beneficiary_name: accountName,
      callback_url: callback,
      meta: [{ sender, sender_country: senderCountry }],
    };
  }
  const debit = debitFor(currency);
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
