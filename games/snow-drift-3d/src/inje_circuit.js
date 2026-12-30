// ============================================================================
// SNOW DRIFT 3D — V4.2 "INJE MOUNTAIN CIRCUIT" 독립 모듈
// 인제 스피디움 감성 산악 서킷 (독자 창작 레이아웃 · 약 3.9 km 폐루프)
//
// 이 파일은 게임 본체(src/*)와 완전히 분리된 스테이징 모듈이다.
//   · 데이터/질의 API : sampleTrack(s) · nearestTrackPoint(x,z) · getSurfaceAt(x,z)
//                      · getDriftZones() · getDriftZoneAt(s) · getTrackInfo()
//   · 3D 빌더      : buildInjeCircuit({ scene, shadows, quality })
//                      → 실제 주행 가능한 아스팔트 노면(PBR 노멀/거칠기), 적백 3D 연석,
//                        가드레일·타이어 배리어, 메인 그랜드스탠드, 피트레인·스타트 갠트리
//                        (그린/레드 스타팅 라이트 제어), 산악 지형·소나무 숲·원경 능선,
//                        드리프트 존 6곳(게이트 배너·클리핑 포인트 마커·러버 마크·코너 콘)
//                      → dispose() 로 모든 GPU 자원(지오메트리·머티리얼·텍스처) 완전 해제.
//   · 의존성       : three (importmap "three" → ../vendor/three.module.js)
// ============================================================================
import * as THREE from 'three';

export const INJE_VERSION = '4.2.0';
export const INJE_SURFACES = Object.freeze({
  ASPHALT: 'asphalt',
  KERB: 'kerb',
  GRAVEL: 'gravel',
  GRASS: 'grass',
});

export const TARGET_LENGTH_M = 3900;
export const ROAD_WIDTH_M = 12.0;
export const HALF_W = ROAD_WIDTH_M / 2;       // 6.0 m
export const KERB_W = 1.15;                    // 적백 연석 폭 (m)
export const START_HINT = Object.freeze({ x: -250, z: 300 }); // s = 0 (스타트/피니시 라인)

// ---------------------------------------------------------------------------
// 1) 센터라인 컨트롤 포인트 [x, z, y] — 독자 창작 레이아웃
//    · 남쪽 메인 스트레이트(동향 +x, 약 870 m)
//    · T1 하드 브레이킹 우선회 → 북상 클라임 S (T2–T3)
//    · T4 고속 스위퍼 → T5–T6 업힐 에세스 → T7 블라인드 탑 헤어핀(좌선회 U턴, 최고점)
//    · T8–T10 내리막 에세스(동향) → T11–T12 동쪽 우선회 → T13–T14 내리막 웨스트 에세스
//    · T15–T16 피니시 파라볼리카 좌선회 → 메인 스트레이트 복귀
// ---------------------------------------------------------------------------
const CONTROL_POINTS = [
  // 메인 스트레이트 (y = 0)
  [-470, 300, 0],
  [-200, 300, 0],
  [100, 300, 0],
  [400, 300, 0],
  // T1 하드 브레이킹 (동쪽 끝 → 북상)
  [545, 286, 3],
  [628, 214, 8],
  [655, 96, 15],
  // T2–T3 북상 클라임 S
  [606, -8, 23],
  [648, -112, 31],
  [590, -208, 39],
  // T4 고속 스위퍼
  [468, -272, 47],
  // T5–T6 업힐 에세스
  [352, -262, 55],
  [252, -330, 63],
  [138, -382, 71],
  [32, -368, 77],
  [-68, -406, 82],
  // T7 블라인드 탑 헤어핀 (좌선회 U턴 · 최고점)
  [-160, -432, 86],
  [-248, -404, 88],
  [-298, -334, 86],
  [-272, -252, 82],
  // T8–T10 내리막 에세스 (동향)
  [-186, -226, 76],
  [-98, -252, 69],
  [-14, -212, 62],
  [62, -234, 55],
  [142, -192, 48],
  [212, -132, 40],
  // T11–T12 동쪽 턴 (우선회 남하)
  [248, -44, 32],
  [214, 38, 24],
  [146, 72, 17],
  // T13–T14 내리막 웨스트 에세스
  [38, 54, 12],
  [-62, 88, 10],
  [-166, 68, 8],
  [-268, 92, 6],
  [-360, 106, 4],
  // T15–T16 피니시 파라볼리카 (좌선회 → 메인 스트레이트)
  [-470, 126, 2.5],
  [-560, 188, 1.2],
  [-566, 262, 0.4],
  [-500, 298, 0],
];

// ---------------------------------------------------------------------------
// 2) 유틸
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrapS = (s) => {
  const L = CL.L;
  return ((s % L) + L) % L;
};

// ---------------------------------------------------------------------------
// 3) 센터라인 빌드 (1 m 등간격 샘플 · 수평 접선/우측 법선/곡률/경사/뱅크)
// ---------------------------------------------------------------------------
function buildCenterline() {
  // (a) 날(raw) 컨트롤 포인트로 먼저 길이를 재고 → 목표 3,900 m 로 균일 스케일
  const rawPts = CONTROL_POINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z));
  const rawCurve = new THREE.CatmullRomCurve3(rawPts, true, 'centripetal', 0.5);
  rawCurve.arcLengthDivisions = 4000;
  const rawLen = rawCurve.getLength();
  const k = TARGET_LENGTH_M / rawLen;

  const pts = rawPts.map((p) => new THREE.Vector3(p.x * k, p.y * k, p.z * k));
  // 고저차 강조: 수직만 1.16배 (최대 경사 약 11.4% — 14% 이내 유지)
  const Y_BOOST = 1.16;
  for (const p of pts) p.y *= Y_BOOST;
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  curve.arcLengthDivisions = 8000;
  curve.updateArcLengths();

  const L = curve.getLength();
  const M = Math.round(L);            // ≈ 1 m 간격 샘플 수
  const ds = L / M;
  const pos = new Float32Array(M * 3);
  const tmp = new THREE.Vector3();
  const step = 1 / M;
  for (let i = 0; i < M; i++) {
    curve.getPointAt(i * step, tmp);
    pos[i * 3] = tmp.x;
    pos[i * 3 + 1] = tmp.y;
    pos[i * 3 + 2] = tmp.z;
  }

  // (b) 스타트/피니시 라인(s=0)이 START_HINT 근처에 오도록 배열 회전
  let hintIdx = 0;
  let hintBest = Infinity;
  for (let i = 0; i < M; i++) {
    const dx = pos[i * 3] - START_HINT.x;
    const dz = pos[i * 3 + 2] - START_HINT.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < hintBest) { hintBest = d2; hintIdx = i; }
  }
  const rpos = new Float32Array(M * 3);
  for (let i = 0; i < M; i++) {
    const j = (i + hintIdx) % M;
    rpos[i * 3] = pos[j * 3];
    rpos[i * 3 + 1] = pos[j * 3 + 1];
    rpos[i * 3 + 2] = pos[j * 3 + 2];
  }

  // (c) 파생 필드
  const tanX = new Float32Array(M), tanZ = new Float32Array(M), tanY = new Float32Array(M);
  const rightX = new Float32Array(M), rightZ = new Float32Array(M);
  const yaw = new Float32Array(M), curv = new Float32Array(M), grade = new Float32Array(M);
  const bank = new Float32Array(M);

  for (let i = 0; i < M; i++) {
    const im = (i - 1 + M) % M, ip = (i + 1) % M;
    let tx = rpos[ip * 3] - rpos[im * 3];
    let ty = rpos[ip * 3 + 1] - rpos[im * 3 + 1];
    let tz = rpos[ip * 3 + 2] - rpos[im * 3 + 2];
    const th = Math.hypot(tx, tz) || 1;
    const l3 = Math.hypot(tx, ty, tz) || 1;
    grade[i] = ty / (th);
    tanX[i] = tx / th; tanZ[i] = tz / th; tanY[i] = ty / l3;
    rightX[i] = -tz / th; rightZ[i] = tx / th;   // 진행방향 기준 오른쪽(+lat)
    yaw[i] = Math.atan2(-tx / th, -tz / th);      // 게임 본체 yaw 규약과 동일
  }
  for (let i = 0; i < M; i++) {
    const im = (i - 1 + M) % M, ip = (i + 1) % M;
    // 수평 접선의 회전량 / ds → 부호 있는 곡률 (+ = 우선회)
    let a0 = Math.atan2(tanZ[im], tanX[im]);
    let a1 = Math.atan2(tanZ[ip], tanX[ip]);
    let da = a1 - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    curv[i] = da / (2 * ds);
    // 뱅크: 선회 바깥쪽이 살짝 높도록 (최대 약 3.4°)
    bank[i] = clamp(-curv[i] * 5.0, -0.06, 0.06);
  }
  // 곡률·뱅크 약간 스무딩
  const sm = (arr, r) => {
    const out = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      let s = 0;
      for (let j = -r; j <= r; j++) s += arr[(i + j + M) % M];
      out[i] = s / (2 * r + 1);
    }
    return out;
  };
  const curvS = sm(curv, 2);
  for (let i = 0; i < M; i++) bank[i] = clamp(-curvS[i] * 5.0, -0.06, 0.06);
  const gradeS = sm(grade, 2);

  // (d) bbox
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < M; i++) {
    const x = rpos[i * 3], y = rpos[i * 3 + 1], z = rpos[i * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }

  return {
    L, M, ds, curve,
    pos: rpos, tanX, tanZ, tanY, rightX, rightZ, yaw, curv, curvS, grade, gradeS, bank,
    bbox: { minX, maxX, minZ, maxZ, minY, maxY },
    scale: k,
  };
}

const CL = buildCenterline();

// ---------------------------------------------------------------------------
// 4) 코너 감지 · 커브 범위 · 그레이블 존
// ---------------------------------------------------------------------------
function detectCorners() {
  const { M, ds, curvS } = CL;
  const T = 0.0042;               // |κ| > 0.0042 → 반경 < 238 m
  const above = new Uint8Array(M);
  for (let i = 0; i < M; i++) above[i] = Math.abs(curvS[i]) > T ? 1 : 0;

  // 시작 인덱스를 '코너가 아닌 곳'으로 옮겨 wrap 경계 문제 제거
  let start = 0;
  for (let i = 0; i < M; i++) if (!above[i]) { start = i; break; }

  const runs = [];
  let i = 0;
  while (i < M) {
    const idx = (start + i) % M;
    if (above[idx]) {
      let j = i;
      while (j < M && above[(start + j) % M]) j++;
      runs.push({ start: (start + i) % M, len: j - i });
      i = j;
    } else i++;
  }

  // 같은 부호 · 짧은 간격(≤ 22 m) 병합
  const merged = [];
  for (const r of runs) {
    const endIdx = (r.start + r.len - 1) % M;
    const sign = Math.sign(curvS[Math.floor((r.start + r.len / 2)) % M]);
    const last = merged[merged.length - 1];
    if (last) {
      const lastEnd = (last.start + last.len - 1) % M;
      const gap = ((r.start - lastEnd) + M) % M - 1;
      if (gap <= 22 && last.sign === sign) { last.len = ((r.start - last.start) + M) % M + r.len; continue; }
    }
    merged.push({ start: r.start, len: r.len, sign });
  }
  // 첫/마지막 런이 wrap 경계로 이어지는 경우 병합
  if (merged.length > 1) {
    const first = merged[0], last = merged[merged.length - 1];
    const lastEnd = (last.start + last.len - 1) % M;
    const gap = ((first.start - lastEnd) + M) % M - 1;
    if (gap <= 22 && first.sign === last.sign) {
      last.len = ((first.start - last.start) + M) % M + first.len;
      merged.shift();
    }
  }

  const corners = [];
  for (const r of merged) {
    if (r.len * ds < 18) continue;
    let apexIdx = r.start, apexAbs = 0, total = 0;
    let sAcc = 0;
    for (let n = 0; n < r.len; n++) {
      const k = (r.start + n) % M;
      const a = Math.abs(curvS[k]);
      total += a * ds;
      if (a > apexAbs) { apexAbs = a; apexIdx = k; }
    }
    const sStart = r.start * ds;
    const sEnd = ((r.start + r.len) % M) * ds;
    corners.push({
      index: corners.length,
      turnNo: corners.length + 1,
      sStart, sEnd,
      sStartRun: sStart, sEndRun: sEnd,
      lenM: r.len * ds,
      apexIdx, apexS: apexIdx * ds,
      turnSign: Math.sign(curvS[apexIdx]) || r.sign, // +1 = 우선회(lat +), -1 = 좌선회
      radiusM: 1 / Math.max(apexAbs, 1e-6),
      maxCurv: apexAbs,
      totalRad: total,
    });
  }
  return corners;
}

