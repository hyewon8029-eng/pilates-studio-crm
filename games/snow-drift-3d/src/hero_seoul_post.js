// V4.14 — 서울 빗길 1km 히어로 포스트프로세싱 (EffectComposer)
// RenderPass(HDR HalfFloat RT) → GradePass(ACES Filmic 톤매핑 · 틸 섀도/앰버 하이라이트 · S커브 · 비네트 · 그레인, 선형 출력)
//   → UnrealBloomPass(마지막 패스 · renderToScreen: 선형 컬러를 sRGB 로 출력 + 은은한 호박/네온/테일라이트 번짐)
// ※ 이 환경(SwiftShader)에서는 UnrealBloomPass 의 비화면(in-place readBuffer 덧쓰기) 경로가 깨져서,
//    UnrealBloomPass 는 검증된 renderToScreen(마지막 패스) 경로로만 사용하고 톤매핑·컬러 그레이딩은 앞단 GradePass 가 담당한다.
// 서울 야간 빗길(seoul_rain) 프리셋 + L6_post 일 때만 사용하고, 그 외/저사양에서는 기존 post.js 1패스로 폴백한다.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../vendor/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uNight: { value: 1 },
    uGrade: { value: 1 },
    uExposure: { value: 1.06 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime; uniform vec2 uRes; uniform float uNight; uniform float uGrade; uniform float uExposure;
    varying vec2 vUv;
    vec3 tap(vec2 uv) { return texture2D(tDiffuse, clamp(uv, vec2(0.0008), vec2(0.9992))).rgb; }
    vec3 acesFilm(vec3 x) {
      x = max(x, vec3(0.0));
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }
    void main() {
      vec2 uv = vUv;
      vec2 d = uv - 0.5;
      // subtle lens chromatic aberration toward the frame edge
      float ca = 0.0011 * uNight * smoothstep(0.16, 0.70, length(d));
      vec3 col;
      col.r = tap(uv + d * ca).r;
      col.g = tap(uv).g;
      col.b = tap(uv - d * ca).b;
      // exposure → ACES filmic tone mapping (linear result; final sRGB encode happens in the bloom screen pass)
      col = acesFilm(col * uExposure);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // LUT-like grade: deep teal-navy shadows, amber-warm highlights
      vec3 shadowTint = vec3(0.80, 0.94, 1.18);
      vec3 hiTint = vec3(1.13, 0.985, 0.82);
      vec3 tinted = mix(col * shadowTint, col, smoothstep(0.0, 0.30, lum) * 0.72);
      tinted = mix(tinted, tinted * hiTint, smoothstep(0.40, 0.92, lum));
      col = mix(col, tinted, uGrade * mix(0.35, 0.9, uNight));
      // S-curve contrast + slight saturation lift
      col = clamp(col, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.27 * uGrade);
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l2), col, 1.0 + 0.08 * uGrade);
      // soft vignette (display-ish curve)
      vec2 q = d * vec2(1.0, 1.10);
      float vig = smoothstep(0.97, 0.30, length(q));
      col *= mix(mix(0.62, 0.52, uNight), 1.0, vig);
      // fine grain
      float g = fract(sin(dot(uv * uRes + vec2(uTime * 37.0, uTime * 53.0), vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * 0.0035;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

export function createHeroPost(renderer) {
  let composer = null, renderPass = null, bloom = null, grade = null;
  let W = 2, H = 2;
  let built = false;
  const stats = { composer: false, passes: [], calls: 0, bloomStrength: 0.34, bloomThreshold: 0.88, bloomRadius: 0.50, exposure: 1.06 };

  function build(scene, camera) {
    const rt = new THREE.WebGLRenderTarget(Math.max(2, W), Math.max(2, H), {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: true, stencilBuffer: false,
    });
    composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(1);
    composer.setSize(Math.max(2, W), Math.max(2, H));
    renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    grade = new ShaderPass(GradeShader);
    grade.uniforms.uRes.value.set(Math.max(2, W), Math.max(2, H));
    composer.addPass(grade);
    // UnrealBloomPass must be the LAST pass (renderToScreen path)
    bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(2, W), Math.max(2, H)), stats.bloomStrength, stats.bloomRadius, stats.bloomThreshold);
    bloom.basic.toneMapped = false;      // grade pass already tone-mapped (linear output); basic material only encodes sRGB
    composer.addPass(bloom);
    built = true;
    stats.composer = true;
    stats.passes = ['RenderPass', 'GradePass', 'UnrealBloomPass'];
  }

  function setSize(w, h, dpr) {
    W = Math.max(2, Math.floor(w * dpr)); H = Math.max(2, Math.floor(h * dpr));
    if (composer) { composer.setSize(W, H); if (grade) grade.uniforms.uRes.value.set(W, H); }
    if (bloom) bloom.setSize(W, H);
  }

  function setParams(p = {}) {
    if (p.strength != null) { stats.bloomStrength = p.strength; if (bloom) bloom.strength = p.strength; }
    if (p.threshold != null) { stats.bloomThreshold = p.threshold; if (bloom) bloom.threshold = p.threshold; }
    if (p.radius != null) { stats.bloomRadius = p.radius; if (bloom) bloom.radius = p.radius; }
    if (p.exposure != null) { stats.exposure = p.exposure; if (grade) grade.uniforms.uExposure.value = p.exposure; }
  }

  function render(scene, camera, time = 0, opts = {}) {
    if (!built) build(scene, camera);
    if (renderPass.scene !== scene) renderPass.scene = scene;
    if (renderPass.camera !== camera) renderPass.camera = camera;
    const night = opts.night == null ? 1 : opts.night;
    // keep NoToneMapping: grade pass handles ACES itself; UnrealBloomPass's final screen pass then encodes linear→sRGB
    renderer.toneMapping = THREE.NoToneMapping;
    bloom.enabled = opts.bloom !== false;
    bloom.strength = stats.bloomStrength * (opts.warm == null ? 1 : (0.7 + 0.3 * opts.warm)) * (opts.bloomScale == null ? 1 : opts.bloomScale);
    bloom.radius = stats.bloomRadius;
    bloom.threshold = stats.bloomThreshold;
    grade.enabled = true;
    grade.uniforms.uTime.value = time;
    grade.uniforms.uNight.value = night;
    grade.uniforms.uGrade.value = opts.grade === false ? 0 : 1;
    grade.uniforms.uExposure.value = stats.exposure * (opts.exposureScale == null ? 1 : opts.exposureScale);
    composer.render();
    stats.calls = renderer.info.render.calls;
  }

  return { setSize, render, setParams, stats, get built() { return built; }, get composer() { return composer; }, get bloom() { return bloom; }, get grade() { return grade; } };
}
