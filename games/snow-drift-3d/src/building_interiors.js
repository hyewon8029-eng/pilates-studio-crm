// SNOW DRIFT 3D V4.1 — job-building 3D interiors.
// 17 landmarks share 6 compact interior templates (showroom · garage · cafe · office · public · hub) with
// per-building accent colour, sign, props and a reception NPC. Built on demand when the player walks in
// (ENTER at the door) and disposed completely on exit — no permanent memory cost.
import * as THREE from 'three';

export const INTERIOR_ORIGIN = new THREE.Vector3(0, 420, 0);
export const BUILDING_TEMPLATES = {
  showroom: { name: '쇼룸 · 라운지', w: 12.5, d: 9.5, h: 3.7 },
  garage: { name: '개러지 · 피트', w: 12.5, d: 10.5, h: 4.3 },
  cafe: { name: '카페 · 클럽 라운지', w: 11.5, d: 9.0, h: 3.5 },
  office: { name: '오피스 · 스튜디오', w: 9.5, d: 7.5, h: 3.3 },
  public: { name: '공공 · 센터', w: 11.5, d: 9.5, h: 3.5 },
  hub: { name: '물류 · 허브', w: 13.0, d: 10.5, h: 4.3 },
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  sphere: new THREE.SphereGeometry(0.5, 14, 10),
  plane: new THREE.PlaneGeometry(1, 1),
  ring: new THREE.RingGeometry(0.55, 0.72, 28),
};
const MAT = new Map();
function mat(key, o) {
  if (!MAT.has(key)) { MAT.set(key, new THREE.MeshStandardMaterial(o)); }
  return MAT.get(key);
}
function glow(color, intensity = 1.6, key) {
  return mat(key || ('glow:' + color + ':' + intensity), { color: 0x1a1712, emissive: color, emissiveIntensity: intensity, roughness: 0.7 });
}
let viewTexCache = null;
function viewTex() {
  if (viewTexCache) return viewTexCache;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#0e1a2b'); g.addColorStop(0.55, '#243a55'); g.addColorStop(0.78, '#c47a45'); g.addColorStop(1, '#e9b278');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  x.fillStyle = 'rgba(8,12,18,0.85)'; for (let i = 0; i < 9; i++) x.fillRect(i * 30 + (i % 3) * 4, 70 - (i % 4) * 9, 20, 60);
  x.fillStyle = 'rgba(255,214,160,0.55)'; for (let i = 0; i < 22; i++) x.fillRect(6 + (i * 37) % 244, 78 + (i * 13) % 30, 3, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; viewTexCache = t; return t;
}
function signTex(slot) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const x = c.getContext('2d');
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, 1024, 192);
  const a = '#' + slot.accent.toString(16).padStart(6, '0');
  x.strokeStyle = 'rgba(255,255,255,0.14)'; x.lineWidth = 3; x.strokeRect(10, 10, 1004, 172);
  x.fillStyle = a; x.fillRect(10, 10, 80, 4); x.fillRect(934, 178, 80, 4);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#f4f7fb'; x.font = '600 74px "Noto Sans CJK KR", "Noto Sans KR", sans-serif'; x.fillText(slot.name, 512, 78);
  x.fillStyle = a; x.font = '600 26px "Inter", sans-serif'; x.fillText(slot.en, 512, 148);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function buildTemplate(slot, tpl, g, parts) {
  // parts: { add, boxM, w, d, h, hw, hd, t, accentM, accentGlow, woodM, stoneM, glassM, blackM, steelM, fabricM, ledM, ledCoolM, ceilM, wallM, wallDarkM, floorM, doorX, signM, viewM }
  const P = parts;
  const { add, addGeo, cars, w, d, h, hw, hd, t, accentM, accentGlow, woodM, stoneM, glassM, blackM, steelM, fabricM, ledM, ledCoolM, ceilM, wallM, wallDarkM, doorX } = P;

  // ---------------- common shell: floor, ceiling, walls, skirting
  add(P.floorM, 0, -0.05, 0, w + t * 2, 0.1, d + t * 2, 'floor');
  add(ceilM, 0, h + 0.05, 0, w + t * 2, 0.1, d + t * 2, 'ceil');
  add(wallM, -hw - t / 2, h / 2, 0, t, h, d + t * 2, 'wallL');
  add(wallM, hw + t / 2, h / 2, 0, t, h, d + t * 2, 'wallR');
  add(wallM, 0, h / 2, -hd - t / 2, w + t * 2, h, t, 'wallB');
  // front wall with door opening at doorX
  add(wallM, (doorX - 0.7 - hw) / 2, h / 2, hd + t / 2, Math.max(0.2, (doorX - 0.7) + hw), h, t, 'wallF1');
  add(wallM, (doorX + 0.7 + hw) / 2, h / 2, hd + t / 2, Math.max(0.2, hw - (doorX + 0.7)), h, t, 'wallF2');
  add(wallM, doorX, h - 0.25, hd + t / 2, 1.4, 0.5, t, 'wallF3');
  add(P.darkWoodM, 0, 0.05, hd - 0.02, w, 0.1, 0.04, 'skF');
  add(P.darkWoodM, -hw + 0.02, 0.05, 0, 0.04, 0.1, d, 'skL');
  add(P.darkWoodM, hw - 0.02, 0.05, 0, 0.04, 0.1, d, 'skR');
  // ceiling LED cove perimeter + linear slot
  const cy = h - 0.08, ins = 0.4;
  add(ledM, 0, cy, -hd + ins, w - ins * 2, 0.035, 0.05, 'coveB');
  add(ledM, 0, cy, hd - ins, w - ins * 2, 0.035, 0.05, 'coveF');
  add(ledM, -hw + ins, cy, 0, 0.05, 0.035, d - ins * 2, 'coveL');
  add(ledM, hw - ins, cy, 0, 0.05, 0.035, d - ins * 2, 'coveR');
  add(ledCoolM, 0, h - 0.05, 0, 0.05, 0.02, d * 0.42, 'slotLight');
  // door (front) + frame
  add(P.darkWoodM, doorX, 1.1, hd - 0.02, 1.2, 2.2, 0.08, 'door');
  add(accentM, doorX, 2.32, hd - 0.08, 1.4, 0.12, 0.06, 'doorHead');
  // interior sign on the back wall above the feature band
  add(P.signM, 0, h - 0.72, -hd + 0.06, Math.min(w * 0.55, 5.2), 0.98, 0.04, 'sign');
  add(blackM, 0, h - 0.72, -hd + 0.03, Math.min(w * 0.55, 5.2) + 0.1, 1.06, 0.03, 'signBack');
  // back-wall feature band in the accent material
  add(accentM, 0, h - 1.42, -hd + 0.05, w * 0.72, 0.05, 0.04, 'band');

  // ---------------- per template furnishings
  if (tpl === 'showroom') {
    // V4.1.1 dark-luxury showroom: slate floor, circular marble turntables with LED rings, two REAL GLB
    // display cars (supplied by main.js via P.cars), marble feature wall behind the hero car, LED track rails,
    // back-lit wall panels and brushed-steel rims (no emoji, no box-silhouette cars).
    const turntables = [{ x: 0.7, z: 0, r: 1.5, rot: -0.42 }, { x: 4.15, z: 0, r: 1.5, rot: 0.52 }];
    const marbleM = mat('b:marbleSlate', { color: 0x2b3038, roughness: 0.22, metalness: 0.35, envMapIntensity: 1.3 });
    const ringLed = glow(slot.accent, 1.8, 'b:ringLed:' + slot.accent);
    for (const tt of turntables) {
      addGeo(new THREE.CylinderGeometry(tt.r, tt.r * 1.01, 0.18, 44), marbleM, tt.x, 0.09, tt.z, 1, 1, 1, 'turntable');
      addGeo(new THREE.TorusGeometry(tt.r - 0.08, 0.022, 8, 56), ringLed, tt.x, 0.186, tt.z, 1, 1, 1, 'turntableLed').rotation.x = Math.PI / 2;
      addGeo(new THREE.TorusGeometry(tt.r, 0.045, 8, 56), steelM, tt.x, 0.09, tt.z, 1, 1, 1, 'turntableRim').rotation.x = Math.PI / 2;
    }
    if (P.cars && P.cars.length) {
      P.cars.slice(0, 2).forEach((c, i) => {
        const tt = turntables[i];
        c.obj.position.set(tt.x, 0.18, tt.z); c.obj.rotation.y = tt.rot; c.obj.name = 'displayCar_' + i;
        g.add(c.obj);
      });
    } else {
      // fallback silhouette when the template is built without GLB cars (unit tests)
      for (const tt of turntables) { add(blackM, tt.x, 0.62, tt.z, 1.8, 0.55, 4.0, 'carBody'); add(glassM, tt.x, 1.0, tt.z, 1.6, 0.34, 2.1, 'carGlass'); }
    }
    // runway LED inlay + marble feature wall with vertical LED slots behind the hero car
    for (const dz of [-2.15, 2.15]) add(ledCoolM, 2.4, 0.012, dz, w * 0.42, 0.02, 0.04, 'floorLine');
    add(accentGlow, 2.4, 0.012, 0, 0.04, 0.02, 4.25, 'floorLineX');
    add(mat('b:marbleWall', { color: 0x3a3f48, roughness: 0.3, metalness: 0.25, envMapIntensity: 1.2 }), 2.42, 1.78, -hd + 0.06, 5.4, 2.62, 0.05, 'featureWall');
    for (const dx of [-2.1, 0, 2.1]) add(ringLed, 2.42 + dx, 1.78, -hd + 0.1, 0.03, 2.3, 0.03, 'featureLed');
    // reception desk (left-front), screen, lounge sofa + glass table (left-back)
    add(blackM, -hw + 2.2, 0.52, hd - 2.2, 2.6, 1.04, 0.8, 'desk');
    add(stoneM, -hw + 2.2, 1.07, hd - 2.2, 2.7, 0.06, 0.9, 'deskTop');
    add(accentGlow, -hw + 2.2, 0.06, hd - 1.78, 2.5, 0.03, 0.03, 'deskLed');
    add(blackM, -hw + 2.2, 1.32, hd - 2.32, 0.7, 0.42, 0.04, 'monitor');
    add(mat('b:screenDim', { color: 0x10161f, emissive: 0x7fa0c0, emissiveIntensity: 0.5, roughness: 0.4 }), -hw + 2.2, 1.32, hd - 2.29, 0.62, 0.34, 0.02, 'monitorGlow');
    add(fabricM, -hw + 1.9, 0.28, -hd + 1.6, 2.8, 0.5, 0.95, 'sofa');
    add(fabricM, -hw + 1.9, 0.66, -hd + 1.22, 2.8, 0.62, 0.24, 'sofaBack');
    add(glassM, -hw + 1.9, 0.42, -hd + 2.65, 1.5, 0.03, 0.7, 'table');
    add(accentM, -hw + 1.9, 0.2, -hd + 2.65, 0.08, 0.4, 0.08, 'tableLeg');
    // back-lit dark-glass poster panels on the right wall
    for (const dz of [-2.4, -0.4, 1.6]) {
      add(blackM, hw - 0.08, 1.95, dz, 0.05, 1.35, 1.5, 'posterFrame');
      add(stoneM, hw - 0.11, 1.95, dz, 0.03, 1.15, 1.3, 'poster');
      add(ledCoolM, hw - 0.1, 1.3, dz, 0.03, 0.03, 1.3, 'posterLed');
    }
    // ceiling LED track rails above the turntables
    for (const tt of turntables) add(ledCoolM, tt.x, h - 0.13, tt.z, 0.08, 0.04, 4.4, 'trackLed');
  } else if (tpl === 'garage') {
    // two-bay service pit: lift posts, tyres, tool wall, workbench, tool chest
    for (const dz of [-2.6, 0.6]) {
      for (const dx of [-1.6, 1.6]) add(steelM, -0.4 + dx, 1.5, dz, 0.14, 2.6, 0.14, 'liftPost');
      add(steelM, -0.4, 2.82, dz, 3.4, 0.14, 0.3, 'liftArm');
      add(accentGlow, -0.4, 0.02, dz, 3.2, 0.03, 0.08, 'liftLed');
    }
    add(blackM, -hw + 0.2, 1.4, -1.0, 0.1, 1.5, 3.2, 'toolWall');
    for (let k = 0; k < 8; k++) add(steelM, -hw + 0.27, 1.05 + (k % 2) * 0.5, -2.34 + k * 0.38, 0.05, 0.38, 0.1, 'tool');
    add(stoneM, -hw + 1.0, 0.92, -hd + 1.0, 1.4, 0.1, 0.72, 'bench');
    add(blackM, -hw + 1.0, 0.44, -hd + 1.0, 1.3, 0.86, 0.62, 'benchBase');
    add(accentM, -hw + 1.0, 1.35, -hd + 1.0, 0.6, 0.76, 0.5, 'chest');
    for (let k = 0; k < 3; k++) add(blackM, -hw + 0.7 + k * 0.9, 0.55, -hd + 0.42, 0.66, 0.5, 0.9, 'tyre');
    add(blackM, 2.6, 0.52, hd - 2.0, 2.4, 1.04, 0.8, 'desk');
    add(stoneM, 2.6, 1.07, hd - 2.0, 2.5, 0.06, 0.9, 'deskTop');
    add(accentGlow, 2.6, 0.06, hd - 1.58, 2.3, 0.03, 0.03, 'deskLed');
    add(ledCoolM, 0, h - 0.1, 0, w * 0.66, 0.04, 0.1, 'bayLight');
  } else if (tpl === 'cafe') {
    // espresso bar + back-bar shelf + pendant lamps + lounge tables + booth
    add(woodM, -1.6, 0.52, -hd + 1.5, 5.2, 1.04, 0.8, 'bar');
    add(stoneM, -1.6, 1.07, -hd + 1.5, 5.3, 0.06, 0.9, 'barTop');
    add(accentGlow, -1.6, 0.06, -hd + 1.92, 5.0, 0.03, 0.03, 'barLed');
    add(blackM, -1.6, 1.45, -hd + 0.28, 4.8, 0.5, 0.4, 'shelf');
    add(ledM, -1.6, 1.72, -hd + 0.3, 4.6, 0.03, 0.05, 'shelfLed');
    for (let k = 0; k < 7; k++) add(steelM, -3.6 + k * 0.66, 1.88, -hd + 0.32, 0.16, 0.34, 0.22, 'bottle');
    add(steelM, -3.0, 1.32, -hd + 1.5, 0.55, 0.56, 0.46, 'espresso');
    add(blackM, -3.0, 1.62, -hd + 1.28, 0.42, 0.2, 0.12, 'espressoHead');
    add(steelM, -1.2, 1.3, -hd + 1.5, 0.5, 0.5, 0.42, 'grinder');
    for (const dx of [-2.2, -0.6]) {
      add(blackM, dx, h - 0.35, -hd + 1.5, 0.02, 0.7, 0.02, 'pendantCord');
      add(accentM, dx, h - 0.74, -hd + 1.5, 0.36, 0.12, 0.36, 'pendantShade');
      add(accentGlow, dx, h - 0.82, -hd + 1.5, 0.2, 0.05, 0.2, 'pendantBulb');
    }
    for (const [tx, tz] of [[2.4, 0.4], [3.6, -2.2], [-3.2, 1.8]]) {
      add(woodM, tx, 0.74, tz, 1.1, 0.06, 1.1, 'tableTop');
      add(blackM, tx, 0.37, tz, 0.08, 0.72, 0.08, 'tableLeg');
      add(blackM, tx, 0.03, tz, 0.5, 0.04, 0.5, 'tableBase');
      add(fabricM, tx - 0.8, 0.46, tz, 0.46, 0.5, 0.46, 'chair');
      add(fabricM, tx + 0.8, 0.46, tz, 0.46, 0.5, 0.46, 'chair');
    }
    add(fabricM, 3.0, 0.28, -hd + 1.9, 4.2, 0.5, 1.0, 'booth');
    add(fabricM, 3.0, 0.7, -hd + 1.45, 4.2, 0.7, 0.24, 'boothBack');
    add(accentM, 3.0, 1.0, -hd + 1.45, 3.6, 0.05, 0.2, 'boothTrim');
    // club screen wall when this is the DJ lounge
    if (slot.id === 'club') {
      add(blackM, hw - 0.12, 1.8, 0, 0.14, 1.7, 4.2, 'ledWall');
      add(P.tvM, hw - 0.2, 1.8, 0, 0.03, 1.5, 3.9, 'ledWallGlow');
      add(accentGlow, hw - 0.24, 0.06, 0, 0.04, 0.04, 4.0, 'ledWallBar');
      add(blackM, -hw + 1.4, 0.6, hd - 2.0, 2.2, 1.2, 0.9, 'djBooth');
      add(accentGlow, -hw + 1.4, 1.22, hd - 2.0, 2.3, 0.04, 0.06, 'djBoothLed');
    }
  } else if (tpl === 'office') {
    // meeting table + 4 chairs, glass partition, desk with monitors, shelving, studio backdrop if photo
    add(woodM, 0.4, 0.74, 0.2, 2.8, 0.06, 1.2, 'meetTable');
    for (const dx of [-0.9, 1.7]) for (const dz of [0.2]) add(blackM, dx, 0.37, dz, 0.1, 0.72, 0.7, 'tableLeg');
    for (const dx of [-0.6, 0.1, 0.8, 1.5]) for (const dz of [-0.65, 1.05]) { add(fabricM, dx, 0.48, dz, 0.46, 0.5, 0.46, 'chair'); add(fabricM, dx, 0.75, dz + (dz > 0 ? 0.2 : -0.2), 0.46, 0.5, 0.08, 'chairBack'); }
    add(glassM, -2.0, 1.6, -hd + 2.2, 0.06, 2.6, 2.8, 'glassPartition');
    add(blackM, -2.0, 2.94, -hd + 2.2, 0.08, 0.08, 2.9, 'glassFrame');
    add(blackM, -hw + 1.8, 0.52, hd - 2.1, 2.4, 1.04, 0.8, 'desk');
    add(stoneM, -hw + 1.8, 1.07, hd - 2.1, 2.5, 0.06, 0.9, 'deskTop');
    add(blackM, -hw + 1.4, 1.36, hd - 2.2, 0.86, 0.5, 0.04, 'monitor');
    add(ledCoolM, -hw + 1.4, 1.36, hd - 2.17, 0.78, 0.42, 0.02, 'monitorGlow');
    add(blackM, -hw + 2.3, 1.32, hd - 2.2, 0.6, 0.4, 0.04, 'monitor2');
    add(ledCoolM, -hw + 2.3, 1.32, hd - 2.17, 0.52, 0.32, 0.02, 'monitorGlow2');
    add(woodM, hw - 0.5, 1.4, -1.0, 0.42, 2.4, 3.0, 'shelfUnit');
    for (let k = 0; k < 5; k++) add(accentM, hw - 0.28, 0.5 + k * 0.44, -1.0, 0.05, 0.22, 2.6, 'fileRow');
    if (slot.id === 'photo') {
      add(accentM, 1.2, 1.3, -hd + 1.0, 3.6, 2.5, 0.06, 'backdrop');
      add(blackM, 1.2, 0.06, -hd + 1.0, 3.8, 0.1, 1.2, 'backdropFloor');
      for (const dx of [-0.6, 3.0]) { add(steelM, dx, 1.5, -hd + 2.2, 0.06, 3.0, 0.06, 'stand'); add(blackM, dx, 2.9, -hd + 2.2, 0.5, 0.5, 0.4, 'light'); add(accentGlow, dx, 2.9, -hd + 2.0, 0.4, 0.4, 0.04, 'lightGlow'); }
    }
  } else if (tpl === 'public') {
    // service counter with glass shield, waiting bench row, info board, flags
    add(stoneM, 0, 0.52, -1.2, 5.0, 1.04, 0.8, 'counter');
    add(woodM, 0, 1.07, -1.2, 5.2, 0.06, 0.9, 'counterTop');
    add(accentGlow, 0, 0.08, -0.78, 4.8, 0.04, 0.04, 'counterLed');
    add(glassM, 0, 1.55, -1.2, 5.0, 0.9, 0.04, 'shield');
    add(blackM, 0, 2.02, -1.2, 5.1, 0.05, 0.08, 'shieldFrame');
    add(blackM, -1.5, 1.35, -1.28, 0.9, 0.5, 0.04, 'screen');
    add(ledCoolM, -1.5, 1.35, -1.25, 0.82, 0.42, 0.02, 'screenGlow');
    for (let k = 0; k < 4; k++) add(steelM, 0.9 + k * 0.42, 0.5, -1.86, 0.03, 0.9, 0.03, 'queuePost');
    // waiting bench
    add(fabricM, 2.8, 0.28, hd - 2.2, 3.6, 0.5, 0.9, 'bench');
    add(fabricM, 2.8, 0.62, hd - 1.85, 3.6, 0.56, 0.2, 'benchBack');
    add(blackM, 2.8, 0.03, hd - 2.2, 3.4, 0.06, 0.7, 'benchBase');
    // info board on the left wall
    add(blackM, -hw + 0.1, 1.7, 0.5, 0.08, 1.3, 2.6, 'board');
    add(ledCoolM, -hw + 0.15, 1.7, 0.5, 0.02, 1.14, 2.44, 'boardGlow');
    // platform light strip
    add(ledCoolM, 0, h - 0.14, -1.2, w * 0.7, 0.05, 0.08, 'platformLight');
  } else if (tpl === 'hub') {
    // high-bay warehouse / terminal hall: racking rows, pallets, conveyor, check-in desk, high windows
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const z = -hd + 2.0 + k * 2.4;
        add(steelM, sx * (hw - 1.4), 1.6, z, 0.1, 3.2, 0.1, 'rackPost');
        add(steelM, sx * (hw - 1.4), 3.2, z, 1.0, 0.08, 0.1, 'rackBeam');
        for (let lv = 0; lv < 2; lv++) for (let c = 0; c < 2; c++) add(c === 0 ? accentM : woodM, sx * (hw - 1.4), 0.45 + lv * 1.1, z - 0.7 + c * 0.7, 0.86, 0.78, 0.62, 'cargo');
      }
    }
    add(steelM, -1.6, 0.5, -hd + 2.2, 3.6, 0.08, 1.1, 'conveyor');
    add(blackM, -1.6, 0.28, -hd + 2.2, 3.5, 0.42, 1.0, 'conveyorBase');
    add(ledCoolM, -1.6, 0.56, -hd + 2.72, 3.4, 0.04, 0.04, 'conveyorLed');
    for (let k = 0; k < 3; k++) add(woodM, -2.7 + k * 1.1, 0.86, -hd + 2.2, 0.8, 0.5, 0.8, 'parcel');
    add(blackM, 2.0, 0.52, hd - 2.2, 2.6, 1.04, 0.8, 'desk');
    add(stoneM, 2.0, 1.07, hd - 2.2, 2.7, 0.06, 0.9, 'deskTop');
    add(accentGlow, 2.0, 0.06, hd - 1.78, 2.5, 0.03, 0.03, 'deskLed');
    add(blackM, 2.0, 1.36, hd - 2.3, 1.0, 0.55, 0.04, 'monitor');
    add(ledCoolM, 2.0, 1.36, hd - 2.27, 0.92, 0.46, 0.02, 'monitorGlow');
    for (let k = 0; k < 3; k++) add(ledCoolM, -3 + k * 3, h - 0.12, 0, 2.2, 0.05, 0.16, 'highBay');
    if (slot.id === 'gas') { // convenience counter for the gas station
      add(woodM, -hw + 2.0, 0.52, hd - 2.2, 2.2, 1.04, 0.8, 'shopDesk');
      add(stoneM, -hw + 2.0, 1.07, hd - 2.2, 2.3, 0.06, 0.9, 'shopDeskTop');
      for (let k = 0; k < 4; k++) add(accentM, -hw + 1.1 + k * 0.6, 1.5, hd - 0.5, 0.5, 1.1, 0.36, 'vending');
    }
  }

  // reception NPC stand point (the rigged CC0 character is placed here by main.js when the interior opens)
  const npcPos = tpl === 'cafe' ? [-1.6, -hd + 0.85] : tpl === 'public' ? [1.4, -2.6] : tpl === 'garage' ? [2.6, hd - 1.35] : tpl === 'hub' ? [2.0, hd - 1.45] : tpl === 'office' ? [-hw + 1.8, hd - 1.45] : [-hw + 2.3, hd - 1.45];
  // name plate + small accent lamp at the reception desk
  add(blackM, npcPos[0], 0.03, npcPos[1] + 0.42, 0.7, 0.04, 0.18, 'npcMark');
  add(accentGlow, npcPos[0], 0.05, npcPos[1] + 0.42, 0.66, 0.02, 0.14, 'npcMarkGlow');
  // interaction marker ring in front of the counter
  const ix = tpl === 'cafe' ? -1.6 : tpl === 'public' ? 0.2 : tpl === 'showroom' ? -hw + 2.2 : tpl === 'office' ? -hw + 1.8 : 2.0;
  const iz = tpl === 'cafe' ? -hd + 2.5 : tpl === 'public' ? -0.2 : tpl === 'showroom' ? hd - 3.2 : tpl === 'office' ? hd - 3.1 : hd - 3.1;
  const ring = add(P.ringM, ix, 0.03, iz, 1, 1, 1, 'interactRing'); ring.rotation.x = -Math.PI / 2;
  return { interact: { x: ix, z: iz }, npcPos: { x: npcPos[0], z: npcPos[1] } };
}

