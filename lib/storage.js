// Browser-only storage. Data stays on this device and is never sent to FertPay servers.
const HKEY = 'fertpay_history_v1';
const RKEY = 'fertpay_recipients_v1';

function read(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function write(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

export const getHistory = () => read(HKEY);
export function addHistory(entry) {
  const rest = getHistory().filter((x) => x.id !== entry.id);
  write(HKEY, [entry, ...rest].slice(0, 200));
}
export function updateHistory(id, patch) {
  write(HKEY, getHistory().map((x) => (x.id === id ? { ...x, ...patch } : x)));
}
export const clearHistory = () => write(HKEY, []);

export const getRecipients = () => read(RKEY);
export function addRecipient(r) {
  const key = (x) => `${x.currency}|${x.bank.toLowerCase()}|${x.accountNumber}`;
  const rest = getRecipients().filter((x) => key(x) !== key(r));
  write(RKEY, [{ ...r, id: Date.now().toString(36), verified: false, savedAt: Date.now() }, ...rest].slice(0, 100));
}
export function removeRecipient(id) {
  write(RKEY, getRecipients().filter((x) => x.id !== id));
}
export const clearRecipients = () => write(RKEY, []);
