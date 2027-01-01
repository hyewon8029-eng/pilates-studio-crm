// SNOW DRIFT 3D V4.10.2 — Korean won (원) currency formatting + legacy coin → KRW migration scale.
//
// The whole in-game economy is denominated in Korean won (KRW, 원). The "원" amounts shown in the game
// are a fictional in-game currency and can never be exchanged for or withdrawn as real money.
//
// Display rules (full):
//   0        → "0원"
//   4,000    → "4,000원"            (below 100,000: exact amount with thousands separators)
//   15,000   → "15,000원"
//   350,000  → "35만 원"
//   1,250,000→ "125만 원"
//   15,000,000 → "1,500만 원"
//   220,000,000 → "2억 2,000만 원"
//   2,500,000,000 → "25억 원"
// Compact (`short`) badge/button form — no " 원":
//   350,000 → "35만" · 15,000,000 → "1,500만" · 220,000,000 → "2.2억" · 2,500,000,000 → "25억"
//
// V4.16 wallet HUD form (`formatWalletKRW` / `{ trimWon: true }`): balances of 100,000원 and above drop the sub-만원
// pocket change (1,800만 133원 → "1,800만 원") so the HUD pill stays readable; below 100,000원 the exact amount is kept.
// The exact formatKRW (with 잔돈) stays the default for ledgers, leaderboards and receipts.
//
// Non-finite / garbage input (NaN, Infinity, null, undefined, '') is always defended → "0원" / "0".

export const LEGACY_COIN_SCALE = 10000;   // V4.10.2 one-time save migration: 1 old coin → 10,000 원
export const MAN = 10000;
export const EOK = 100000000;

/** Defensive integer coercion: anything non-finite becomes 0. */
export function safeAmount(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v);
}

function comma(n) {
  return String(Math.trunc(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Full Korean-won label: 0원 · 4,000원 · 35만 원 · 1,500만 원 · 2억 2,000만 원 · 25억 원 */
export function formatKRW(n, opts) {
  const short = !!(opts && opts.short);
  const trimWon = !!(opts && opts.trimWon);
  let v = safeAmount(n);
  const neg = v < 0;
  v = Math.abs(v);
  if (short) {
    const s = shortBody(v);
    return (neg && v !== 0 ? '-' : '') + s;
  }
  let body;
  if (v < 100000) {
    body = comma(v) + '원';
  } else {
    const eok = Math.floor(v / EOK);
    const rem = v % EOK;
    const man = Math.floor(rem / MAN);
    const won = rem % MAN;
    const parts = [];
    if (eok > 0) parts.push(comma(eok) + '억');
    if (man > 0) parts.push(comma(man) + '만');
    if (won > 0 && !trimWon) parts.push(comma(won) + '원');
    if (parts.length && !parts[parts.length - 1].endsWith('원')) parts.push('원');
    body = parts.join(' ');
  }
  return (neg && v !== 0 ? '-' : '') + body;
}

function shortBody(v) {
  if (v < 10000) return comma(v);
  if (v < EOK) {
    const man = v / MAN;
    if (Math.abs(man - Math.round(man)) < 1e-9) return comma(Math.round(man)) + '만';
    if (man >= 100) return comma(Math.round(man)) + '만';
    const one = Math.round(man * 10) / 10;
    return (Math.abs(one - Math.round(one)) < 1e-9 ? comma(Math.round(one)) : one.toFixed(1)) + '만';
  }
  const eok = v / EOK;
  const one = Math.round(eok * 10) / 10;
  const txt = Math.abs(one - Math.round(one)) < 1e-9 ? comma(Math.round(one)) : one.toFixed(1);
  return txt + '억';
}

/** Compact badge/button label without " 원": 35만 · 1,500만 · 2.2억 · 25억 */
export function formatKRWShort(n) {
  return formatKRW(n, { short: true });
}

/** V4.16 wallet-balance HUD form: 1,800만 원 (sub-만원 pocket change trimmed; under 100,000원 kept exact). */
export function formatWalletKRW(n) {
  return formatKRW(n, { trimWon: true });
}

/** Aliases used across older modules / tests. */
export const formatWon = formatKRW;
export const formatWonShort = formatKRWShort;
export const won = formatKRW;
export const wonShort = formatKRWShort;

/** Legacy coin (V4.10.1 and earlier) → KRW: 300 → 3,000,000 원. Used by the one-time save migration. */
export function legacyCoinsToWon(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * LEGACY_COIN_SCALE);
}
