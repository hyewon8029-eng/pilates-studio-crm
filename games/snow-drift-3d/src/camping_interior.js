// SNOW DRIFT 3D — V4.5 car camping (차박) + interior props customisation (실내 소품 3슬롯).
//
//  · CAR CAMPING: two camp zones (숲속 캠핑장 — anchored to the campsite landmark · 해안 차박지 — coast rest stop).
//    Stop inside the zone (≤ 10 km/h) and deploy: a real 3D roof/ground tent, warm lantern light, camping chairs and
//    a table are set up on a 1.2 s deploy animation. While deployed, rest: 1.0 s → vehicle health +45 (max 100),
//    driver fatigue → 0 and a 120 s "캠프 휴식" buff halves fatigue build-up. Camp count is saved (save.v45.camping).
//  · INTERIOR PROPS: 3 real cockpit slots — pendant air freshener (mirror pendant that swings on lateral g),
//    dashboard figure (3 models) and a subwoofer (pulses on the real Web Audio rhythm bass energy). Items are
//    bought with coins and fitted; owned/equipped state is saved in save.v45.interior.

export const CAMP_ZONES = [
  { id: 'camp-forest', name: '숲속 캠핑장', en: 'FOREST CAMPSITE', anchor: 'landmark:campsite', s: 7360, lat: 4.35, radius: 13, speedKmh: 10 },
  { id: 'camp-coast', name: '해안 차박지', en: 'COAST CAR CAMP', anchor: 'fixed', s: 20050, lat: 10.5, radius: 13, speedKmh: 10 },
];
export const CAMP_IDS = CAMP_ZONES.map((c) => c.id);
export const campZoneById = (id) => CAMP_ZONES.find((c) => c.id === id) || null;

export const CAMP = { deploySec: 1.2, restSec: 1.0, restHealth: 45, restFatigueTo: 0, buffSec: 120, buffLabel: '캠프 휴식', buffDesc: '120초간 피로 증가 ×0.5' };
export const CAMP_DEFAULTS = { speedKmh: 10 };

// ── interior props: 3 slots × items ──────────────────────────────────────────────────────────────────────
export const INTERIOR_SLOTS = [
  { id: 'pendant', name: '방향제 · 룸미러 펜던트', en: 'AIR FRESHENER PENDANT', slotNo: 1 },
  { id: 'figure', name: '대시보드 피규어', en: 'DASHBOARD FIGURE', slotNo: 2 },
  { id: 'woofer', name: '서브우퍼', en: 'SUBWOOFER', slotNo: 3 },
];
export const INTERIOR_SLOT_IDS = INTERIOR_SLOTS.map((s) => s.id);
export const INTERIOR_ITEMS = [
  { id: 'pine', slot: 'pendant', name: '파인 프레시', en: 'PINE FRESH', price: 3500000, desc: '소나무 향 — 룸미러 펜던트가 코너에서 관성으로 흔들립니다', color: '#5fae6a' },
  { id: 'amber', slot: 'pendant', name: '앰버 글라스', en: 'AMBER GLASS', price: 6500000, desc: '앰버 유리 펜던트 — 따뜻한 빛을 반사합니다', color: '#e0a23a' },
  { id: 'goldleaf', slot: 'pendant', name: '골드 리프', en: 'GOLD LEAF', price: 9000000, desc: '금박 잎 펜던트 — 실내 럭셔리 마감', color: '#c8a96a' },
  { id: 'bear', slot: 'figure', name: '레이서 베어', en: 'RACER BEAR', price: 5000000, desc: '헬멧 쓴 베어 피규어 — 대시보드 왼쪽', color: '#b07a4a' },
  { id: 'cat', slot: 'figure', name: '드리프트 캣', en: 'DRIFT CAT', price: 7000000, desc: '선글라스 고양이 피규어 — 대시보드 오른쪽', color: '#9aa4b2' },
  { id: 'bot', slot: 'figure', name: '크롬 봇', en: 'CHROME BOT', price: 11000000, desc: '메탈릭 크롬 로봇 피규어', color: '#d6dde8' },
  { id: 'compact', slot: 'woofer', name: '컴팩트 서브', en: 'COMPACT SUB', price: 8000000, desc: '8인치 컴팩트 서브우퍼 — 드라이브 오디오 저음에 반응', color: '#7fc6c0' },
  { id: 'twin', slot: 'woofer', name: '트윈 코일 서브', en: 'TWIN COIL SUB', price: 14000000, desc: '트윈 코일 서브우퍼 — 더 깊은 펄스와 듀얼 링', color: '#c8a96a' },
];
export const interiorItemById = (id) => INTERIOR_ITEMS.find((i) => i.id === id) || null;

function plainObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

// ── car camping state machine ────────────────────────────────────────────────────────────────────────────
export function createCamping(opts = {}) {
  const save = opts.save || null;
  const persist = opts.persist || (() => {});
  const now = opts.now || (() => Date.now());
  const st = {
    time: 0, nearZoneId: null, inZoneId: null, deployed: false, deployT: 0, deployTarget: 0, deploys: 0, retracts: 0,
    resting: false, restT: 0, rests: 0, times: 0, lastRest: null, buffT: 0, lastZone: null, events: [],
  };
  const listeners = [];
  const emit = (ev) => { listeners.forEach((fn) => { try { fn(ev); } catch (e) { /* */ } }); return ev; };

  function ensureSave() {
    if (!save) return;
    if (!save.v45 || typeof save.v45 !== 'object') save.v45 = {};
    if (!plainObj(save.v45.camping)) save.v45.camping = { times: 0, lastAt: 0, lastZone: null };
  }

  function setZone(zoneId, nearId) {
    st.inZoneId = zoneId || null; st.nearZoneId = nearId || null;
    if (!st.inZoneId && st.deployed) retract('left_zone');
  }
  function deploy() {
    if (!st.inZoneId) return { ok: false, reason: 'not_in_zone' };
    if (st.deployed) return { ok: false, reason: 'already_deployed' };
    st.deployed = true; st.deployTarget = 1; st.deployT = 0; st.deploys += 1; st.lastZone = st.inZoneId; st.events.push('deploy');
    emit({ type: 'deploy', zoneId: st.inZoneId });
    return { ok: true, zoneId: st.inZoneId };
  }
  function retract(reason) {
    if (!st.deployed && st.deployT <= 0) return { ok: false, reason: 'not_deployed' };
    st.deployed = false; st.deployTarget = 0; st.resting = false; st.restT = 0; st.retracts += 1; st.events.push('retract:' + (reason || ''));
    emit({ type: 'retract', reason: reason || '' });
    return { ok: true };
  }
  function rest() {
    if (!st.deployed || st.deployT < 0.999) return { ok: false, reason: 'not_deployed' };
    if (st.resting) return { ok: false, reason: 'resting' };
    st.resting = true; st.restT = 0;
    return { ok: true, durationSec: CAMP.restSec };
  }
  // dt in seconds; zoneId = zone the car is parked in (≤ 10 km/h), nearId = zone within radius+6
  function update(dt, zoneId, nearId) {
    st.time += dt;
    if (st.inZoneId !== (zoneId || null) || st.nearZoneId !== (nearId || null)) setZone(zoneId, nearId);
    if (st.buffT > 0) st.buffT = Math.max(0, st.buffT - dt);
    const dir = st.deployTarget > st.deployT ? 1 : -1;
    if (Math.abs(st.deployTarget - st.deployT) > 1e-4) st.deployT = Math.max(0, Math.min(1, st.deployT + dir * dt / CAMP.deploySec));
    else st.deployT = st.deployTarget;
    if (st.deployT >= 0.999 && !st.deployed) { st.deployT = 0; st.deployTarget = 0; }
    if (st.resting) {
      st.restT += dt;
      if (st.restT >= CAMP.restSec - 1e-6) {
        st.resting = false; st.restT = 0; st.rests += 1; st.times += 1; st.buffT = CAMP.buffSec;
        st.lastRest = { zoneId: st.inZoneId, health: CAMP.restHealth, at: now(), count: st.times };
        ensureSave(); if (save && save.v45 && save.v45.camping) { save.v45.camping.times = st.times; save.v45.camping.lastAt = st.lastRest.at; save.v45.camping.lastZone = st.inZoneId; try { persist(); } catch (e) { /* */ } }
        emit({ type: 'rest', zoneId: st.inZoneId, health: CAMP.restHealth, count: st.times });
      }
    }
  }
  function buffActive() { return st.buffT > 0; }
  function snapshot() {
    return { time: +st.time.toFixed(2), nearZoneId: st.nearZoneId, inZoneId: st.inZoneId, deployed: st.deployed, deployT: +st.deployT.toFixed(3), deploys: st.deploys, retracts: st.retracts,
      resting: st.resting, restT: +st.restT.toFixed(3), restProgress: st.resting ? +(st.restT / CAMP.restSec).toFixed(3) : 0, rests: st.rests, times: st.times, lastRest: st.lastRest,
      buffT: +st.buffT.toFixed(1), buffActive: st.buffT > 0, buffLabel: CAMP.buffLabel, lastZone: st.lastZone, events: st.events.slice(-12) };
  }
  ensureSave();
  if (save && save.v45 && save.v45.camping) { st.times = Math.max(0, Number(save.v45.camping.times) || 0); st.lastZone = save.v45.camping.lastZone || null; }
  return { state: snapshot, update, deploy, retract, rest, setZone, buffActive, buffT: () => st.buffT, zones: CAMP_ZONES, constants: CAMP, onChange: (fn) => { listeners.push(fn); return () => { const k = listeners.indexOf(fn); if (k >= 0) listeners.splice(k, 1); }; } };
}