const CORNERS = detectCorners();

function mergeRanges(list, maxGap = 10) {
  if (!list.length) return [];
  const sorted = list.slice().sort((a, b) => a.sStart - b.sStart);
  const out = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = out[out.length - 1], cur = sorted[i];
    if (cur.sStart - prev.sEnd <= maxGap) prev.sEnd = Math.max(prev.sEnd, cur.sEnd);
    else out.push(cur);
  }
  return out;
}

// 연석(kerb) 구간: 각 코너 안쪽(에이펙스~탈출) + 바깥쪽(에이펙스−5 ~ 탈출+18)
// 스타트/피니시 직선이 s=0 이라 코너가 0을 가로지르지 않으므로 [0, L] 로 단순 클램프한다.
function buildKerbRanges() {
  const L = CL.L;
  const list = [];
  for (const c of CORNERS) {
    const sideIn = c.turnSign;        // +1: 오른쪽(lat +), -1: 왼쪽(lat −)
    list.push({ sStart: Math.max(0, c.sStart - 6), sEnd: Math.min(L, c.sEnd + 14), side: sideIn });
    list.push({ sStart: Math.max(0, c.apexS - 4), sEnd: Math.min(L, c.sEnd + 20), side: -sideIn });
  }
  return mergeRanges(list, 8).filter((r) => r.sEnd - r.sStart > 2);
}

const KERB_RANGES = buildKerbRanges();

// 그레이블(러프) 존: 큰 코너 바깥쪽 런오프
function buildGravelZones() {
  const zones = [];
  for (const c of CORNERS) {
    if (c.totalRad < 0.55) continue;
    const width = clamp(7.5 + 360 / Math.max(c.radiusM, 22), 8, 16);
    zones.push({
      sStart: Math.max(0, c.apexS - 16),
      sEnd: Math.min(CL.L, c.sEnd + 26),
      side: -c.turnSign,
      width,
      turnNo: c.turnNo,
    });
  }
  return zones;
}

const GRAVEL_ZONES = buildGravelZones();

// 피트레인 (메인 스트레이트 안쪽 = 좌측 lat < 0)
const PIT_LANE = Object.freeze({
  sStart: CL.L - 172,
  sEnd: 244,
  latInner: -14.2,     // 피트 건물 쪽
  latOuter: -7.25,     // 피트 월(분리벽) 쪽
  wallLat: -6.65,      // 트랙과의 사이 피트 월
  wallSStart: CL.L - 130,
  wallSEnd: 208,
});

// 구역 판정 헬퍼 (s는 wrap 고려)
function inRangeWrap(s, a, b) {
  const L = CL.L;
  const x = ((s % L) + L) % L;
  const aa = ((a % L) + L) % L, bb = ((b % L) + L) % L;
  if (aa <= bb) return x >= aa && x <= bb;
  return x >= aa || x <= bb;      // wrap 구간
}

// 빠른 lookup용 (1 m 인덱스) — kerb / gravel
const kerbSideRight = new Uint8Array(CL.M);
const kerbSideLeft = new Uint8Array(CL.M);
for (const r of KERB_RANGES) {
  const i0 = Math.floor(r.sStart / CL.ds), i1 = Math.ceil(r.sEnd / CL.ds);
  for (let i = i0; i <= i1; i++) {
    const k = ((i % CL.M) + CL.M) % CL.M;
    if (r.side > 0) kerbSideRight[k] = 1; else kerbSideLeft[k] = 1;
  }
}
const gravelWidthRight = new Float32Array(CL.M);
const gravelWidthLeft = new Float32Array(CL.M);
for (const z of GRAVEL_ZONES) {
  const i0 = Math.floor(z.sStart / CL.ds), i1 = Math.ceil(z.sEnd / CL.ds);
  for (let i = i0; i <= i1; i++) {
    const k = ((i % CL.M) + CL.M) % CL.M;
    if (z.side > 0) gravelWidthRight[k] = Math.max(gravelWidthRight[k], z.width);
    else gravelWidthLeft[k] = Math.max(gravelWidthLeft[k], z.width);
  }
}

// ---------------------------------------------------------------------------
// 5) 공간 그리드 (nearestTrackPoint 가속)
// ---------------------------------------------------------------------------
const GRID_CELL = 24;
const GRID_MIN_X = CL.bbox.minX - 40;
const GRID_MIN_Z = CL.bbox.minZ - 40;
const GRID_NX = Math.ceil((CL.bbox.maxX - CL.bbox.minX + 80) / GRID_CELL) + 1;
const GRID_NZ = Math.ceil((CL.bbox.maxZ - CL.bbox.minZ + 80) / GRID_CELL) + 1;
const GRID_CELLS = new Array(GRID_NX * GRID_NZ);
for (let i = 0; i < CL.M; i++) {
  const ix = Math.floor((CL.pos[i * 3] - GRID_MIN_X) / GRID_CELL);
  const iz = Math.floor((CL.pos[i * 3 + 2] - GRID_MIN_Z) / GRID_CELL);
  if (ix < 0 || iz < 0 || ix >= GRID_NX || iz >= GRID_NZ) continue;
  const c = ix + iz * GRID_NX;
  if (!GRID_CELLS[c]) GRID_CELLS[c] = [];
  GRID_CELLS[c].push(i);
}

// ---------------------------------------------------------------------------
// 6) 드리프트 존 6곳 — LEAD / CHASE 텐덤 드리프트 채점용 클리핑 포인트/존
//    "중요도(총 꺾임각 totalRad)" 상위 6개 코너를 s 순으로 정렬.
// ---------------------------------------------------------------------------
function buildDriftZones() {
  const L = CL.L;
  const ranked = CORNERS.slice().sort((a, b) => b.totalRad - a.totalRad).slice(0, 6);
  ranked.sort((a, b) => a.sStart - b.sStart);

  // 인접 코너와 겹치지 않도록 진입/탈출 여유 계산
  const allSorted = CORNERS.slice().sort((a, b) => a.sStart - b.sStart);
  const zones = [];
  for (const c of ranked) {
    const pos = allSorted.indexOf(c);
    const prev = allSorted[pos - 1];
    const next = allSorted[pos + 1];
    // 인접 코너와의 중간점을 존 경계 상한/하한으로 (드리프트 존끼리 절대 겹치지 않음)
    const boundaryPrev = prev ? (prev.sEnd + c.sStart) / 2 : 0;
    const boundaryNext = next ? (c.sEnd + next.sStart) / 2 : L;
    const gapPrev = c.sStart - boundaryPrev;
    const gapNext = boundaryNext - c.sEnd;
    const entry = Math.min(34, Math.max(16, (c.sEnd - c.sStart) * 0.30, gapPrev * 0.9));
    const exit = Math.min(26, Math.max(12, (c.sEnd - c.sStart) * 0.22, gapNext * 0.8));
    const sStart = clamp(c.sStart - entry, boundaryPrev, boundaryNext - 20);
    const sEnd = clamp(c.sEnd + exit, sStart + 20, boundaryNext);
    const sClip = c.apexS;
    const direction = c.turnSign > 0 ? 'right' : 'left';
    const typeKo = c.radiusM < 46 ? '헤어핀' : c.radiusM < 95 ? '미디엄 코너' : c.radiusM < 170 ? '스위퍼' : '패스트 스위퍼';
    const dirKo = direction === 'right' ? '오른쪽' : '왼쪽';
    const clipLat = c.turnSign * (HALF_W - 1.55);
    const pClip = sampleTrackRaw(sClip);
    const clipX = pClip.x + pClip.rx * clipLat;
    const clipZ = pClip.z + pClip.rz * clipLat;
    const clipY = pClip.y + clipLat * pClip.bank + 0.02;
    const pStart = sampleTrackRaw(sStart);
    const pEnd = sampleTrackRaw(sEnd);
    const refApexKph = Math.round(Math.sqrt(10.2 * Math.max(c.radiusM, 22)) * 3.6);
    zones.push({
      id: `i${zones.length + 1}`,
      zoneId: `inje_dz_${zones.length + 1}`,
      index: zones.length + 1,
      name: `T${c.turnNo} · ${dirKo} ${typeKo}`,
      shortName: `T${c.turnNo} ${direction === 'right' ? 'RIGHT' : 'LEFT'} ${c.radiusM < 46 ? 'HAIRPIN' : c.radiusM < 95 ? 'MEDIUM' : 'SWEEPER'}`,
      turnNo: c.turnNo,
      direction,
      turnSign: c.turnSign,             // +1 = 우선회(클리핑 포인트가 +lat), -1 = 좌선회
      sStart, sEnd, sClip,
      lengthM: +(sEnd - sStart).toFixed(1),
      apexLat: +clipLat.toFixed(2),
      clipPoint: { x: +clipX.toFixed(3), y: +clipY.toFixed(3), z: +clipZ.toFixed(3) },
      entryPoint: { x: +pStart.x.toFixed(3), y: +pStart.y.toFixed(3), z: +pStart.z.toFixed(3) },
      exitPoint: { x: +pEnd.x.toFixed(3), y: +pEnd.y.toFixed(3), z: +pEnd.z.toFixed(3) },
      radiusM: +c.radiusM.toFixed(1),
      maxCurv: +c.maxCurv.toFixed(5),
      totalRad: +c.totalRad.toFixed(3),
      corridorHalfWidth: 3.4,           // 이상적 라인 기준 드리프트 코리도 반폭 (m)
      targetDriftDeg: c.radiusM < 46 ? 42 : c.radiusM < 95 ? 36 : 30,
      refApexSpeedKph: refApexKph,
      entrySpeedKph: Math.round(refApexKph * 1.32),
      comboWeight: +(clamp(0.85 + c.totalRad * 0.22, 0.85, 1.45)).toFixed(2),
      // LEAD/CHASE 채점 연결용: 구간 진행률(0..1) · 클리핑 판정 반경(m)
      clipRadiusM: 2.6,
      scoreHooks: Object.freeze({
        zoneKey: `inje_dz_${zones.length + 1}`,
        angleSource: 'driftAngle',        // client_protocol state.driftAngle
        clipMetric: 'nearestTrackPoint->lat vs apexLat',
        clipToleranceM: 2.6,
        comboWeight: +(clamp(0.85 + c.totalRad * 0.22, 0.85, 1.45)).toFixed(2),
      }),
    });
  }
  return zones;
}

// ---------------------------------------------------------------------------
// 7) 질의 API
// ---------------------------------------------------------------------------
const _sampleOut = {};

function sampleTrackRaw(s) {
  const { M, ds } = CL;
  let f = s / ds;
  f = ((f % M) + M) % M;
  const i0 = Math.floor(f) % M, i1 = (i0 + 1) % M, t = f - Math.floor(f);
  const a = i0 * 3, b = i1 * 3;
  const x = CL.pos[a] + (CL.pos[b] - CL.pos[a]) * t;
  const y = CL.pos[a + 1] + (CL.pos[b + 1] - CL.pos[a + 1]) * t;
  const z = CL.pos[a + 2] + (CL.pos[b + 2] - CL.pos[a + 2]) * t;
  let tx = CL.tanX[i0] + (CL.tanX[i1] - CL.tanX[i0]) * t;
  let tz = CL.tanZ[i0] + (CL.tanZ[i1] - CL.tanZ[i0]) * t;
  const th = Math.hypot(tx, tz) || 1; tx /= th; tz /= th;
  const rx = -tz, rz = tx;
  return {
    s: ((s % CL.L) + CL.L) % CL.L,
    x, y, z,
    tx, ty: CL.tanY[i0] + (CL.tanY[i1] - CL.tanY[i0]) * t, tz,
    rx, rz,
    yaw: Math.atan2(-tx, -tz),
    curv: CL.curvS[i0] + (CL.curvS[i1] - CL.curvS[i0]) * t,
    grade: CL.gradeS[i0] + (CL.gradeS[i1] - CL.gradeS[i0]) * t,
    bank: CL.bank[i0] + (CL.bank[i1] - CL.bank[i0]) * t,
    index: i0,
  };
}

