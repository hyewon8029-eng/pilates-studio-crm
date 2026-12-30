// SNOW DRIFT 3D V3.5 — economy save (localStorage: snowdrift3d.save.v1) + billing adapter.
// One seam for real money: Billing.purchase() is a mock slot today ("프리미엄 결제 준비 중 — Play Store
// 출시 시 활성화") and can be swapped for a Google Play Billing bridge with attachProvider() later —
// nothing else in the shop talks to a payment API. No real charge is ever made here.

export const SAVE_KEY = 'snowdrift3d.save.v1';
export const SAVE_VERSION = 1;
export const STARTER_COINS = 1500;
// V3.6: starter pair upgraded from the boxy Kenney k_sedan to realistic vinish models
// (executive sedan + hot hatchback — both already bundled for traffic, instant load)
export const STARTER_CARS = ['sedan', 'hatch'];

// parts the player already owns on a fresh save (the free / stock option of every tuning category)
export function starterParts() {
  return {
    paint: ['factory', 'carmine_red'], caliper: ['red'], wheel: ['silver'], wing: ['none'], tint: ['clear'], drl: ['white'],
    plate: [], suspension: ['stock'], camber: ['stock'], exhaust: ['stock'], engine: ['stock'], tires: ['snow'], ambient: ['red'],
  };
}

export function defaultSave() {
  return {
    v: SAVE_VERSION,
    coins: STARTER_COINS,
    diamonds: 0,
    ownedCars: STARTER_CARS.slice(),
    ownedParts: starterParts(),
    // V4.1.5: group tuning parts (partId → true, owned per group) and per-car fitted loadouts (carId → [partId])
    tuningOwned: {},
    carTuning: {},
    stamps: { alpine: false, rest: false, tunnel: false, coast: false, city: false },
    jobsDone: {},
    packs: { ad_remove: false, starter_pack: false, supercar_pack: false },
    ownedProperties: [],
    home: null,
    stats: { distCoins: 0, driftCoins: 0, nearMiss: 0, jobCoins: 0, stampCoins: 0, earned: 0, spent: 0, jobsDone: 0, topSpeed: 0 },
  };
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

// Merge whatever was stored with a clean default save — missing / broken fields fall back safely.
export function migrateSave(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const out = base;
  out.coins = num(raw.coins, base.coins);
  out.diamonds = num(raw.diamonds, 0);
  if (Array.isArray(raw.ownedCars)) {
    const seen = new Set(base.ownedCars);
    for (const id of raw.ownedCars) if (typeof id === 'string' && !seen.has(id)) { seen.add(id); out.ownedCars.push(id); }
  }
  if (raw.ownedParts && typeof raw.ownedParts === 'object') {
    for (const k of Object.keys(base.ownedParts)) {
      const list = Array.isArray(raw.ownedParts[k]) ? raw.ownedParts[k] : [];
      const seen = new Set(out.ownedParts[k]);
      for (const id of list) if (typeof id === 'string' && !seen.has(id)) { seen.add(id); out.ownedParts[k].push(id); }
    }
  }
  // V4.1.5: group tuning ownership + per-car loadouts (older saves without these fields start empty)
  out.tuningOwned = {};
  if (raw.tuningOwned && typeof raw.tuningOwned === 'object' && !Array.isArray(raw.tuningOwned)) {
    for (const id of Object.keys(raw.tuningOwned)) if (raw.tuningOwned[id] === true) out.tuningOwned[id] = true;
  }
  out.carTuning = {};
  if (raw.carTuning && typeof raw.carTuning === 'object' && !Array.isArray(raw.carTuning)) {
    for (const carId of Object.keys(raw.carTuning)) {
      const list = Array.isArray(raw.carTuning[carId]) ? raw.carTuning[carId] : [];
      const cleaned = [];
      for (const id of list) if (typeof id === 'string' && !cleaned.includes(id)) cleaned.push(id);
      if (cleaned.length) out.carTuning[carId] = cleaned;
    }
  }
  if (raw.stamps && typeof raw.stamps === 'object') {
    for (const k of Object.keys(base.stamps)) out.stamps[k] = !!raw.stamps[k];
  }
  if (raw.jobsDone && typeof raw.jobsDone === 'object') {
    for (const k of Object.keys(raw.jobsDone)) out.jobsDone[k] = num(raw.jobsDone[k], 0);
  }
  if (raw.packs && typeof raw.packs === 'object') {
    for (const k of Object.keys(base.packs)) out.packs[k] = !!raw.packs[k];
  }
  if (raw.stats && typeof raw.stats === 'object') {
    for (const k of Object.keys(base.stats)) out.stats[k] = num(raw.stats[k], 0);
  }
  // V3.6: owned real estate + selected home
  out.ownedProperties = [];
  if (Array.isArray(raw.ownedProperties)) {
    for (const id of raw.ownedProperties) if (typeof id === 'string' && /^prop-\d{3}$/.test(id) && !out.ownedProperties.includes(id)) out.ownedProperties.push(id);
  }
  out.home = typeof raw.home === 'string' && out.ownedProperties.includes(raw.home) ? raw.home : null;
  out.v = SAVE_VERSION;
  return out;
}

export function loadSave(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st) return defaultSave();
  try {
    const raw = JSON.parse(st.getItem(SAVE_KEY) || 'null');
    return migrateSave(raw);
  } catch (e) {
    return defaultSave();
  }
}

