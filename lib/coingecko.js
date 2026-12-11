// Server-only CoinGecko helper. The API key never reaches the browser.
// Works with Demo or Pro keys: if the configured plan is wrong,
// it automatically retries with the other one.
const ROOTS = {
  demo: { base: 'https://api.coingecko.com/api/v3', header: 'x-cg-demo-api-key' },
  pro: { base: 'https://pro-api.coingecko.com/api/v3', header: 'x-cg-pro-api-key' },
};

async function call(plan, path, key, revalidateSeconds) {
  const { base, header } = ROOTS[plan];
  return fetch(base + path, {
    headers: { accept: 'application/json', [header]: key },
    next: { revalidate: revalidateSeconds },
  });
}

export async function cg(path, revalidateSeconds = 60) {
  const key = (process.env.COINGECKO_API_KEY || '').trim();
  if (!key) throw new Error('COINGECKO_API_KEY is not set on the server.');

  const configured = (process.env.COINGECKO_PLAN || 'demo').trim().toLowerCase();
  const first = configured === 'pro' ? 'pro' : 'demo';
  const second = first === 'pro' ? 'demo' : 'pro';

  let res = await call(first, path, key, revalidateSeconds);
  if (res.status === 400 || res.status === 401) {
    res = await call(second, path, key, revalidateSeconds);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body?.status?.error_message || body?.error || '';
    } catch {}
    throw new Error(`CoinGecko request failed (${res.status})${detail ? ': ' + detail : ''}`);
  }
  return res.json();
}