/**
 * s(호 길이, m) 지점의 트랙 단면 정보를 반환한다. s는 [0, L) 로 자동 wrap.
 * @param {number} s
 * @param {object} [out]
 * @returns {{s:number,x:number,y:number,z:number,tx:number,ty:number,tz:number,rx:number,rz:number,yaw:number,curv:number,grade:number,bank:number,index:number,width:number}}
 */
export function sampleTrack(s, out = {}) {
  const r = sampleTrackRaw(Number.isFinite(s) ? s : 0);
  out.s = r.s; out.x = r.x; out.y = r.y; out.z = r.z;
  out.tx = r.tx; out.ty = r.ty; out.tz = r.tz;
  out.rx = r.rx; out.rz = r.rz;
  out.yaw = r.yaw; out.curv = r.curv; out.grade = r.grade; out.bank = r.bank;
  out.index = r.index; out.width = ROAD_WIDTH_M;
  return out;
}

/**
 * 월드 (x, z) 에서 가장 가까운 센터라인 지점을 찾는다.
 * @returns {{s:number, lat:number, dist:number, y:number, index:number, x:number, z:number, tx:number, tz:number, rx:number, rz:number, yaw:number, grade:number}}
 *   lat: 진행방향 기준 오른쪽(+)/왼쪽(−) 수평 거리(m) · y: 해당 lat의 노면 높이
 */
export function nearestTrackPoint(x, z, out = {}) {
  const ix0 = Math.floor((x - GRID_MIN_X) / GRID_CELL);
  const iz0 = Math.floor((z - GRID_MIN_Z) / GRID_CELL);
  let best = -1, bestD2 = Infinity;
  let foundRing = -1;
  let anyGrid = false;

  const scanCell = (ix, iz) => {
    if (ix < 0 || iz < 0 || ix >= GRID_NX || iz >= GRID_NZ) return;
    const cell = GRID_CELLS[ix + iz * GRID_NX];
    if (!cell) return;
    anyGrid = true;
    for (let k = 0; k < cell.length; k++) {
      const i = cell[k];
      const dx = x - CL.pos[i * 3], dz = z - CL.pos[i * 3 + 2];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
  };

  const maxRing = 8;
  for (let r = 0; r <= maxRing; r++) {
    if (r === 0) scanCell(ix0, iz0);
    else {
      for (let dx = -r; dx <= r; dx++) { scanCell(ix0 + dx, iz0 - r); scanCell(ix0 + dx, iz0 + r); }
      for (let dz = -r + 1; dz <= r - 1; dz++) { scanCell(ix0 - r, iz0 + dz); scanCell(ix0 + r, iz0 + dz); }
    }
    if (best >= 0) {
      if (foundRing < 0) foundRing = r;
      else if (r >= foundRing + 1) break;
    }
  }
  // 링 반경 안에서 찾았더라도, 그 위치가 링 한계 근처라면 더 가까운 샘플이 링 밖에 있을 수 있다.
  // → 거리 함수의 연속성(메디알 축 점프)을 보장하기 위해 불확실하면 전수 비교로 보정한다.
  const guaranteed = best >= 0 && bestD2 <= (foundRing * GRID_CELL) * (foundRing * GRID_CELL);
  if (!guaranteed) {
    let coarse = -1, coarseD2 = Infinity;
    for (let i = 0; i < CL.M; i += 5) {
      const dx = x - CL.pos[i * 3], dz = z - CL.pos[i * 3 + 2];
      const d2 = dx * dx + dz * dz;
      if (d2 < coarseD2) { coarseD2 = d2; coarse = i; }
    }
    for (let j = coarse - 5; j <= coarse + 5; j++) {
      const i = ((j % CL.M) + CL.M) % CL.M;
      const dx = x - CL.pos[i * 3], dz = z - CL.pos[i * 3 + 2];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
  }

  // 1차: 가장 가까운 샘플의 접선으로 s 보정 (근접일 때만 — 원거리에서는 투영값이 크게 벗어남)
  const along0 = (x - CL.pos[best * 3]) * CL.tanX[best] + (z - CL.pos[best * 3 + 2]) * CL.tanZ[best];
  let s = wrapS(best * CL.ds + (Math.abs(along0) < 6 ? along0 : 0));
  // 2차: 보간 샘플에서 잔차 재투영
  let p = sampleTrackRaw(s);
  let dx = x - p.x, dz = z - p.z;
  const along = dx * p.tx + dz * p.tz;
  if (Math.abs(along) < 4) { s = wrapS(s + along); p = sampleTrackRaw(s); dx = x - p.x; dz = z - p.z; }
  const lat = dx * p.rx + dz * p.rz;

  out.s = s;
  out.lat = lat;
  out.dist = Math.abs(lat);
  // 뱅크는 도로+연석 폭 안에서만 적용 (그 밖의 그레이블·잔디는 노면 가장자리 높이)
  const bankLat = clamp(lat, -(HALF_W + KERB_W), HALF_W + KERB_W);
  out.y = p.y + bankLat * p.bank;
  out.centerY = p.y;
  out.index = p.index;
  out.x = p.x; out.z = p.z;
  out.tx = p.tx; out.tz = p.tz; out.rx = p.rx; out.rz = p.rz;
  out.yaw = p.yaw;
  out.grade = p.grade;
  out.bank = p.bank;
  out.curv = p.curv;
  return out;
}

/** s 지점 한쪽 옆(side=+1 오른쪽 / −1 왼쪽)의 연석 유무 */
export function hasKerbAt(s, side) {
  const i = Math.floor(wrapS(s) / CL.ds) % CL.M;
  return side > 0 ? kerbSideRight[i] === 1 : kerbSideLeft[i] === 1;
}

/** s 지점 한쪽 옆의 그레이블 런오프 폭(m). 없으면 0 */
export function gravelWidthAt(s, side) {
  const i = Math.floor(wrapS(s) / CL.ds) % CL.M;
  return side > 0 ? gravelWidthRight[i] : gravelWidthLeft[i];
}

/** 피트레인 영역 판정: s가 피트 구간이고 lat이 피트레인 안이면 true */
export function isInPitLane(s, lat) {
  const x = wrapS(s);
  if (!inRangeWrap(x, PIT_LANE.sStart, PIT_LANE.sEnd)) return false;
  return lat <= PIT_LANE.latOuter && lat >= PIT_LANE.latInner;
}

/**
 * (x, z) 지점의 실제 노면 종류: 'asphalt' | 'kerb' | 'gravel' | 'grass'
 * 아스팔트(트랙 + 피트레인) / 적백 연석 / 그레이블 런오프 / 잔디.
 */
export function getSurfaceAt(x, z) {
  const n = nearestTrackPoint(x, z, _surfaceQuery);
  const absLat = Math.abs(n.lat);
  if (absLat <= HALF_W) return INJE_SURFACES.ASPHALT;
  if (isInPitLane(n.s, n.lat)) return INJE_SURFACES.ASPHALT;

  const side = n.lat >= 0 ? 1 : -1;
  const kerb = side > 0 ? kerbSideRight[n.index] === 1 : kerbSideLeft[n.index] === 1;
  if (kerb && absLat <= HALF_W + KERB_W) return INJE_SURFACES.KERB;

  const gw = side > 0 ? gravelWidthRight[n.index] : gravelWidthLeft[n.index];
  if (gw > 0) {
    const gStart = HALF_W + (kerb ? KERB_W : 0.2);
    if (absLat <= gStart + gw) return INJE_SURFACES.GRAVEL;
  }
  return INJE_SURFACES.GRASS;
}
const _surfaceQuery = {};

/** 상세 표면 정보 (종류 + 거리 + s) — 게임 물리 그립 계수 연결용 */
export function getSurfaceInfo(x, z) {
  const n = nearestTrackPoint(x, z, {});
  const surface = getSurfaceAt(x, z);
  const grip = surface === 'asphalt' ? 1.0 : surface === 'kerb' ? 0.86 : surface === 'gravel' ? 0.42 : 0.34;
  const drag = surface === 'asphalt' ? 1.0 : surface === 'kerb' ? 1.06 : surface === 'gravel' ? 2.6 : 2.1;
  return { surface, grip, drag, s: n.s, lat: n.lat, dist: n.dist, y: n.y, roadY: n.y };
}

/** 드리프트 존 6곳 (복사본 반환 — 호출자가 변형해도 내부 데이터 불변) */
export function getDriftZones() {
  return DRIFT_ZONES.map((z) => ({
    ...z,
    clipPoint: { ...z.clipPoint },
    entryPoint: { ...z.entryPoint },
    exitPoint: { ...z.exitPoint },
    scoreHooks: { ...z.scoreHooks },
  }));
}

/** s가 속한 드리프트 존 (없으면 null) */
export function getDriftZoneAt(s) {
  const x = wrapS(s);
  for (const z of DRIFT_ZONES) {
    if (x >= z.sStart && x <= z.sEnd) return getDriftZones()[z.index - 1];
  }
  return null;
}

/** 존 구간 진행률 0..1 (sStart→sEnd) / 구간 밖이면 null */
export function getDriftZoneProgress(zone, s) {
  if (!zone) return null;
  const x = wrapS(s);
  if (x < zone.sStart || x > zone.sEnd) return null;
  return (x - zone.sStart) / Math.max(1e-6, zone.sEnd - zone.sStart);
}

/** 트랙 메타 정보 */
export function getTrackInfo() {
  let maxGrade = 0, maxGradeS = 0, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < CL.M; i++) {
    const g = Math.abs(CL.gradeS[i]);
    if (g > maxGrade) { maxGrade = g; maxGradeS = i * CL.ds; }
    if (CL.pos[i * 3 + 1] < minY) minY = CL.pos[i * 3 + 1];
    if (CL.pos[i * 3 + 1] > maxY) maxY = CL.pos[i * 3 + 1];
  }
  let maxK = 0, maxKS = 0;
  for (let i = 0; i < CL.M; i++) {
    if (Math.abs(CL.curvS[i]) > maxK) { maxK = Math.abs(CL.curvS[i]); maxKS = i * CL.ds; }
  }
  return {
    id: 'inje-mountain-circuit',
    version: INJE_VERSION,
    name: 'INJE MOUNTAIN CIRCUIT',
    nameKo: '인제 감성 산악 서킷',
    lengthM: +CL.L.toFixed(2),
    roadWidthM: ROAD_WIDTH_M,
    halfWidthM: HALF_W,
    kerbWidthM: KERB_W,
    elevationMinM: +minY.toFixed(2),
    elevationMaxM: +maxY.toFixed(2),
    elevationRangeM: +(maxY - minY).toFixed(2),
    maxGradePct: +(maxGrade * 100).toFixed(2),
    maxGradeAtS: +maxGradeS.toFixed(1),
    tightestRadiusM: +(1 / Math.max(maxK, 1e-6)).toFixed(1),
    tightestAtS: +maxKS.toFixed(1),
    cornerCount: CORNERS.length,
    driftZoneCount: DRIFT_ZONES.length,
    kerbRangeCount: KERB_RANGES.length,
    gravelZoneCount: GRAVEL_ZONES.length,
    bbox: {
      minX: +CL.bbox.minX.toFixed(1), maxX: +CL.bbox.maxX.toFixed(1),
      minZ: +CL.bbox.minZ.toFixed(1), maxZ: +CL.bbox.maxZ.toFixed(1),
    },
    pitLane: { ...PIT_LANE },
    sampleCount: CL.M,
    sampleSpacingM: +CL.ds.toFixed(4),
  };
}

// 내부 참조(빌더에서 사용)
export const _INTERNAL = { CL, CORNERS, KERB_RANGES, GRAVEL_ZONES, PIT_LANE, wrapS, clamp, smoothstep };

// 드리프트 존은 sampleTrackRaw 정의 뒤에 생성
const DRIFT_ZONES = buildDriftZones();

// ===========================================================================
// 8) 3D 빌더 — buildInjeCircuit()  (아스팔트·연석·그레이블·가드레일·타이어월·
//    그랜드스탠드·피트레인·스타트 갠트리·산악 지형·소나무 숲·드리프트 존 마커)
// ===========================================================================

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2i(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2i(ix, iz), b = hash2i(ix + 1, iz), c = hash2i(ix, iz + 1), d = hash2i(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct = 4) {
  let amp = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(x * f, z * f) * amp;
    norm += amp; amp *= 0.5; f *= 2.03;
  }
  return sum / norm;
}

// 도로 단면(연석 끝)에서의 실제 노면 높이 (그 밖은 도로 가장자리 높이 유지)
function latSurfaceY(p, lat) {
  const cl = clamp(lat, -(HALF_W + KERB_W), HALF_W + KERB_W);
  return p.y + cl * p.bank;
}

// 원거리 지형 기준 고도: 센터라인을 성기게(8 m) 샘플링해 거리 역제곱 가중 평균
// → 가장 가까운 트랙 구간이 바뀌는 메디알 축에서도 높이가 연속적으로 변한다.
const _coarseElev = [];
for (let i = 0; i < CL.M; i += 8) _coarseElev.push(CL.pos[i * 3], CL.pos[i * 3 + 1], CL.pos[i * 3 + 2]);
function baseElevAt(x, z) {
  let ws = 0, wsum = 0;
  for (let i = 0; i < _coarseElev.length; i += 3) {
    const dx = x - _coarseElev[i], dz = z - _coarseElev[i + 2];
    const q = dx * dx + dz * dz + 3600;
    const w = 1 / (q * q);
    wsum += w; ws += w * _coarseElev[i + 1];
  }
  return ws / wsum;
}

/** 산악 지형 높이 (m). 게임 본체 오프로드 물리·차량 지면 높이에도 그대로 사용 가능 */
export function getTerrainHeightAt(x, z) {
  const n = nearestTrackPoint(x, z, _terrainQuery);
  const cy = n.centerY;
  const d = n.dist;
  const side = n.lat >= 0 ? 1 : -1;
  const kerb = side > 0 ? kerbSideRight[n.index] === 1 : kerbSideLeft[n.index] === 1;
  const gw = side > 0 ? gravelWidthRight[n.index] : gravelWidthLeft[n.index];
  let flatEnd = HALF_W + 2.2 + (gw > 0 ? (kerb ? KERB_W : 0.2) + gw + 1.4 : 0);
  // 급코너 안쪽 아이리언: 반경에 비례해 평탄면을 늘려 헤어핀 안쪽 잔디마당이 노면을 덮지 않게
  const innerSide = n.curv > 0.001 ? 1 : (n.curv < -0.001 ? -1 : 0);
  if (innerSide !== 0 && side === innerSide) {
    flatEnd = Math.max(flatEnd, 8.2 + clamp(0.62 / Math.max(Math.abs(n.curv), 0.001), 0, 36));
  }
  let h;
  // 언덕·기복은 도로 가장자리(8.2 m)부터의 거리 e로 계산 — 사이드·그레이블 여부와 무관하게 연속
  const e = Math.max(0, d - (HALF_W + 2.2));
  const farMix = smoothstep(0, 110, e);
  const base = cy * (1 - farMix) + baseElevAt(x, z) * farMix;
  const micro = fbm(x * 0.016 + 3.1, z * 0.016 + 7.7, 2) - 0.5;
  const sideN = 0.55 + 0.9 * vnoise(x * 0.005 + 11.3, z * 0.005 + 5.1);
  let hh = base - 0.55;
  hh += smoothstep(0, 9, e) * 1.1;                                         // 숄더 둔덕
  hh += smoothstep(5, 70, e) * Math.min(e, 110) * 0.12 * sideN;           // 근경 구릉 (110 m 이후 포화)
  hh += smoothstep(45, 230, e) * Math.min(e - 45, 185) * 0.20;            // 산비탈 (230 m 이후 포화)
  hh += micro * (1.6 + smoothstep(8, 130, e) * 8.5);                       // 완만한 기복
  hh += smoothstep(150, 640, e) * ((e - 150) * 0.34 + (fbm(x * 0.0011 + 31.7, z * 0.0011 + 17.3, 2) - 0.46) * 110); // 원경 능선
  // 평탄면(로드 숄더·그레이블 런오프·급코너 안쪽): flatEnd 까지 평탄, 경계 ±12 m 블렌딩
  const flatT = smoothstep(flatEnd - 12, flatEnd + 12, d);
  h = (cy - 0.55) * (1 - flatT) + hh * flatT;
  // 메인 스트레이트 패독(피트레인·그랜드스탠드) 평탄면 — 경계는 부드럽게
  if (inRangeWrap(n.s, CL.L - 252, 524)) {
    const padLat = (1 - smoothstep(34, 58, n.lat)) * (1 - smoothstep(24, 46, -n.lat));
    if (padLat > 0) h = h * (1 - padLat) + (cy - 0.5) * padLat;
  }
  return h;
}
const _terrainQuery = {};

// ---------------------------------------------------------------------------
// 8.1 절차적 텍스처 (Canvas — 외부 파일 0, 모두 ownedTextures 로 추적·dispose)
// ---------------------------------------------------------------------------
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function canvasTexture(canvas, { srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

function createAsphaltTextures(rng) {
  const S = 512;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#34373d'; g.fillRect(0, 0, S, S);
  // 큰 톤 얼룩 (아주 옅게)
  for (let i = 0; i < 60; i++) {
    const x = rng() * S, y = rng() * S, r = 40 + rng() * 110;
    const v = rng() < 0.5 ? 255 : 0;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},${0.018 + rng() * 0.022})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // 고운 골재 알갱이 (낮은 대비)
  for (let i = 0; i < 20000; i++) {
    const x = rng() * S, y = rng() * S;
    const b = 48 + Math.floor(rng() * 46);
    g.fillStyle = `rgba(${b},${b + 2},${b + 5},${0.16 + rng() * 0.24})`;
    const s = rng() < 0.9 ? 1 : 2;
    g.fillRect(x, y, s, s);
  }
  // 잔 갈라짐
  g.strokeStyle = 'rgba(18,19,23,0.32)'; g.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    g.beginPath(); let x = rng() * S, y = rng() * S; g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 90; y += (rng() - 0.5) * 90; g.lineTo(x, y); }
    g.stroke();
  }
  const map = canvasTexture(c, { srgb: true });

  // 거칠기(roughness) 맵
  const R = 256;
  const rc = makeCanvas(R, R), rg = rc.getContext('2d');
  const rdat = rg.createImageData(R, R);
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
    const n = fbm(x * 0.045 + 1.3, y * 0.045 + 5.2, 3);
    const v = Math.floor(clamp(190 + n * 40 + (rng() - 0.5) * 12, 150, 250));
    const i = (y * R + x) * 4;
    rdat.data[i] = rdat.data[i + 1] = rdat.data[i + 2] = v; rdat.data[i + 3] = 255;
  }
  rg.putImageData(rdat, 0, 0);
  const roughnessMap = canvasTexture(rc, { srgb: false });

  // 노멀 맵 (높이 노이즈 → 소벨 기울기)
  const N = 256;
  const nc = makeCanvas(N, N), ng = nc.getContext('2d');
  const ndat = ng.createImageData(N, N);
  const hAt = (x, y) => {
    const wx = ((x % N) + N) % N, wy = ((y % N) + N) % N;
    return fbm(wx * 0.11 + 2.1, wy * 0.11 + 4.4, 3) + 0.35 * vnoise(wx * 0.42, wy * 0.42);
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 1.5;
    const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 1.5;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * N + x) * 4;
    ndat.data[i] = Math.round((-dx / len * 0.5 + 0.5) * 255);
    ndat.data[i + 1] = Math.round((dy / len * 0.5 + 0.5) * 255);
    ndat.data[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
    ndat.data[i + 3] = 255;
  }
  ng.putImageData(ndat, 0, 0);
  const normalMap = canvasTexture(nc, { srgb: false });
  return { map, roughnessMap, normalMap };
}

