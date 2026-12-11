// Server-only Jupiter helper.
export const JUP_BASE = 'https://api.jup.ag/swap/v2';

export function jupHeaders(extra = {}) {
  const h = { accept: 'application/json', ...extra };
  const key = (process.env.JUPITER_API_KEY || '').trim();
  if (key) h['x-api-key'] = key;
  return h;
}
