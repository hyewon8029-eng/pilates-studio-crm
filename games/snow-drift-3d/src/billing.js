// SNOW DRIFT 3D V3.5 — economy save (localStorage: snowdrift3d.save.v1) + billing adapter.
// One seam for real money: Billing.purchase() is a mock slot today ("프리미엄 결제 준비 중 — Play Store
// 출시 시 활성화") and can be swapped for a Google Play Billing bridge with attachProvider() later —
// nothing else in the shop talks to a payment API. No real charge is ever made here.

export const SAVE_KEY = 'snowdrift3d.save.v1';
import { HAIR_DYE_IDS, WARDROBE_IDS, WARDROBE, defaultV46Save } from './v46_life.js';
import { defaultV47Plates, migrateV47Plates } from './plate_auction.js';
import { defaultV47Guerrilla, migrateV47Guerrilla } from './guerrilla_event.js';
import { defaultV47Party, migrateV47Party } from './home_party.js';
import { defaultV48Save, migrateV48 } from './luxury_assets.js';
import { defaultV49Save, migrateV49 } from './ownership_v49.js';
import { defaultV410Save, migrateV410 } from './underground_v410.js';
export const SAVE_VERSION = 1;
// V4.10.2: KRW economy — start wallet 15,000,000 원 (1,500만 원) + the first biome stamp 3,000,000 원 = 18,000,000 원 (1,800만 원) at first boot.
export const STARTER_COINS = 15000000;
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
    krwMigrated: true,        // V4.10.2: this save is already denominated in Korean won (원)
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
    // ---- V4.2.0: octane fuel · tyre sets · car-wash dirt/tanks · livery · dyno & inje records
    fuelType: {},             // carId → 'ron91' | 'ron98' | 'race102'
    tireSets: {},             // carId → { tireId, tread:{FL,FR,RL,RR}, km, bySurface, punctures }
    wash: {},                 // carId → { dust, mud, scratch, spots }
    washTank: { waterL: 240, foamL: 18 },
    livery: {},               // carId → livery spec (schema snowdrift3d.livery/1)
    dynoBest: {},             // carId → { wheelHp, peakHp, peakTorque, zeroTo100, etSec, trapKmh, topSpeedKmh }
    injeBest: { lapSec: null, driftScore: 0, bestCombo: 0, zones: {}, runs: 0 },
    // ---- V4.2.2: driving physics model — 'real' (2D bicycle, default) | 'arcade' (legacy 1D rail)
    drivePhysics: 'real',
    // ---- V4.4: rest-stop photo stamps · food purchase counts (per spot one-time +200 coin stamp reward)
    v44: { stamps: {}, foodCounts: {}, photoCount: 0, stampCoins: 0 },
    // ---- V4.5: season/road · snow chains · showroom · interior props · camping · ghost best time
    v45: {
      season: 'auto', road: 'auto', chainsOwned: false, chainsOn: false,
      showroom: { light: 'neutral', floor: 'obsidian', camera: 'wide', lift: false, slots: [] },
      interior: { owned: [], equipped: { pendant: null, figure: null, woofer: null } },
      camping: { times: 0, lastAt: 0, lastZone: null },
      bestGhostTime: null,
    },
    // ---- V4.6: real Korea time/weather toggle · hair salon · fashion wardrobe · self car wash bay · tow calls
    v46: {
      realtime: { on: false, forecast: null, lastTryAt: 0, lastError: null },
      salon: { styleIdx: null, dyeId: null, owned: [], visits: 0, spent: 0, last: null },
      wardrobe: { owned: [], equipped: { top: null, bottom: null, shoes: null }, spent: 0, last: null },
      carwash: { washes: 0, spent: 0, bays: 0, last: null },
      tow: { calls: 0, local: 0, online: 0, accepted: 0, spent: 0, last: null },
    },
    // ---- V4.7: rare plate auction · guerrilla events · home party
    v47: { plates: defaultV47Plates(), guerrilla: defaultV47Guerrilla(), party: defaultV47Party() },
    // ---- V4.8: high-end assets — commercial buildings · yacht · helicopter · limited supercars · billionaire board
    v48: defaultV48Save(),
    // ---- V4.9: ownership & landmark display — private island villa · custom brand + tuning franchise · city LED billboards
    v49: defaultV49Save(),
    // ---- V4.10: underground & black market (Play Store safe fiction) — hidden dock market · smuggling · hideout · chop shop · Stage 3 · vault · impound · bounty
    v410: defaultV410Save(),
  };
}

