// Glass floor for the Rich gradient look: healthier's stage floor (glowing-spheres/floor-surface.ts, "Smoked glass"
// in the Light studio), bundled unchanged in ./vendor/healthier-rich-gradient.js. It ray-traces every orb and head
// into the floor (the mirrored gradient), lets each guy's lamp colour bounce onto the floor, and lays a soft contact
// shadow under it. No extra render passes.
//
// Adapter only, the same three things as the sphere materials:
//   1. healthier's floor has slots for 5 Spheros (5 bodies + 5 heads). The playground has more guys, so the
//      slot counts in the shader are raised to MAX_GUYS. The maths per slot is unchanged.
//   2. healthier tone maps the whole frame (Neutral, exposure 1.04); here the floor applies it itself.
//   3. Reflections use the same eye-level gradient tilt as the guys, so a reflection matches the guy above it.
//   4. With the orthographic world camera, the view ray is the camera's direction rather than from its position.
import * as THREE from 'three';
import { createStageSystem, createPeerReflectionState, floorSurfaceToIndex, patternModeToIndex, LAMP_PALETTES } from './vendor/healthier-rich-gradient.js';
import { G, NEUTRAL_GLSL, gradientState, clearGlassUniform, gradientStops, gradientCurve, patchHeadFlip, headFlipUniform, bodyFlipUniform, twoToneUniform, clearShapeUniform, clearFadeGLSL } from './rich-gradient-theme.js';

export const MAX_GUYS = 24;
const N = MAX_GUYS, N2 = MAX_GUYS * 2;
const LINEUP = ['beige', 'green', 'pink', 'orange', 'blue'];

// Dials (healthier's Studio panel names and Light studio defaults). Fog is 0 here: healthier's fog is distance haze
// for its close perspective camera; the playground's far orthographic camera would turn it into a flat white veil.
// brightness is the one addition: a lift on the bare floor tone (Will found healthier's floor too grey under the iso view);
// ambient fill uses healthier's top of range for the same reason.
export const GF = { surface: 'Smoked glass', brightness: 1.2, floorReflections: 1.0, floorLight: 0.55, ambientLight: 1.0, fog: 0,
  studio: 'Charcoal gallery', ambientDark: 0.72 };   // dark: used on the playground's dark version (healthier's own dark backdrops)
// healthier's dark backdrops (glowing-controls.ts BACKDROP_DEFAULT_COLORS + STUDIO_STYLES in glowing-scene.tsx)
export const DARK_STUDIOS = {
  'Charcoal gallery': { bg: '#1b1b21', floorLift: 0.045, key: 0.72, hemi: 0.24, bloomScale: 1.0, bloomThreshold: 0.78 },
  'Deep midnight': { bg: '#09090d', floorLift: 0.025, key: 0.42, hemi: 0.1, bloomScale: 1.0, bloomThreshold: 0.78 },
  'Warm slate': { bg: '#241f1d', floorLift: 0.05, key: 0.85, hemi: 0.28, bloomScale: 0.92, bloomThreshold: 0.8 },
};
export const LIGHT_STUDIO = { key: 1.35, hemi: 0.68 };   // healthier's Light studio, the reference the playground's own lights stand for
export const HEALTHIER_BLOOM = { strength: 0.12, radius: 0.42 };
export const GF_DEFAULTS = { ...GF };
export const FLOOR_SURFACES = ['Smoked glass', 'Mirror glass', 'Satin matte'];

const peer = {
  spheres: Array.from({ length: N2 }, () => new THREE.Vector4(0, -100, 0, 0)),
  upAxes: Array.from({ length: N2 }, () => new THREE.Vector3(0, 1, 0)),
  rightAxes: Array.from({ length: N2 }, () => new THREE.Vector3(1, 0, 0)),
  seeds: Array.from({ length: N2 }, (_, i) => i + 1),
  baseColors: Array.from({ length: N2 }, () => new THREE.Color('#ffffff')),
  band1Colors: Array.from({ length: N2 }, () => new THREE.Color('#ffffff')),
  band2Colors: Array.from({ length: N2 }, () => new THREE.Color('#888888')),
  band3Colors: Array.from({ length: N2 }, () => new THREE.Color('#222222')),
};
const lightColors = Array.from({ length: N }, () => new THREE.Color('#ffffff'));

