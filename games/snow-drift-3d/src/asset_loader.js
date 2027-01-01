// SNOW DRIFT 3D — V4.20 asset pack loader (core ↔ HD packs · web no-op · native Play Asset Delivery / CDN adapter).
//
// Design: games/snow-drift-3d/tmp/v413_native_plan/ARCHITECTURE.md §2.3 · §4 · §5.3
//
//  · The game keeps asking for its own relative paths (`./assets/gfx_v411/asphalt_02_diff.webp`, `assets/audio/…`).
//    assetUrl(p) is the single resolution seam every loader goes through (assets.js · world_kit.js · hero_seoul.js ·
//    character.js · exhaust_samples_v415.js).
//  · WEB (GitHub Pages, or no manifest / fetch failure): assetUrl() returns the input string UNCHANGED → the web build
//    is byte-for-byte the same as V4.19 (no extra 404s, errors 0).
//  · NATIVE (Capacitor WebView, `https://localhost/`): the manifest assets/asset_packs.json declares which HD pack
//    overrides a given core path (exact `items` first, then the longest directory `prefixes`). If that pack is present
//    on the device the URL is rewritten to the pack base —
//        PAD on-demand / fast-follow : window.SnowDriftNative.getPackStates()[pack] = { installed, baseUrl }
//        CDN / R2 fallback           : manifest.native.cdnBaseUrl + packs/<pack>@<version>/<rel>
//    and if the pack is NOT installed the original core path is returned → the 1K core asset draws (LOD fallback).
//    A pack can therefore be missing, half-downloaded or outdated and the game still runs 100 %.
//  · Device tier (S / A / B from ARCHITECTURE §5.2) decides which packs the native bridge offers; the loader only
//    obeys getPackStates(). Everything here is pure JS with no THREE dependency.

export const ASSET_MANIFEST_URL = './assets/asset_packs.json';
export const PACK_STORAGE_PREFIX = 'sd3d.pack.';   // localStorage: sd3d.pack.<name>@<version> = '1' (CDN packs on disk/cache)