// V4.2.0 save sanitizers (keep old saves 100% compatible — unknown keys are still dropped)
const V420_FUELS = ['ron91', 'ron98', 'race102', 'ev_kwh'];
const V420_TIRES = ['all', 'snow', 'slick', 'offroad'];
const V420_CORNERS = ['FL', 'FR', 'RL', 'RR'];
function v420Clamp01(v) { const n = Number(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 100) / 100)) : 0; }
function v420PlainObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

// V4.10.2 one-time legacy coin → Korean won migration (×10,000).
// Runs ONLY when the stored save predates the KRW economy (`krwMigrated !== true`), and marks the save
// `krwMigrated: true` so a second load never multiplies twice.
const KRW_MONEY_KEYS = new Set([
  'coins', 'price', 'cost', 'fee', 'total', 'spent', 'earned', 'paid', 'reward', 'fines', 'unclaimed', 'amount',
  'startPrice', 'buyNow', 'bidStep', 'topBid', 'soldPrice', 'refund', 'payout', 'value', 'best',
  'distCoins', 'driftCoins', 'jobCoins', 'stampCoins', 'styleCost', 'dyeCost',
]);
const LEGACY_KRW_X = 10000;
function scaleLegacyMoney(node) {
  if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) node[i] = scaleLegacyMoney(node[i]); return node; }
  if (!node || typeof node !== 'object') return node;
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (KRW_MONEY_KEYS.has(k) && typeof v === 'number' && Number.isFinite(v)) node[k] = Math.round(v * LEGACY_KRW_X);
    else if (v && typeof v === 'object') node[k] = scaleLegacyMoney(v);
  }
  return node;
}
export function migrateLegacyKrw(raw) {
  const copy = JSON.parse(JSON.stringify(raw));
  scaleLegacyMoney(copy);
  return copy;
}

