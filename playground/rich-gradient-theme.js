// Rich gradient theme for the cone guys: the blown-glass gradient from diego-segura/healthier
// (Glowing spheres · Light studio · "Rich gradient"), used as a material swap. Geometry, motion,
// stencil ids and trails are untouched, so switching back to Cel is always exact.
//
// No calibration: the shader, palettes, gradient curve and lamp numbers are the healthier
// defaults, bundled unchanged in ./vendor/healthier-rich-gradient.js. The only adapter code here
// maps each cone guy into the "unit sphere" space the shader expects, and applies healthier's
// renderer tone mapping (Neutral, exposure 1.04) inside these materials only, so the cel guys,
// trails and labels keep rendering exactly as before.
import * as THREE from 'three';
import {
  createDippingMaterial, createPeerReflectionState, patternModeToIndex, LAMP_PALETTES,
  DEFAULT_GRADIENT_SETTINGS, DEFAULT_LAMP, createGlassStudioEnvironment,
} from './vendor/healthier-rich-gradient.js';

// Cone guy colour -> healthier lamp palette, plus its slot in healthier's default
// "Hero · Patient + 4 Helpers" lineup (the slot sets the pattern seed, as in healthier).
export const GRADIENT_PALETTE_FOR = { green: 'green', red: 'pink', orange: 'orange', blue: 'blue', mint: 'beige' };
const LINEUP = ['beige', 'green', 'pink', 'orange', 'blue'];
export const GRADIENT_PALETTES = LAMP_PALETTES;

// Live dials (same names and defaults as healthier's DialKit panels).
export const G = {
  outline: false,                        // healthier spheres have no ink line; turn on to keep the cone guys' silhouette
  eyes: true,
  glow: DEFAULT_LAMP.glow, contrast: DEFAULT_LAMP.contrast, layerGradient: DEFAULT_LAMP.layerGradient,
  bulbWarmth: DEFAULT_LAMP.bulbWarmth, bandSoftness: DEFAULT_LAMP.bandSoftness, glassGloss: DEFAULT_LAMP.glassGloss,
  breathing: true,
  eyeLevel: 1,
  clearGlass: 0,                         // 0 = healthier's look (white -> colour -> deep tone); 1 = the far end turns to clear glass
  lightTone: 0.4,                        // clear glass order: deep tone -> colour -> light tone (base tinted this far toward the colour, never white) -> clear                           // 1 = paint the gradient as healthier's eye-level camera sees it, even from the iso view; 0 = true world up (iso sees mostly the dark crown)
  stop1: DEFAULT_GRADIENT_SETTINGS.stop1, stop2: DEFAULT_GRADIENT_SETTINGS.stop2, midpointBlend: DEFAULT_GRADIENT_SETTINGS.midpointBlend,
  chromaRichness: DEFAULT_GRADIENT_SETTINGS.chromaRichness, crownGlow: DEFAULT_GRADIENT_SETTINGS.crownGlow,
  gradientShift: DEFAULT_GRADIENT_SETTINGS.gradientShift, headLift: DEFAULT_GRADIENT_SETTINGS.headLift, tiltSpread: DEFAULT_GRADIENT_SETTINGS.tiltSpread,
  ease: [...DEFAULT_GRADIENT_SETTINGS.ease],
  palette: { ...GRADIENT_PALETTE_FOR },
};
export const G_DEFAULTS = structuredClone(G);

const clearGlass = { value: 0 };          // shared by every gradient material and the glass floor
export const clearGlassUniform = clearGlass;
const viewTilt = { value: new THREE.Matrix3() }, qTilt = new THREE.Quaternion(), qId = new THREE.Quaternion(), vD = new THREE.Vector3(), vH = new THREE.Vector3(), m4 = new THREE.Matrix4();
let renderer = null, envTarget = null, peerState = null, patternTime = 0, lastTick = 0;
const live = new Set();                   // every gradient material handle currently in use
const bg = new THREE.Color('#ffffff');

// healthier renders with NeutralToneMapping at exposure 1.04. The playground renders untoned, so each healthier
// material applies the same curve itself (three's NeutralToneMapping, inlined).
export const NEUTRAL_GLSL = `vec3 rgNeutral(vec3 c) { const float S = 0.8 - 0.04, D = 0.15; c *= ${DEFAULT_LAMP.exposure.toFixed(2)};
  float x = min(c.r, min(c.g, c.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
  float p = max(c.r, max(c.g, c.b)); if (p < S) return c; float d = 1.0 - S; float np = 1.0 - d * d / (p + d - S);
  c *= np / p; float g = 1.0 - 1.0 / (D * (p - np) + 1.0); return mix(c, vec3(np), g); }`;
export const gradientState = () => ({ patternTime, viewTilt: viewTilt.value, bg });
export function initRichGradient(r) { renderer = r; }
function envMap() {
  if (!envTarget) { const pmrem = new THREE.PMREMGenerator(renderer); envTarget = createGlassStudioEnvironment(pmrem); pmrem.dispose(); }
  return envTarget.texture;
}
export function setGradientBackground(color) { bg.set(color); live.forEach(applyDials); }