const S = {
  ready: false, tried: false, source: 'web',          // 'web' | 'native' | 'fallback'
  manifest: null, packs: [], packByName: {},
  bridge: null, nativeStates: {},                      // name → { installed, baseUrl, delivery }
  cdnBase: '', cdnPackTemplate: '/packs/{pack}@{version}/{path}',
  padTemplate: '/packs/{pack}/{path}',
  stats: { resolved: 0, packed: 0, fallback: 0, miss: 0 }, lastResolved: [], log: [],
  fetcher: null,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// `./assets/x/y`, `assets/x/y`, `/assets/x/y`, `../assets/x/y` → `x/y`; anything else (http, data, blob, three.js
// vendor path, `/packs/...`) → null (returned untouched by assetUrl).
export function assetRelPath(p) {
  if (typeof p !== 'string' || !p) return null;
  let s = p.replace(/^\.?\//, '');
  while (s.startsWith('../')) s = s.slice(3);
  if (s.startsWith('./')) s = s.slice(2);
  if (!s.startsWith('assets/')) return null;
  return s.slice(7);
}

function isNativeEnv() {
  if (typeof window === 'undefined') return false;
  if (window.SnowDriftNative && window.SnowDriftNative.isNative) return true;
  try { if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return true; } catch (e) { /* */ }
  return false;
}

function readBridge() {
  if (typeof window === 'undefined') return null;
  const b = window.SnowDriftNative;
  return b && typeof b === 'object' ? b : null;
}

function readNativeStates(bridge) {
  const out = {};
  if (!bridge) return out;
  try {
    const st = typeof bridge.getPackStates === 'function' ? bridge.getPackStates() : null;
    if (st && typeof st === 'object') for (const k of Object.keys(st)) {
      const v = st[k] || {};
      const installed = v.installed === true || v.status === 'installed' || v.status === 'completed';
      out[k] = { installed: !!installed, baseUrl: typeof v.baseUrl === 'string' ? v.baseUrl : '', delivery: v.delivery || '', bytes: v.bytes || 0 };
    }
  } catch (e) { S.log.push(['getPackStates:error', String(e && e.message || e).slice(0, 120)]); }
  return out;
}

function storageGet(key) { try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; } catch (e) { return null; } }

// CDN pack present on this device? (localStorage flag set by the native downloader / the R2 pack installer)
function cdnPackInstalled(pack) {
  if (!S.cdnBase || !pack || pack.name === 'core') return false;
  return storageGet(PACK_STORAGE_PREFIX + pack.name + '@' + (pack.version || '1')) === '1';
}

function rebuildIndex() {
  const m = S.manifest;
  S.packs = []; S.packByName = {};
  if (!m) return;
  const list = Array.isArray(m.packs) ? m.packs : Object.values(m.packs || {});
  for (const p of list) {
    if (!p || !p.name) continue;
    const pack = {
      name: p.name, delivery: p.delivery || 'on-demand', version: String(p.version || m.packVersion || '1'),
      bytes: +p.bytes || 0, bytesLabel: p.bytesLabel || '', state: p.state || 'planned', title: p.title || p.name,
      ko: p.ko || p.title || p.name, desc: p.desc || '', prefixes: Array.isArray(p.prefixes) ? p.prefixes.slice() : [],
      items: Array.isArray(p.items) ? p.items.slice() : [], contents: Array.isArray(p.contents) ? p.contents.slice() : [],
      minTier: p.minTier || 'B', fallback: p.fallback !== false, order: +p.order || 0,
    };
    S.packs.push(pack); S.packByName[pack.name] = pack;
  }
  S.packs.sort((a, b) => (b.name === 'core' ? 1 : 0) - (a.name === 'core' ? 1 : 0));
  const nat = m.native || {};
  if (!S.cdnBase) S.cdnBase = typeof nat.cdnBaseUrl === 'string' ? nat.cdnBaseUrl.replace(/\/+$/, '') : '';
  if (nat.cdnPackPathTemplate) S.cdnPackTemplate = nat.cdnPackPathTemplate;
  if (nat.padPackPathTemplate) S.padTemplate = nat.padPackPathTemplate;
}

// Initialise the loader: load + validate the manifest, detect the native bridge, snapshot the installed packs.
// Never throws: on any failure the loader stays in core-fallback mode (every assetUrl() returns its input).
export async function initAssetLoader(opts = {}) {
  if (S.ready && !opts.force) return assetLoaderState();
  S.tried = true;
  try {
    if (typeof window !== 'undefined' && opts.bridge !== undefined) S.bridgeOverride = opts.bridge;
    const bridge = S.bridgeOverride !== undefined ? S.bridgeOverride : readBridge();
    S.bridge = bridge && (bridge.isNative !== false) ? bridge : null;
    if (opts.cdnBaseUrl !== undefined) S.cdnBase = String(opts.cdnBaseUrl || '').replace(/\/+$/, '');
    if (opts.manifest) {
      S.manifest = opts.manifest; S.source = isNativeEnv() || S.bridge ? 'native' : 'web';
    } else {
      const f = opts.fetcher || (typeof fetch === 'function' ? fetch : null);
      if (f) {
        const url = opts.manifestUrl || ASSET_MANIFEST_URL;
        const res = await f(url, { cache: 'no-cache' });
        if (res && res.ok) {
          const m = await res.json();
          if (m && (Array.isArray(m.packs) || typeof m.packs === 'object')) { S.manifest = m; S.source = (S.bridge || isNativeEnv()) ? 'native' : 'web'; }
          else S.log.push(['manifest:invalid', url]);
        } else S.log.push(['manifest:http', String(res && res.status)]);
      }
    }
    rebuildIndex();
    S.nativeStates = readNativeStates(S.bridge);
    S.ready = true;
  } catch (e) {
    S.source = 'fallback'; S.manifest = null; S.packs = []; S.packByName = {}; S.ready = true;
    S.log.push(['init:fallback', String(e && e.message || e).slice(0, 160)]);
  }
  return assetLoaderState();
}

// Which HD pack claims a core-relative path? Exact `items` win (longest string), then the longest directory `prefix`.
export function pickPackFor(rel) {
  if (typeof rel !== 'string' || !rel) return null;
  let best = null, bestLen = -1;
  for (const pack of S.packs) {
    if (pack.name === 'core') continue;
    for (const it of pack.items) if (it === rel && it.length > bestLen) { best = pack; bestLen = it.length; }
  }
  if (best) return best;
  for (const pack of S.packs) {
    if (pack.name === 'core') continue;
    for (const pre of pack.prefixes) if (pre && rel.startsWith(pre) && pre.length > bestLen) { best = pack; bestLen = pre.length; }
  }
  return best;
}

// Is the pack present on this device, and from where is it served? → base URL ending with '/' or null (not installed)
export function packBaseUrl(name) {
  const pack = typeof name === 'string' ? S.packByName[name] : name;
  if (!pack || pack.name === 'core') return null;
  const ns = S.nativeStates[pack.name];
  if (ns && ns.installed) {
    if (ns.baseUrl) return ns.baseUrl.replace(/\/?$/, '/');
    return S.padTemplate.replace('{pack}', pack.name).replace('{path}', '').replace(/\/?$/, '/');
  }
  if (cdnPackInstalled(pack)) return S.cdnBase + S.cdnPackTemplate.replace('{pack}', pack.name).replace('{version}', pack.version).replace('{path}', '');
  return null;
}

export function packInstalled(name) { return !!packBaseUrl(name); }

// The one resolution seam used by every asset loader in the game.
//   no manifest / not an assets path / pack not installed → return `p` UNCHANGED (core 1K fallback / web parity)
//   pack installed                                        → <pack base>/<rel>
export function assetUrl(p) {
  if (typeof p !== 'string' || !p) return p;
  S.stats.resolved += 1;
  const rel = assetRelPath(p);
  if (rel == null || !S.packs.length) return p;
  const pack = pickPackFor(rel);
  if (!pack) { S.stats.miss += 1; return p; }
  const base = packBaseUrl(pack);
  if (!base) { S.stats.fallback += 1; return p; }
  S.stats.packed += 1;
  const out = base + rel;
  if (S.lastResolved.length >= 32) S.lastResolved.shift();
  S.lastResolved.push([p, out, pack.name]);
  return out;
}

// Wrap an asset path table in place (kept for callers that prefer table-level wrapping). Strings are mapped; the
// first element of [url, …] tuple entries (PH_PROPS / NONCAR_GLB shape) is mapped too.
export function applyPackPaths(table) {
  if (!table || typeof table !== 'object') return table;
  for (const k of Object.keys(table)) {
    const v = table[k];
    if (typeof v === 'string') table[k] = assetUrl(v);
    else if (Array.isArray(v) && typeof v[0] === 'string') v[0] = assetUrl(v[0]);
    else if (v && typeof v === 'object' && typeof v.url === 'string') v.url = assetUrl(v.url);
  }
  return table;
}

// Re-read the native pack states (call after a PAD fetch() completes / an update installs packs).
export function refreshAssetLoader(bridge) {
  if (bridge !== undefined) S.bridge = bridge;
  S.nativeStates = readNativeStates(S.bridge);
  return assetLoaderState();
}

// Test / QA hook: pretend the listed packs are installed (PAD-style base URL) without a native bridge.
export function simulateInstalledPacks(list, baseFn) {
  const prev = S.bridgeOverride;
  const names = Array.isArray(list) ? list : Object.keys(list || {});
  const map = {};
  for (const n of names) map[n] = { installed: true, baseUrl: baseFn ? baseFn(n) : (S.padTemplate.replace('{pack}', n).replace('{path}', '').replace(/\/?$/, '/')) };
  S.bridgeOverride = { isNative: true, getPackStates: () => map };
  S.bridge = S.bridgeOverride; S.nativeStates = map;
  S.source = 'native';
  return assetLoaderState();
}
export function clearSimulatedPacks() {
  S.bridgeOverride = null; S.bridge = readBridge(); S.nativeStates = readNativeStates(S.bridge);
  S.source = (S.bridge || isNativeEnv()) ? 'native' : 'web';
  return assetLoaderState();
}

export function assetLoaderState() {
  return {
    ready: S.ready, source: S.source, manifestUrl: ASSET_MANIFEST_URL,
    manifest: S.manifest ? { schema: S.manifest.schema, game: S.manifest.game, appVersion: S.manifest.appVersion, packCount: S.packs.length, cdnBaseUrl: S.cdnBase, padLibrary: (S.manifest.native || {}).padLibrary || null } : null,
    native: { hasBridge: !!S.bridge, states: JSON.parse(JSON.stringify(S.nativeStates)) },
    packs: S.packs.map((p) => ({ name: p.name, delivery: p.delivery, version: p.version, bytes: p.bytes, bytesLabel: p.bytesLabel, state: p.state, title: p.title, prefixes: p.prefixes.length, items: p.items.length, installed: packInstalled(p.name), baseUrl: packBaseUrl(p.name) })),
    stats: { ...S.stats }, lastResolved: S.lastResolved.slice(-8), log: S.log.slice(-6),
  };
}

// Resolve a path for display/tests without touching the counters.
export function peekAssetUrl(p) { const a = S.stats.resolved; const r = assetUrl(p); S.stats.resolved = a; return r; }
