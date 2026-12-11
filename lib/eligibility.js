// FertPay automatic token eligibility rules.
export const MIN_LIQUIDITY_USD = 100000; // minimum DEX liquidity
export const MIN_HOLD_USD = 1; // ignore dust balances below this value

// Token-2022 features that can break or tax a swap.
const BLOCKED_EXTENSIONS = [
  'transferFeeConfig',
  'nonTransferable',
  'permanentDelegate',
  'transferHook',
  'defaultAccountState',
  'pausableConfig',
];

export function blockedReason(mintInfo) {
  const bad = mintInfo.extensions.filter((e) => BLOCKED_EXTENSIONS.includes(e));
  if (bad.length) return 'Uses token features FertPay does not support yet (' + bad.join(', ') + ')';
  return null;
}