export function persistSave(save, storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st) return false;
  try { st.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch (e) { return false; }
}

// ---------------------------------------------------------------- simple wallet helpers (mutate + return delta)
export function addCoins(save, n) { n = Math.max(0, Math.floor(n)); save.coins += n; save.stats.earned += n; return n; }
export function addDiamonds(save, n) { n = Math.max(0, Math.floor(n)); save.diamonds += n; return n; }
export function spendCoins(save, n) {
  n = Math.max(0, Math.floor(n));
  if (save.coins < n) return false;
  save.coins -= n; save.stats.spent += n; return true;
}
export function spendDiamonds(save, n) {
  n = Math.max(0, Math.floor(n));
  if (save.diamonds < n) return false;
  save.diamonds -= n; save.stats.spent += n; return true;
}
export function ownsCar(save, id) { return save.ownedCars.includes(id); }
export function ownCar(save, id) { if (!save.ownedCars.includes(id)) { save.ownedCars.push(id); return true; } return false; }
export function ownsPart(save, key, id) { return !!(save.ownedParts[key] && save.ownedParts[key].includes(id)); }
export function ownPart(save, key, id) {
  if (!save.ownedParts[key]) save.ownedParts[key] = [];
  if (!save.ownedParts[key].includes(id)) { save.ownedParts[key].push(id); return true; }
  return false;
}

// ---------------------------------------------------------------- billing adapter (Google Play Billing slot)
export const BILLING_PENDING_MESSAGE = '프리미엄 결제 준비 중 (Play Store 출시 시 활성화)';

export function createBilling({ save, persist = () => {} } = {}) {
  let provider = null;              // future: { id, purchase(sku, ctx) → Promise<{ok, message?, orderId?}> }
  const history = [];
  const billing = {
    providerId: 'mock-play-billing',
    mock: true,
    // Plug a real Play Billing bridge here without touching the shop UI:
    //   billing.attachProvider({ id: 'play-billing', async purchase(sku) { ... } })
    attachProvider(p) {
      provider = p && typeof p.purchase === 'function' ? p : null;
      billing.providerId = provider ? (provider.id || 'play-billing') : 'mock-play-billing';
      billing.mock = !provider;
      return billing.providerId;
    },
    // Every premium SKU (packs, ad removal, diamond purchases) goes through this one call.
    async purchase(sku, ctx = {}) {
      if (provider) {
        try {
          const r = await provider.purchase(sku, ctx);
          history.push({ sku, t: Date.now(), ok: !!(r && r.ok), via: provider.id || 'play-billing' });
          if (r && r.ok && ctx.grant) ctx.grant(save);
          if (r && r.ok) persist();
          return r || { ok: false, message: '결제 실패' };
        } catch (e) {
          history.push({ sku, t: Date.now(), ok: false, via: provider.id || 'play-billing' });
          return { ok: false, message: '결제 처리 중 오류가 발생했어요' };
        }
      }
      // mock mode — never charges anything; tells the player the Play Store release will enable it
      history.push({ sku, t: Date.now(), ok: false, pending: true, mock: true });
      return { ok: false, pending: true, mock: true, sku, message: BILLING_PENDING_MESSAGE };
    },
    history: () => history.slice(),
  };
  return billing;
}
