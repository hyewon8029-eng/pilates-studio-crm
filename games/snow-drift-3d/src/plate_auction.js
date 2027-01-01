// SNOW DRIFT 3D — V4.7 「경매 · 이벤트 · 소셜」① 희귀 번호판 경매장 (pure logic module — no three.js / DOM dependency).
//
// Real behaviour (nothing is a shell):
//   · 4 rare plates (0001 · 7777 · 0404 · 1004) are auctioned by the house: fixed start price, bid step and a buy-now price.
//     Bidding locks the plate to the top bidder; when the timer runs out the top bidder WINS and pays their bid
//     (실제 코인 차감 → 보유 목록 → 장착 → 차량 3D plateMesh 텍스처까지 main.js가 반영). 즉시구매 is instant.
//   · Custom text plates: validate (Hangul / Latin / digits / space, 2–8 chars) + profanity filter + duplicate check
//     against rare plates, owned customs and plates currently on sale → issued for a 150,000 원 fee → owned & equippable.
//   · Any owned plate can be put up for auction (start price · bid step · optional buy-now · duration). While listed and
//     equipped it must be unequipped first. Offline these are honest '로컬 경매' listings (no fake bidders ever) — only real
//     players in the same multiplayer room can bid when the online protocol is connected (plate_list / plate_bid /
//     plate_sold … handled by applyServerList / applyServerBid / applyServerSold / applyServerExpired).
//   · Settlement (tick): house + local auctions past their end time are settled here — top bidder pays & owns, or expires
//     with the plate returned to the owner. No coins, no plate → honest 'failed_funds' and the plate is released.
//
// Storage: save.v47.plates (persisted by the game in localStorage `snowdrift3d.save.v1`).

export const PLATE_RULES = Object.freeze({
  MIN_CUSTOM_LEN: 2,
  MAX_CUSTOM_LEN: 8,
  CUSTOM_FEE: 150000,
  MIN_START: 1000000,
  MAX_PRICE: 9_999_999_999,
  MIN_BID_STEP: 100000,
  MAX_BID_STEP: 500000000,
  MIN_DURATION_MS: 30_000,
  MAX_DURATION_MS: 3_600_000,
  DEFAULT_DURATION_MS: 300_000,
  HOUSE_AUCTION_MS: 180_000,      // house plates: 3 minutes after the first bid
  MAX_LISTINGS: 24,
  MAX_BIDS: 40,
  MAX_CUSTOMS: 12,
  DEFAULT_TEXT: '12가 3456',
});

// The four rare plates. style drives the 3D plate texture (drawPlate style argument): 'gold' = black plate · gold frame & digits.
export const RARE_PLATES = Object.freeze([
  Object.freeze({ id: '0001', text: '0001', name: '국회 제1호', rarity: 'legendary', tier: 3, style: 'gold', basePrice: 24000000, buyNow: 42000000, bidStep: 1000000, desc: '가장 먼저 부르는 번호 — 0001. 경매장 단 1장, 시작가 2,400만 원 · 즉시구매 4,200만 원.' }),
  Object.freeze({ id: '7777', text: '7777', name: '럭키 세븐', rarity: 'epic', tier: 2, style: 'gold', basePrice: 19000000, buyNow: 33000000, bidStep: 1000000, desc: '네 개의 7 — 잭팟 번호. 시작가 1,900만 원 · 즉시구매 3,300만 원.' }),
  Object.freeze({ id: '1004', text: '1004', name: '천사', rarity: 'rare', tier: 2, style: 'pearl', basePrice: 12000000, buyNow: 21000000, bidStep: 500000, desc: '천사(1004) 번호 — 하늘빛 펄 번호판. 시작가 1,200만 원 · 즉시구매 2,100만 원.' }),
  Object.freeze({ id: '0404', text: '0404', name: '비밀번호 404', rarity: 'rare', tier: 1, style: 'pearl', basePrice: 9000000, buyNow: 16000000, bidStep: 500000, desc: '찾을 수 없는 번호 404 — 모든 차가 쳐다봅니다. 시작가 900만 원 · 즉시구매 1,600만 원.' }),
]);
export const RARE_IDS = Object.freeze(RARE_PLATES.map((p) => p.id));

const PROFANITY = [
  '시발', '씨발', '씨빨', '시팔', '쌍년', '쌍놈', '개새', '개색', '개쉐', '병신', '지랄', '좆', '존나', '졸라', '미친년', '미친놈', '창녀', '걸레', '후레자식', '호로자식', '느금', '엠창', '니미', '엄마팔', '샤갈', '오줌', '똥개',
  'fuck', 'shit', 'bitch', 'cunt', 'asshole', 'dick', 'pussy', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'rape', 'sexy', 'boob',
];
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };

