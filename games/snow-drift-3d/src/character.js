// SNOW DRIFT 3D V4.1 — rigged third-person player character (CC0, 1.62 m, 18.9k tris).
// Source: mintdotgg/free-animated-3d-characters · characters/anime-gamer-girl.glb (CC0 1.0; motions from
// Mesh2Motion CC0). Local file only — assets/character/character.glb, no runtime CDN.
// Three locomotion states (Idle · Walk · Run) driven by one AnimationMixer with 0.18 s cross-fades.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

export async function loadPlayerCharacter(scene, url = './assets/character/character.glb') {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; }
  });
  const group = new THREE.Group(); group.name = 'playerCharacter';
  group.add(root); group.visible = false; scene.add(group);

  const mixer = new THREE.AnimationMixer(root);
  const names = gltf.animations.map((a) => a.name);
  const pick = (cands) => { for (const n of cands) { const c = gltf.animations.find((a) => a.name === n); if (c) return c; } return null; };
  const clipOf = { idle: pick(['idle-a', 'idle', 'Idle']), walk: pick(['walk', 'Walk', 'Walking']), run: pick(['jog', 'run', 'Run', 'Running']) };
  const actions = {};
  for (const k of Object.keys(clipOf)) {
    if (!clipOf[k]) continue;
    const a = mixer.clipAction(clipOf[k]);
    a.setLoop(THREE.LoopRepeat, Infinity); a.enabled = true; a.setEffectiveWeight(0);
    actions[k] = a;
  }
  let mode = 'idle';
  if (actions.idle) { actions.idle.setEffectiveWeight(1); actions.idle.play(); }

  const state = { loaded: true, clipNames: names, clips: { idle: !!clipOf.idle, walk: !!clipOf.walk, run: !!clipOf.run }, mode, transitions: 0, time: 0 };

  function setMode(next) {
    if (!actions[next] || next === mode) return mode;
    const prev = actions[mode], cur = actions[next];
    if (prev) { prev.fadeOut(0.18); }
    cur.reset(); cur.setEffectiveWeight(1); cur.fadeIn(0.18); cur.play();
    mode = next; state.mode = next; state.transitions++;
    return mode;
  }
  function update(dt) { mixer.update(dt); state.time += dt; }

  return { group, mixer, actions, state, setMode, update, root, height: 1.62, clipNames: names };
}