function createGravelTexture(rng) {
  const S = 256;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#8b8171'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rng() * S, y = rng() * S;
    const tone = rng();
    const col = tone < 0.45 ? 'rgba(84,78,68,' : tone < 0.8 ? 'rgba(178,166,146,' : 'rgba(206,196,176,';
    g.fillStyle = col + (0.35 + rng() * 0.45) + ')';
    const r = 0.6 + rng() * 1.8;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return canvasTexture(c, { srgb: true });
}

function createGroundTexture(rng) {
  const S = 256;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  const d = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = fbm(x * 0.035 + 7.1, y * 0.035 + 2.6, 4);
    const v = Math.floor(clamp(170 + n * 85 + (rng() - 0.5) * 26, 110, 255));
    const i = (y * S + x) * 4;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return canvasTexture(c, { srgb: true });
}

function createConcreteTexture(rng) {
  const S = 256;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#b3b6ba'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    const x = rng() * S, y = rng() * S;
    const b = 135 + Math.floor(rng() * 90);
    g.fillStyle = `rgba(${b},${b + 1},${b + 3},${0.25 + rng() * 0.3})`;
    g.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
  }
  // 콘크리트 패널 줄눈
  g.strokeStyle = 'rgba(92,96,102,0.55)'; g.lineWidth = 2;
  for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, S); g.stroke(); }
  g.beginPath(); g.moveTo(0, 128); g.lineTo(S, 128); g.stroke();
  return canvasTexture(c, { srgb: true });
}

function drawTextBanner(w, h, bg, accent, lines) {
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)'); grad.addColorStop(0.5, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, 0, w, Math.max(4, h * 0.045)); g.fillRect(0, h - Math.max(4, h * 0.045), w, Math.max(4, h * 0.045));
  for (const ln of lines) {
    g.font = `${ln.weight || 700} ${ln.size}px ${ln.font || 'Inter, Pretendard, "Noto Sans CJK KR", "Noto Sans KR", sans-serif'}`;
    g.textBaseline = 'middle';
    g.textAlign = ln.align || 'center';
    g.fillStyle = ln.color || '#f1efe9';
    if (ln.letterSpacing !== undefined && 'letterSpacing' in g) g.letterSpacing = `${ln.letterSpacing}px`;
    g.fillText(ln.text, ln.x === undefined ? w / 2 : ln.x, ln.y === undefined ? h / 2 : ln.y);
  }
  return canvasTexture(c, { srgb: true, aniso: 8 });
}

function createZoneBannerTexture(zone) {
  const w = 1024, h = 144;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#0f1218'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f26a1b'; g.fillRect(0, 0, 246, h);
  g.fillStyle = '#0f1218';
  g.font = '800 30px Inter, Pretendard, "Noto Sans CJK KR", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('DRIFT ZONE', 123, 40);
  g.font = '900 74px Inter, Pretendard, "Noto Sans CJK KR", sans-serif';
  g.fillText(String(zone.index).padStart(2, '0'), 123, 96);
  g.fillStyle = '#f1efe9';
  g.textAlign = 'left';
  g.font = '800 58px Inter, Pretendard, "Noto Sans CJK KR", sans-serif';
  g.fillText(`T${zone.turnNo} · ${zone.shortName}`, 280, 58);
  g.fillStyle = '#c8a96a';
  g.font = '600 26px Inter, Pretendard, "Noto Sans CJK KR", sans-serif';
  g.fillText(`CLIPPING POINT  ·  ${zone.direction === 'right' ? 'RIGHT' : 'LEFT'}  ·  R ${Math.round(zone.radiusM)}m  ·  ${zone.targetDriftDeg}°`, 282, 108);
  // 화살표
  const dir = zone.direction === 'right' ? 1 : -1;
  g.strokeStyle = '#f26a1b'; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  const ax = 950, ay = 72;
  g.moveTo(ax - dir * 18, ay); g.lineTo(ax + dir * 18, ay);
  g.moveTo(ax + dir * 18, ay); g.lineTo(ax, ay - 20); g.moveTo(ax + dir * 18, ay); g.lineTo(ax, ay + 20);
  g.stroke();
  return canvasTexture(c, { srgb: true, aniso: 8 });
}

