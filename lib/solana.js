// Server-only Solana helpers.
const RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

export const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDC_DECIMALS = 6;
export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Solana RPC error (${res.status}).`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || 'Solana RPC error.');
  return j.result;
}

// Reads the token mint straight from the blockchain.
export async function getMintInfo(mint) {
  const r = await rpc('getAccountInfo', [mint, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
  const v = r.value;
  const p = v && v.data && v.data.parsed;
  if (!v || !p || p.type !== 'mint') throw new Error('This address is not a valid token mint.');
  if (v.owner !== TOKEN_PROGRAM && v.owner !== TOKEN_2022_PROGRAM) {
    throw new Error('This is not a standard Solana token.');
  }
  return {
    program: v.owner,
    decimals: p.info.decimals,
    mintAuthority: p.info.mintAuthority || null,
    freezeAuthority: p.info.freezeAuthority || null,
    extensions: (p.info.extensions || []).map((e) => e.extension),
  };
    }
