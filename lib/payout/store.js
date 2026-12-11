// Tiny database using Upstash Redis (free tier). Needed because payments must never be paid twice,
// and Vercel itself keeps no memory between requests.
const URL_ = () => (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/$/, '');
const TOKEN = () => (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();

async function cmd(args) {
  const res = await fetch(URL_(), {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN()}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  const j = await res.json();
  if (!res.ok || j.error) throw new Error('Database error: ' + (j.error || res.status));
  return j.result;
}

export async function getJson(key) {
  const v = await cmd(['GET', key]);
  return v ? JSON.parse(v) : null;
}
export async function setJson(key, value, seconds = 60 * 60 * 24 * 90) {
  await cmd(['SET', key, JSON.stringify(value), 'EX', String(seconds)]);
}
// Sets the key only if it does not exist yet. Returns true if WE created it (this is the double-pay lock).
export async function setOnce(key, value, seconds = 60 * 60 * 24 * 90) {
  const r = await cmd(['SET', key, String(value), 'NX', 'EX', String(seconds)]);
  return r === 'OK';
}
export async function del(key) {
  await cmd(['DEL', key]);
}
