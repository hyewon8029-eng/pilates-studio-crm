// SNOW DRIFT 3D — V4.4 used-car market (escrow · auction · full car data inheritance · honest offline mode).
//
//  What is REAL here (no shell UI):
//    · create(save, { carId, mode, price|startPrice, bidStep, durationSec })
//        → the car leaves the garage (removed from save.ownedCars = 매물 상태로 잠금, duplicate listing impossible)
//        → the current fitted tuning loadout, livery spec, wash state, tyre set / odometer, fuel type are deep-copied
//          into the listing (JSON), so the buyer inherits the exact car.
//    · cancel(save, id)  → listing cancelled, the car returns to the seller's garage (locked data untouched)
//    · buy(save, id)     → escrow settlement: coins deducted from the buyer, car + tuning + livery + wash + odometer
//                          transferred into the buyer's garage (unless the buyer already owns that car), the seller
//                          (when it is a local sale to a test buyer) is credited, seller's per-car data is cleared.
//    · bid(save, id, amount) → auction with start price + minimum bid step; highest bid wins at expiry (tick()).
//    · tick(save, now)   → settles every auction whose timer ran out (sold to the top bidder, or expired → car back).
//
//  Honest offline: no public multiplayer server is deployed, so with no room connection only the player's own
//  listings exist (`로컬 매물`). No fake user names and no invented price history are ever shown. Test mode may
//  explicitly create ONE seeded listing ('테스트 매물', source 'test') — never persisted to localStorage and never
//  created by default (0 test listings on a fresh boot).
//
//  Storage: localStorage `snowdrift3d.market.v1` — only real local listings (source 'local') are persisted.

export const MARKET_STORAGE_KEY = 'snowdrift3d.market.v1';
export const MARKET_LIMITS = {
  MIN_PRICE: 1000000, MAX_PRICE: 9999999999, MIN_BID_STEP: 100000, MAX_BID_STEP: 500000000,
  MIN_DURATION_SEC: 30, MAX_DURATION_SEC: 3600, DEFAULT_DURATION_SEC: 300,
  BID_COOLDOWN_MS: 600, MAX_HISTORY: 30, MAX_BIDS: 40,
};

const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const int = (v, lo, hi, fb = lo) => { const n = Math.round(num(v, fb)); return Math.max(lo, Math.min(hi, n)); };

/** Snapshot the car's carried-over state from the seller's save (tuning loadout · livery · wash · odometer · tyres). */
export function snapshotCarData(save, carId) {
  const s = save || {};
  const tuning = Array.isArray(s.carTuning && s.carTuning[carId]) ? s.carTuning[carId].slice(0, 16) : [];
  const livery = s.livery && s.livery[carId] ? clone(s.livery[carId]) : null;
  const wash = s.wash && s.wash[carId] ? { dust: num(s.wash[carId].dust), mud: num(s.wash[carId].mud), scratch: num(s.wash[carId].scratch), spots: num(s.wash[carId].spots) } : null;
  const ts = s.tireSets && s.tireSets[carId] ? clone(s.tireSets[carId]) : null;
  const odometerKm = Math.round((ts && num(ts.km, 0) ? num(ts.km, 0) : 0) * 10) / 10;
  const fuelType = s.fuelType && typeof s.fuelType[carId] === 'string' ? s.fuelType[carId] : null;
  return { tuning, livery, wash, tireSet: ts, odometerKm, fuelType };
}