// ── interior props customisation (buy / equip / save) ────────────────────────────────────────────────────
export function createInteriorCustom(opts = {}) {
  const save = opts.save || null;
  const persist = opts.persist || (() => {});
  const spend = opts.spendCoins || (() => false);
  const listeners = [];
  const emit = (ev) => { listeners.forEach((fn) => { try { fn(ev); } catch (e) { /* */ } }); return ev; };

  function ensure() {
    if (!save) return { owned: [], equipped: { pendant: null, figure: null, woofer: null } };
    if (!save.v45 || typeof save.v45 !== 'object') save.v45 = {};
    let inter = save.v45.interior;
    if (!plainObj(inter)) inter = save.v45.interior = { owned: [], equipped: { pendant: null, figure: null, woofer: null } };
    if (!Array.isArray(inter.owned)) inter.owned = [];
    inter.owned = inter.owned.filter((id) => !!interiorItemById(id));
    if (!plainObj(inter.equipped)) inter.equipped = { pendant: null, figure: null, woofer: null };
    for (const slot of INTERIOR_SLOT_IDS) {
      const id = inter.equipped[slot];
      if (!id || !inter.owned.includes(id) || (interiorItemById(id) || {}).slot !== slot) { if (id !== null) inter.equipped[slot] = null; else inter.equipped[slot] = null; }
    }
    return inter;
  }
  function owned(itemId) { return ensure().owned.includes(itemId); }
  function equipped(slot) { return ensure().equipped[slot] || null; }
  function buy(itemId) {
    const item = interiorItemById(itemId);
    if (!item) return { ok: false, reason: 'bad_item' };
    const inter = ensure();
    if (inter.owned.includes(itemId)) return { ok: false, reason: 'already_owned' };
    if (!spend(item.price)) return { ok: false, reason: 'coins', need: item.price };
    inter.owned.push(itemId); persist(); emit({ type: 'buy', itemId });
    return { ok: true, item, price: item.price };
  }
  function equip(slot, itemId) {
    const inter = ensure();
    if (!INTERIOR_SLOT_IDS.includes(slot)) return { ok: false, reason: 'bad_slot' };
    if (itemId == null) { inter.equipped[slot] = null; persist(); emit({ type: 'equip', slot, itemId: null }); return { ok: true, slot, itemId: null }; }
    const item = interiorItemById(itemId);
    if (!item || item.slot !== slot) return { ok: false, reason: 'slot_mismatch' };
    if (!inter.owned.includes(itemId)) return { ok: false, reason: 'not_owned' };
    inter.equipped[slot] = itemId; persist(); emit({ type: 'equip', slot, itemId });
    return { ok: true, slot, itemId };
  }
  function equipAndBuy(slot, itemId) { if (!owned(itemId)) { const b = buy(itemId); if (!b.ok) return b; } return equip(slot, itemId); }
  function state() {
    const inter = ensure();
    const items = INTERIOR_ITEMS.map((it) => ({ ...it, slotName: (INTERIOR_SLOTS.find((s) => s.id === it.slot) || {}).name || it.slot, owned: inter.owned.includes(it.id), equipped: inter.equipped[it.slot] === it.id }));
    return { slots: INTERIOR_SLOTS.map((s) => ({ ...s, equipped: inter.equipped[s.id] || null, item: interiorItemById(inter.equipped[s.id]) || null })), items, owned: inter.owned.slice(), equipped: { ...inter.equipped },
      equippedCount: INTERIOR_SLOT_IDS.filter((k) => !!inter.equipped[k]).length, total: INTERIOR_ITEMS.length, slotsTotal: INTERIOR_SLOT_IDS.length };
  }
  return { state, items: () => INTERIOR_ITEMS, slots: INTERIOR_SLOTS, owned, equipped, buy, equip, equipAndBuy, ensure, onChange: (fn) => { listeners.push(fn); return () => { const k = listeners.indexOf(fn); if (k >= 0) listeners.splice(k, 1); }; } };
}
