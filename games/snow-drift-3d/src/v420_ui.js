// SNOW DRIFT 3D — V4.2.0 UI module (standalone ES module; DOM only with createElement + textContent — zero innerHTML).
//  · FUEL & TIRES panel  — octane RON 91 / 98 / RACE 102 (+ EV kWh) quotes, knock/power readout, tyre 4-corner tread,
//                           compound switch (4 compounds × 4 surfaces grip matrix), coin purchase through the game callbacks
//  · LIVERY editor       — 512×512 canvas preview, 4 stripe styles, number 00–99, 6 virtual brands, 12 palette colours,
//                           3 finishes, 8 presets — every change is applied to the real 3D car paint & saved by the game
//  · CAR WASH & DYNO bay — 5-stage self wash (canvas scene, live progress, refill), dyno graph (current car + fitted tuning
//                           + octane) with best record
//  · Inje circuit HUD    — lap timer, best lap, drift-zone name/progress, combo, score, clip, countdown
import * as FUEL from './fuel_tires.js';
import * as LIV from './livery_editor.js';
import * as CW from './carwash_dyno.js';
import { formatKRW, formatWalletKRW } from './currency.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const clear = (n) => { while (n.firstChild) n.removeChild(n.firstChild); };
const fmtWon = (n) => Math.round(n).toLocaleString('ko-KR');
const fmtT = (sec) => {
  if (sec == null || !isFinite(sec)) return '--';
  const s = Math.max(0, sec); const m = Math.floor(s / 60); const r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
};