const clone = (o) => (o == null ? null : JSON.parse(JSON.stringify(o)));
const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };
function rng32(seed) { let a = (seed >>> 0) || 1; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function defaultV47Plates() {
  return {
    owned: [], equipped: null, customs: [],
    listings: [],            // local house/local auction records (persisted)
    stats: { bids: 0, spent: 0, earned: 0, won: 0, sold: 0, issued: 0, expired: 0, failed: 0 },
    last: null, seq: 1, updatedAt: 0,
  };
}

// Sanitizer for a persisted plate block (keeps old / broken saves safe).
export function migrateV47Plates(raw) {
  const out = defaultV47Plates();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const isPlateId = (id) => typeof id === 'string' && (RARE_IDS.includes(id) || /^c:[가-힣A-Za-z0-9 ]{2,8}$/.test(id));
  if (Array.isArray(raw.customs)) {
    for (const c of raw.customs) {
      if (!c || typeof c !== 'object') continue;
      const t = String(c.text || '').trim();
      const id = 'c:' + t;
      if (!isPlateId(id) || out.customs.some((x) => x.id === id) || out.customs.length >= PLATE_RULES.MAX_CUSTOMS) continue;
      out.customs.push({ id, text: t, fee: int(c.fee, 0, 1e12, PLATE_RULES.CUSTOM_FEE), at: num(c.at, 0) });
    }
  }
  const customIds = new Set(out.customs.map((c) => c.id));
  if (Array.isArray(raw.owned)) {
    for (const id of raw.owned) if (isPlateId(id) && (RARE_IDS.includes(id) || customIds.has(id)) && !out.owned.includes(id)) out.owned.push(id);
  }
  // rotated plates must be owned; equipped must be owned
  out.equipped = typeof raw.equipped === 'string' && out.owned.includes(raw.equipped) ? raw.equipped : null;
  if (Array.isArray(raw.listings)) {
    for (const l of raw.listings) {
      if (!l || typeof l !== 'object') continue;
      if (!(l.source === 'house' || l.source === 'local')) continue;
      const plateId = String(l.plateId || '');
      if (!isPlateId(plateId)) continue;
      const clean = normalizeListing(l, String(l.id || ''), null);
      if (clean) out.listings.push(clean);
      const m = /^l(\d+)$/.exec(String(l.id || '')); if (m) out.seq = Math.max(out.seq, +m[1] + 1);
    }
  }
  if (raw.stats && typeof raw.stats === 'object') for (const k of Object.keys(out.stats)) out.stats[k] = int(raw.stats[k], 0, 1e17, 0);
  out.last = raw.last && typeof raw.last === 'object' ? clone(raw.last) : null;
  out.seq = int(raw.seq, 1, 1e9, 1);
  out.updatedAt = num(raw.updatedAt, 0);
  return out;
}

function normalizeListing(l, fallbackId, now) {
  if (!l || typeof l !== 'object') return null;
  const status = ['active', 'sold', 'expired', 'cancelled'].includes(l.status) ? l.status : 'active';
  const source = l.source === 'house' ? 'house' : 'local';
  const out = {
    id: String(l.id || fallbackId || ''), source, plateId: String(l.plateId || ''), text: String(l.text || '').slice(0, 12), style: l.style === 'gold' || l.style === 'pearl' ? l.style : null,
    sellerId: source === 'house' ? 'house' : String(l.sellerId || 'me').slice(0, 40),
    sellerName: source === 'house' ? '경매장' : String(l.sellerName || '나').slice(0, 24),
    startPrice: int(l.startPrice, PLATE_RULES.MIN_START, PLATE_RULES.MAX_PRICE, PLATE_RULES.MIN_START),
    bidStep: int(l.bidStep, PLATE_RULES.MIN_BID_STEP, PLATE_RULES.MAX_BID_STEP, PLATE_RULES.MIN_BID_STEP),
    buyNow: l.buyNow == null ? null : int(l.buyNow, PLATE_RULES.MIN_START + 1, PLATE_RULES.MAX_PRICE, PLATE_RULES.MAX_PRICE),
    topBid: l.topBid == null ? null : int(l.topBid, PLATE_RULES.MIN_START, PLATE_RULES.MAX_PRICE, PLATE_RULES.MIN_START),
    topBidderId: l.topBidderId == null ? null : String(l.topBidderId).slice(0, 40),
    topBidderName: l.topBidderName == null ? null : String(l.topBidderName).slice(0, 24),
    bidCount: int(l.bidCount, 0, 9999, 0),
    bids: Array.isArray(l.bids) ? l.bids.slice(-PLATE_RULES.MAX_BIDS).map((b) => ({ bidderId: String(b.bidderId || '').slice(0, 40), bidderName: String(b.bidderName || '').slice(0, 24), amount: int(b.amount, 0, PLATE_RULES.MAX_PRICE, 0), ts: num(b.ts, 0) })) : [],
    status, createdAt: num(l.createdAt, now || 0), endsAt: num(l.endsAt, (now || 0) + PLATE_RULES.DEFAULT_DURATION_MS),
    soldPrice: l.soldPrice == null ? null : int(l.soldPrice, 0, PLATE_RULES.MAX_PRICE, 0),
    buyerId: l.buyerId == null ? null : String(l.buyerId).slice(0, 40),
    buyerName: l.buyerName == null ? null : String(l.buyerName).slice(0, 24),
  };
  return out;
}

// ───────────────────────────── custom plate text filter ─────────────────────────────
export function normalizePlateText(raw) {
  if (typeof raw !== 'string') return '';
  let s = raw;
  try { s = s.normalize('NFKC'); } catch { /* keep */ }
  s = s.replace(/[\u0000-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

/** profanity check on a leet-folded, space-stripped lowercase string (both raw and folded are tested). */
export function hasProfanity(text) {
  const raw = String(text || '').toLowerCase();
  const folded = raw.replace(/[\s._-]/g, '').split('').map((ch) => LEET[ch] || ch).join('');
  for (const w of PROFANITY) {
    const f = w.toLowerCase();
    if (raw.includes(w) || folded.includes(f)) return true;
  }
  return false;
}

/**
 * Validate a custom plate text.
 * Returns { ok:true, text } or { ok:false, reason:'length'|'charset'|'profanity'|'duplicate'|'reserved' }.
 */
export function validateCustomText(raw, existing = {}) {
  const text = normalizePlateText(raw);
  if (text.length < PLATE_RULES.MIN_CUSTOM_LEN || text.length > PLATE_RULES.MAX_CUSTOM_LEN) return { ok: false, reason: 'length', text };
  if (!/^[가-힣A-Za-z0-9 ]+$/.test(text)) return { ok: false, reason: 'charset', text };
  if (hasProfanity(text)) return { ok: false, reason: 'profanity', text };
  const upper = text.toUpperCase();
  const taken = new Set();
  for (const r of RARE_PLATES) taken.add(r.text.toUpperCase());
  for (const c of (existing.customs || [])) taken.add(String(c.text || '').toUpperCase());
  for (const l of (existing.listings || [])) if (l && l.status === 'active' && l.text) taken.add(String(l.text).toUpperCase());
  for (const on of (existing.online || [])) if (on && on.status === 'active' && on.text) taken.add(String(on.text).toUpperCase());
  if (taken.has(upper)) return { ok: false, reason: 'duplicate', text };
  if (upper === PLATE_RULES.DEFAULT_TEXT.toUpperCase()) return { ok: false, reason: 'reserved', text };
  return { ok: true, text };
}

// ───────────────────────────── plate book (state machine) ─────────────────────────────
export function createPlateBook(opts = {}) {
  const save = opts.save || {};
  if (!save.v47) save.v47 = {};
  if (!save.v47.plates) save.v47.plates = defaultV47Plates();
  const S = save.v47.plates;
  const now = opts.now || (() => Date.now());
  const getSelfId = opts.getSelfId || (() => 'me');
  const onSend = opts.onSend || null;       // (t, payload) => bool  — online protocol sender (main.js → mp client)
  const isOnline = opts.isOnline || (() => false);
  const persist = opts.persist || (() => {});
  const events = [];
  let online = [];                          // latest room listings from the server (never persisted; real players only)

  function emit(ev) { ev.t = ev.t || now(); events.push(ev); if (events.length > 60) events.shift(); S.last = ev; return ev; }
  function touch() { S.updatedAt = now(); persist(); }

  function rareById(id) { return RARE_PLATES.find((p) => p.id === id) || null; }
  function customById(id) { return (S.customs || []).find((c) => c.id === id) || null; }
  /** definition of any plate id (rare or custom): { id, text, name, rarity, style } | null */
  function plateDef(id) {
    const r = rareById(id); if (r) return { id: r.id, text: r.text, name: r.name, rarity: r.rarity, style: r.style, desc: r.desc };
    const c = customById(id); if (c) return { id: c.id, text: c.text, name: c.text, rarity: 'custom', style: 'custom', desc: c.online ? '온라인 낙찰 커스텀 번호판' : '커스텀 문구 번호판' };
    if (typeof id === 'string' && id.startsWith('c:') && owns(id)) return { id, text: id.slice(2), name: id.slice(2), rarity: 'custom', style: 'custom', desc: '커스텀 문구 번호판' };
    return null;
  }
  function owns(id) { return Array.isArray(S.owned) && S.owned.includes(id); }
  function ownedDefs() { return S.owned.map((id) => plateDef(id)).filter(Boolean); }
  function equippedDef() { return S.equipped ? plateDef(S.equipped) : null; }

  /** active LOCAL listing (persisted) by id */
  function localListing(id) { return S.listings.find((l) => l.id === id && l.status === 'active') || null; }
  function onlineListing(id) { return online.find((l) => l.id === id) || null; }
  function isOnlineActive() { try { return !!isOnline(); } catch { return false; } }

  /** house offer for a rare plate not owned yet (virtual listing id `house:<plateId>`). */
  function houseOffer(plateId) {
    const r = rareById(plateId); if (!r || owns(plateId)) return null;
    const rec = S.listings.find((l) => l.source === 'house' && l.plateId === plateId && l.status === 'active') || null;
    return {
      id: 'house:' + plateId, source: 'house', plateId, text: r.text, name: r.name, rarity: r.rarity, style: r.style,
      sellerId: 'house', sellerName: '경매장', startPrice: rec ? rec.startPrice : r.basePrice, bidStep: rec ? rec.bidStep : r.bidStep,
      buyNow: rec ? rec.buyNow : r.buyNow, topBid: rec ? rec.topBid : null, topBidderId: rec ? rec.topBidderId : null, topBidderName: rec ? rec.topBidderName : null,
      bidCount: rec ? rec.bidCount : 0, status: 'active', createdAt: rec ? rec.createdAt : 0, endsAt: rec ? rec.endsAt : null, activeBid: !!rec,
    };
  }

  /** Unified listing view for the panel: house offers (not owned) + local listings + room listings (online). */
  function listAll() {
    const out = [];
    for (const r of RARE_PLATES) { const h = houseOffer(r.id); if (h) out.push(h); }
    for (const l of S.listings) if (l.status === 'active' && l.source !== 'house') out.push({ ...clone(l), name: (plateDef(l.plateId) || {}).name || l.text });   // house auctions are represented by the houseOffer entries above
    for (const l of online) out.push({ ...l, source: 'online', isMine: l.sellerId === getSelfId() });   // room listings (real players) — kept while the online cache is populated
    return out;
  }

  function minBidOf(l) { return l.topBid == null ? l.startPrice : l.topBid + l.bidStep; }

  // ── custom plate issue ──
  function registerCustom(rawText) {
    const chk = validateCustomText(rawText, { customs: S.customs, listings: S.listings, online: isOnlineActive() ? online : [] });
    if (!chk.ok) { emit({ type: 'custom_rejected', reason: chk.reason, text: chk.text }); return { ok: false, reason: chk.reason }; }
    if ((S.customs || []).length >= PLATE_RULES.MAX_CUSTOMS) { emit({ type: 'custom_rejected', reason: 'max_customs' }); return { ok: false, reason: 'max_customs' }; }
    if (save.coins < PLATE_RULES.CUSTOM_FEE) { emit({ type: 'custom_rejected', reason: 'insufficient_coins' }); return { ok: false, reason: 'insufficient_coins' }; }
    save.coins -= PLATE_RULES.CUSTOM_FEE; save.stats ? 0 : 0;
    if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += PLATE_RULES.CUSTOM_FEE;
    const id = 'c:' + chk.text;
    S.customs.push({ id, text: chk.text, fee: PLATE_RULES.CUSTOM_FEE, at: now() });
    if (!S.owned.includes(id)) S.owned.push(id);
    S.stats.issued += 1; S.stats.customs = (S.stats.customs || 0) + 1; S.stats.spent += PLATE_RULES.CUSTOM_FEE;
    emit({ type: 'custom_issued', id, text: chk.text, fee: PLATE_RULES.CUSTOM_FEE });
    touch();
    return { ok: true, id, text: chk.text, fee: PLATE_RULES.CUSTOM_FEE, coins: save.coins };
  }

  // ── bid ──
  /** bid on a house offer or a LOCAL listing (online listings go through the server: main.js sends plate_bid → applyServerBid). */
  function bid(listingId, amount) {
    const amt = Math.round(num(amount, 0));
    let l = null, isHouse = false;
    if (typeof listingId === 'string' && listingId.startsWith('house:')) {
      const plateId = listingId.slice(6); const h = houseOffer(plateId);
      if (!h) return { ok: false, reason: owns(plateId) ? 'already_owned' : 'unknown_listing' };
      isHouse = true;
      const rec = S.listings.find((x) => x.source === 'house' && x.plateId === plateId && x.status === 'active');
      if (rec) l = rec; else l = { id: 'house:' + plateId, source: 'house', plateId, text: h.text, style: h.style, sellerId: 'house', sellerName: '경매장', startPrice: h.startPrice, bidStep: h.bidStep, buyNow: h.buyNow, topBid: null, topBidderId: null, topBidderName: null, bidCount: 0, bids: [], status: 'active', createdAt: now(), endsAt: now() + PLATE_RULES.HOUSE_AUCTION_MS, soldPrice: null, buyerId: null, buyerName: null, isNew: true };
    } else {
      l = localListing(listingId);
      if (!l) {
        if (onlineListing(listingId)) return { ok: false, reason: 'online_listing' };
        return { ok: false, reason: 'unknown_listing' };
      }
    }
    if (l.status !== 'active') return { ok: false, reason: 'listing_closed' };
    if (l.sellerId === 'me' || l.sellerId === getSelfId() && l.source !== 'house') return { ok: false, reason: 'own_listing' };
    if (l.endsAt != null && now() >= l.endsAt) return { ok: false, reason: 'ended' };
    const min = minBidOf(l);
    if (!Number.isFinite(amt) || amt < min) return { ok: false, reason: 'bid_too_low', min };
    if (amt > PLATE_RULES.MAX_PRICE) return { ok: false, reason: 'bid_too_high' };
    if (l.topBidderId === 'me') return { ok: false, reason: 'already_top_bidder' };
    if (save.coins < amt) return { ok: false, reason: 'insufficient_coins', min, coins: save.coins };
    if (isHouse && l.isNew) { delete l.isNew; S.listings.push(l); }
    l.topBid = amt; l.topBidderId = 'me'; l.topBidderName = '나'; l.bidCount += 1;
    l.bids.push({ bidderId: 'me', bidderName: '나', amount: amt, ts: now() }); if (l.bids.length > PLATE_RULES.MAX_BIDS) l.bids.shift();
    S.stats.bids += 1;
    emit({ type: 'bid', listingId: l.id, plateId: l.plateId, text: l.text, amount: amt, min: amt + l.bidStep, endsAt: l.endsAt });
    touch();
    return { ok: true, listingId: l.id, amount: amt, min: amt + l.bidStep, endsAt: l.endsAt, topBid: amt };
  }

  // ── buy now — house offers (instant) and other players' listings, offline ──
  function buyNow(listingId) {
    let l = null, isHouse = false;
    if (typeof listingId === 'string' && listingId.startsWith('house:')) {
      const plateId = listingId.slice(6); const h = houseOffer(plateId);
      if (!h) return { ok: false, reason: owns(plateId) ? 'already_owned' : 'unknown_listing' };
      isHouse = true;
      const rec = S.listings.find((x) => x.source === 'house' && x.plateId === plateId && x.status === 'active');
      l = rec || { id: 'house:' + plateId, source: 'house', plateId, text: h.text, style: h.style, sellerId: 'house', sellerName: '경매장', startPrice: h.startPrice, bidStep: h.bidStep, buyNow: h.buyNow, topBid: null, topBidderId: null, topBidderName: null, bidCount: 0, bids: [], status: 'active', createdAt: now(), endsAt: null, soldPrice: null, buyerId: null, buyerName: null, isNew: true };
    } else {
      l = localListing(listingId);
      if (!l) { if (onlineListing(listingId)) return { ok: false, reason: 'online_listing' }; return { ok: false, reason: 'unknown_listing' }; }
    }
    if (l.status !== 'active') return { ok: false, reason: 'listing_closed' };
    if (l.sellerId === 'me' && l.source !== 'house') return { ok: false, reason: 'own_listing' };
    if (l.buyNow == null) return { ok: false, reason: 'no_buy_now' };
    const price = l.buyNow;
    if (save.coins < price) return { ok: false, reason: 'insufficient_coins', price, coins: save.coins };
    save.coins -= price; if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += price;
    S.stats.spent += price;
    if (isHouse && l.isNew) { delete l.isNew; S.listings.push(l); }
    l.status = 'sold'; l.soldPrice = price; l.buyerId = 'me'; l.buyerName = '나'; l.soldAt = now();
    if (!S.owned.includes(l.plateId)) S.owned.push(l.plateId);
    S.equipped = l.plateId; S.stats.won += 1;
    emit({ type: 'bought', listingId: l.id, plateId: l.plateId, text: l.text, price, by: 'buy_now' });
    touch();
    return { ok: true, plateId: l.plateId, text: l.text, style: l.style, paid: price, coins: save.coins, equipped: S.equipped };
  }

  // ── sell (list an owned plate for auction). Online: sends plate_sell to the server; offline: local auction (no bidders). ──
  function listPlate(plateId, cfg = {}) {
    if (!owns(plateId)) return { ok: false, reason: 'not_owned' };
    if (S.equipped === plateId) return { ok: false, reason: 'equipped' };
    const startPrice = int(cfg.startPrice, PLATE_RULES.MIN_START, PLATE_RULES.MAX_PRICE, PLATE_RULES.MIN_START);
    const bidStep = int(cfg.bidStep, PLATE_RULES.MIN_BID_STEP, PLATE_RULES.MAX_BID_STEP, PLATE_RULES.MIN_BID_STEP);
    let buyNow = cfg.buyNow == null || cfg.buyNow === '' ? null : int(cfg.buyNow, startPrice + 1, PLATE_RULES.MAX_PRICE, startPrice + 1);
    if (buyNow != null && buyNow <= startPrice) return { ok: false, reason: 'buy_now_too_low' };
    const durationMs = int(cfg.durationMs, PLATE_RULES.MIN_DURATION_MS, PLATE_RULES.MAX_DURATION_MS, PLATE_RULES.DEFAULT_DURATION_MS);
    if (S.listings.some((l) => l.status === 'active' && l.plateId === plateId && l.source === 'local')) return { ok: false, reason: 'already_listed' };
    const def = plateDef(plateId); if (!def) return { ok: false, reason: 'unknown_plate' };
    if (isOnlineActive() && onSend) {
      const sent = onSend('plate_sell', { plateId, text: def.text, style: def.style || null, startPrice, bidStep, buyNow, durationMs });
      if (sent) { emit({ type: 'list_sent', plateId, text: def.text, startPrice }); return { ok: true, pending: true, online: true, plateId, startPrice, bidStep, buyNow, durationMs }; }
    }
    const id = 'l' + (S.seq++);
    const rec = { id, source: 'local', plateId, text: def.text, style: def.style || null, sellerId: 'me', sellerName: '나', startPrice, bidStep, buyNow, topBid: null, topBidderId: null, topBidderName: null, bidCount: 0, bids: [], status: 'active', createdAt: now(), endsAt: now() + durationMs, soldPrice: null, buyerId: null, buyerName: null };
    S.listings.push(rec);
    emit({ type: 'listed', listingId: id, plateId, text: def.text, startPrice, buyNow, endsAt: rec.endsAt, mode: 'local' });
    touch();
    return { ok: true, listingId: id, online: false, listing: clone(rec) };
  }

  function cancel(listingId) {
    const l = localListing(listingId);
    if (!l) { if (onlineListing(listingId)) return { ok: false, reason: 'online_listing' }; return { ok: false, reason: 'unknown_listing' }; }
    if (l.sellerId !== 'me') return { ok: false, reason: 'not_owner' };
    if (l.bidCount > 0 && l.topBid != null) return { ok: false, reason: 'has_bids' };
    l.status = 'cancelled'; l.cancelledAt = now();
    emit({ type: 'cancelled', listingId: l.id, plateId: l.plateId });
    touch();
    return { ok: true, listingId: l.id };
  }

  function equip(plateId) {
    if (plateId == null) { S.equipped = null; emit({ type: 'unequip' }); touch(); return { ok: true, equipped: null, text: PLATE_RULES.DEFAULT_TEXT, style: null }; }
    if (!owns(plateId)) return { ok: false, reason: 'not_owned' };
    const def = plateDef(plateId); if (!def) return { ok: false, reason: 'unknown_plate' };
    S.equipped = plateId; emit({ type: 'equip', plateId, text: def.text, style: def.style });
    touch();
    return { ok: true, equipped: plateId, text: def.text, style: def.style, name: def.name };
  }

  // ── settlement of local auctions whose timer ran out ──
  function tick(nowMs) {
    const t = nowMs == null ? now() : nowMs;
    let changed = false;
    for (const l of S.listings) {
      if (l.status !== 'active') continue;
      if (l.endsAt == null || t < l.endsAt) continue;
      if (l.source === 'house' || l.source === 'local') {
        if (l.topBid != null) {
          if (l.source === 'house') {
            // house auction — the top bidder is the local player ('me') or, when online, a real player's id
            if (l.topBidderId === 'me' || l.topBidderId === getSelfId()) {
              if (save.coins >= l.topBid) {
                save.coins -= l.topBid; if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += l.topBid;
                S.stats.spent += l.topBid; S.stats.won += 1;
                l.status = 'sold'; l.soldPrice = l.topBid; l.buyerId = 'me'; l.buyerName = '나'; l.soldAt = t;
                if (!S.owned.includes(l.plateId)) S.owned.push(l.plateId);
                S.equipped = l.plateId;
                emit({ type: 'won', listingId: l.id, plateId: l.plateId, text: l.text, price: l.topBid, autoEquip: true });
              } else {
                l.status = 'expired'; l.expiredAt = t; S.stats.failed += 1;
                emit({ type: 'failed_funds', listingId: l.id, plateId: l.plateId, need: l.topBid, coins: save.coins });
              }
            } else {
              // a real remote bidder won a house auction (only reachable with real online bidders)
              l.status = 'sold'; l.soldPrice = l.topBid; l.buyerId = l.topBidderId; l.buyerName = l.topBidderName; l.soldAt = t;
              emit({ type: 'won_remote', listingId: l.id, plateId: l.plateId, buyerName: l.topBidderName, price: l.topBid });
            }
          } else {
            // local listing (mine, offline): sold to the top bidder (only reachable if a bid was recorded)
            l.status = 'sold'; l.soldPrice = l.topBid; l.buyerId = l.topBidderId; l.buyerName = l.topBidderName; l.soldAt = t;
            S.owned = S.owned.filter((id) => id !== l.plateId); if (S.equipped === l.plateId) S.equipped = null;
            save.coins += l.topBid; if (save.stats && Number.isFinite(save.stats.earned)) save.stats.earned += l.topBid;
            S.stats.earned += l.topBid; S.stats.sold += 1;
            emit({ type: 'sold', listingId: l.id, plateId: l.plateId, price: l.topBid, buyerName: l.topBidderName });
          }
        } else {
          l.status = 'expired'; l.expiredAt = t; S.stats.expired += 1;
          emit({ type: 'expired', listingId: l.id, plateId: l.plateId, source: l.source });
        }
        changed = true;
      } else if (l.source === 'online') {
        // online auctions settle on the server (plate_sold / plate_expired); drop stale entries after a grace period
        if (t > l.endsAt + 20000) { online = online.filter((x) => x.id !== l.id); changed = true; }
      }
    }
    if (changed) touch();
    return { ok: true, active: S.listings.filter((l) => l.status === 'active').length, online: online.length };
  }

  // ── online room (real players only) ──
  function cleanOnline(l) {
    if (!l || typeof l !== 'object' || !l.id || !l.plateId) return null;
    const o = normalizeListing({ ...l, source: 'local' }, String(l.id), 0);
    o.source = 'online'; o.id = String(l.id).slice(0, 24); o.plateId = String(l.plateId).slice(0, 24);
    o.sellerId = String(l.sellerId || '').slice(0, 40); o.sellerName = String(l.sellerName || '플레이어').slice(0, 24);
    o.text = String(l.text || '').slice(0, 12); o.style = l.style === 'gold' || l.style === 'pearl' || l.style === 'custom' ? l.style : null;
    o.status = l.status === 'sold' || l.status === 'expired' || l.status === 'cancelled' ? l.status : 'active';
    return o;
  }
  function applyServerList(listings) {
    if (!Array.isArray(listings)) return { ok: false };
    online = listings.map(cleanOnline).filter(Boolean);
    return { ok: true, count: online.length };
  }
  function applyServerBid(msg) {
    if (!msg || !msg.listingId) return { ok: false };
    const l = onlineListing(msg.listingId);
    if (!l) return { ok: false, reason: 'unknown_listing' };
    const wasMine = l.topBidderId === getSelfId();
    l.topBid = int(msg.amount, 0, PLATE_RULES.MAX_PRICE, 0); l.topBidderId = String(msg.bidderId || '').slice(0, 40); l.topBidderName = String(msg.bidderName || '플레이어').slice(0, 24); l.bidCount = int(msg.bidCount, l.bidCount + 1, 9999, l.bidCount + 1);
    if (l.topBidderId === getSelfId()) { S.stats.bids += 1; emit({ type: 'online_bid_me', listingId: l.id, amount: l.topBid, min: l.topBid + l.bidStep }); }
    else if (wasMine) emit({ type: 'outbid', listingId: l.id, amount: l.topBid, by: l.topBidderName });
    return { ok: true, listingId: l.id, topBid: l.topBid, mine: l.topBidderId === getSelfId() };
  }
  function applyServerSold(msg) {
    if (!msg || !msg.listingId) return { ok: false };
    const me = getSelfId();
    const l = onlineListing(msg.listingId);
    if (l) { l.status = 'sold'; l.soldPrice = int(msg.price, 0, PLATE_RULES.MAX_PRICE, 0); l.buyerId = String(msg.buyerId || '').slice(0, 40); l.buyerName = String(msg.buyerName || '플레이어').slice(0, 24); }
    const plateId = String(msg.plateId || (l ? l.plateId : '')).slice(0, 24);
    const text = String(msg.text || (l ? l.text : '')).slice(0, 12);
    if (msg.buyerId === me && msg.sellerId !== me) {
      const price = int(msg.price, 0, PLATE_RULES.MAX_PRICE, 0);
      if (save.coins >= price && !S.owned.includes(plateId)) {
        save.coins -= price; if (save.stats && Number.isFinite(save.stats.spent)) save.stats.spent += price;
        S.stats.spent += price; S.stats.won += 1; S.owned.push(plateId); S.equipped = plateId;
        if (plateId.startsWith('c:') && !customById(plateId)) S.customs.push({ id: plateId, text: text || plateId.slice(2), fee: 0, at: now(), online: true });
        emit({ type: 'won_online', listingId: msg.listingId, plateId, text, price, auction: !!msg.auction, autoEquip: true });
      } else if (save.coins < price) { S.stats.failed += 1; emit({ type: 'failed_funds', listingId: msg.listingId, plateId, need: price, coins: save.coins }); }
      else emit({ type: 'already_owned', plateId });
    } else if (msg.sellerId === me) {
      const price = int(msg.price, 0, PLATE_RULES.MAX_PRICE, 0);
      save.coins += price; if (save.stats && Number.isFinite(save.stats.earned)) save.stats.earned += price;
      S.stats.earned += price; S.stats.sold += 1;
      S.owned = S.owned.filter((id) => id !== plateId); if (S.equipped === plateId) S.equipped = null;
      emit({ type: 'sold_online', listingId: msg.listingId, plateId, price, buyerName: String(msg.buyerName || '플레이어').slice(0, 24), auction: !!msg.auction });
    } else {
      emit({ type: 'sold_witness', listingId: msg.listingId, plateId, buyerName: String(msg.buyerName || '플레이어').slice(0, 24), price: int(msg.price, 0, PLATE_RULES.MAX_PRICE, 0) });
    }
    online = online.filter((x) => x.id !== msg.listingId);
    touch();
    return { ok: true, plateId };
  }
  function applyServerExpired(msg) {
    if (!msg || !msg.listingId) return { ok: false };
    const l = onlineListing(msg.listingId);
    online = online.filter((x) => x.id !== msg.listingId);
    if (l && msg.sellerId === getSelfId()) emit({ type: 'expired_online', listingId: msg.listingId, plateId: l.plateId });
    return { ok: true };
  }
  function applyServerPartyOwnerListingSold() { /* placeholder for symmetry — not used */ }

  /** debug/test helper: simulate a real remote bidder on a room listing (only with a server-style message; never used in local play). */
  function simRemoteBid(listingId, bidderId, bidderName, amount, nowMs) {
    const t = nowMs == null ? now() : nowMs;
    const l = onlineListing(listingId) || localListing(listingId);
    if (!l || l.status !== 'active') return { ok: false, reason: 'unknown_listing' };
    const min = minBidOf(l);
    if (amount < min) return { ok: false, reason: 'bid_too_low', min };
    l.topBid = amount; l.topBidderId = bidderId; l.topBidderName = bidderName; l.bidCount += 1;
    l.bids.push({ bidderId, bidderName, amount, ts: t }); if (l.bids.length > PLATE_RULES.MAX_BIDS) l.bids.shift();
    online = online.some((x) => x.id === l.id) ? online : online;   // no-op (local listing stays local)
    emit({ type: 'remote_bid', listingId: l.id, amount, by: bidderName });
    touch();
    return { ok: true, topBid: amount, min: amount + l.bidStep };
  }

  function snapshot() {
    return {
      owned: S.owned.slice(), equipped: S.equipped, customs: clone(S.customs), listings: clone(S.listings), stats: { ...S.stats },
      last: clone(S.last), online: clone(online), onlineActive: isOnlineActive(), selfId: isOnlineActive() ? getSelfId() : null,
      events: clone(events.slice(-12)), equippedDef: equippedDef(), pool: RARE_PLATES.map((p) => ({ id: p.id, text: p.text, name: p.name, rarity: p.rarity, style: p.style, basePrice: p.basePrice, buyNow: p.buyNow, bidStep: p.bidStep, owned: owns(p.id) })),
    };
  }

  return {
    save: S, rules: PLATE_RULES,
    def: plateDef, owns, ownedDefs, equippedDef,
    houseOffer, listAll, minBid: minBidOf,
    registerCustom, bid, buyNow, listPlate, cancel, equip, tick,
    applyServerList, applyServerBid, applyServerSold, applyServerExpired, simRemoteBid,
    currentOnline: () => clone(online), snapshot, events: () => clone(events.slice(-20)),
    validateCustomText: (t) => validateCustomText(t, { customs: S.customs, listings: S.listings, online: isOnlineActive() ? online : [] }),
  };
}

export default { PLATE_RULES, RARE_PLATES, RARE_IDS, defaultV47Plates, migrateV47Plates, createPlateBook, validateCustomText, hasProfanity, normalizePlateText };
