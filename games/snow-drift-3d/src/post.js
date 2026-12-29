// Post-processing: HDR scene target → single fullscreen pass
// (radial motion blur + ACES filmic tone map + sunset/blue colour grade + vignette)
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
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float;
      uniform sampler2D tScene;
      uniform float uMotion; uniform float uGrade; uniform float uTime; uniform vec2 uRes;
      varying vec2 vUv;
      vec3 aces(vec3 x) {
        x = max(x, vec3(0.0));
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }
      void main() {
        vec2 uv = vUv;
        vec2 dir = uv - vec2(0.5);
        float dist = length(dir);
        vec3 col;
        if (uMotion > 0.001) {
          float amt = uMotion * (0.035 + 0.10 * dist);
          vec3 sum = vec3(0.0); float wsum = 0.0;
          for (int i = 0; i < 10; i++) {
            float t = float(i) / 9.0;
            vec2 suv = clamp(uv - dir * amt * t, vec2(0.001), vec2(0.999));
            float w = 1.0 - t * 0.62;
            sum += texture2D(tScene, suv).rgb * w; wsum += w;
          }
          col = sum / wsum;
          col *= 1.0 + uMotion * 0.30 * dist * dist;
        } else {
          col = texture2D(tScene, uv).rgb;
        }
        if (uGrade > 0.5) {
          col *= 1.22;
          col = aces(col);
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          // teal-blue shadows, warm amber highlights (sunset / blue hour split tone)
          col = mix(col, col * vec3(1.06, 0.985, 0.90), smoothstep(0.40, 0.95, lum));
          col += vec3(0.006, 0.016, 0.040) * (1.0 - smoothstep(0.0, 0.40, lum));
          col = clamp(col, 0.0, 1.0);
          col = col * col * (3.0 - 2.0 * col) * 0.30 + col * 0.70;
          float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(l2), col, 1.10);
          vec2 q = (uv - 0.5) * vec2(1.0, 1.12);
          float vig = smoothstep(0.88, 0.30, length(q));
          col *= mix(0.58, 1.0, vig);
          float g = fract(sin(dot(uv * uRes + uTime * 60.0, vec2(12.9898, 78.233))) * 43758.5453);
          col += (g - 0.5) * 0.012;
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
