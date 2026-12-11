// Checks on the Solana blockchain that the customer really sent USDC to FertPay's treasury for THIS order.
import { rpc, USDC_MINT } from '../solana';
import { TREASURY, DEPOSIT_TOLERANCE_BPS } from './config';

const MEMO_PROGRAMS = ['MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo'];

// Returns { state: 'pending' } | { state: 'invalid', reason } | { state: 'ok', received }
export async function verifyDeposit(order, signature) {
  const tx = await rpc('getTransaction', [
    signature,
    { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 },
  ]);
  if (!tx) return { state: 'pending' };
  if (tx.meta && tx.meta.err) return { state: 'invalid', reason: 'That transaction failed on Solana.' };

  const keys = tx.transaction.message.accountKeys;
  const payer = keys[0] && (keys[0].pubkey || keys[0]);
  if (payer !== order.wallet) return { state: 'invalid', reason: 'The transaction was not sent by the wallet on this order.' };

  // The order id must be in a memo inside the same transaction. This stops anyone claiming someone else's deposit.
  const ixs = tx.transaction.message.instructions || [];
  const memo = ixs.find((i) => MEMO_PROGRAMS.includes(i.programId) && typeof i.parsed === 'string');
  if (!memo || memo.parsed !== order.id) return { state: 'invalid', reason: 'The payment reference (memo) is missing or wrong.' };

  if (tx.blockTime && tx.blockTime * 1000 < order.createdAt - 60000) {
    return { state: 'invalid', reason: 'This transaction is older than the order.' };
  }

  // How much USDC did the treasury gain?
  const sum = (list) =>
    (list || [])
      .filter((b) => b.owner === TREASURY && b.mint === USDC_MINT)
      .reduce((a, b) => a + BigInt(b.uiTokenAmount.amount), BigInt(0));
  const received = sum(tx.meta.postTokenBalances) - sum(tx.meta.preTokenBalances);
  const needed = (BigInt(order.usdcRaw) * BigInt(10000 - DEPOSIT_TOLERANCE_BPS)) / BigInt(10000);
  if (received < needed) return { state: 'invalid', reason: 'The USDC received is less than the amount required.' };

  return { state: 'ok', received: received.toString() };
      }
