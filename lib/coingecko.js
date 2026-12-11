// Server-only CoinGecko helper. The API key never reaches the browser.
const PLAN = process.env.COINGECKO_PLAN === 'pro' ? 'pro' : 'demo';
const BASE =
  PLAN === 'pro'
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3';
const HEADER = PLAN === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';

export async function cg(path, revalidateSeconds = 60) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error('COINGECKO_API_KEY is not set on the server.');
  const res = await fetch(BASE + path, {
    headers: { accept: 'application/json', [HEADER]: key },
    next: { revalidate: revalidateSeconds },
  });
  if (!res.ok) throw new Error(`CoinGecko request failed (${res.status}).`);
  return res.json();
}
