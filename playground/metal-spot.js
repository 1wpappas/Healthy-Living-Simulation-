// v10 · Chrome on a spotlight stage (Will's ref: a mirror-chrome figure under one overhead spotlight, black above, a pale
// floor below). The orbs become polished metal pellets tinted with our palette; what makes chrome read as chrome is what
// it reflects, so the reflections come from a purpose-built "spotlight studio" (a bright softbox straight overhead, black
// walls, a pale lit floor). The floor is dark with a soft pool of light under every guy, plus a screen vignette.
import * as THREE from 'three';
import { NEUTRAL_GLSL } from './rich-gradient-theme.js';
import { LAMP_PALETTES } from './vendor/healthier-rich-gradient.js';

export const MT = {
  tint: 0.72,          // how much of the guy's colour the metal takes (0 = plain chrome)
  roughness: 0.05,     // 0 = mirror; higher = brushed
  reflect: 1.15,       // studio reflection strength
  softbox: 9,          // brightness of the overhead spotlight as the metal sees it
  pool: 1.0,           // light pool on the floor under each guy
  poolSize: 1.0,
  bounce: 0.35,        // the guy's colour bouncing onto the floor around it
  stage: '#060608',    // the dark stage
  vignette: 0.7,
};
export const MT_DEFAULTS = { ...MT };

let env = null;
function spotEnv(renderer) {
  if (env) return env.texture;
  const sc = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uBox: { value: MT.softbox } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uBox; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        float box = smoothstep(0.8, 0.9, d.y);                                // the round softbox overhead
        float ring = smoothstep(0.55, 0.6, d.y) * (1.0 - smoothstep(0.66, 0.72, d.y)) * 0.06;   // faint spill ring
        float floorLit = smoothstep(0.02, -0.35, d.y);                         // the pale lit floor below
        float strip = smoothstep(0.985, 0.998, dot(d, normalize(vec3(-0.9, 0.25, 0.35)))) * 1.6;   // a thin rim light from the side
        float wall = smoothstep(0.85, 0.0, d.y) * 0.05 * (1.0 - floorLit);              // walls: near black, a touch lighter toward the floor
        vec3 c = vec3(0.004) + vec3(wall) + vec3(1.0) * box * uBox + vec3(ring) + vec3(0.85, 0.86, 0.9) * floorLit * 1.1 + vec3(strip);
        gl_FragColor = vec4(c, 1.0);
      }` });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  env = pmrem.fromScene(sc, 0.0); pmrem.dispose();
  return env.texture;
}
export function refreshSpotEnv() { if (env) { env.dispose(); env = null; } }

const mats = new Set();
const cA = new THREE.Color(), cW = new THREE.Color('#ffffff');
function applyMetal(m) {
  const P = LAMP_PALETTES[m.userData.palette] || LAMP_PALETTES.green;
  m.color.copy(cW).lerp(cA.set(P.band1), MT.tint);
  m.roughness = MT.roughness; m.envMapIntensity = MT.reflect;
}
export function refreshMetal(renderer) { if (renderer && env) { refreshSpotEnv(); } mats.forEach(m => { if (renderer && !env) m.envMap = spotEnv(renderer); applyMetal(m); m.needsUpdate = true; }); }
export function metalMaterial(renderer, paletteId, stencil) {
  const m = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: MT.roughness, clearcoat: 1, clearcoatRoughness: 0.02, envMap: spotEnv(renderer), toneMapped: false });
  Object.assign(m, stencil || {});
  m.userData.palette = paletteId;
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NEUTRAL_GLSL}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = rgNeutral(gl_FragColor.rgb);');
  };
  m.customProgramCacheKey = () => 'metal-pellet';
  const dispose = m.dispose.bind(m); m.dispose = () => { mats.delete(m); dispose(); };
  mats.add(m); applyMetal(m);
  return m;
}

// ---------- the stage floor ----------
const N = 24;
const spots = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0)), tints = Array.from({ length: N }, () => new THREE.Color());
let floor = null;
export function createSpotFloor(scene) {
  const mat = new THREE.ShaderMaterial({ toneMapped: false,
    uniforms: { uSpots: { value: spots }, uTints: { value: tints }, uStage: { value: new THREE.Color(MT.stage) }, uRes: { value: new THREE.Vector2(1, 1) },
      uPool: { value: MT.pool }, uBounce: { value: MT.bounce }, uVig: { value: MT.vignette } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec4 uSpots[${N}]; uniform vec3 uTints[${N}]; uniform vec3 uStage; uniform vec2 uRes; uniform float uPool, uBounce, uVig; varying vec3 vW;
      void main(){
        vec3 c = uStage;
        for (int i = 0; i < ${N}; i++) {
          vec4 s = uSpots[i]; if (s.z <= 0.0) continue;
          float d = length(vW.xz - s.xy) / s.z;
          float pool = exp(-d * d * 2.2);                           // the spotlight's soft pool
          float core = exp(-d * d * 9.0);                           // brighter centre right under the guy
          float shade = smoothstep(0.0, 0.22, d);                   // contact shadow right at the touch point
          c += vec3(0.62, 0.62, 0.66) * pool * uPool * 0.55 + vec3(0.5) * core * uPool * 0.25;
          c += uTints[i] * exp(-d * d * 5.0) * uBounce * 0.35;        // the metal's colour bounced onto the floor
          c *= mix(0.25, 1.0, shade);
        }
        vec2 q = gl_FragCoord.xy / uRes - 0.5; q.x *= uRes.x / uRes.y;
        c *= 1.0 - uVig * smoothstep(0.25, 0.95, length(q));          // falls off into black at the edges
        gl_FragColor = vec4(c, 1.0);
      }` });
  floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), mat);
  floor.position.y = 0.0006; floor.renderOrder = -1; floor.visible = false; floor.frustumCulled = false;
  scene.add(floor);
  return floor;
}
export function syncSpotFloor(guys, size) {
  if (!floor || !floor.visible) return;
  const u = floor.material.uniforms;
  u.uStage.value.set(MT.stage); u.uPool.value = MT.pool; u.uBounce.value = MT.bounce; u.uVig.value = MT.vignette; u.uRes.value.copy(size);
  for (let i = 0; i < N; i++) {
    const g = guys[i];
    if (!g) { spots[i].set(0, 0, 0, 0); continue; }
    spots[i].set(g.x, g.z, g.r * 2.6 * MT.poolSize, 1);
    const P = LAMP_PALETTES[g.palette] || LAMP_PALETTES.green; tints[i].set(P.band1);
  }
}