// Merge whatever was stored with a clean default save — missing / broken fields fall back safely.
export function migrateSave(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  if (raw.krwMigrated !== true) raw = migrateLegacyKrw(raw);
  const out = base;
  out.krwMigrated = true;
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
  // V4.2.0 — octane fuel per car, tyre sets, wash dirt/tanks, livery specs, dyno & inje best records
  out.fuelType = {};
  if (v420PlainObj(raw.fuelType)) for (const id of Object.keys(raw.fuelType)) if (V420_FUELS.includes(raw.fuelType[id])) out.fuelType[id] = raw.fuelType[id];
  out.tireSets = {};
  if (v420PlainObj(raw.tireSets)) for (const id of Object.keys(raw.tireSets)) {
    const t = raw.tireSets[id]; if (!v420PlainObj(t)) continue;
    const set = { carId: id, tireId: V420_TIRES.includes(t.tireId) ? t.tireId : (t.tireId === 'drift' ? 'slick' : 'all'), tread: {}, km: num(t.km, 0), bySurface: {}, punctures: [] };
    for (const c of V420_CORNERS) set.tread[c] = t.tread && Number.isFinite(Number(t.tread[c])) ? v420Clamp01(t.tread[c]) : 100;
    if (v420PlainObj(t.bySurface)) for (const k of ['asphalt', 'snow', 'wet', 'gravel']) set.bySurface[k] = num(t.bySurface[k], 0);
    if (Array.isArray(t.punctures)) for (const c of t.punctures) if (V420_CORNERS.includes(c) && !set.punctures.includes(c)) set.punctures.push(c);
    out.tireSets[id] = set;
  }
  out.wash = {};
  if (v420PlainObj(raw.wash)) for (const id of Object.keys(raw.wash)) {
    const w = raw.wash[id]; if (!v420PlainObj(w)) continue;
    out.wash[id] = { dust: v420Clamp01(w.dust), mud: v420Clamp01(w.mud), scratch: v420Clamp01(w.scratch), spots: v420Clamp01(w.spots) };
  }
  out.washTank = { waterL: 240, foamL: 18 };
  if (v420PlainObj(raw.washTank)) {
    if (Number.isFinite(Number(raw.washTank.waterL))) out.washTank.waterL = Math.min(240, Math.max(0, Math.round(Number(raw.washTank.waterL) * 10) / 10));
    if (Number.isFinite(Number(raw.washTank.foamL))) out.washTank.foamL = Math.min(18, Math.max(0, Math.round(Number(raw.washTank.foamL) * 10) / 10));
  }
  out.livery = {};
  if (v420PlainObj(raw.livery)) for (const id of Object.keys(raw.livery)) if (v420PlainObj(raw.livery[id])) out.livery[id] = raw.livery[id];
  out.dynoBest = {};
  if (v420PlainObj(raw.dynoBest)) for (const id of Object.keys(raw.dynoBest)) {
    const d = raw.dynoBest[id]; if (!v420PlainObj(d)) continue;
    const rec = {};
    for (const k of ['wheelHp', 'peakHp', 'peakTorque', 'zeroTo100', 'etSec', 'trapKmh', 'topSpeedKmh', 'powerToWeight']) if (Number.isFinite(Number(d[k]))) rec[k] = Number(d[k]);
    if (!rec.wheelHp) continue;
    rec.at = num(d.at, 0); if (typeof d.fuelId === 'string') rec.fuelId = d.fuelId; if (typeof d.carName === 'string') rec.carName = d.carName;
    out.dynoBest[id] = rec;
  }
  out.injeBest = { lapSec: null, driftScore: 0, bestCombo: 0, zones: {}, runs: 0 };
  if (v420PlainObj(raw.injeBest)) {
    const b = raw.injeBest;
    out.injeBest.lapSec = Number.isFinite(Number(b.lapSec)) && Number(b.lapSec) > 0 ? Math.round(Number(b.lapSec) * 1000) / 1000 : null;
    out.injeBest.driftScore = num(b.driftScore, 0); out.injeBest.bestCombo = num(b.bestCombo, 0); out.injeBest.runs = num(b.runs, 0);
    if (v420PlainObj(b.zones)) for (const k of Object.keys(b.zones)) if (/^inje_dz_[1-6]$/.test(k)) out.injeBest.zones[k] = num(b.zones[k], 0);
  }
  // V4.2.2: driving physics model (anything but the explicit 'arcade' value falls back to the real 2D bicycle)
  out.drivePhysics = raw.drivePhysics === 'arcade' ? 'arcade' : 'real';
  // V4.4: rest-stop photo stamps (3 spots) · food purchase counts
  out.v44 = { stamps: {}, foodCounts: {}, photoCount: 0, stampCoins: 0 };
  if (v420PlainObj(raw.v44)) {
    const v = raw.v44;
    if (v420PlainObj(v.stamps)) {
      for (const id of ['photo-forest', 'photo-coast', 'photo-inje']) {
        const s = v.stamps[id];
        if (!v420PlainObj(s)) continue;
        out.v44.stamps[id] = { at: num(s.at, 0), date: String(s.date || '').slice(0, 24), carId: String(s.carId || '').slice(0, 32), carName: String(s.carName || '').slice(0, 48), place: String(s.place || '').slice(0, 32) };
      }
    }
    if (v420PlainObj(v.foodCounts)) {
      for (const id of ['sotteok', 'udon', 'ramen', 'americano']) out.v44.foodCounts[id] = num(v.foodCounts[id], 0);
    }
    out.v44.photoCount = num(v.photoCount, 0);
    out.v44.stampCoins = num(v.stampCoins, 0);
  }
  // V4.5: season/road · snow chains · showroom staging · interior props · camping counts · ghost best time
  const V45_SEASONS = ['auto', 'spring', 'summer', 'autumn', 'winter'];
  const V45_ROADS = ['auto', 'dry', 'wet', 'snow', 'ice'];
  const V45_LIGHTS = ['warm', 'neutral', 'daylight'];
  const V45_FLOORS = ['obsidian', 'concrete', 'marble'];
  const V45_CAMS = ['wide', 'hero', 'side', 'low'];
  const V45_ITEMS = ['pine', 'amber', 'goldleaf', 'bear', 'cat', 'bot', 'compact', 'twin'];
  const V45_SLOTS = ['pendant', 'figure', 'woofer'];
  out.v45 = { season: 'auto', road: 'auto', chainsOwned: false, chainsOn: false, showroom: { light: 'neutral', floor: 'obsidian', camera: 'wide', lift: false, slots: [] }, interior: { owned: [], equipped: { pendant: null, figure: null, woofer: null } }, camping: { times: 0, lastAt: 0, lastZone: null }, bestGhostTime: null };
  if (v420PlainObj(raw.v45)) {
    const v = raw.v45;
    if (V45_SEASONS.includes(v.season)) out.v45.season = v.season;
    if (V45_ROADS.includes(v.road)) out.v45.road = v.road;
    out.v45.chainsOwned = !!v.chainsOwned;
    out.v45.chainsOn = out.v45.chainsOwned && !!v.chainsOn;
    if (v420PlainObj(v.showroom)) {
      const sr = v.showroom;
      out.v45.showroom.light = V45_LIGHTS.includes(sr.light) ? sr.light : 'neutral';
      out.v45.showroom.floor = V45_FLOORS.includes(sr.floor) ? sr.floor : 'obsidian';
      out.v45.showroom.camera = V45_CAMS.includes(sr.camera) ? sr.camera : 'wide';
      out.v45.showroom.lift = !!sr.lift;
      out.v45.showroom.slots = Array.isArray(sr.slots) ? sr.slots.slice(0, 6).map((id) => (typeof id === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(id) ? id : null)) : [];
    }
    if (v420PlainObj(v.interior)) {
      const it = v.interior;
      out.v45.interior.owned = Array.isArray(it.owned) ? [...new Set(it.owned.filter((id) => V45_ITEMS.includes(id)))] : [];
      if (v420PlainObj(it.equipped)) for (const slot of V45_SLOTS) {
        const id = it.equipped[slot];
        out.v45.interior.equipped[slot] = typeof id === 'string' && out.v45.interior.owned.includes(id) ? id : null;
      }
    }
    if (v420PlainObj(v.camping)) {
      out.v45.camping.times = num(v.camping.times, 0);
      out.v45.camping.lastAt = num(v.camping.lastAt, 0);
      out.v45.camping.lastZone = typeof v.camping.lastZone === 'string' ? v.camping.lastZone.slice(0, 24) : null;
    }
    out.v45.bestGhostTime = Number.isFinite(Number(v.bestGhostTime)) && Number(v.bestGhostTime) > 0 ? Math.round(Number(v.bestGhostTime) * 100) / 100 : null;
  }
  // V4.6: real Korea time/weather · hair salon · wardrobe · car wash bay · tow calls
  {
    const V46 = defaultV46Save();
    const W_SLOTS = ['top', 'bottom', 'shoes'];
    const W_BY_ID = new Map(WARDROBE.map((w) => [w.id, w]));
    if (v420PlainObj(raw.v46)) {
      const r = raw.v46;
      if (v420PlainObj(r.realtime)) {
        V46.realtime.on = !!r.realtime.on;
        V46.realtime.lastTryAt = num(r.realtime.lastTryAt, 0);
        V46.realtime.lastError = typeof r.realtime.lastError === 'string' ? r.realtime.lastError.slice(0, 80) : null;
        const f = r.realtime.forecast;
        if (v420PlainObj(f) && Number.isFinite(Number(f.code)) && typeof f.kind === 'string' && ['clear', 'cloudy', 'fog', 'rain', 'snow'].includes(f.kind)) {
          V46.realtime.forecast = {
            ok: true, code: Math.round(Number(f.code)), kind: f.kind, label: String(f.label || '').slice(0, 24),
            gameWeather: ['clear', 'rain', 'snowstorm', 'auto'].includes(f.gameWeather) ? f.gameWeather : 'clear',
            road: ['dry', 'wet', 'snow', 'ice'].includes(f.road) ? f.road : 'dry',
            tempC: Number.isFinite(Number(f.tempC)) ? Math.round(Number(f.tempC) * 10) / 10 : null,
            isDay: !!f.isDay, precip: num(f.precip, 0), windKmh: Number.isFinite(Number(f.windKmh)) ? Number(f.windKmh) : null, atMs: num(f.atMs, 0),
          };
        }
      }
      if (v420PlainObj(r.salon)) {
        const s = r.salon;
        const si = Number(s.styleIdx);
        V46.salon.styleIdx = Number.isInteger(si) && si >= 0 && si <= 3 ? si : null;
        V46.salon.dyeId = typeof s.dyeId === 'string' && HAIR_DYE_IDS.includes(s.dyeId) ? s.dyeId : null;
        V46.salon.owned = Array.isArray(s.owned) ? [...new Set(s.owned.filter((id) => (typeof id === 'string' && (HAIR_DYE_IDS.includes(id.replace(/^dye:/, '')) || /^style:(short02|short04|long01|ponytail01)$/.test(id)))))] : [];
        V46.salon.visits = num(s.visits, 0); V46.salon.spent = num(s.spent, 0);
        V46.salon.last = v420PlainObj(s.last) ? s.last : null;
      }
      if (v420PlainObj(r.wardrobe)) {
        const w = r.wardrobe;
        V46.wardrobe.owned = Array.isArray(w.owned) ? [...new Set(w.owned.filter((id) => WARDROBE_IDS.includes(id)))] : [];
        if (v420PlainObj(w.equipped)) for (const slot of W_SLOTS) {
          const id = w.equipped[slot]; const it = W_BY_ID.get(id);
          V46.wardrobe.equipped[slot] = it && it.slot === slot && V46.wardrobe.owned.includes(id) ? id : null;
        }
        V46.wardrobe.spent = num(w.spent, 0);
        V46.wardrobe.last = v420PlainObj(w.last) ? w.last : null;
      }
      if (v420PlainObj(r.carwash)) { V46.carwash.washes = num(r.carwash.washes, 0); V46.carwash.spent = num(r.carwash.spent, 0); V46.carwash.bays = num(r.carwash.bays, 0); V46.carwash.last = v420PlainObj(r.carwash.last) ? r.carwash.last : null; }
      if (v420PlainObj(r.tow)) { V46.tow.calls = num(r.tow.calls, 0); V46.tow.local = num(r.tow.local, 0); V46.tow.online = num(r.tow.online, 0); V46.tow.accepted = num(r.tow.accepted, 0); V46.tow.spent = num(r.tow.spent, 0); V46.tow.last = v420PlainObj(r.tow.last) ? r.tow.last : null; }
    }
    out.v46 = V46;
  }
  // V4.7: rare plate auction · guerrilla events · home party
  {
    const V47 = { plates: defaultV47Plates(), guerrilla: defaultV47Guerrilla(), party: defaultV47Party() };
    if (v420PlainObj(raw.v47)) {
      V47.plates = migrateV47Plates(raw.v47.plates);
      V47.guerrilla = migrateV47Guerrilla(raw.v47.guerrilla);
      V47.party = migrateV47Party(raw.v47.party);
    }
    out.v47 = V47;
  }
  // V4.8: high-end assets — commercial buildings · yacht · helicopter · limited serials · billionaire board
  out.v48 = migrateV48(raw.v48);
  // V4.9: ownership & landmark display
  out.v49 = migrateV49(raw.v49);
  // V4.10: underground & black market
  out.v410 = migrateV410(raw.v410);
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