export function buildBuildingInterior(slot, opts = {}) {
  const tpl = BUILDING_TEMPLATES[slot.tpl] ? slot.tpl : 'office';
  const T = BUILDING_TEMPLATES[tpl];
  const g = new THREE.Group(); g.name = 'bldgInterior_' + slot.id; g.position.copy(INTERIOR_ORIGIN);
  const w = T.w, d = T.d, h = T.h, t = 0.14, hw = w / 2, hd = d / 2;
  const accent = slot.accent;
  const accentM = mat('b:acc:' + accent, { color: accent, roughness: 0.45, metalness: 0.3 });
  const accentGlow = glow(accent, 1.9, 'b:accGlow:' + accent);
  const woodM = mat('b:wood', { color: 0x7a5a3c, roughness: 0.72, metalness: 0.04 });
  const stoneM = mat('b:stone', { color: 0x565b64, roughness: 0.5, metalness: 0.1 });
  const glassM = mat('b:glass', { color: 0xcfe0ea, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.18 });
  const blackM = mat('b:black', { color: 0x101216, roughness: 0.45, metalness: 0.35 });
  const steelM = mat('b:steel', { color: 0x9aa0a8, roughness: 0.32, metalness: 0.85 });
  const fabricM = mat('b:fabric', { color: 0x6a5d4e, roughness: 0.95, metalness: 0.0 });
  const ledM = glow(0xffd7a0, 2.0, 'b:ledWarm');
  const ledCoolM = glow(0xe8f0ff, 1.5, 'b:ledCool');
  const ceilM = mat('b:ceil', { color: 0x70747a, roughness: 0.95 });
  const wallM = mat('b:wall', { color: 0xc9c1b2, roughness: 0.95 });
  const wallDarkM = mat('b:wallDark', { color: 0x2a2d33, roughness: 0.9 });
  const floorM = mat('b:floor', { color: 0x5a5e66, roughness: 0.42, metalness: 0.12, envMapIntensity: 1.0 });
  const darkWoodM = mat('b:darkWood', { color: 0x2e2620, roughness: 0.62, metalness: 0.05 });
  const skinM = mat('b:skin', { color: 0xd8a986, roughness: 0.85 });
  const ringM = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false });
  ringM.userData.temp = true;
  const sTex = signTex(slot);
  const signM = new THREE.MeshStandardMaterial({ color: 0x101216, map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.8, roughness: 0.5 });
  signM.userData.temp = true;
  // TV screen for the club LED wall
  const cTV = document.createElement('canvas'); cTV.width = 128; cTV.height = 128; const tctx = cTV.getContext('2d');
  const tg = tctx.createLinearGradient(0, 0, 128, 128); tg.addColorStop(0, '#3a1f6e'); tg.addColorStop(1, '#0a2a4a'); tctx.fillStyle = tg; tctx.fillRect(0, 0, 128, 128);
  tctx.fillStyle = 'rgba(200,150,255,0.7)'; for (let i = 0; i < 8; i++) tctx.fillRect(0, 12 + i * 15, 128, 2);
  const tvT = new THREE.CanvasTexture(cTV); tvT.colorSpace = THREE.SRGBColorSpace; tvT.userData.shared = true;
  const tvM = mat('b:tv', { color: 0x000000, emissive: 0xffffff, emissiveMap: tvT, emissiveIntensity: 0.9, roughness: 0.3 });

  let items = 0;
  const ownGeos = [];
  const add = (m, x, y, z, sx, sy, sz, name) => {
    const mesh = new THREE.Mesh(G.box, m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); if (name) mesh.name = name; g.add(mesh); items++; return mesh;
  };
  // V4.1.1: per-build geometries (turntables, rings) are tracked and disposed with the interior
  const addGeo = (geo, m, x, y, z, sx, sy, sz, name) => {
    if (!geo.userData.temp) { geo.userData.temp = true; ownGeos.push(geo); }
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz); if (name) mesh.name = name; g.add(mesh); items++; return mesh;
  };
  const doorX = -hw + 1.7;
  // V4.1.1: the showroom template gets a dark slate / brushed-steel shell instead of the light plaster shell
  const isShow = tpl === 'showroom';
  const shellWall = isShow ? mat('b:wallSlate', { color: 0x15191e, roughness: 0.86, metalness: 0.05 }) : wallM;
  const shellFloor = isShow ? mat('b:floorSlate', { color: 0x14171b, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.4 }) : floorM;
  const shellCeil = isShow ? mat('b:ceilDark', { color: 0x14171c, roughness: 0.92 }) : ceilM;
  const res = buildTemplate(slot, tpl, g, {
    add, addGeo, cars: opts.displayCars || null, w, d, h, hw, hd, t, doorX, accentM, accentGlow, woodM, stoneM, glassM, blackM, steelM, fabricM, ledM, ledCoolM, ceilM: shellCeil, wallM: shellWall, wallDarkM, floorM: shellFloor, darkWoodM, skinM, ringM, signM, tvM,
  });

  // lights (off until stepInterior turns them on)
  const key = new THREE.PointLight(0xffe2c0, 0, 20, 1.2); key.position.set(0, h - 0.5, 0.6); g.add(key);
  const fill = new THREE.PointLight(accent, 0, 12, 1.5); fill.position.set(0, 1.9, -hd + 1.2); g.add(fill);
  return { group: g, bounds: { w, d, h }, door: { x: doorX, z: hd - 0.6 }, lights: { key, fill }, lightScale: tpl === 'showroom' ? 0.55 : 1, ambientScale: tpl === 'showroom' ? 0.42 : 1, items, template: tpl, templateName: T.name, interact: res.interact, npcPos: res.npcPos, geos: ownGeos, cars: opts.displayCars || [] };
}
