// Post-processing: HDR scene target → single fullscreen pass
// V4.0 cinematic grade: restrained highlight bloom + exposure + ACES filmic + deep shadows / warm highlights
// + soft vignette + fine grain (radial motion blur kept as FX 'motionblur').
import * as THREE from 'three';

export function createPost(renderer) {
  const rt = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: true, stencilBuffer: false,
  });
  const rtReflect = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: true, stencilBuffer: false,
  });

  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      tScene: { value: rt.texture },
      uMotion: { value: 0 },
      uGrade: { value: 1 },
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uExposure: { value: 1.02 },   // V4.18: pre-ACES exposure (EV ≈ +0.03) — day snow no longer clips to flat white
      uBloom: { value: 1.0 },       // restrained highlight bloom amount
      uNight: { value: 0 },         // V4.11: Seoul rain-night grade (0 = untouched V4.0 grade)
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float;
      uniform sampler2D tScene;
      uniform float uMotion; uniform float uGrade; uniform float uTime; uniform vec2 uRes;
      uniform float uExposure; uniform float uBloom; uniform float uNight;
      varying vec2 vUv;
      vec3 aces(vec3 x) {
        x = max(x, vec3(0.0));
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }
      vec3 tap(vec2 uv, vec2 o) { return texture2D(tScene, clamp(uv + o, vec2(0.002), vec2(0.998))).rgb; }
      void main() {
        vec2 uv = vUv;
        vec2 dir = uv - vec2(0.5);
        float dist = length(dir);
        vec3 col;
        if (uMotion > 0.001) {
          float amt = uMotion * (0.030 + 0.085 * dist);
          vec3 sum = vec3(0.0); float wsum = 0.0;
          for (int i = 0; i < 10; i++) {
            float t = float(i) / 9.0;
            vec2 suv = clamp(uv - dir * amt * t, vec2(0.001), vec2(0.999));
            float w = 1.0 - t * 0.62;
            sum += texture2D(tScene, suv).rgb * w; wsum += w;
          }
          col = sum / wsum;
        } else {
          col = texture2D(tScene, uv).rgb;
        }
        if (uGrade > 0.5) {
          vec2 px = 1.0 / max(uRes, vec2(1.0));
          // ---- restrained bloom from HDR highlights (neon signs, LED lamps, wet specular) ----------
          if (uBloom > 0.001) {
            vec3 bl = vec3(0.0);
            bl += tap(uv, vec2( 9.0,  0.0) * px) + tap(uv, vec2(-9.0,  0.0) * px)
                + tap(uv, vec2( 0.0,  9.0) * px) + tap(uv, vec2( 0.0, -9.0) * px);
            bl += tap(uv, vec2( 22.0, 12.0) * px) + tap(uv, vec2(-22.0, 12.0) * px)
                + tap(uv, vec2( 22.0,-12.0) * px) + tap(uv, vec2(-22.0,-12.0) * px);
            bl *= 0.125;
            vec3 thr = mix(vec3(1.24), vec3(0.82), uNight);   // V4.18: day threshold raised (1.05→1.24) — bloom only on real speculars; night unchanged
            bl = max(bl - thr, vec3(0.0));          // only genuine HDR highlights glow
            col += bl * mix(0.20, 0.52, uNight) * uBloom;
            if (uNight > 0.001) {
              // wide soft halo (warm street lamps · police light bar) — 4 far taps, night preset only
              vec3 wide = (tap(uv, vec2( 44.0,  0.0) * px) + tap(uv, vec2(-44.0,  0.0) * px)
                         + tap(uv, vec2(  0.0, 30.0) * px) + tap(uv, vec2(  0.0, -30.0) * px)) * 0.25;
              wide = max(wide - vec3(0.86), vec3(0.0));
              col += wide * 0.42 * uNight * uBloom;
            }
          }
          col *= uExposure * mix(1.0, 1.06, uNight);
          col = aces(col);
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          // ---- split tone: deep cool slate shadows, restrained warm highlights --------------------
          col = mix(col * vec3(0.84, 0.94, 1.11), col, smoothstep(0.0, 0.36, lum));
          col = mix(col, col * vec3(1.050, 0.995, 0.920), smoothstep(0.44, 0.96, lum));
          col += vec3(0.002, 0.005, 0.012) * (1.0 - smoothstep(0.0, 0.22, lum));
          // ---- gentle filmic S-contrast + slight desaturation at the extremes ----------------------
          col = clamp(col, 0.0, 1.0);
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.34);   // V4.18: stronger filmic S-contrast (was 0.20) — restores alpine snow detail & night separation
          float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(l2), col, 1.07);
          if (uNight > 0.001) {
            // V4.11 Seoul rain night: cold navy shadows vs warm sodium / red-lamp highlights
            float ln = dot(col, vec3(0.2126, 0.7152, 0.0722));
            vec3 coolTone = col * vec3(0.80, 0.92, 1.16);
            vec3 warmTone = col * vec3(1.12, 0.985, 0.84);
            vec3 nc = mix(coolTone, col, smoothstep(0.02, 0.30, ln) * 0.72);
            nc = mix(nc, warmTone, smoothstep(0.42, 0.90, ln));
            col = mix(col, nc, uNight);
            col += vec3(0.004, 0.009, 0.020) * (1.0 - smoothstep(0.0, 0.25, ln)) * uNight;   // faint wet-night lift
          }
          // ---- soft vignette + fine grain ----------------------------------------------------------
          vec2 q = (uv - 0.5) * vec2(1.0, 1.12);
          float vig = smoothstep(0.96, 0.34, length(q));
          col *= mix(mix(0.66, 0.56, uNight), 1.0, vig);
          float g = fract(sin(dot(uv * uRes + uTime * 60.0, vec2(12.9898, 78.233))) * 43758.5453);
          col += (g - 0.5) * 0.0045;   // V4.1: grain eased (dark night facades read cleaner)
        } else {
          col = clamp(col, 0.0, 1.0);
        }
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const postScene = new THREE.Scene();
  postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let reflScale = 0.5, lastPw = 2, lastPh = 2;
  function setSize(w, h, dpr) {
    const pw = Math.max(2, Math.floor(w * dpr)), ph = Math.max(2, Math.floor(h * dpr));
    lastPw = pw; lastPh = ph;
    rt.setSize(pw, ph);
    rtReflect.setSize(Math.max(2, Math.floor(pw * reflScale)), Math.max(2, Math.floor(ph * reflScale)));
    mat.uniforms.uRes.value.set(pw, ph);
  }
  // quality option: planar-reflection target resolution factor (0.25 .. 0.5)
  function setReflectScale(s) {
    reflScale = Math.max(0.1, Math.min(1, s));
    rtReflect.setSize(Math.max(2, Math.floor(lastPw * reflScale)), Math.max(2, Math.floor(lastPh * reflScale)));
  }
  function render(scene, camera) {
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }
  return { rt, rtReflect, mat, setSize, setReflectScale, render, postScene, postCam };
}