/** Move the listing's car (and everything carried with it) into the buyer's garage. Returns false if already owned. */
export function applyCarToBuyer(save, listing) {
  if (!save || !listing) return false;
  if (!Array.isArray(save.ownedCars)) save.ownedCars = [];
  if (save.ownedCars.includes(listing.carId)) return false;
  save.ownedCars.push(listing.carId);
  if (Array.isArray(listing.tuning) && listing.tuning.length) {
    save.carTuning = save.carTuning || {};
    save.carTuning[listing.carId] = listing.tuning.slice(0, 16);
    save.tuningOwned = save.tuningOwned || {};
    for (const p of listing.tuning) if (typeof p === 'string') save.tuningOwned[p] = true;   // fitted parts travel with the car
  }
  if (listing.livery) { save.livery = save.livery || {}; save.livery[listing.carId] = clone(listing.livery); }
  if (listing.wash) { save.wash = save.wash || {}; save.wash[listing.carId] = clone(listing.wash); }
  if (listing.tireSet) { save.tireSets = save.tireSets || {}; save.tireSets[listing.carId] = clone(listing.tireSet); }
  else if (listing.odometerKm != null) {
    save.tireSets = save.tireSets || {};
    if (!save.tireSets[listing.carId]) save.tireSets[listing.carId] = { carId: listing.carId, tireId: 'all', tread: { FL: 100, FR: 100, RL: 100, RR: 100 }, km: Math.max(0, num(listing.odometerKm)), bySurface: {}, punctures: [] };
  }
  if (listing.fuelType) { save.fuelType = save.fuelType || {}; save.fuelType[listing.carId] = listing.fuelType; }
  return true;
}

/** Remove the sold car's per-car data from the seller's save (the data moved to the buyer). */
export function clearSellerCarData(save, carId) {
  if (!save) return;
  if (Array.isArray(save.ownedCars)) save.ownedCars = save.ownedCars.filter((id) => id !== carId);
  if (save.carTuning) delete save.carTuning[carId];
  if (save.livery) delete save.livery[carId];
  if (save.wash) delete save.wash[carId];
  if (save.tireSets) delete save.tireSets[carId];
  if (save.fuelType) delete save.fuelType[carId];
}