let stage = null;
export function createGlassFloor(scene) {
  stage = createStageSystem(createPeerReflectionState());
  const u = stage.uniforms;
  u.uPeerSpheres.value = peer.spheres; u.uPeerUpAxes.value = peer.upAxes; u.uPeerRightAxes.value = peer.rightAxes;
  u.uPeerSeeds.value = peer.seeds; u.uPeerBaseColors.value = peer.baseColors; u.uPeerBand1Colors.value = peer.band1Colors;
  u.uFloorBright = { value: 1 }; u.uClearGlass = clearGlassUniform; u.uClearShape = clearShapeUniform;
  u.uPeerBand2Colors.value = peer.band2Colors; u.uPeerBand3Colors.value = peer.band3Colors; u.uPeerLightColors.value = lightColors;
  const m = stage.openFloor.material;
  let fs = m.fragmentShader;
  const swap = (a, b) => { if (!fs.includes(a)) throw new Error('glass floor: healthier shader changed, missing ' + a); fs = fs.split(a).join(b); };
  fs = patchHeadFlip(fs); u.uHeadFlip = headFlipUniform; u.uBodyFlip = bodyFlipUniform; u.uTwoTone = twoToneUniform;
  swap('#define MAX_PEER_SPHERES 10', `#define MAX_PEER_SPHERES ${N2}`);
  swap('[10];', `[${N2}];`); swap('uPeerLightColors[5];', `uPeerLightColors[${N}];`);
  swap('for (int i = 0; i < 5; i++)', `for (int i = 0; i < ${N}; i++)`); swap('hitIsHead = i >= 5;', `hitIsHead = i >= ${N};`);
  // healthier is on three r170, whose shader chunks define sRGBTransferEOTF (used by its sky reflection, off here);
  // the playground's r160 does not, so add the r170 definition
  swap('vec3 surfaceBase = uFloorColor *', 'vec3 surfaceBase = uFloorBright * uFloorColor *');
  swap('uniform vec3 uFloorColor;', 'uniform vec3 uFloorColor;\n    uniform float uFloorBright;\n    uniform float uClearGlass;\n    uniform vec2 uClearShape;');
  // clear glass guys: the clear part of a guy reflects as clear (no colour) in the floor too
  swap('float reflWeight = 0.0;', 'float reflWeight = 0.0;\n      float hitClear = 0.0;');
  swap('reflectedRadiance = rAlbedo * rFilter * ps.trans * ps.bandGrad * rCore * uGlow;', 'reflectedRadiance = rAlbedo * rFilter * ps.trans * ps.bandGrad * rCore * uGlow;\n        hitClear = uClearGlass * ' + clearFadeGLSL('ps.darkMask') + ';');
  swap('vec3 darkComposite =', 'reflWeight *= 1.0 - 0.9 * hitClear;\n      vec3 darkComposite =');
  swap('#include <common>', `#include <common>\n${NEUTRAL_GLSL}\nvec4 sRGBTransferEOTF(in vec4 value) { return vec4(mix(pow(value.rgb * 0.9478672986 + vec3(0.0521327014), vec3(2.4)), value.rgb * 0.0773993808, vec3(lessThanEqual(value.rgb, vec3(0.04045)))), value.a); }`);
  // healthier's camera is perspective, so it takes the view ray from the camera position. The playground's world
  // camera is orthographic: every pixel looks along the same direction, so use that (else reflections drift and stretch
  // toward the screen edges).
  swap('vec3 viewVec = cameraPosition - vWorldPos;', 'vec3 camZ = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);\n      vec3 viewVec = isOrthographic ? camZ * dot(cameraPosition - vWorldPos, camZ) : cameraPosition - vWorldPos;');
  swap('gl_FragColor = vec4(finalCol, 1.0);', 'gl_FragColor = vec4(rgNeutral(finalCol), 1.0);');
  m.fragmentShader = fs; m.toneMapped = false; m.needsUpdate = true;
  const floor = stage.openFloor; floor.position.y = 0.0005; floor.renderOrder = -1; floor.visible = false;
  scene.add(floor);
  return floor;
}

