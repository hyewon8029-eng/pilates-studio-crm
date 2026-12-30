// SNOW DRIFT 3D V4.1.2 — job mechanic HUD controller.
// One dark-luxury panel (no emoji) shared by all 25 job mechanics: read-out value, gauge (with optional target
// band), timing minigame bar (needle + green zone), action chips, a hold/tap action button and a camera
// viewfinder overlay for the photographer. job_mechanics.js drives every field; main.js only wires the DOM.

export function createJobUI() {
  const $ = (id) => document.getElementById(id);
  const el = {
    root: $('jobMech'), type: $('jmType'), tag: $('jmTag'), valLbl: $('jmValLbl'), val: $('jmVal'),
    gaugeLbl: $('jmGaugeLbl'), gRange: $('jmGRange'), gauge: $('jmGauge'), fill: $('jmGaugeFill'), band: $('jmGaugeBand'),
    mini: $('jmMinigame'), zone: $('jmZone'), needle: $('jmNeedle'),
    chips: $('jmChips'), sub: $('jmSub'), btn: $('jmBtn'), hint: $('jmHint'),
    vf: $('jmViewfinder'), subject: $('jmSubject'), reticle: $('jmReticle'), vfScore: $('jmVfScore'), flash: $('jmFlash'),
  };
  const h = { press: null, hold: null, chip: null };
  let btnState = { label: 'ACTION', mode: 'hide', enabled: true, active: false };
  let chipSig = '';
  let flashTimer = 0;
  let chipItems = [];
  let snap = { open: false, type: '', tag: '', valLbl: '', val: '', sub: '', gauge: null, mini: null, btn: { ...btnState }, chips: [], vf: { on: false, reticle: { x: 0.5, y: 0.5 }, subject: { x: 0.382, y: 0.382 }, score: 0, hot: false } };

  function bindHeld(node, isDown) {
    if (!node) return;
    let holdId = null;
    node.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (holdId !== null) return;
      if (btnState.mode === 'hide' || !btnState.enabled) return;
      holdId = e.pointerId;
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      if (isDown) { if (h.hold) h.hold(true); if (h.press) h.press(); }
      node.classList.add('on');
    });
    const release = (e) => {
      if (holdId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== holdId) return;
      holdId = null;
      if (h.hold) h.hold(false);
      node.classList.remove('on');
    };
    node.addEventListener('pointerup', release);
    node.addEventListener('pointercancel', release);
    node.addEventListener('lostpointercapture', release);
  }
  bindHeld(el.btn, true);

  function bind(handlers) { if (handlers.press) h.press = handlers.press; if (handlers.hold) h.hold = handlers.hold; if (handlers.chip) h.chip = handlers.chip; }

  function open(typeLabel, tagText) {
    if (!el.root) return;
    snap.open = true; snap.type = typeLabel || ''; snap.tag = tagText || ''; snap.valLbl = ''; snap.val = ''; snap.sub = '';
    snap.gauge = null; snap.mini = null; snap.chips = []; snap.vf.on = false;
    el.root.classList.add('open');
    el.root.classList.remove('tone-cyan', 'tone-red', 'tone-green');
    el.type.textContent = snap.type; el.tag.textContent = snap.tag;
    el.valLbl.textContent = '—'; el.val.textContent = '—';
    el.gaugeLbl.textContent = ''; el.gRange.textContent = '';
    el.fill.style.width = '0%'; el.band.style.display = 'none';
    el.mini.classList.remove('on'); el.needle.style.left = '0%';
    el.sub.textContent = ''; el.sub.style.display = 'block';
    el.chips.textContent = ''; chipSig = ''; chipItems = [];
    el.vf.classList.remove('open'); el.reticle.classList.remove('hot');
    setBtn({ label: 'ACTION', mode: 'hide', enabled: false, active: false });
  }
  function close() {
    if (!el.root) return;
    snap.open = false; snap.vf.on = false; snap.chips = []; snap.gauge = null; snap.mini = null;
    el.root.classList.remove('open', 'tone-cyan', 'tone-red', 'tone-green');
    el.vf.classList.remove('open'); el.reticle.classList.remove('hot');
    el.chips.textContent = ''; chipSig = ''; chipItems = [];
    el.mini.classList.remove('on');
    if (flashTimer) { clearTimeout(flashTimer); flashTimer = 0; }
    el.flash.classList.remove('on');
    btnState = { label: 'ACTION', mode: 'hide', enabled: false, active: false };
    snap.btn = { ...btnState };
    if (el.btn) { el.btn.classList.remove('on'); el.btn.classList.add('hide'); }
  }
  function setType(t, tag) { snap.type = t || ''; snap.tag = tag == null ? snap.tag : tag; if (el.type) el.type.textContent = snap.type; if (el.tag) el.tag.textContent = snap.tag; }
  function setVal(label, value) {
    snap.valLbl = label == null ? '' : String(label); snap.val = value == null ? '' : String(value);
    if (el.valLbl) el.valLbl.textContent = snap.valLbl; if (el.val) el.val.textContent = snap.val;
  }
  function setGauge(spec) {
    if (!spec) { snap.gauge = null; el.gauge.style.display = 'none'; el.gaugeLbl.textContent = ''; el.gRange.textContent = ''; el.fill.style.width = '0%'; el.band.style.display = 'none'; return; }
    const v = Math.max(0, Math.min(1, spec.value || 0));
    const tone = spec.tone || 'gold';
    snap.gauge = { value: +v.toFixed(4), label: spec.label || '', text: spec.text || '', band: spec.band ? spec.band.slice() : null, tone };
    el.gauge.style.display = 'block';
    el.gaugeLbl.textContent = spec.label || ''; el.gRange.textContent = spec.text || '';
    el.fill.style.width = (v * 100).toFixed(1) + '%';
    el.root.classList.remove('tone-cyan', 'tone-red', 'tone-green');
    if (tone !== 'gold') el.root.classList.add('tone-' + tone);
    if (spec.band) { el.band.style.display = 'block'; el.band.style.left = (Math.max(0, Math.min(1, spec.band[0])) * 100).toFixed(1) + '%'; el.band.style.width = (Math.max(0, Math.min(1, spec.band[1] - spec.band[0])) * 100).toFixed(1) + '%'; }
    else el.band.style.display = 'none';
  }
  function setMini(spec) {
    if (!spec || !spec.on) { snap.mini = null; el.mini.classList.remove('on'); return; }
    const n = Math.max(0, Math.min(1, spec.needle || 0));
    const band = spec.band || [0.4, 0.6];
    snap.mini = { needle: +n.toFixed(4), band: band.slice(), hot: n >= band[0] && n <= band[1] };
    el.mini.classList.add('on');
    el.needle.style.left = (n * 100).toFixed(1) + '%';
    el.zone.style.left = (band[0] * 100).toFixed(1) + '%';
    el.zone.style.width = ((band[1] - band[0]) * 100).toFixed(1) + '%';
    el.needle.classList.toggle('in', snap.mini.hot);
  }
  function setSub(text) { snap.sub = text == null ? '' : String(text); if (el.sub) el.sub.textContent = snap.sub; }
  function setChips(items) {
    items = items || [];
    const sig = items.map((c) => `${c.id}:${c.label}:${c.on ? 1 : 0}:${c.done ? 1 : 0}:${c.disabled ? 1 : 0}:${c.next ? 1 : 0}`).join('|');
    snap.chips = items.map((c) => ({ ...c }));
    if (sig === chipSig) return;
    chipSig = sig; chipItems = items;
    el.chips.textContent = '';
    for (const c of items) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'jm-chip' + (c.done ? ' done' : c.on ? ' on' : '') + (c.next ? ' next' : '');
      b.dataset.chip = c.id; b.textContent = c.label;
      if (c.disabled) b.disabled = true;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (c.disabled) return; if (h.chip) h.chip(c.id); });
      el.chips.appendChild(b);
    }
  }
  function setBtn(spec) {
    if (!spec) spec = { label: 'ACTION', mode: 'hide', enabled: false, active: false };
    btnState = { label: spec.label || 'ACTION', mode: spec.mode || 'press', enabled: spec.enabled !== false, active: !!spec.active };
    snap.btn = { ...btnState };
    if (!el.btn) return;
    el.btn.textContent = btnState.label;
    el.btn.classList.toggle('hide', btnState.mode === 'hide');
    el.btn.classList.toggle('disabled', btnState.mode !== 'hide' && !btnState.enabled);
    el.btn.classList.toggle('hold', btnState.mode === 'hold');
    el.btn.classList.toggle('active', !!btnState.active);
    if (el.hint) el.hint.style.display = btnState.mode === 'hide' ? 'none' : '';
    if (el.hint) el.hint.textContent = btnState.mode === 'hold' ? 'Q 길게' : 'Q';
  }
  function setViewfinder(spec) {
    if (!spec || !spec.on) {
      snap.vf.on = false; el.vf.classList.remove('open'); el.reticle.classList.remove('hot'); return;
    }
    snap.vf.on = true;
    snap.vf.reticle = { x: +spec.reticle.x.toFixed(3), y: +spec.reticle.y.toFixed(3) };
    snap.vf.subject = { x: +spec.subject.x.toFixed(3), y: +spec.subject.y.toFixed(3) };
    snap.vf.score = Math.round(spec.score || 0);
    snap.vf.hot = !!spec.hot;
    el.vf.classList.add('open');
    el.reticle.style.left = (spec.reticle.x * 100).toFixed(1) + '%';
    el.reticle.style.top = (spec.reticle.y * 100).toFixed(1) + '%';
    el.subject.style.left = (spec.subject.x * 100).toFixed(1) + '%';
    el.subject.style.top = (spec.subject.y * 100).toFixed(1) + '%';
    el.reticle.classList.toggle('hot', !!spec.hot);
    el.vfScore.textContent = `FRAMING ${snap.vf.score}`;
  }
  function flash() {
    if (!el.flash) return;
    el.flash.classList.remove('on'); void el.flash.offsetWidth; el.flash.classList.add('on');
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { flashTimer = 0; el.flash.classList.remove('on'); }, 360);
  }
  function state() { return { ...snap, chips: snap.chips.map((c) => ({ ...c })), gauge: snap.gauge ? { ...snap.gauge } : null, mini: snap.mini ? { ...snap.mini } : null, btn: { ...snap.btn }, vf: { ...snap.vf, reticle: { ...snap.vf.reticle }, subject: { ...snap.vf.subject } } }; }

  return { bind, open, close, setType, setVal, setGauge, setMini, setSub, setChips, setBtn, setViewfinder, flash, state };
}