function createZoneStartDecalTexture(zone) {
  const w = 512, h = 160;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(242,106,27,0.95)';
  g.font = '900 86px Inter, Pretendard, "Noto Sans CJK KR", sans-serif';
  g.fillText(`ZONE ${String(zone.index).padStart(2, '0')}`, w / 2, 66);
  g.fillStyle = 'rgba(241,239,234,0.92)';
  g.font = '700 34px Inter, Pretendard, "Noto Sans CJK KR", sans-serif';
  g.fillText(`CLIPPING BATTLE  ·  ${zone.direction === 'right' ? 'RIGHT' : 'LEFT'}`, w / 2, 130);
  return canvasTexture(c, { srgb: true, aniso: 8 });
}

function createClipRingTexture() {
  const S = 256;
  const c = makeCanvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.strokeStyle = 'rgba(242,106,27,0.95)'; g.lineWidth = 20;
  g.beginPath(); g.arc(S / 2, S / 2, 96, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(241,239,234,0.9)'; g.lineWidth = 7;
  g.beginPath(); g.arc(S / 2, S / 2, 70, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(242,106,27,0.95)'; g.lineWidth = 8;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * 104, S / 2 + Math.sin(a) * 104);
    g.lineTo(S / 2 + Math.cos(a) * 124, S / 2 + Math.sin(a) * 124); g.stroke();
  }
  return canvasTexture(c, { srgb: true, aniso: 8 });
}

function createCheckerTexture() {
  const w = 128, h = 512;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  const cols = 2, rows = 8;
  const cw = w / cols, ch = h / rows;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    g.fillStyle = (r + q) % 2 === 0 ? '#f4f2ec' : '#111318';
    g.fillRect(q * cw, r * ch, cw, ch);
  }
  const t = canvasTexture(c, { srgb: true, aniso: 8 });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function createSkidTexture(rng) {
  const w = 128, h = 128;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  for (let band = 0; band < 3; band++) {
    const cx = 26 + band * 38 + (rng() - 0.5) * 8;
    for (let i = 0; i < 26; i++) {
      const x = cx + (rng() - 0.5) * 22;
      const a = 0.10 + rng() * 0.22;
      g.strokeStyle = `rgba(8,9,12,${a})`;
      g.lineWidth = 1.5 + rng() * 4;
      g.beginPath();
      const y0 = rng() * h;
      g.moveTo(x, y0); g.lineTo(x + (rng() - 0.5) * 5, y0 + 30 + rng() * 70);
      g.stroke();
    }
  }
  // 전체 옅은 스미어
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(10,10,12,${0.03 + rng() * 0.05})`;
    g.fillRect(rng() * w, rng() * h, 3 + rng() * 10, 8 + rng() * 26);
  }
  return canvasTexture(c, { srgb: true });
}

// ---------------------------------------------------------------------------
// 8.2 지오메트리 헬퍼
// ---------------------------------------------------------------------------
function buildRibbonGeometry({ sStart = 0, sEnd = CL.L, step = 2, latA, latB, yOff = 0, bank = true, uA = 0, uB = 1, vScale = 12 }) {
  const n = Math.max(1, Math.ceil((sEnd - sStart) / step));
  const rows = n + 1;
  const pos = new Float32Array(rows * 2 * 3);
  const uv = new Float32Array(rows * 2 * 2);
  const idx = new Uint32Array(n * 6);
  for (let r = 0; r < rows; r++) {
    const s = sStart + (sEnd - sStart) * (r / n);
    const p = sampleTrackRaw(s);
    for (let c = 0; c < 2; c++) {
      const lat = c === 0 ? latA : latB;
      const vi = (r * 2 + c) * 3;
      pos[vi] = p.x + p.rx * lat;
      pos[vi + 1] = p.y + (bank ? lat * p.bank : 0) + yOff;
      pos[vi + 2] = p.z + p.rz * lat;
      const ui = (r * 2 + c) * 2;
      uv[ui] = c === 0 ? uA : uB;
      uv[ui + 1] = s / vScale;
    }
    if (r < n) {
      const a = r * 2, b = r * 2 + 1, c2 = (r + 1) * 2, d = (r + 1) * 2 + 1;
      const o = r * 6;
      idx[o] = a; idx[o + 1] = b; idx[o + 2] = c2;
      idx[o + 3] = b; idx[o + 4] = d; idx[o + 5] = c2;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

// 적백 3D 연석 (둥근 단면 + 사선 배색)
const KERB_RED = new THREE.Color(0xd2202a);
const KERB_WHITE = new THREE.Color(0xf1efe8);
function buildKerbGeometry(ranges) {
  const prof = [0, 0.22, 0.55, 0.9, KERB_W];
  const hgt = [0.0, 0.06, 0.105, 0.065, 0.012];
  const pos = [], col = [], idx = [];
  let vBase = 0;
  const tmpC = new THREE.Color();
  for (const r of ranges) {
    const len = r.sEnd - r.sStart;
    if (len < 2) continue;
    const n = Math.max(2, Math.round(len / 1.3));
    const side = r.side;
    // 열을 항상 lat 증가 순으로 (법선 위쪽 보장)
    const order = side > 0 ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0];
    for (let i = 0; i <= n; i++) {
      const s = r.sStart + len * (i / n);
      const p = sampleTrackRaw(s);
      const stripe = Math.floor(s / 2.2) % 2 === 0 ? KERB_RED : KERB_WHITE;
      for (const k of order) {
        const off = prof[k];
        const lat = side * (HALF_W + off);
        pos.push(p.x + p.rx * lat, p.y + lat * p.bank + hgt[k] + 0.012, p.z + p.rz * lat);
        tmpC.copy(stripe);
        col.push(tmpC.r, tmpC.g, tmpC.b);
      }
      if (i < n) {
        for (let c = 0; c < 4; c++) {
          const a = vBase + i * 5 + c, b = a + 1, c2 = vBase + (i + 1) * 5 + c, d = c2 + 1;
          idx.push(a, b, c2, b, d, c2);
        }
      }
    }
    vBase += (n + 1) * 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 가드레일: 외곽 오프셋 (그레이블 런오프가 있으면 그 바깥)
function railOffsetAt(s, side) {
  const p = sampleTrackRaw(s);
  const kerb = side > 0 ? kerbSideRight[p.index] === 1 : kerbSideLeft[p.index] === 1;
  const gw = side > 0 ? gravelWidthRight[p.index] : gravelWidthLeft[p.index];
  if (gw > 0) return HALF_W + (kerb ? KERB_W : 0.2) + gw + 1.5;
  return HALF_W + 2.5;
}

function buildRailGeometry(runs, side) {
  const pos = [], idx = [];
  let vBase = 0;
  for (const run of runs) {
    if (run.sEnd - run.sStart < 10) continue;
    const n = Math.max(2, Math.ceil((run.sEnd - run.sStart) / 2.4));
    for (let i = 0; i <= n; i++) {
      const s = run.sStart + (run.sEnd - run.sStart) * (i / n);
      const p = sampleTrackRaw(s);
      const lat = side * railOffsetAt(s, side);
      const x = p.x + p.rx * lat, z = p.z + p.rz * lat;
      const ey = latSurfaceY(p, lat);
      pos.push(x, ey + 0.46, z, x, ey + 0.86, z);
      if (i < n) {
        const a = vBase + i * 2, b = a + 1, c2 = a + 2, d = a + 3;
        idx.push(a, c2, b, b, c2, d);
      }
    }
    vBase += (n + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mergeNonIndexed(geos) {
  let total = 0;
  const parts = geos.map((g) => { const ng = g.index ? g.toNonIndexed() : g; total += ng.attributes.position.count; return ng; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
    if (g !== geos[parts.indexOf(g)]) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

function mergeColoredParts(parts) {
  // parts: [{ geo, color }] → 단일 비인덱스 지오메트리 (position/normal/color)
  let total = 0;
  const nonIdx = parts.map(({ geo }) => { const g = geo.index ? geo.toNonIndexed() : geo; total += g.attributes.position.count; return g; });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (let p = 0; p < parts.length; p++) {
    const g = nonIdx[p], c = parts[p].color, n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < n; i++) {
      col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b;
    }
    o += n;
    if (g !== parts[p].geo) g.dispose();
    parts[p].geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// 트래픽 콘 (주황 + 흰띠 + 받침) — 드리프트 존 클리핑 포인트·경계 코너용
function makeConeGeometry() {
  const base = new THREE.BoxGeometry(0.44, 0.05, 0.44); base.translate(0, 0.025, 0);
  const body = new THREE.ConeGeometry(0.2, 0.64, 10, 1, false); body.translate(0, 0.05 + 0.32, 0);
  const band = new THREE.CylinderGeometry(0.085, 0.125, 0.14, 10, 1, true); band.translate(0, 0.42, 0);
  return mergeColoredParts([
    { geo: base, color: new THREE.Color(0xb84a10) },
    { geo: body, color: new THREE.Color(0xf26a1b) },
    { geo: band, color: new THREE.Color(0xf1efe9) },
  ]);
}

// ---------------------------------------------------------------------------
// 8.3 빌더 본체
// ---------------------------------------------------------------------------
/**
 * @param {{scene?: THREE.Scene, shadows?: boolean, seed?: number}} opts
 */
export function buildInjeCircuit(opts = {}) {
  const { scene = null, shadows = true, seed = 20261231 } = opts;
  const rng = makeRng(seed);
  const group = new THREE.Group();
  group.name = 'InjeMountainCircuit';
  const parts = {};
  const ownedTextures = new Set();
  const T = (t) => { ownedTextures.add(t); return t; };
  const boxCache = new Map();
  const cylCache = new Map();
  const sphereGeo = new THREE.SphereGeometry(1, 10, 8);
  const circleGeo = new THREE.CircleGeometry(0.235, 20);

  function box(w, h, d, mat, x, y, z, parent, o = {}) {
    const key = `${w}|${h}|${d}`;
    let g = boxCache.get(key);
    if (!g) { g = new THREE.BoxGeometry(w, h, d); boxCache.set(key, g); }
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    m.castShadow = !!shadows && o.cast !== false;
    m.receiveShadow = !!shadows && o.receive !== false;
    parent.add(m);
    return m;
  }
  function cyl(rt, rb, h, seg, mat, x, y, z, parent) {
    const key = `${rt}|${rb}|${h}|${seg}`;
    let g = cylCache.get(key);
    if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); cylCache.set(key, g); }
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = !!shadows;
    parent.add(m);
    return m;
  }

  // ── 텍스처 ────────────────────────────────────────────────────────────
  const asphaltTex = createAsphaltTextures(rng);
  T(asphaltTex.map); T(asphaltTex.roughnessMap); T(asphaltTex.normalMap);
  const gravelTex = T(createGravelTexture(rng));
  const groundTex = T(createGroundTexture(rng));
  const concreteTex = T(createConcreteTexture(rng));
  const skidTex = T(createSkidTexture(rng));
  const checkerTex = T(createCheckerTexture());
  const clipRingTex = T(createClipRingTexture());
  const bannerMainTex = T(drawTextBanner(1024, 128, '#0f131a', '#c8a96a', [
    { text: 'INJE MOUNTAIN CIRCUIT', size: 62, weight: 800, color: '#f1efe9', letterSpacing: 10 },
  ]));
  const bannerStartTex = T(drawTextBanner(1024, 128, '#0d1015', '#d2202a', [
    { text: 'START  ·  FINISH', size: 66, weight: 800, color: '#f1efe9', letterSpacing: 12 },
  ]));
  const bannerInjeTex = T(drawTextBanner(512, 128, '#0e1218', '#c8a96a', [
    { text: 'INJE', size: 86, weight: 900, color: '#f1efe9', letterSpacing: 16 },
  ]));
  const bannerPitTex = T(drawTextBanner(512, 128, '#0e1218', '#c8a96a', [
    { text: 'PIT LANE', size: 64, weight: 800, color: '#f1efe9', letterSpacing: 8 },
  ]));

  // ── 머티리얼 ──────────────────────────────────────────────────────────
  asphaltTex.map.repeat.set(1, 1);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map, roughnessMap: asphaltTex.roughnessMap, normalMap: asphaltTex.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42), roughness: 0.95, metalness: 0.02, color: 0xffffff,
  });
  const pitAsphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map, roughnessMap: asphaltTex.roughnessMap, roughness: 0.92, metalness: 0.02, color: 0xcfd3d8,
  });
  const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1.0, metalness: 0.0 });
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, vertexColors: true, roughness: 0.97, metalness: 0.0 });
  const kerbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.0 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.65, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xd9b23c, roughness: 0.65, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc2c9d1, metalness: 0.35, roughness: 0.46, side: THREE.DoubleSide });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x565c64, metalness: 0.3, roughness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.0 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4a5261, metalness: 0.3, roughness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b7786, metalness: 0.18, roughness: 0.62, emissive: 0x0c1118, emissiveIntensity: 0.9 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, color: 0xffffff, roughness: 0.86, metalness: 0.0 });
  const concreteDarkMat = new THREE.MeshStandardMaterial({ color: 0x7f848b, roughness: 0.9 });
  const pitWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e3e1, roughness: 0.8 });
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0xb6272d, roughness: 0.6 });
  const seatSlateMat = new THREE.MeshStandardMaterial({ color: 0x27313f, roughness: 0.75 });
  const seatRedMat = new THREE.MeshStandardMaterial({ color: 0xa3262b, roughness: 0.72 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.55, metalness: 0.2 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.45, metalness: 0.3, emissive: 0x0a1622, emissiveIntensity: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x12303b, roughness: 0.15, metalness: 0.6, emissive: 0x0c2a36, emissiveIntensity: 0.4 });
  const lampWarmMat = new THREE.MeshStandardMaterial({ color: 0x2a2418, emissive: 0xffe3a8, emissiveIntensity: 1.15, roughness: 0.5 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf26a1b, roughness: 0.55, emissive: 0x69290a, emissiveIntensity: 0.35 });
  const lampWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1efe9, emissive: 0xfff2d0, emissiveIntensity: 0.9, roughness: 0.4 });
  const bannerMat = (t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
  const decalMat = (t, transparent = true) => new THREE.MeshStandardMaterial({
    map: t, transparent, roughness: 0.7, metalness: 0.0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });

  // ══ 1) 아스팔트 노면 ═══════════════════════════════════════════════════
  {
    const geo = buildRibbonGeometry({ sStart: 0, sEnd: CL.L, step: 2, latA: -HALF_W, latB: HALF_W, yOff: 0, uA: 0, uB: 2, vScale: 14 });
    const m = new THREE.Mesh(geo, asphaltMat);
    m.name = 'inje_asphalt'; m.receiveShadow = !!shadows;
    group.add(m); parts.asphalt = m;
  }
  // 피트레인 노면 (메인 스트레이트 안쪽)
  {
    const geo = buildRibbonGeometry({
      sStart: PIT_LANE.sStart, sEnd: CL.L + PIT_LANE.sEnd, step: 3,
      latA: PIT_LANE.latInner, latB: PIT_LANE.latOuter, yOff: 0.02, vScale: 10,
    });
    const m = new THREE.Mesh(geo, pitAsphaltMat);
    m.name = 'inje_pit_lane'; m.receiveShadow = !!shadows;
    group.add(m); parts.pitLane = m;
  }
  // 흰색 에지 라인 + 피트레인 경계선
  {
    const g1 = buildRibbonGeometry({ sStart: 0, sEnd: CL.L, step: 2.5, latA: HALF_W - 0.36, latB: HALF_W - 0.13, yOff: 0.014, vScale: 12 });
    const g2 = buildRibbonGeometry({ sStart: 0, sEnd: CL.L, step: 2.5, latA: -HALF_W + 0.13, latB: -HALF_W + 0.36, yOff: 0.014, vScale: 12 });
    const m1 = new THREE.Mesh(g1, lineMat), m2 = new THREE.Mesh(g2, lineMat);
    m1.name = 'inje_edge_line_r'; m2.name = 'inje_edge_line_l';
    group.add(m1, m2); parts.edgeLines = [m1, m2];
    // 피트 경계선
    const g3 = buildRibbonGeometry({ sStart: PIT_LANE.sStart, sEnd: CL.L + PIT_LANE.sEnd, step: 4, latA: PIT_LANE.latOuter - 0.35, latB: PIT_LANE.latOuter - 0.15, yOff: 0.03, vScale: 10 });
    const g4 = buildRibbonGeometry({ sStart: PIT_LANE.sStart, sEnd: CL.L + PIT_LANE.sEnd, step: 4, latA: PIT_LANE.latInner + 0.15, latB: PIT_LANE.latInner + 0.35, yOff: 0.03, vScale: 10 });
    const m3 = new THREE.Mesh(g3, yellowLineMat), m4 = new THREE.Mesh(g4, lineMat);
    group.add(m3, m4);
  }

  // ══ 2) 적백 3D 연석 ════════════════════════════════════════════════════
  {
    const geo = buildKerbGeometry(KERB_RANGES);
    const m = new THREE.Mesh(geo, kerbMat);
    m.name = 'inje_kerbs'; m.castShadow = !!shadows; m.receiveShadow = !!shadows;
    group.add(m); parts.kerbs = m;
  }

  // ══ 3) 그레이블 런오프 ═════════════════════════════════════════════════
  {
    const geos = [];
    for (const z of GRAVEL_ZONES) {
      const side = z.side;
      const latEdge = side * (HALF_W + 0.45);
      const latOuter = side * (HALF_W + 0.45 + z.width);
      const latA = Math.min(latEdge, latOuter), latB = Math.max(latEdge, latOuter);
      geos.push(buildRibbonGeometry({ sStart: z.sStart, sEnd: z.sEnd, step: 3, latA, latB, yOff: -0.03, vScale: 7 }));
    }
    // 병합 (비인덱스)
    let total = 0;
    const partsG = geos.map((g) => { const ng = g.toNonIndexed(); total += ng.attributes.position.count; return ng; });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0;
    for (const g of partsG) {
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
      o += g.attributes.position.count; g.dispose();
    }
    geos.forEach((g) => g.dispose());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, gravelMat);
    m.name = 'inje_gravel'; m.receiveShadow = !!shadows;
    group.add(m); parts.gravel = m;
  }

  // ══ 4) 가드레일 + 포스트 ═══════════════════════════════════════════════
  {
    const railRunsRight = [{ sStart: 0, sEnd: CL.L }];
    const railRunsLeft = [{ sStart: PIT_LANE.sEnd, sEnd: PIT_LANE.sStart }];   // 피트 구간 제외
    const gR = buildRailGeometry(railRunsRight, 1);
    const gL = buildRailGeometry(railRunsLeft, -1);
    const mR = new THREE.Mesh(gR, railMat), mL = new THREE.Mesh(gL, railMat);
    mR.name = 'inje_guardrail_r'; mL.name = 'inje_guardrail_l';
    group.add(mR, mL); parts.guardrail = [mR, mL];

    // 포스트 InstancedMesh
    const postGeo = new THREE.BoxGeometry(0.12, 0.95, 0.16);
    const postMats = [];
    const dummy = new THREE.Object3D();
    for (const [runs, side] of [[railRunsRight, 1], [railRunsLeft, -1]]) {
      for (const run of runs) {
        for (let s = run.sStart + 2; s < run.sEnd; s += 5) {
          const p = sampleTrackRaw(s);
          const lat = side * railOffsetAt(s, side);
          const x = p.x + p.rx * lat, z = p.z + p.rz * lat;
          dummy.position.set(x, latSurfaceY(p, lat) + 0.42, z);
          dummy.rotation.set(0, Math.atan2(-p.tz, p.tx), 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          postMats.push(dummy.matrix.clone());
        }
      }
    }
    const posts = new THREE.InstancedMesh(postGeo, postMat, postMats.length);
    posts.name = 'inje_rail_posts';
    postMats.forEach((m, i) => posts.setMatrixAt(i, m));
    posts.castShadow = !!shadows; posts.receiveShadow = false;
    posts.instanceMatrix.needsUpdate = true;
    group.add(posts); parts.railPosts = posts;
  }

  // ══ 5) 타이어 배리어 (드리프트 존 외곽) ════════════════════════════════
  {
    const tireGeo = new THREE.TorusGeometry(0.42, 0.17, 6, 10);
    tireGeo.rotateX(Math.PI / 2);
    const dummy = new THREE.Object3D();
    const mats = [];
    const cols = [];
    const cWhite = new THREE.Color(0xe9e7e0), cRed = new THREE.Color(0xc3262c);
    for (const z of DRIFT_ZONES) {
      const outer = -z.turnSign;
      const s0 = Math.max(z.sStart, z.sClip - 36);
      const s1 = Math.min(z.sEnd - 4, z.sClip + 105);
      let stackIdx = 0;
      for (let s = s0; s < s1; s += 2.35) {
        const p = sampleTrackRaw(s);
        const lat = outer * (railOffsetAt(s, outer) - 1.15);
        const x = p.x + p.rx * lat + (rng() - 0.5) * 0.12;
        const zz = p.z + p.rz * lat + (rng() - 0.5) * 0.12;
        const gy = latSurfaceY(p, lat) + 0.02;
        const col = (Math.floor(stackIdx / 3) % 2 === 0) ? cRed : cWhite;
        for (let h = 0; h < 3; h++) {
          dummy.position.set(x, gy + 0.17 + h * 0.33, zz);
          dummy.rotation.set(0, rng() * Math.PI, 0);
          const sc = 0.96 + rng() * 0.1;
          dummy.scale.set(sc, 1, sc);
          dummy.updateMatrix();
          mats.push(dummy.matrix.clone());
          cols.push(col);
        }
        stackIdx++;
      }
    }
    const inst = new THREE.InstancedMesh(tireGeo, tireMat, mats.length);
    inst.name = 'inje_tire_walls';
    mats.forEach((m, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, cols[i]); });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = !!shadows; inst.receiveShadow = !!shadows;
    group.add(inst); parts.tireWalls = inst;
  }

  // ══ 6) 스타트 라인 프레임 (갠트리·그랜드스탠드·피트 빌딩 공용 로컬 좌표) ══
  const p0 = sampleTrackRaw(0);
  const startFrame = new THREE.Group();
  startFrame.name = 'inje_start_frame';
  startFrame.position.set(p0.x, p0.y, p0.z);
  startFrame.rotation.y = Math.atan2(-p0.tz, p0.tx);   // local +X = 주행 방향, local +Z = 오른쪽(+lat)
  group.add(startFrame);

  // ── 6a) 메인 그랜드스탠드 (오른쪽 +lat) ──
  {
    const g = new THREE.Group(); g.name = 'grandstand';
    const len = 176, xc = 3;
    box(len, 1.25, 0.7, concreteMat, xc, 0.62, 12.15, g);                 // 전면 벽
    box(len, 0.5, 15.5, concreteDarkMat, xc, 0.12, 19.85, g);             // 기초 슬래브
    for (let r = 0; r < 8; r++) {
      const z = 13.8 + r * 1.85;
      const yb = 0.62 + r * 0.60;
      box(len, 0.6, 1.85, concreteMat, xc, yb - 0.3, z, g);               // 단상
      const seatMat = (r === 2 || r === 5) ? seatRedMat : seatSlateMat;
      box(len - 8, 0.14, 0.85, seatMat, xc, yb + 0.08, z + 0.28, g);      // 좌석열
    }
    box(len, 8.4, 0.7, concreteMat, xc, 4.2, 28.7, g);                    // 후면 벽
    box(len + 8, 0.42, 18.6, roofMat, xc, 9.72, 19.7, g);               // 캐노피 지붕
    box(len + 8, 0.5, 0.5, steelMat, xc, 9.42, 10.55, g);               // 지붕 전면 빔
    for (let i = 0; i < 7; i++) {                                           // 지붕 하부 트러스
      const x = xc - len / 2 + 12 + i * 26;
      box(0.28, 0.34, 17.6, steelMat, x, 9.34, 19.6, g, { cast: false });
    }
    for (let i = 0; i < 8; i++) {
      const x = xc - len / 2 + 8 + i * ((len - 16) / 7);
      cyl(0.24, 0.28, 9.45, 8, steelMat, x, 4.72, 11.5, g);              // 기둥
    }
    // 지붕 하부 조명 스트립
    for (let i = 0; i < 7; i++) {
      const x = xc - len / 2 + 16 + i * 24.5;
      box(12, 0.12, 0.7, lampWarmMat, x, 9.46, 14.5, g, { cast: false });
    }
    // 전면 페시아 배너 (트랙 쪽 = -z 방향)
    const fascia = new THREE.Mesh(new THREE.PlaneGeometry(128, 2.0), bannerMat(bannerMainTex));
    fascia.position.set(xc, 8.72, 10.32);
    fascia.rotation.y = Math.PI;
    g.add(fascia);
    // 좌석 구역 표시 사인 (상단)
    box(len, 0.35, 0.5, redTrimMat, xc, 10.05, 10.6, g);
    startFrame.add(g); parts.grandstand = g;
  }

  // ── 6b) 피트 월 + 피트 빌딩 + 타워 ──
  {
    const g = new THREE.Group(); g.name = 'pitComplex';
    // 피트 월 (트랙 가장자리와 피트레인 사이)
    const wallS0 = PIT_LANE.wallSStart, wallS1 = PIT_LANE.wallSEnd;
    const wallX0 = wallS0 - CL.L, wallX1 = wallS1;      // 로컬 x (s=-130 → -130, s=208 → 208)
    const wLen = wallX1 - wallX0, wXc = (wallX0 + wallX1) / 2;
    box(wLen, 1.05, 0.34, pitWallMat, wXc, 0.52, PIT_LANE.wallLat, g);
    box(wLen, 0.12, 0.42, redTrimMat, wXc, 1.10, PIT_LANE.wallLat, g);
    // 피트 빌딩 본체 (전면 z = -15.0)
    const bx0 = -152, bx1 = 184;
    const bLen = bx1 - bx0, bXc = (bx0 + bx1) / 2;
    box(bLen, 5.5, 10.6, concreteMat, bXc, 2.75, -20.3, g);
    box(bLen + 6, 0.42, 9.2, roofMat, bXc, 5.75, -10.7, g);           // 캐노피
    // 차고 도어 16칸 + 도어 상단 램프
    const bays = 16, bayW = bLen / bays;
    for (let i = 0; i < bays; i++) {
      const x = bx0 + bayW * (i + 0.5);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 5.2, 3.5), doorMat);
      door.position.set(x, 1.88, -14.97);
      g.add(door);
      box(bayW - 6.5, 0.16, 0.14, lampWarmMat, x, 3.86, -14.9, g, { cast: false });
    }
    // 타이밍 타워 (피트 빌딩 동쪽 끝)
    box(23, 14.5, 9.6, concreteMat, 170, 7.25, -21.4, g);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(20.5, 2.6), glassMat);
    glass.position.set(170, 10.6, -16.58);
    g.add(glass);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.4), bannerMat(bannerInjeTex));
    sign.position.set(170, 13.3, -16.56);
    g.add(sign);
    // 피트 레인 배너 (캐노피 앞)
    const pitBan = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.9), bannerMat(bannerPitTex));
    pitBan.position.set(-120, 6.35, -10.7);
    g.add(pitBan);
    startFrame.add(g); parts.pitComplex = g;
  }

  // ── 6c) 스타트/피니시 갠트리 + 그린/레드 스타팅 라이트 ──
  const redLightMats = [];
  const greenLightMats = [];
  const lightState = { mode: 'off', redLit: 0, greenOn: false };
  {
    const g = new THREE.Group(); g.name = 'startGantry';
    for (const zc of [-8.7, 8.7]) {
      box(0.62, 8.2, 0.62, steelMat, 0, 4.1, zc, g);
      box(1.4, 0.6, 1.4, concreteMat, 0, 0.3, zc, g);
    }
    box(0.42, 0.24, 18.2, steelMat, 0, 8.12, 0, g);
    box(0.42, 0.24, 18.2, steelMat, 0, 7.34, 0, g);
    for (let i = 0; i < 10; i++) {
      const z = -8.1 + i * 1.8;
      box(0.16, 0.72, 0.16, steelMat, 0, 7.73, z, g);
    }
    // START · FINISH 배너 (진입 방향 = -x 를 향함)
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(15.8, 1.1), bannerMat(bannerStartTex));
    ban.position.set(-0.52, 8.78, 0);
    ban.rotation.y = -Math.PI / 2;
    g.add(ban);
    // 라이트 포드 5쌍 (레드 상단·그린 하단)
    const pods = [-5.3, -2.65, 0, 2.65, 5.3];
    for (const z of pods) {
      box(0.56, 1.95, 0.64, housingMat, -0.08, 6.86, z, g, { cast: false });
      const rMat = new THREE.MeshStandardMaterial({ color: 0x2b0909, emissive: 0xff2020, emissiveIntensity: 0.02, roughness: 0.35, metalness: 0.1 });
      const rMesh = new THREE.Mesh(circleGeo, rMat);
      rMesh.position.set(-0.37, 7.3, z); rMesh.rotation.y = -Math.PI / 2;
      g.add(rMesh); redLightMats.push(rMat);
      const gMat = new THREE.MeshStandardMaterial({ color: 0x07200c, emissive: 0x22ff58, emissiveIntensity: 0.02, roughness: 0.35, metalness: 0.1 });
      const gMesh = new THREE.Mesh(circleGeo, gMat);
      gMesh.position.set(-0.37, 6.44, z); gMesh.rotation.y = -Math.PI / 2;
      g.add(gMesh); greenLightMats.push(gMat);
    }
    startFrame.add(g); parts.gantry = g;
  }

  /** 스타팅 라이트 제어: 'off' | 'red' | 'countdown' (redCount개) | 'green' */
  function setStartLights(mode = 'off', o = {}) {
    const redCount = typeof o === 'number' ? o : (o.redCount ?? 5);
    for (let i = 0; i < redLightMats.length; i++) {
      const on = mode === 'red' || (mode === 'countdown' && i < redCount);
      redLightMats[i].emissiveIntensity = on ? 3.4 : 0.02;
      redLightMats[i].color.setHex(on ? 0xff3a2e : 0x2b0909);
    }
    const gOn = mode === 'green';
    for (const gm of greenLightMats) {
      gm.emissiveIntensity = gOn ? 3.6 : 0.02;
      gm.color.setHex(gOn ? 0x30ff66 : 0x07200c);
    }
    lightState.mode = mode;
    lightState.redLit = mode === 'red' ? 5 : mode === 'countdown' ? clamp(Math.round(redCount), 0, 5) : 0;
    lightState.greenOn = gOn;
    return { ...lightState };
  }
  setStartLights('off');

  // 스타트 라인 체커 데칼 (도로 위 평면)
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 11.7), decalMat(checkerTex, false));
    m.position.set(0.3, 0.04, 0);
    m.rotation.x = -Math.PI / 2;
    startFrame.add(m);
  }

  // ══ 7) 드리프트 존 6곳 마커 (게이트·배너·클리핑 포인트 링·콘·러버 마크) ══
  const driftGroup = new THREE.Group();
  driftGroup.name = 'inje_drift_zones';
  group.add(driftGroup);
  parts.driftZones = driftGroup;
  {
    const coneGeo = makeConeGeometry();
    const coneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.095, 4.7, 8);
    poleGeo.translate(0, 2.35, 0);
    const lampGeo = new THREE.SphereGeometry(0.15, 8, 6);
    const ringGeo = new THREE.PlaneGeometry(4.9, 4.9);
    const stripGeo = new THREE.PlaneGeometry(1.25, 11.3);
    const stripMat = new THREE.MeshStandardMaterial({ color: 0xf26a1b, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const coneMats = [];
    const dummy = new THREE.Object3D();
    for (const z of DRIFT_ZONES) {
      const zg = new THREE.Group(); zg.name = `drift_zone_${z.index}`;
      // 게이트(배너 + 기둥)
      const p = sampleTrackRaw(z.sStart);
      const frame = new THREE.Group();
      frame.position.set(p.x, p.y, p.z);
      frame.rotation.y = Math.atan2(-p.tz, p.tx);
      for (const sd of [-1, 1]) {
        const lat = sd * (HALF_W + 1.45);
        const pole = new THREE.Mesh(poleGeo, orangeMat);
        pole.position.set(0, latSurfaceY(p, lat) - p.y, lat);
        pole.castShadow = !!shadows;
        frame.add(pole);
        const lamp = new THREE.Mesh(lampGeo, lampWhiteMat);
        lamp.position.set(0, 3.86 + (latSurfaceY(p, lat) - p.y), lat);
        frame.add(lamp);
      }
      const zBanTex = T(createZoneBannerTexture(z));
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 1.55), bannerMat(zBanTex));
      ban.position.set(-0.08, 3.15, 0);
      ban.rotation.y = -Math.PI / 2;
      frame.add(ban);
      // 출발선 페인트 스트립 + 존 텍스트 데칼
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(1.9, 0.03, 0);
      strip.rotation.x = -Math.PI / 2;
      frame.add(strip);
      const zDecalTex = T(createZoneStartDecalTexture(z));
      const txt = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.7), decalMat(zDecalTex, true));
      txt.position.set(7.2, 0.045, 0);
      txt.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
      frame.add(txt);
      zg.add(frame);

      // 클리핑 포인트 링 + 콘
      const pc = sampleTrackRaw(z.sClip);
      const cpx = z.clipPoint.x, cpy = z.clipPoint.y, cpz = z.clipPoint.z;
      const ring = new THREE.Mesh(ringGeo, decalMat(clipRingTex, true));
      ring.position.set(cpx, cpy + 0.03, cpz);
      ring.rotation.x = -Math.PI / 2;
      zg.add(ring);
      const clipCone = new THREE.Mesh(coneGeo, coneMat);
      clipCone.position.set(cpx, cpy, cpz);
      clipCone.scale.set(1.5, 1.5, 1.5);
      clipCone.castShadow = !!shadows;
      zg.add(clipCone);

      // 외곽 경계 콘 (인스턴스용 수집)
      const outer = -z.turnSign;
      for (let s = z.sStart + 12; s <= z.sEnd - 6; s += 17) {
        const ps = sampleTrackRaw(s);
        const kerb = outer > 0 ? kerbSideRight[ps.index] === 1 : kerbSideLeft[ps.index] === 1;
        const lat = outer * (HALF_W + (kerb ? KERB_W : 0.35) + 1.25);
        dummy.position.set(ps.x + ps.rx * lat, latSurfaceY(ps, lat), ps.z + ps.rz * lat);
        dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneMats.push(dummy.matrix.clone());
      }

      // 러버(스키드) 마크 리본
      {
        const W = 3.4;
        const s0 = z.sStart + 5, s1 = z.sEnd - 5, step = 3.0;
        const n = Math.max(2, Math.round((s1 - s0) / step));
        const pos = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2);
        const idx = new Uint32Array(n * 6);
        for (let r = 0; r <= n; r++) {
          const s = s0 + (s1 - s0) * (r / n);
          const ps = sampleTrackRaw(s);
          let c0;
          if (s <= z.sClip) {
            const t = (s - s0) / Math.max(1, z.sClip - s0);
            c0 = (-z.turnSign * 1.0) + (z.apexLat * 0.86 - (-z.turnSign * 1.0)) * t;
          } else {
            const t = (s - z.sClip) / Math.max(1, s1 - z.sClip);
            c0 = (z.apexLat * 0.86) + ((-z.turnSign * 1.25) - (z.apexLat * 0.86)) * t;
          }
          const la = clamp(c0 - W / 2, -HALF_W + 0.55, HALF_W - 0.55);
          const lb = clamp(c0 + W / 2, -HALF_W + 0.55, HALF_W - 0.55);
          for (let c = 0; c < 2; c++) {
            const lat = c === 0 ? la : lb;
            const vi = (r * 2 + c) * 3;
            pos[vi] = ps.x + ps.rx * lat; pos[vi + 1] = ps.y + lat * ps.bank + 0.028; pos[vi + 2] = ps.z + ps.rz * lat;
            const ui = (r * 2 + c) * 2;
            uv[ui] = c === 0 ? 0 : 1; uv[ui + 1] = s / 14;
          }
          if (r < n) {
            const a = r * 2, b = r * 2 + 1, c2 = (r + 1) * 2, d = (r + 1) * 2 + 1;
            const o = r * 6;
            idx[o] = a; idx[o + 1] = b; idx[o + 2] = c2; idx[o + 3] = b; idx[o + 4] = d; idx[o + 5] = c2;
          }
        }
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        sg.setIndex(new THREE.BufferAttribute(idx, 1));
        sg.computeVertexNormals();
        const sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({
          map: skidTex, transparent: true, opacity: 0.72, depthWrite: false, color: 0xffffff,
          polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
        }));
        zg.add(sm);
      }
      driftGroup.add(zg);
    }
    // 외곽 경계 콘 InstancedMesh
    const cones = new THREE.InstancedMesh(coneGeo, coneMat, coneMats.length);
    cones.name = 'inje_drift_cones';
    coneMats.forEach((m, i) => cones.setMatrixAt(i, m));
    cones.instanceMatrix.needsUpdate = true;
    cones.castShadow = !!shadows;
    driftGroup.add(cones);
  }

  // ══ 8) 산악 지형 (근경~원경 산맥 실루엣까지 하나의 지형 메시) ═══════════
  {
    const margin = 640, step = 22;
    const x0 = CL.bbox.minX - margin, z0 = CL.bbox.minZ - margin;
    const nx = Math.ceil((CL.bbox.maxX + margin - x0) / step) + 1;
    const nz = Math.ceil((CL.bbox.maxZ + margin - z0) / step) + 1;
    const count = nx * nz;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const heights = new Float32Array(count);
    const dists = new Float32Array(count);
    const nearestCache = new Array(count);
    const nq = {};
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const i = ix + iz * nx;
        const x = x0 + ix * step, z = z0 + iz * step;
        const n = nearestTrackPoint(x, z, nq);
        nearestCache[i] = { s: n.s, lat: n.lat, dist: n.dist, centerY: n.centerY, index: n.index };
        dists[i] = n.dist;
        heights[i] = getTerrainHeightAt(x, z);
        pos[i * 3] = x; pos[i * 3 + 2] = z;
        uv[i * 2] = x / 46; uv[i * 2 + 1] = z / 46;
      }
    }
    // 도로에서 먼 지점(메디알 축의 높이 단절) 부드럽게: 2회 블러
    for (let it = 0; it < 2; it++) {
      const next = heights.slice();
      for (let iz = 1; iz < nz - 1; iz++) {
        for (let ix = 1; ix < nx - 1; ix++) {
          const i = ix + iz * nx;
          if (dists[i] < 42) continue;
          next[i] = (heights[i] * 4 + heights[i - 1] + heights[i + 1] + heights[i - nx] + heights[i + nx]) / 8;
        }
      }
      heights.set(next);
    }
    for (let i = 0; i < count; i++) pos[i * 3 + 1] = heights[i];

    // 기울기 기반 색: 초지 → 바위 → 높은 봉우리 적설, 도로 옆 흙
    const cMeadow = new THREE.Color(0x3c4b37), cMeadow2 = new THREE.Color(0x5f6c50);
    const cRock = new THREE.Color(0x666b73), cSnow = new THREE.Color(0xe4ebf3), cDirt = new THREE.Color(0x6c6557);
    const cc = new THREE.Color();
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const i = ix + iz * nx;
        const x = x0 + ix * step, z = z0 + iz * step;
        const hl = ix > 0 ? heights[i - 1] : heights[i];
        const hr = ix < nx - 1 ? heights[i + 1] : heights[i];
        const hu = iz > 0 ? heights[i - nx] : heights[i];
        const hd = iz < nz - 1 ? heights[i + nx] : heights[i];
        const slope = Math.hypot((hr - hl) / (2 * step), (hd - hu) / (2 * step));
        const n = nearestCache[i];
        const rel = heights[i] - (n ? n.centerY : 0);
        const nzN = vnoise(x * 0.028 + 4.1, z * 0.028 + 9.3);
        cc.copy(cMeadow).lerp(cMeadow2, nzN);
        if (slope > 0.52) cc.lerp(cRock, clamp((slope - 0.52) / 0.55, 0, 1) * 0.88);
        const snow = clamp(
          smoothstep(96, 208, rel + (nzN - 0.5) * 72) +
          smoothstep(0.62, 0.95, slope) * 0.42 * smoothstep(55, 120, rel) +
          smoothstep(0.8, 0.98, nzN) * 0.22 * smoothstep(35, 100, rel), 0, 1);
        cc.lerp(cSnow, snow * 0.94);
        if (n && n.dist < HALF_W + 9) cc.lerp(cDirt, smoothstep(HALF_W + 9, HALF_W + 3.5, n.dist) * 0.85);
        col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let o = 0;
    for (let iz = 0; iz < nz - 1; iz++) {
      for (let ix = 0; ix < nx - 1; ix++) {
        const a = ix + iz * nx, b = a + 1, c = a + nx, d = c + 1;
        idx[o++] = a; idx[o++] = c; idx[o++] = b;
        idx[o++] = b; idx[o++] = c; idx[o++] = d;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, groundMat);
    m.name = 'inje_terrain'; m.receiveShadow = !!shadows;
    group.add(m); parts.terrain = m;
    parts._terrainGrid = { nx, nz, step };
  }

  // ══ 9) 소나무 숲 (InstancedMesh 3종: 줄기·잎·적설 캡) ════════════════════
  {
    const treeRng = makeRng(seed ^ 0x9e3779b9);
    const trees = [];
    const nq = {};
    const x0 = CL.bbox.minX - 430, x1 = CL.bbox.maxX + 430;
    const z0 = CL.bbox.minZ - 430, z1 = CL.bbox.maxZ + 430;
    const maxTrees = 1400;
    for (let i = 0; i < 8200 && trees.length < maxTrees; i++) {
      const x = x0 + treeRng() * (x1 - x0), z = z0 + treeRng() * (z1 - z0);
      const n = nearestTrackPoint(x, z, nq);
      const d = n.dist;
      if (d < 15) continue;
      if (inRangeWrap(n.s, CL.L - 238, 508) && n.lat > -42 && n.lat < 50) continue;   // 패독 제외
      const pAcc = d < 150 ? 0.9 : d < 320 ? 0.55 : 0.36;
      if (treeRng() > pAcc) continue;
      if (getSurfaceAt(x, z) !== INJE_SURFACES.GRASS) continue;
      const y = getTerrainHeightAt(x, z);
      const relElev = y - n.centerY;
      trees.push({
        x, y: y - 0.12, z,
        scale: 0.78 + treeRng() * 1.15,
        rot: treeRng() * Math.PI * 2,
        snow: treeRng() < (relElev > 35 ? 0.56 : 0.15),
        hue: treeRng(),
      });
    }
    // 줄기
    const trunkGeo = new THREE.CylinderGeometry(0.17, 0.3, 2.6, 5);
    trunkGeo.translate(0, 1.3, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.95 });
    // 잎 (원뿔 3단)
    const folGeos = [
      (() => { const g = new THREE.ConeGeometry(2.2, 4.4, 7); g.translate(0, 3.4, 0); return g; })(),
      (() => { const g = new THREE.ConeGeometry(1.62, 3.5, 7); g.translate(0, 5.55, 0); return g; })(),
      (() => { const g = new THREE.ConeGeometry(1.07, 2.8, 7); g.translate(0, 7.45, 0); return g; })(),
    ];
    const folGeo = mergeNonIndexed(folGeos);
    folGeos.forEach((g) => g.dispose());
    const folMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
    const snowGeo = new THREE.ConeGeometry(0.9, 1.9, 7);
    snowGeo.translate(0, 8.15, 0);
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe9eff6, roughness: 0.85 });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
    const folInst = new THREE.InstancedMesh(folGeo, folMat, trees.length);
    const snowList = trees.filter((t) => t.snow);
    const snowInst = new THREE.InstancedMesh(snowGeo, snowMat, Math.max(1, snowList.length));
    const dummy = new THREE.Object3D();
    const cGreen = new THREE.Color();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      folInst.setMatrixAt(i, dummy.matrix);
      // 짙은 소나무 녹색 변주
      cGreen.setHSL(0.355 + t.hue * 0.035, 0.34, 0.115 + t.hue * 0.065);
      folInst.setColorAt(i, cGreen);
    });
    snowList.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      snowInst.setMatrixAt(i, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    folInst.instanceMatrix.needsUpdate = true;
    if (folInst.instanceColor) folInst.instanceColor.needsUpdate = true;
    snowInst.instanceMatrix.needsUpdate = true;
    snowInst.count = snowList.length;
    trunkInst.name = 'inje_pine_trunks'; folInst.name = 'inje_pine_foliage'; snowInst.name = 'inje_pine_snow';
    trunkInst.castShadow = !!shadows; folInst.castShadow = !!shadows; snowInst.castShadow = !!shadows;
    group.add(trunkInst, folInst, snowInst);
    parts.trees = { trunks: trunkInst, foliage: folInst, snow: snowInst, count: trees.length };
  }

  // ══ 10) 통계·정리 ═══════════════════════════════════════════════════════
  function getStats() {
    let meshes = 0, instanced = 0, triangles = 0;
    const geos = new Set(), mats = new Set(), texs = new Set();
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isInstancedMesh) instanced++; else meshes++;
      const g = o.geometry;
      if (g) {
        geos.add(g);
        const tri = (g.index ? g.index.count : g.attributes.position.count) / 3;
        triangles += tri * (o.isInstancedMesh ? o.count : 1);
      }
      const m = o.material;
      if (m) {
        (Array.isArray(m) ? m : [m]).forEach((mm) => {
          mats.add(mm);
          for (const k in mm) {
            const v = mm[k];
            if (v && v.isTexture) texs.add(v);
          }
        });
      }
    });
    return {
      meshes, instanced, drawables: meshes + instanced,
      triangles: Math.round(triangles),
      geometries: geos.size, materials: mats.size, textures: Math.max(texs.size, ownedTextures.size),
      treeCount: parts.trees ? parts.trees.count : 0,
      zoneCount: DRIFT_ZONES.length,
    };
  }

  let disposed = false;
  function dispose() {
    if (disposed) return false;
    disposed = true;
    const geos = new Set(), mats = new Set(), texs = new Set(ownedTextures);
    group.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      const m = o.material;
      if (m) {
        (Array.isArray(m) ? m : [m]).forEach((mm) => {
          mats.add(mm);
          for (const k in mm) {
            const v = mm[k];
            if (v && v.isTexture) texs.add(v);
          }
        });
      }
    });
    for (const c of boxCache.values()) geos.add(c);
    for (const c of cylCache.values()) geos.add(c);
    geos.add(sphereGeo); geos.add(circleGeo);
    geos.forEach((g) => { try { g.dispose(); } catch (e) { /* noop */ } });
    mats.forEach((m) => { try { m.dispose(); } catch (e) { /* noop */ } });
    texs.forEach((t) => { try { t.dispose(); } catch (e) { /* noop */ } });
    if (group.parent) group.parent.remove(group);
    group.clear();
    ownedTextures.clear();
    boxCache.clear(); cylCache.clear();
    lightState.mode = 'off'; lightState.redLit = 0; lightState.greenOn = false;
    return true;
  }

  const controller = {
    group,
    parts,
    info: getTrackInfo(),
    driftZones: getDriftZones(),
    setStartLights,
    getStartLights: () => ({ ...lightState }),
    getTerrainHeightAt,
    getStats,
    dispose,
    isDisposed: () => disposed,
  };

  if (scene) scene.add(group);
  parts._controller = controller;
  delete parts._controller;
  return controller;
}