export function createV420UI(ctx) {
  const doc = document;
  const $ = (id) => doc.getElementById(id);
  const fuelPanel = $('fuelPanel'), fuelBody = $('fuelBody'), fuelClose = $('fuelClose'), fuelWallet = $('fuelWallet');
  const liveryPanel = $('liveryPanel'), liveryBody = $('liveryBody'), liveryClose = $('liveryClose'), liveryHash = $('liveryHash');
  const bayPanel = $('bayPanel'), bayBody = $('bayBody'), bayClose = $('bayClose'), bayWallet = $('bayWallet');
  const bayTabWash = $('bayTabWash'), bayTabDyno = $('bayTabDyno');
  const injeHud = $('injeHud'), ihLap = $('ihLap'), ihBest = $('ihBest'), ihLaps = $('ihLaps'), ihZone = $('ihZone'), ihZoneRow = $('ihZoneRow'),
    ihCombo = $('ihCombo'), ihBar = $('ihBar'), ihScore = $('ihScore'), ihClip = $('ihClip'), ihMsg = $('ihMsg'), injeCount = $('injeCount');

  const st = { fuelOpen: false, liveryOpen: false, bayOpen: false, bayTab: 'wash', washCanvas: null, washStageNodes: [], washText: {}, dynoCanvas: null, dynoResult: null, liveryPreview: null, liverySpec: null };

  const closeAllPanels = () => {
    fuelPanel.classList.remove('open'); liveryPanel.classList.remove('open'); bayPanel.classList.remove('open');
    st.fuelOpen = false; st.liveryOpen = false; st.bayOpen = false;
  };

  // ================================================================== FUEL & TIRES
  function priceLine(text) { return el('div', 'v4-sub', text); }
  function kv(box, k, v, cls) { box.appendChild(el('span', null, k)); box.appendChild(el('b', cls || null, v)); }
  function bar(cls, pct) { const b = el('div', 'v4-bar' + (cls ? ' ' + cls : '')); const i = el('i'); i.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%'; b.appendChild(i); return b; }

  function buildFuel() {
    const save = ctx.getSave(); const carId = ctx.getCarId(); const accelMul = ctx.getAccelMul();
    const electric = FUEL.isElectricCar(carId);
    const spec = FUEL.getCarFuelSpec(carId);
    const tset = save.tireSets && save.tireSets[carId];
    if (!tset) return;
    const fuelId = tset && save.fuelType && save.fuelType[carId] ? save.fuelType[carId] : (electric ? FUEL.EV_FUEL.id : 'ron98');
    const curFuel = electric ? FUEL.EV_FUEL : FUEL.getFuelType(fuelId);
    const comb = FUEL.computeCombustion(curFuel.id, carId, { accelMul });
    const req = FUEL.requiredOctane(carId, { accelMul });
    const pct = ctx.getState().fuel;
    const quote = FUEL.fuelQuote({ carId, fuelId: curFuel.id, pct });

    clear(fuelBody);
    // ---- section 1: octane fuel
    const s1 = el('div', 'v4-sec');
    const h1 = el('div', 'v4-h'); h1.appendChild(el('b', null, 'FUEL · 옥탄가 주유')); h1.appendChild(el('span', null, `${ctx.getCarName()} · ${spec.name}`)); s1.appendChild(h1);
    const chips = el('div', 'v4-row');
    const fuelList = electric ? [FUEL.EV_FUEL] : FUEL.FUEL_TYPES;
    for (const f of fuelList) {
      const b = el('button', 'v4-chip' + (f.id === curFuel.id ? ' on' : ''));
      b.type = 'button'; b.id = 'fuelChip_' + f.id;
      b.textContent = electric ? `EV 전력 ${f.pricePerLitre}원/kWh` : `${f.code} ${f.name} · ${fmtWon(f.pricePerLitre)}원/L`;
      b.addEventListener('click', () => { ctx.audio.click(520); ctx.fuel.set(f.id); refreshFuel(); });
      chips.appendChild(b);
    }
    s1.appendChild(chips);
    s1.appendChild(priceLine(electric ? `${curFuel.name} — 옥탄가·노킹 없음 (배터리 전력)` : curFuel.desc));
    const kv1 = el('div', 'v4-kv');
    if (electric) {
      kv(kv1, '배터리', `${pct.toFixed(1)}% · ${(spec.tankLitres * pct / 100).toFixed(1)} / ${spec.tankLitres} kg… kWh`); // unit shown below
      kv(kv1, '충전 견적', `${quote.unitNeeded} kWh × ${fmtWon(quote.pricePerUnit)}원 = ${formatKRW(quote.cost)}`);
    } else {
      kv(kv1, '필요 옥탄', `RON ${req.ron.toFixed(1)} (압축비 ${req.compressionRatio}:1 · 부스트 ${req.boostBar} bar · 민감도 ${spec.octaneSensitivity})`, comb.knock ? 'warn' : 'ok');
      kv(kv1, '노크 마진', comb.knock ? `${comb.knockMargin} RON — 노킹! 점화 지연 ${comb.timingRetardDeg}° · ${comb.knockEventRateHz} Hz` : `+${comb.knockMargin} RON — 노킹 없음`, comb.knock ? 'warn' : 'ok');
      kv(kv1, '출력 배수', `×${comb.powerMul.toFixed(3)} (${comb.powerMul >= 1 ? '+' : ''}${((comb.powerMul - 1) * 100).toFixed(1)}%)${comb.knock ? ` · 손실 ${comb.powerLossPct}%` : comb.powerGainPct > 0 ? ` · 고옥탄 이득 +${comb.powerGainPct}%` : ''}`, comb.knock ? 'warn' : 'ok');
      kv(kv1, '연비 배수', `×${comb.consumptionMul.toFixed(3)} · ${curFuel.energyMJPerL} MJ/L`);
      kv(kv1, '주유 견적', `${quote.unitNeeded} L × ${fmtWon(quote.pricePerUnit)}원 = ${formatKRW(quote.cost)}`);
    }
    s1.appendChild(kv1);
    const tankRow = el('div', 'v4-numrow');
    tankRow.appendChild(el('span', 'v4-sub', `탱크 ${pct.toFixed(1)}%`)); tankRow.appendChild(bar('', pct));
    s1.appendChild(tankRow);
    const row1 = el('div', 'v4-row');
    const rfBtn = el('button', 'v4-btn', electric ? `충전 — ${formatKRW(quote.cost)}` : `${curFuel.code} 가득 주유 — ${formatKRW(quote.cost)}`);
    rfBtn.type = 'button'; rfBtn.id = 'fuelRefuelBtn'; rfBtn.disabled = pct >= 99.5;
    rfBtn.addEventListener('click', () => { ctx.fuel.refuel(curFuel.id); refreshFuel(); });
    row1.appendChild(rfBtn);
    s1.appendChild(row1);
    fuelBody.appendChild(s1);

    // ---- section 2: tyres
    const s2 = el('div', 'v4-sec');
    const h2 = el('div', 'v4-h'); h2.appendChild(el('b', null, 'TIRES · 타이어')); h2.appendChild(el('span', null, `${tset.km.toFixed(1)} km 주행`)); s2.appendChild(h2);
    const summary = FUEL.tireSummary(tset);
    const surface = ctx.getSurface();
    const grip = FUEL.computeGrip({ tireId: tset.tireId, tread: tset.tread, surface, punctures: tset.punctures });
    const kv2 = el('div', 'v4-kv');
    kv(kv2, '현재 컴파운드', `${summary.tireName} (${summary.tireId.toUpperCase()})`, summary.status === 'ok' ? 'ok' : 'warn');
    kv(kv2, '현재 노면', `${(FUEL.SURFACE_NAMES[surface] || surface)} — 그립 ${grip.grip.toFixed(3)} (평균 마모 ${summary.avgTread.toFixed(1)}%)`, 'ok');
    kv(kv2, '차량 상태', summary.warning, summary.status === 'ok' ? 'ok' : 'warn');
    if (grip.aquaplaningKmh != null) kv(kv2, '수막현상', `${grip.aquaplaningKmh} km/h 이상에서 수막 위험`, grip.aquaplaningKmh < 90 ? 'warn' : 'ok');
    s2.appendChild(kv2);
    for (const c of ['FL', 'FR', 'RL', 'RR']) {
      const r = el('div', 'v4-tread');
      r.appendChild(el('span', null, c));
      const b = bar('tread' + (tset.tread[c] < 30 ? ' low' : ''), tset.tread[c]); r.appendChild(b);
      r.appendChild(el('b', null, `${tset.tread[c].toFixed(1)}%${tset.punctures.includes(c) ? ' 펑크' : ''}`));
      s2.appendChild(r);
    }
    const chips2 = el('div', 'v4-row');
    for (const t of FUEL.TIRE_TYPES) {
      const q = FUEL.tireQuote(t.id, FUEL.TIRE_CORNERS);
      const b = el('button', 'v4-chip' + (t.id === tset.tireId ? ' on' : ''));
      b.type = 'button'; b.id = 'tireChip_' + t.id; b.textContent = `${t.code} ${t.name} · ${formatKRW(q.total)}`;
      b.title = t.desc;
      b.addEventListener('click', () => { ctx.audio.click(520); ctx.tires.setCompound(t.id); refreshFuel(); });
      chips2.appendChild(b);
    }
    s2.appendChild(chips2);
    s2.appendChild(priceLine(FUEL.getTireType(tset.tireId).desc));
    const mx = el('table', 'v4-matrix');
    const hr = el('tr'); hr.appendChild(el('th', null, '컴파운드')); for (const s of FUEL.TIRE_SURFACES) hr.appendChild(el('th', null, FUEL.SURFACE_NAMES[s])); mx.appendChild(hr);
    for (const t of FUEL.TIRE_TYPES) {
      const tr = el('tr');
      tr.appendChild(el('td', null, t.name + (t.id === tset.tireId ? ' ●' : '')));
      for (const s of FUEL.TIRE_SURFACES) {
        const g = FUEL.computeGrip({ tireId: t.id, tread: 100, surface: s }).grip;
        tr.appendChild(el('td', null, g.toFixed(2)));
      }
      mx.appendChild(tr);
    }
    s2.appendChild(mx);
    fuelBody.appendChild(s2);

    if (fuelWallet) fuelWallet.textContent = `잔액 ${formatWalletKRW(save.coins)}`;
    ctx.updateMenuVals();
  }

  function refreshFuel() { if (st.fuelOpen) buildFuel(); }

  // ================================================================== LIVERY
  const STRIPE_KO = { none: '없음', classic: '클래식 트윈', offset: '오프셋 블레이드', chevron: '쉐브론', pinstripe: '핀스트라이프' };
  const FINISH_KO = { gloss: '광택', satin: '새틴', matte: '무광' };

  function buildLivery() {
    const spec = ctx.livery.current() || { ...LIV.LIVERY_DEFAULTS };
    st.liverySpec = spec;
    clear(liveryBody);
    const s0 = el('div', 'v4-sec');
    const cv = el('canvas', 'v4-preview'); cv.width = 384; cv.height = 384; cv.id = 'liveryPreview';
    s0.appendChild(cv);
    const c2 = cv.getContext('2d');
    LIV.drawLivery(c2, spec, 384);
    st.liveryPreview = cv;
    const info = ctx.livery.info();
    s0.appendChild(priceLine(`${ctx.getCarName()} 3D 차체 ${info.applied ? '적용 중' : '기본 도장'}${info.hash ? ' · 해시 ' + info.hash : ''} · 스트라이프 ${STRIPE_KO[spec.stripe] || spec.stripe} · #${spec.number} · ${spec.brand} · ${FINISH_KO[spec.finish] || spec.finish}`));
    liveryBody.appendChild(s0);

    // stripes
    const s1 = el('div', 'v4-sec');
    const h1 = el('div', 'v4-h'); h1.appendChild(el('b', null, 'STRIPE · 스트라이프')); h1.appendChild(el('span', null, '4 styles')); s1.appendChild(h1);
    const r1 = el('div', 'v4-row');
    for (const id of LIV.STRIPE_IDS) {
      const b = el('button', 'v4-chip' + (spec.stripe === id ? ' on' : '')); b.type = 'button'; b.id = 'liveryStripe_' + id; b.textContent = STRIPE_KO[id] || id;
      b.addEventListener('click', () => { ctx.audio.click(540); ctx.livery.set({ stripe: id }); buildLivery(); });
      r1.appendChild(b);
    }
    s1.appendChild(r1);
    // number
    const h1b = el('div', 'v4-h'); h1b.appendChild(el('b', null, 'NUMBER · 등번호')); h1b.appendChild(el('span', null, '00 – 99')); s1.appendChild(h1b);
    const nr = el('div', 'v4-numrow');
    const numIn = el('input'); numIn.type = 'number'; numIn.min = '0'; numIn.max = '99'; numIn.value = String(parseInt(spec.number, 10) || 0); numIn.id = 'liveryNumber';
    const numRange = el('input'); numRange.type = 'range'; numRange.min = '0'; numRange.max = '99'; numRange.value = String(parseInt(spec.number, 10) || 0); numRange.id = 'liveryNumberRange';
    const applyNum = (v) => { const n = LIV.normalizeNumber(v); ctx.livery.set({ number: n.ok ? n.value : '00' }); buildLivery(); };
    numIn.addEventListener('change', () => applyNum(numIn.value));
    numRange.addEventListener('input', () => { numIn.value = numRange.value; });
    numRange.addEventListener('change', () => applyNum(numRange.value));
    nr.appendChild(numIn); nr.appendChild(numRange);
    s1.appendChild(nr);
    // brands
    const h1c = el('div', 'v4-h'); h1c.appendChild(el('b', null, 'BRAND · 가상 브랜드')); s1.appendChild(h1c);
    const r1c = el('div', 'v4-row');
    for (const id of LIV.LIVERY_BRAND_IDS) {
      const b = el('button', 'v4-chip' + (spec.brand === id ? ' on' : '')); b.type = 'button'; b.id = 'liveryBrand_' + id; b.textContent = id;
      b.addEventListener('click', () => { ctx.audio.click(540); ctx.livery.set({ brand: id }); buildLivery(); });
      r1c.appendChild(b);
    }
    s1.appendChild(r1c);
    // colours
    const h1d = el('div', 'v4-h'); h1d.appendChild(el('b', null, 'BASE · 차체 색')); s1.appendChild(h1d);
    const r1d = el('div', 'v4-row');
    LIV.LIVERY_PALETTE.forEach((col, i) => {
      const hex = typeof col === 'string' ? col : col.hex;
      const b = el('button', 'v4-swatch' + (String(spec.base).toLowerCase() === String(hex).toLowerCase() ? ' on' : ''));
      b.type = 'button'; b.id = 'liveryColor_' + i; b.style.background = hex; b.title = hex;
      b.addEventListener('click', () => { ctx.audio.click(560); ctx.livery.set({ base: hex }); buildLivery(); });
      r1d.appendChild(b);
    });
    s1.appendChild(r1d);
    // finish
    const h1e = el('div', 'v4-h'); h1e.appendChild(el('b', null, 'FINISH · 마감')); s1.appendChild(h1e);
    const r1e = el('div', 'v4-row');
    for (const id of LIV.LIVERY_FINISH_IDS) {
      const b = el('button', 'v4-chip' + (spec.finish === id ? ' on' : '')); b.type = 'button'; b.id = 'liveryFinish_' + id; b.textContent = FINISH_KO[id] || id;
      b.addEventListener('click', () => { ctx.audio.click(540); ctx.livery.set({ finish: id }); buildLivery(); });
      r1e.appendChild(b);
    }
    s1.appendChild(r1e);
    liveryBody.appendChild(s1);

    // presets + actions
    const s2 = el('div', 'v4-sec');
    const h2 = el('div', 'v4-h'); h2.appendChild(el('b', null, 'PRESET · 프리셋')); h2.appendChild(el('span', null, '8')); s2.appendChild(h2);
    const r2 = el('div', 'v4-row');
    LIV.LIVERY_PRESETS.forEach((p, i) => {
      const b = el('button', 'v4-chip'); b.type = 'button'; b.id = 'liveryPreset_' + i; b.textContent = p.name;
      b.addEventListener('click', () => { ctx.audio.click(540); ctx.livery.set(p.spec); buildLivery(); });
      r2.appendChild(b);
    });
    s2.appendChild(r2);
    const r3 = el('div', 'v4-row');
    const rm = el('button', 'v4-btn dim', '리버리 제거 (기본 도장)'); rm.type = 'button'; rm.id = 'liveryRemoveBtn';
    rm.addEventListener('click', () => { ctx.livery.remove(); buildLivery(); });
    r3.appendChild(rm);
    s2.appendChild(r3);
    liveryBody.appendChild(s2);

    if (liveryHash) liveryHash.textContent = info.hash ? '#' + info.hash : '미적용';
    ctx.updateMenuVals();
  }

  // ================================================================== CAR WASH
  function buildWash() {
    const save = ctx.getSave(); const session = ctx.wash.session();
    clear(bayBody); st.washStageNodes = []; st.washText = {};
    const s0 = el('div', 'v4-sec');
    const cv = el('canvas', 'v4-canvas'); cv.width = 640; cv.height = 340; cv.id = 'washCanvas';
    s0.appendChild(cv); st.washCanvas = cv;
    bayBody.appendChild(s0);

    const s1 = el('div', 'v4-sec');
    const kv1 = el('div', 'v4-kv');
    const st_w = ctx.wash.derived();
    kv(kv1, '차량 오염', `먼지 ${st_w.dust.toFixed(1)}% · 흙탕물 ${st_w.mud.toFixed(1)}% · 잔기스 ${st_w.scratch.toFixed(1)}% · 물자국 ${st_w.spots.toFixed(1)}%`); st.washText.dirt = kv1.lastChild;
    kv(kv1, '광택', `${st_w.gloss.toFixed(1)}% (오염 ${st_w.dirt.toFixed(1)}%)`, st_w.gloss > 85 ? 'ok' : 'warn'); st.washText.gloss = kv1.lastChild;
    kv(kv1, '탱크', `물 ${(session ? session.waterLeft : save.washTank.waterL).toFixed(1)} L / 240 L · 거품 ${(session ? session.foamLeft : save.washTank.foamL).toFixed(1)} L / 18 L`); st.washText.tank = kv1.lastChild;
    s1.appendChild(kv1);
    const stages = el('div', 'v4-stages');
    CW.WASH_STAGES.forEach((sg, i) => {
      const d = el('div', 'v4-stage'); d.id = 'washStage_' + sg.id;
      d.appendChild(el('b', null, `${sg.order}. ${sg.name.split(' ')[0]}`));
      d.appendChild(el('span', null, `${sg.duration}s · ${formatKRW(sg.coin)}`));
      stages.appendChild(d); st.washStageNodes.push(d);
    });
    s1.appendChild(stages);
    const ov = el('div', 'v4-numrow'); ov.appendChild(el('span', 'v4-sub', '진행')); const ovb = bar('', 0); ovb.id = 'washProgressBar'; ov.appendChild(ovb); s1.appendChild(ov);
    st.washText.prog = ovb.firstChild;
    const row = el('div', 'v4-row');
    const autoBtn = el('button', 'v4-btn', `셀프 세차 시작 — 5단계 · ${formatKRW(CW.WASH_TOTAL_COIN)}`); autoBtn.type = 'button'; autoBtn.id = 'washAutoBtn';
    autoBtn.addEventListener('click', () => { ctx.wash.toggleAuto(); refreshWash(); });
    row.appendChild(autoBtn);
    const rfBtn = el('button', 'v4-btn dim', `물·거품 재충전 — ${formatKRW(CW.WASH_REFILL_COIN.water + CW.WASH_REFILL_COIN.foam)}`); rfBtn.type = 'button'; rfBtn.id = 'washRefillBtn';
    rfBtn.addEventListener('click', () => { ctx.wash.refill(); refreshWash(); });
    row.appendChild(rfBtn);
    s1.appendChild(row);
    const res = el('div', 'v4-sub', ''); res.id = 'washResult'; st.washText.result = res;
    s1.appendChild(res);
    bayBody.appendChild(s1);
    if (bayWallet) bayWallet.textContent = `잔액 ${formatWalletKRW(save.coins)}`;
    tickWash();
  }

  function tickWash() {
    if (!st.bayOpen || st.bayTab !== 'wash' || !st.washCanvas) return;
    const session = ctx.wash.session();
    const carColor = ctx.getPaintHex();
    const cur = session || ctx.wash.derived();
    try { CW.renderCarWashScene(st.washCanvas, cur, { carColor, width: 640, height: 340 }); } catch (e) { /* noop */ }
    if (session) {
      const p = CW.getWashProgress(session);
      for (let i = 0; i < st.washStageNodes.length; i++) {
        const n = st.washStageNodes[i];
        n.classList.toggle('done', i < session.stageIndex || session.finished);
        n.classList.toggle('act', i === session.stageIndex && session.running);
      }
      if (st.washText.prog) st.washText.prog.style.width = (p.overall * 100).toFixed(1) + '%';
      if (st.washText.gloss) st.washText.gloss.textContent = `${p.gloss.toFixed(1)}% (오염 ${p.dirt.toFixed(1)}%)`;
      if (st.washText.dirt) st.washText.dirt.textContent = `먼지 ${session.dust.toFixed(1)}% · 흙탕물 ${session.mud.toFixed(1)}% · 잔기스 ${session.scratch.toFixed(1)}% · 물자국 ${session.spots.toFixed(1)}%`;
      if (st.washText.tank) st.washText.tank.textContent = `물 ${session.waterLeft.toFixed(1)} L / 240 L · 거품 ${session.foamLeft.toFixed(1)} L / 18 L`;
      if (st.washText.result) st.washText.result.textContent = session.finished ? `세차 완료 · ${p.stageName} · 총 ${formatKRW(session.coins)} · 물 ${session.waterUsed.toFixed(1)} L · 거품 ${session.foamUsed.toFixed(1)} L` : (session.running ? `${p.stageName} · ${(p.stageProgress * 100).toFixed(0)}%` : (session.stageIndex > 0 ? `다음 단계: ${p.stageName}` : '대기 — 세차 시작을 누르세요'));
      const b = $('washAutoBtn');
      if (b) { b.disabled = session.running; b.textContent = session.running ? '세차 중…' : session.finished ? `세차 완료 — 다시 세차 (${formatKRW(CW.WASH_TOTAL_COIN)})` : (session.stageIndex > 0 ? `세차 계속 — 다음 단계 (${formatKRW(CW.WASH_TOTAL_COIN)})` : `셀프 세차 시작 — 5단계 · ${formatKRW(CW.WASH_TOTAL_COIN)}`); }
    }
  }

  function refreshWash() { if (st.bayOpen && st.bayTab === 'wash') buildWash(); }

  // ================================================================== DYNO
  function buildDyno() {
    const save = ctx.getSave();
    clear(bayBody); st.washCanvas = null;
    const res = ctx.dyno.measure();   // pure computation (+ best record save)
    st.dynoResult = res;
    const s0 = el('div', 'v4-sec');
    const h = el('div', 'v4-h'); h.appendChild(el('b', null, 'DYNO · 휠 출력 측정')); h.appendChild(el('span', null, `${res.carName} · ${res.fuelCode} · 장착 튜닝 ${res.equipped.length}개`)); s0.appendChild(h);
    const cv = el('canvas', 'v4-canvas'); cv.width = 960; cv.height = 460; cv.id = 'dynoCanvas';
    s0.appendChild(cv); st.dynoCanvas = cv;
    const prim = res.tuned, cmp = res.stock;
    try {
      CW.renderDynoGraph(cv, { primary: prim, compare: cmp, title: `DYNO — ${res.carName}`, subtitle: `${prim.engine.drive} · ${String(prim.engine.aspiration).toUpperCase()} · ${prim.engine.massKg} kg · WHEEL ${Math.round(prim.wheelHp)} hp` }, { width: 960, height: 460 });
    } catch (e) { /* noop */ }
    bayBody.appendChild(s0);

    const s1 = el('div', 'v4-sec');
    const kv1 = el('div', 'v4-kv');
    kv(kv1, '크랭크 출력', `${prim.peakHp.toFixed(1)} hp @ ${fmtWon(prim.peakHpRpm)} rpm (스톡 ${cmp.peakHp.toFixed(1)})`, 'ok');
    kv(kv1, '휠 출력', `${prim.wheelHp.toFixed(1)} hp (구동 손실 ${Math.round((1 - prim.engine.drivetrainEff) * 100)}%)`, 'ok');
    kv(kv1, '최대 토크', `${prim.peakTorque.toFixed(1)} Nm @ ${fmtWon(prim.peakTorqueRpm)} rpm`);
    kv(kv1, '0 – 100', prim.zeroTo100 != null ? `${prim.zeroTo100.toFixed(2)} s (스톡 ${cmp.zeroTo100 != null ? cmp.zeroTo100.toFixed(2) + ' s' : '-'})` : '측정 불가 (400 m 내 100 km/h 미달)', prim.zeroTo100 != null ? 'ok' : 'warn');
    kv(kv1, '1/4 마일', prim.quarterMile ? `${prim.quarterMile.etSec.toFixed(2)} s · ${prim.quarterMile.trapKmh} km/h` : '측정 불가');
    kv(kv1, '최고속도', `${prim.topSpeedKmh} km/h · 파워웨이트 ${prim.powerToWeight} hp/t`);
    kv(kv1, '입력', `옥탄 ×${prim.tuning.octanePowerMul.toFixed(3)} · 튜닝 accel ×${prim.tuning.accel.toFixed(3)} · weight ×${prim.tuning.weight.toFixed(3)} · 종합 출력 ×${prim.tuning.powerMul.toFixed(3)}`);
    const best = save.dynoBest && save.dynoBest[res.carId];
    kv(kv1, '최고 기록', best ? `${best.wheelHp.toFixed(1)} hp · 0-100 ${best.zeroTo100 != null ? best.zeroTo100.toFixed(2) + ' s' : '-'} · ${(best.fuelId || '').toUpperCase()}` : '기록 없음', 'ok');
    s1.appendChild(kv1);
    const row = el('div', 'v4-row');
    const run = el('button', 'v4-btn', '다이노 재측정'); run.type = 'button'; run.id = 'dynoRunBtn';
    run.addEventListener('click', () => { ctx.audio.click(560); ctx.dyno.record(res.carId); buildDyno(); });
    row.appendChild(run);
    s1.appendChild(row);
    bayBody.appendChild(s1);
    if (bayWallet) bayWallet.textContent = `잔액 ${formatWalletKRW(save.coins)}`;
    ctx.updateMenuVals();
  }

  // ================================================================== open / close / tabs
  function openFuel() { closeAllPanels(); ctx.closeMenus(); fuelPanel.classList.add('open'); st.fuelOpen = true; buildFuel(); ctx.audio.click(520); }
  function openLivery() { closeAllPanels(); ctx.closeMenus(); liveryPanel.classList.add('open'); st.liveryOpen = true; buildLivery(); ctx.audio.click(520); }
  function openBay(tab) {
    closeAllPanels(); ctx.closeMenus(); bayPanel.classList.add('open'); st.bayOpen = true;
    setBayTab(tab || st.bayTab || 'wash'); ctx.audio.click(520);
  }
  function setBayTab(tab) {
    st.bayTab = tab === 'dyno' ? 'dyno' : 'wash';
    bayTabWash.classList.toggle('on', st.bayTab === 'wash'); bayTabDyno.classList.toggle('on', st.bayTab === 'dyno');
    if (st.bayTab === 'wash') { ctx.wash.resetSessionIfNeeded(); buildWash(); } else buildDyno();
  }
  function closeAll() { closeAllPanels(); }

  fuelClose.addEventListener('click', () => { fuelPanel.classList.remove('open'); st.fuelOpen = false; });
  liveryClose.addEventListener('click', () => { liveryPanel.classList.remove('open'); st.liveryOpen = false; });
  bayClose.addEventListener('click', () => { bayPanel.classList.remove('open'); st.bayOpen = false; });
  bayTabWash.addEventListener('click', () => setBayTab('wash'));
  bayTabDyno.addEventListener('click', () => setBayTab('dyno'));

  // ================================================================== Inje HUD
  function setInje(vm) {
    if (!injeHud) return;
    injeHud.classList.toggle('open', !!vm.on);
    if (!vm.on) return;
    ihLap.textContent = fmtT(vm.lap);
    ihBest.textContent = vm.best != null ? fmtT(vm.best) : '--';
    ihLaps.textContent = `LAP ${vm.laps + 1} · ${vm.zoneCount} ZONES`;
    if (vm.zone) { ihZoneRow.classList.remove('off'); ihZone.textContent = `${vm.zone.name}`; ihCombo.textContent = `x${vm.mult.toFixed(2)}`; }
    else { ihZoneRow.classList.add('off'); ihZone.textContent = 'DRIFT ZONE 없음'; ihCombo.textContent = `x${vm.mult.toFixed(2)}`; }
    ihBar.style.width = ((vm.zoneProg || 0) * 100).toFixed(0) + '%';
    ihScore.textContent = Math.round(vm.score).toLocaleString('ko-KR');
    ihClip.textContent = vm.clip ? 'CLIP' : '';
    ihMsg.textContent = vm.msg || '';
    if (vm.countTxt != null) { injeCount.textContent = vm.countTxt; injeCount.classList.add('on'); injeCount.classList.toggle('go', !!vm.countGo); }
    else { injeCount.classList.remove('on'); }
  }

  // ================================================================== test/diagnostic state
  function state() {
    return {
      fuelOpen: st.fuelOpen, liveryOpen: st.liveryOpen, bayOpen: st.bayOpen, bayTab: st.bayTab,
      fuelText: fuelBody ? fuelBody.textContent.slice(0, 4000) : '', liveryText: liveryBody ? liveryBody.textContent.slice(0, 3000) : '',
      bayText: bayBody ? bayBody.textContent.slice(0, 4000) : '', liveryHashTxt: liveryHash ? liveryHash.textContent : '',
      injeHudOpen: injeHud ? injeHud.classList.contains('open') : false, ihLap: ihLap ? ihLap.textContent : '', ihBest: ihBest ? ihBest.textContent : '',
      ihZone: ihZone ? ihZone.textContent : '', ihCombo: ihCombo ? ihCombo.textContent : '', ihScore: ihScore ? ihScore.textContent : '',
      ihMsg: ihMsg ? ihMsg.textContent : '', countOn: injeCount ? injeCount.classList.contains('on') : false, countTxt: injeCount ? injeCount.textContent : '',
      washCanvas: !!st.washCanvas, dynoCanvas: !!st.dynoCanvas, liveryPreview: !!st.liveryPreview,
      liveryStripe: st.liverySpec ? st.liverySpec.stripe : null, liveryNumber: st.liverySpec ? st.liverySpec.number : null,
    };
  }

  return { openFuel, openLivery, openBay, setBayTab, closeAll, refreshFuel, refreshWash, buildDyno, tickWash, setInje, state, fmtT };
}