// Each gradient guy tags its body and head meshes with markGlass(); the floor finds every visible tagged mesh each
// frame, so playground guys, composer actors and stills are all covered without a list to keep in step.
export function markGlass(mesh, owner, key, part, offset, r) { mesh.userData.glass = { owner, key, part, offset: offset.clone(), r }; }
const q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), tT = new THREE.Matrix3();
const upT = new THREE.Vector3(), rightT = new THREE.Vector3(), warm = new THREE.Color(), found = new Map();
function setSlot(i, mesh, seed) {
  const g = mesh.userData.glass;
  p.copy(g.offset); mesh.localToWorld(p); mesh.getWorldQuaternion(q); mesh.getWorldScale(sc);
  peer.spheres[i].set(p.x, p.y, p.z, g.r * sc.x);
  peer.upAxes[i].copy(upT).applyQuaternion(q); peer.rightAxes[i].copy(rightT).applyQuaternion(q);
  const P = LAMP_PALETTES[G.palette[g.key]] || LAMP_PALETTES.green;
  const C = gradientStops(P, g.key);   // same stop order as the guys (clear glass reorders them)
  peer.seeds[i] = seed; peer.baseColors[i].set(C.base); peer.band1Colors[i].set(C.band1); peer.band2Colors[i].set(C.band2); peer.band3Colors[i].set(C.band3);
  return P;
}

// Call once per frame, just before rendering.
export function syncGlassFloor(scene) {
  if (!stage || !stage.openFloor.visible) return;
  const { patternTime, viewTilt, bg } = gradientState(), u = stage.uniforms;
  tT.copy(viewTilt).transpose(); upT.set(0, 1, 0).applyMatrix3(tT); rightT.set(1, 0, 0).applyMatrix3(tT);
  const wMix = G.bulbWarmth < 0.4 ? ((0.4 - G.bulbWarmth) / 0.4) * 0.34 : ((G.bulbWarmth - 0.4) / 0.6) * 0.42;
  warm.set(G.bulbWarmth < 0.4 ? '#b8dcff' : '#ff9b38');
  found.clear();
  scene.traverseVisible(o => { const g = o.userData.glass; if (!g) return; const e = found.get(g.owner) || {}; e[g.part] = o; found.set(g.owner, e); });
  const guys = [...found.values()].filter(e => e.body && e.head);
  for (let i = 0; i < N; i++) {
    const e = guys[i];
    if (!e) { peer.spheres[i].set(0, -100, 0, 0); peer.spheres[i + N].set(0, -100, 0, 0); continue; }
    const slot = Math.max(0, LINEUP.indexOf(G.palette[e.body.userData.glass.key]));
    const P = setSlot(i, e.body, slot + 1);
    setSlot(i + N, e.head, slot + 1.37);
    lightColors[i].set(P.lightColor).lerp(warm, wMix * 0.7);
  }
  // healthier's Light studio: a pure white backdrop gets a #f6f7f9 floor; other light colours a 94% floor
  // healthier: a dark backdrop gets a floor lifted a little in lightness (per studio)
  const white = bg.r > 0.96 && bg.g > 0.96 && bg.b > 0.96, lum = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b, light = white || lum > 0.36;
  if (white) u.uFloorColor.value.set('#f6f7f9'); else if (light) u.uFloorColor.value.copy(bg).multiplyScalar(0.94);
  else u.uFloorColor.value.copy(bg).offsetHSL(0, 0, (DARK_STUDIOS[GF.studio] || DARK_STUDIOS['Charcoal gallery']).floorLift);
  u.uBackgroundColor.value.copy(bg);
  u.uSurfaceMode.value = floorSurfaceToIndex(GF.surface); u.uIsShelf.value = 0;
  u.uFogDensity.value = GF.fog; u.uAmbientFill.value = light ? GF.ambientLight : GF.ambientDark; u.uFloorLight.value = GF.floorLight;
  u.uFloorReflections.value = GF.floorReflections; u.uFloorBright.value = light ? GF.brightness : 1;   // the lift is for the light floor only u.uHasSky.value = 0;
  u.uPatternMode.value = patternModeToIndex('Rich gradient'); u.uPatternTime.value = patternTime;
  u.uPatternFlow.value = G.breathing ? 1 : 0; u.uFixedTopCap.value = 1;
  const [ease, stops] = gradientCurve(); u.uGradientEase.value.set(...ease); u.uGradientStops.value.set(...stops);
  u.uGradientStyle.value.set(G.crownGlow, G.gradientShift, G.headLift, G.tiltSpread);
  u.uGlow.value = G.glow; u.uContrast.value = G.contrast; u.uLayerGradient.value = G.layerGradient; u.uWarmth.value = G.bulbWarmth;
}