export function createUsedMarket(opts = {}) {
  const storageKey = opts.storageKey || MARKET_STORAGE_KEY;
  const storage = opts.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const now = opts.now || (() => Date.now());
  const labels = opts.carLabel || ((id) => ({ name: id, brand: '' }));

  const st = {
    seq: 1, listings: [], created: 0, sold: 0, cancelled: 0, expired: 0, bids: 0, rejected: 0,
    online: [], onlineActive: false, lastEvent: null, events: [],
  };
  const listeners = [];
  function emit(ev) {
    ev.t = ev.t || now();
    st.events.push(ev); if (st.events.length > 50) st.events.shift();
    st.lastEvent = ev;
    for (const fn of listeners) { try { fn(ev); } catch (e) { /* */ } }
    return ev;
  }
  const notify = () => { for (const fn of listeners) { try { fn(null); } catch (e) { /* */ } } };

  function readLS() {
    if (!storage) return;
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) return;
      const data = JSON.parse(raw);
      // V4.10.2: listings saved before the Korean-won economy are scaled ×10,000 once (no `krw` flag on old data).
      const legacy = !(data && typeof data === 'object' && !Array.isArray(data) && data.krw === true);
      const list = Array.isArray(data) ? data : (data && Array.isArray(data.listings) ? data.listings : []);
      for (const l0 of list) {
        let l = l0;
        if (legacy && l && typeof l === 'object') {
          const x = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10000) : v);
          l = { ...l, price: x(l.price), bidStep: x(l.bidStep), topBid: x(l.topBid), soldPrice: x(l.soldPrice), bids: Array.isArray(l.bids) ? l.bids.map((b) => ({ ...b, amount: x(b.amount) })) : l.bids };
        }
        const c = cleanListing(l);
        if (!c || c.source !== 'local') continue;      // test / online listings are never restored from storage
        st.listings.push(c);
        const m = /^lst_(\d+)$/.exec(c.id); if (m) st.seq = Math.max(st.seq, +m[1] + 1);
      }
      if (legacy) writeLS();
    } catch (e) { /* corrupt storage → start empty (honest) */ }
  }
  function writeLS() {
    if (!storage) return;
    try {
      const local = st.listings.filter((l) => l.source === 'local' && l.status === 'active');
      storage.setItem(storageKey, JSON.stringify({ v: 2, krw: true, listings: local }));
    } catch (e) { /* quota */ }
  }
  function cleanListing(l) {
    if (!l || typeof l !== 'object' || !l.id || typeof l.carId !== 'string') return null;
    return {
      id: String(l.id), source: l.source === 'test' ? 'test' : (l.source === 'online' ? 'online' : 'local'),
      sellerId: String(l.sellerId || (l.source === 'local' ? 'local' : l.source || '')),
      sellerName: String(l.sellerName || (l.source === 'local' ? '내 매물' : l.source === 'test' ? '테스트 매물' : '플레이어')).slice(0, 24),
      carId: l.carId, carName: String(l.carName || l.carId).slice(0, 48), brand: String(l.brand || '').slice(0, 24), carCat: String(l.carCat || '').slice(0, 24),
      mode: l.mode === 'auction' ? 'auction' : 'buy',
      price: int(l.price, MARKET_LIMITS.MIN_PRICE, MARKET_LIMITS.MAX_PRICE, MARKET_LIMITS.MIN_PRICE),
      bidStep: int(l.bidStep, MARKET_LIMITS.MIN_BID_STEP, MARKET_LIMITS.MAX_BID_STEP, MARKET_LIMITS.MIN_BID_STEP),
      topBid: l.topBid == null ? null : int(l.topBid, MARKET_LIMITS.MIN_PRICE, MARKET_LIMITS.MAX_PRICE),
      topBidderId: l.topBidderId == null ? null : String(l.topBidderId).slice(0, 40),
      topBidderName: l.topBidderName == null ? null : String(l.topBidderName).slice(0, 24),
      bidCount: int(l.bidCount, 0, 9999, 0),
      bids: Array.isArray(l.bids) ? l.bids.slice(-MARKET_LIMITS.MAX_BIDS).map((b) => ({ bidderId: String(b.bidderId || '').slice(0, 40), bidderName: String(b.bidderName || '').slice(0, 24), amount: int(b.amount, 0, MARKET_LIMITS.MAX_PRICE), ts: num(b.ts) })) : [],
      tuning: Array.isArray(l.tuning) ? l.tuning.filter((x) => typeof x === 'string').slice(0, 16) : [],
      livery: l.livery && typeof l.livery === 'object' ? l.livery : null,
      wash: l.wash && typeof l.wash === 'object' ? l.wash : null,
      tireSet: l.tireSet && typeof l.tireSet === 'object' ? l.tireSet : null,
      odometerKm: Math.max(0, Math.round(num(l.odometerKm, 0) * 10) / 10),
      fuelType: typeof l.fuelType === 'string' ? l.fuelType : null,
      status: ['active', 'sold', 'cancelled', 'expired'].includes(l.status) ? l.status : 'active',
      createdAt: num(l.createdAt, now()), expiresAt: num(l.expiresAt, 0), soldAt: l.soldAt ? num(l.soldAt) : null,
      buyerId: l.buyerId ? String(l.buyerId).slice(0, 40) : null, buyerName: l.buyerName ? String(l.buyerName).slice(0, 24) : null, soldPrice: l.soldPrice == null ? null : num(l.soldPrice),
    };
  }

  const find = (id) => st.listings.find((l) => l.id === id) || null;
  const isLocked = (carId) => st.listings.some((l) => l.source === 'local' && l.status === 'active' && l.carId === carId);
  const lockedCarIds = () => st.listings.filter((l) => l.source === 'local' && l.status === 'active').map((l) => l.carId);
  const minNextBid = (l) => !l ? null : (l.topBid == null ? l.price : l.topBid + l.bidStep);

  function pushListing(l) { st.listings.push(l); return l; }

  // ---- create: lock the car out of the garage and snapshot everything it carries ------------------------------
  function create(save, payload = {}) {
    const carId = typeof payload.carId === 'string' ? payload.carId : '';
    const mode = payload.mode === 'auction' ? 'auction' : 'buy';
    if (!save || !Array.isArray(save.ownedCars) || !save.ownedCars.includes(carId)) { st.rejected += 1; return { ok: false, reason: 'not_owned' }; }
    if (isLocked(carId)) { st.rejected += 1; return { ok: false, reason: 'already_listed' }; }
    const price = int(mode === 'auction' ? (payload.startPrice ?? payload.price) : payload.price, MARKET_LIMITS.MIN_PRICE, MARKET_LIMITS.MAX_PRICE, NaN);
    if (!Number.isFinite(price) || price < MARKET_LIMITS.MIN_PRICE || price > MARKET_LIMITS.MAX_PRICE) { st.rejected += 1; return { ok: false, reason: 'bad_price' }; }
    const bidStep = mode === 'auction' ? int(payload.bidStep, MARKET_LIMITS.MIN_BID_STEP, MARKET_LIMITS.MAX_BID_STEP, MARKET_LIMITS.MIN_BID_STEP) : 0;
    const dur = int(payload.durationSec, MARKET_LIMITS.MIN_DURATION_SEC, MARKET_LIMITS.MAX_DURATION_SEC, MARKET_LIMITS.DEFAULT_DURATION_SEC);
    const lab = labels(carId) || {};
    const data = snapshotCarData(save, carId);
    const id = 'lst_' + (st.seq++);
    const ts = now();
    const listing = {
      id, source: 'local', sellerId: 'local', sellerName: '내 매물',
      carId, carName: String(payload.carName || lab.name || carId).slice(0, 48), brand: String(payload.brand || lab.brand || '').slice(0, 24), carCat: String(lab.cat || '').slice(0, 24),
      mode, price, bidStep, topBid: null, topBidderId: null, topBidderName: null, bidCount: 0, bids: [],
      ...data,
      status: 'active', createdAt: ts, expiresAt: mode === 'auction' ? ts + dur * 1000 : 0, soldAt: null, buyerId: null, buyerName: null, soldPrice: null,
    };
    // escrow lock: the car leaves the usable garage (cannot be sold twice or mounted from the garage list)
    save.ownedCars = save.ownedCars.filter((x) => x !== carId);
    pushListing(listing);
    st.created += 1;
    writeLS();
    emit({ type: 'created', listingId: id, carId, mode, price });
    notify();
    return { ok: true, listing: clone(listing) };
  }

  // ---- cancel: auction with bids cannot be pulled; otherwise the car returns to the garage ---------------------
  function cancel(save, listingId) {
    const l = find(listingId);
    if (!l) { st.rejected += 1; return { ok: false, reason: 'not_found' }; }
    if (l.source !== 'local') { st.rejected += 1; return { ok: false, reason: 'not_owner' }; }
    if (l.status !== 'active') { st.rejected += 1; return { ok: false, reason: 'not_active' }; }
    if (l.mode === 'auction' && l.topBid != null) { st.rejected += 1; return { ok: false, reason: 'has_bids' }; }
    l.status = 'cancelled';
    if (save && Array.isArray(save.ownedCars) && !save.ownedCars.includes(l.carId)) save.ownedCars.push(l.carId);
    st.cancelled += 1;
    writeLS();
    emit({ type: 'cancelled', listingId, carId: l.carId });
    notify();
    return { ok: true, listing: clone(l) };
  }

  // ---- buy (instant purchase): coins → seller, car data → buyer garage ---------------------------------------
  function buy(save, listingId, buyer = {}) {
    const l = find(listingId);
    if (!l) { st.rejected += 1; return { ok: false, reason: 'not_found' }; }
    if (l.status !== 'active') { st.rejected += 1; return { ok: false, reason: 'not_active' }; }
    if (l.mode !== 'buy') { st.rejected += 1; return { ok: false, reason: 'auction_only' }; }
    if (l.source === 'local') { st.rejected += 1; return { ok: false, reason: 'own_listing' }; }
    if (!save || !Array.isArray(save.ownedCars)) { st.rejected += 1; return { ok: false, reason: 'no_save' }; }
    if (save.ownedCars.includes(l.carId)) { st.rejected += 1; return { ok: false, reason: 'already_owned' }; }
    if (num(save.coins, 0) < l.price) { st.rejected += 1; return { ok: false, reason: 'coins', need: l.price, have: num(save.coins, 0) }; }
    save.coins -= l.price;
    save.stats = save.stats || {}; save.stats.spent = num(save.stats.spent, 0) + l.price;
    if (!applyCarToBuyer(save, l)) { save.coins += l.price; st.rejected += 1; return { ok: false, reason: 'already_owned' }; }
    l.status = 'sold'; l.soldAt = now(); l.buyerId = String(buyer.id || 'local').slice(0, 40); l.buyerName = String(buyer.name || '나').slice(0, 24); l.soldPrice = l.price;
    st.sold += 1;
    writeLS();
    emit({ type: 'sold', listingId, carId: l.carId, price: l.price, source: l.source, buyer: l.buyerName, inherited: { tuning: l.tuning.length, livery: !!l.livery, wash: !!l.wash, odometerKm: l.odometerKm } });
    notify();
    return { ok: true, paid: l.price, coins: save.coins, listing: clone(l), carId: l.carId, inherited: { tuning: l.tuning.slice(), livery: !!l.livery, wash: !!l.wash, odometerKm: l.odometerKm } };
  }

  // ---- bid (auction): amount ≥ start (first) or top bid + step ------------------------------------------------
  function bid(save, listingId, amount, bidder = {}) {
    const l = find(listingId);
    if (!l) { st.rejected += 1; return { ok: false, reason: 'not_found' }; }
    if (l.status !== 'active') { st.rejected += 1; return { ok: false, reason: 'not_active' }; }
    if (l.mode !== 'auction') { st.rejected += 1; return { ok: false, reason: 'not_auction' }; }
    if (l.source === 'local') { st.rejected += 1; return { ok: false, reason: 'own_listing' }; }
    if (l.expiresAt && now() >= l.expiresAt) { st.rejected += 1; return { ok: false, reason: 'ended' }; }
    const min = minNextBid(l);
    const amt = Math.round(num(amount, 0));
    if (!Number.isFinite(amt) || amt < min) { st.rejected += 1; return { ok: false, reason: 'too_low', min }; }
    if (amt > MARKET_LIMITS.MAX_PRICE) { st.rejected += 1; return { ok: false, reason: 'too_high' }; }
    if (save && num(save.coins, 0) < amt) { st.rejected += 1; return { ok: false, reason: 'coins', need: amt, have: num(save.coins, 0) }; }
    l.topBid = amt; l.topBidderId = String(bidder.id || 'local').slice(0, 40); l.topBidderName = String(bidder.name || '나').slice(0, 24);
    l.bidCount += 1; l.bids.push({ bidderId: l.topBidderId, bidderName: l.topBidderName, amount: amt, ts: now() });
    if (l.bids.length > MARKET_LIMITS.MAX_BIDS) l.bids = l.bids.slice(-MARKET_LIMITS.MAX_BIDS);
    st.bids += 1;
    writeLS();
    emit({ type: 'bid', listingId, amount: amt, bidder: l.topBidderName, bidCount: l.bidCount, nextMin: minNextBid(l) });
    notify();
    return { ok: true, amount: amt, nextMin: minNextBid(l), bidCount: l.bidCount, listing: clone(l) };
  }

  // ---- test-mode seller actions (explicit test buttons only) -------------------------------------------------
  // Simulated test buyer bids one step on the player's own auction listing (clearly labelled 테스트 입찰).
  function testBidOwn(save, listingId) {
    const l = find(listingId);
    if (!l || l.source !== 'local' || l.status !== 'active' || l.mode !== 'auction') return { ok: false, reason: 'invalid' };
    const amt = minNextBid(l);
    if (amt > MARKET_LIMITS.MAX_PRICE) return { ok: false, reason: 'too_high' };
    l.topBid = amt; l.topBidderId = 'test-bidder'; l.topBidderName = '테스트 입찰';
    l.bidCount += 1; l.bids.push({ bidderId: 'test-bidder', bidderName: '테스트 입찰', amount: amt, ts: now() });
    st.bids += 1; writeLS(); notify();
    return { ok: true, amount: amt, nextMin: minNextBid(l) };
  }
  // Simulated test buyer settles the player's own listing → seller credited (escrow payout), car data leaves seller.
  function settleToTestBuyer(save, listingId) {
    const l = find(listingId);
    if (!l || l.source !== 'local' || l.status !== 'active') return { ok: false, reason: 'invalid' };
    const paid = l.mode === 'auction' ? (l.topBid != null ? l.topBid : null) : l.price;
    if (paid == null) return { ok: false, reason: 'no_bid' };
    l.status = 'sold'; l.soldAt = now(); l.buyerId = 'test-buyer'; l.buyerName = l.mode === 'auction' ? '테스트 낙찰' : '테스트 구매'; l.soldPrice = paid;
    if (save) {
      save.coins = num(save.coins, 0) + paid;
      save.stats = save.stats || {}; save.stats.earned = num(save.stats.earned, 0) + paid;
      clearSellerCarData(save, l.carId);
    }
    st.sold += 1; writeLS();
    emit({ type: 'sold', listingId, carId: l.carId, price: paid, source: 'local', buyer: l.buyerName, test: true });
    notify();
    return { ok: true, paid, coins: save ? save.coins : null, listing: clone(l) };
  }

  // ---- auction timer settlement -------------------------------------------------------------------------------
  function tick(save, at = now()) {
    const out = [];
    for (const l of st.listings) {
      if (l.status !== 'active' || l.mode !== 'auction' || !l.expiresAt || at < l.expiresAt) continue;
      if (l.source === 'local') {
        if (l.topBid == null) {
          l.status = 'expired'; st.expired += 1;
          if (save && Array.isArray(save.ownedCars) && !save.ownedCars.includes(l.carId)) save.ownedCars.push(l.carId);   // 유찰 → 차고 복귀
          emit({ type: 'expired', listingId: l.id, carId: l.carId });
          out.push({ type: 'expired', listingId: l.id });
        } else {
          const paid = l.topBid;
          l.status = 'sold'; l.soldAt = at; l.buyerId = l.topBidderId; l.buyerName = l.topBidderName; l.soldPrice = paid;
          if (save) {
            save.coins = num(save.coins, 0) + paid;
            save.stats = save.stats || {}; save.stats.earned = num(save.stats.earned, 0) + paid;
            clearSellerCarData(save, l.carId);
          }
          st.sold += 1;
          emit({ type: 'sold', listingId: l.id, carId: l.carId, price: paid, source: 'local', buyer: l.buyerName, auction: true });
          out.push({ type: 'sold', listingId: l.id, price: paid });
        }
      } else {
        // an auction the player is bidding on (test / online): settle into the buyer's garage if affordable
        if (l.topBid != null && l.topBidderId === 'local') {
          if (save && num(save.coins, 0) >= l.topBid && !save.ownedCars.includes(l.carId)) {
            save.coins -= l.topBid; save.stats = save.stats || {}; save.stats.spent = num(save.stats.spent, 0) + l.topBid;
            applyCarToBuyer(save, l);
            l.status = 'sold'; l.soldAt = at; l.buyerId = 'local'; l.buyerName = '나'; l.soldPrice = l.topBid;
            st.sold += 1; emit({ type: 'sold', listingId: l.id, carId: l.carId, price: l.topBid, source: l.source, buyer: '나', auction: true });
            out.push({ type: 'sold', listingId: l.id, price: l.topBid });
          } else { l.status = 'expired'; st.expired += 1; emit({ type: 'expired', listingId: l.id, carId: l.carId }); out.push({ type: 'expired', listingId: l.id }); }
        } else {
          l.status = 'expired'; st.expired += 1; emit({ type: 'expired', listingId: l.id, carId: l.carId }); out.push({ type: 'expired', listingId: l.id });
        }
      }
      writeLS();
    }
    if (out.length) notify();
    return out;
  }

  // ---- test-mode seed: exactly ONE listing per explicit call; never persisted, never created automatically -----
  function createTestListing(payload = {}) {
    const carId = typeof payload.carId === 'string' && payload.carId ? payload.carId : 'k_sedan';
    const lab = labels(carId) || {};
    const mode = payload.mode === 'auction' ? 'auction' : 'buy';
    const price = int(payload.price, MARKET_LIMITS.MIN_PRICE, MARKET_LIMITS.MAX_PRICE, mode === 'auction' ? 9000000 : 12000000);
    const bidStep = mode === 'auction' ? int(payload.bidStep, MARKET_LIMITS.MIN_BID_STEP, MARKET_LIMITS.MAX_BID_STEP, 100) : 0;
    const dur = int(payload.durationSec, MARKET_LIMITS.MIN_DURATION_SEC, MARKET_LIMITS.MAX_DURATION_SEC, 120);
    const id = 'lst_' + (st.seq++);
    const ts = now();
    const listing = {
      id, source: 'test', sellerId: 'test', sellerName: '테스트 매물',
      carId, carName: String(payload.carName || lab.name || carId).slice(0, 48), brand: String(payload.brand || lab.brand || 'SD').slice(0, 24), carCat: String(lab.cat || '').slice(0, 24),
      mode, price, bidStep, topBid: null, topBidderId: null, topBidderName: null, bidCount: 0, bids: [],
      tuning: Array.isArray(payload.tuning) ? payload.tuning.filter((x) => typeof x === 'string').slice(0, 16) : ['sc_ti_exhaust'],
      livery: payload.livery && typeof payload.livery === 'object' ? clone(payload.livery) : null,
      wash: payload.wash && typeof payload.wash === 'object' ? clone(payload.wash) : { dust: 34, mud: 12, scratch: 6, spots: 8 },
      tireSet: null, odometerKm: Math.max(0, Math.round(num(payload.odometerKm, 18420) * 10) / 10), fuelType: payload.fuelType || 'ron98',
      status: 'active', createdAt: ts, expiresAt: mode === 'auction' ? ts + dur * 1000 : 0, soldAt: null, buyerId: null, buyerName: null, soldPrice: null,
    };
    pushListing(listing);   // never written to localStorage (source 'test')
    emit({ type: 'test_created', listingId: id, carId, mode, price });
    notify();
    return { ok: true, listing: clone(listing) };
  }

  // ---- online listings (multiplayer room broadcast, source 'online') ----------------------------------------
  function setOnlineListings(list) {
    st.onlineActive = Array.isArray(list);
    st.online = [];
    if (Array.isArray(list)) {
      for (const raw of list) {
        const l = cleanListing({ ...raw, source: 'online', status: raw.status || 'active' });
        if (l && l.status === 'active') { l.sellerId = String(raw.sellerId || l.sellerId || 'online'); l.sellerName = String(raw.sellerName || '플레이어').slice(0, 24); st.online.push(l); }
      }
    }
    notify();
  }
  function setOnlineActive(on) { st.onlineActive = !!on; if (!on) st.online = []; notify(); return st.onlineActive; }

  // ---- views -------------------------------------------------------------------------------------------------
  function all() {
    const out = st.listings.map((l) => clone(l));
    if (st.onlineActive) for (const l of st.online) if (l.status === 'active') out.push(clone(l));
    return out;
  }
  function active() { return all().filter((l) => l.status === 'active'); }
  function byId(id) { return clone(find(id)) || (st.online.find((l) => l.id === id) ? clone(st.online.find((l) => l.id === id)) : null); }
  function counts() {
    const c = { local: 0, test: 0, online: 0, sold: 0, cancelled: 0, expired: 0 };
    for (const l of st.listings) {
      if (l.status === 'active') { if (l.source === 'local') c.local += 1; else if (l.source === 'test') c.test += 1; }
      else if (l.status === 'sold') c.sold += 1; else if (l.status === 'cancelled') c.cancelled += 1; else if (l.status === 'expired') c.expired += 1;
    }
    if (st.onlineActive) c.online = st.online.length;
    return c;
  }
  function state() {
    const c = counts();
    return { key: storageKey, listings: all(), counts: c, onlineActive: st.onlineActive, lockedCarIds: lockedCarIds(), created: st.created, sold: st.sold, cancelled: st.cancelled, expired: st.expired, bids: st.bids, rejected: st.rejected, lastEvent: st.lastEvent ? { ...st.lastEvent } : null };
  }
  function abandonLocal(save) {
    // called on save reset: local listings are voided without giving the car back (the save was reset)
    let n = 0;
    for (const l of st.listings) if (l.source === 'local' && l.status === 'active') { l.status = 'cancelled'; n += 1; }
    writeLS(); notify();
    return n;
  }

  readLS();
  return {
    create, cancel, buy, bid, tick, createTestListing, testBidOwn, settleToTestBuyer,
    setOnlineListings, setOnlineActive, abandonLocal,
    listings: all, active, byId, isLocked, lockedCarIds, minNextBid, counts, state,
    drainEvents: () => { const e = st.events.slice(); st.events.length = 0; return e; },
    onChange: (fn) => { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    limits: MARKET_LIMITS, key: storageKey, _st: st,
  };
}