function applyDials(h) {
  const u = h.uniforms, P = LAMP_PALETTES[G.palette[h.key]] || LAMP_PALETTES.green;
  h.applyPalette(gradientStops(P));
  u.uPatternMode.value = patternModeToIndex('Rich gradient');
  u.uFixedTopCap.value = 1;              // studio default
  u.uPatternFlow.value = G.breathing ? 1 : 0;
  const [ease, stops] = gradientCurve(); u.uGradientEase.value.set(...ease); u.uGradientStops.value.set(...stops);
  u.uGradientStyle.value.set(G.crownGlow, G.gradientShift, G.headLift, G.tiltSpread);
  u.uGlow.value = G.glow; u.uContrast.value = G.contrast; u.uLayerGradient.value = G.layerGradient;
  u.uWarmth.value = G.bulbWarmth; u.uEdgeSoftness.value = G.bandSoftness;
  u.uPeerReflection.value = 0;           // healthier ray-traces 5 neighbour spheres; a crowd of cone guys would need far more slots
  u.uSolidOpal.value = 0;                // headPattern: true
  u.uSceneBg.value.copy(bg); u.uBgLuminance.value = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
  const slot = Math.max(0, LINEUP.indexOf(G.palette[h.key]));
  u.uPatternSeed.value = slot + 1 + (h.isHead ? 0.37 : 0);
  h.material.clearcoat = G.glassGloss;
  clearGlass.value = G.clearGlass; h.material.transparent = G.clearGlass > 0;
  h.material.envMapIntensity = DEFAULT_LAMP.envIntensity * (0.2 + 0.8 * G.glassGloss);
}
// With clear glass on, the stops are reordered so the gradient runs deep tone -> colour -> light tone -> clear
// (Will: the white end read as fake). Same palette colours, no new ones: the light tone is the base pulled toward band1.
const tone = new THREE.Color(), toneB = new THREE.Color();
// Clear glass wants one long, even fade (Will: 'such a harsh line'), so it swaps healthier's eased, piecewise stops for a
// straight ease and the fully smooth Bezier blend of the four stops (midpointBlend 1), spread over the whole sphere.
export function gradientCurve() {
  if (!(G.clearGlass > 0)) return [G.ease, [G.stop1, G.stop2, G.midpointBlend, G.chromaRichness]];
  return [[0.33, 0.33, 0.67, 0.67], [0.22, 0.62, 1.0, G.chromaRichness]];
}
export function gradientStops(P) {
  if (!(G.clearGlass > 0)) return P;
  tone.set(P.base).lerp(toneB.set(P.band1), G.lightTone);
  return { base: P.band2, band1: P.band1, band2: tone.clone(), band3: tone.clone() };
}
export function refreshGradientDials() { live.forEach(applyDials); }
export function eyeColor(key) { return (LAMP_PALETTES[G.palette[key]] || LAMP_PALETTES.green).band3; }

// One handle per part. center/scale map the part's local vertices into the unit sphere the pattern is
// painted on: the bowl + cone share one body space, the head gets its own.
export function gradientMaterial(key, isHead, center, scale, stencil) {
  if (!peerState) peerState = createPeerReflectionState();
  const h = createDippingMaterial(LAMP_PALETTES[G.palette[key]] || LAMP_PALETTES.green, envMap(), peerState, 99, { isHead });
  h.key = key; h.isHead = isHead;
  const m = h.material, uDip = { uDipCenter: { value: center.clone() }, uDipScale: { value: scale.clone() }, uViewTilt: viewTilt, uClearGlass: clearGlass };
  // Clear glass: the colour (pattern + diffuse) fades out with healthier's own 'dark end' weight (ps.darkMask) while the
  // glass reflections stay, and the surface turns see-through there. Premultiplied blend: out = rgb + behind * (1 - a).
  Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  Object.assign(m, stencil, { toneMapped: false, side: isHead ? THREE.DoubleSide : THREE.FrontSide });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r); Object.assign(sh.uniforms, uDip);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uDipCenter;\nuniform vec3 uDipScale;\nuniform mat3 uViewTilt;')
      .replace('vDipLocalPos = position;', 'vDipLocalPos = uViewTilt * ((position - uDipCenter) * uDipScale);')
      .replace('vDipWorldNormal = normalize(mat3(modelMatrix) * objectNormal);', 'vDipWorldNormal = normalize(uViewTilt * (mat3(modelMatrix) * objectNormal));');
    // healthier renders with NeutralToneMapping at exposure 1.04; apply it here so nothing else in the scene changes
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NEUTRAL_GLSL}\nuniform float uClearGlass;\nfloat dipClear = 0.0;`)
      .replace('totalEmissiveRadiance = coreRadiance + rimGlass * uGlow;', 'totalEmissiveRadiance = coreRadiance + rimGlass * uGlow;\n          dipClear = uClearGlass * smoothstep(0.0, 1.0, ps.darkMask);   // a long, even fade into clear')
      .replace('outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc * mix(', 'outgoingLight *= 1.0 - dipClear;\n outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc * mix(')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = rgNeutral(gl_FragColor.rgb);
        { float edge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);   // glass thickens toward the rim
          gl_FragColor.a = 1.0 - dipClear * (0.94 - 0.6 * edge); }`);
  };
  const cacheKey = m.customProgramCacheKey;
  m.customProgramCacheKey = () => cacheKey() + '-cone-guy';
  const dispose = m.dispose.bind(m);
  m.dispose = () => { live.delete(h); dispose(); };
  live.add(h); applyDials(h);
  return m;
}

// healthier advances patternTime by real seconds while "breathing" is on; the gradient drifts slowly.
export function tickRichGradient(camera) {
  if (camera) {   // tilt the pattern's 'up' so the camera's view direction reads as level, like healthier's eye-level shot
    camera.getWorldDirection(vD).negate(); vH.set(vD.x, 0, vD.z);
    if (vH.lengthSq() > 1e-6) { vH.normalize(); qTilt.setFromUnitVectors(vD, vH); qId.identity().slerp(qTilt, G.eyeLevel); viewTilt.value.setFromMatrix4(m4.makeRotationFromQuaternion(qId)); }
  }
  const now = performance.now() / 1000, dt = lastTick ? Math.min(0.1, now - lastTick) : 0; lastTick = now;
  if (G.breathing) patternTime += dt;
  live.forEach(h => { h.uniforms.uPatternTime.value = patternTime; });
}
