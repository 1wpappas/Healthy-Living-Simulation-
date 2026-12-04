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
  lightTone: 0.4,                        // clear glass order: deep tone -> colour -> light tone (base tinted this far toward the colour, never white) -> clear
  // 'twoTone' (v9): each guy fades from its own colour into a second palette colour, with a little clear at the very end
  // 'twoToneSolid' (v9.1): the same two colours with no clear, and none of healthier's darkening, so the blend stays clean
  // 'triTone' (v11, from Will's ref): flat three-colour gradients, top -> middle -> bottom on the body, the head the other way up
  triTone: { green: 'lime', red: 'sunset', orange: 'peach', blue: 'aqua', mint: 'violet' },
  triBlend: 0.4,                         // 0 = three straight bands meeting at the middle colour, 1 = one smooth curve through it
  secondTone: { green: 'blue', red: 'orange', orange: 'pink', blue: 'green', mint: 'pink' },
  twoToneClear: 0.6, twoToneClearStart: 0.72,
  solidLift: 0.25,                       // v9.1: how far the two ends lighten toward each colour's pale tone
  clearStyle: 'gradual',                 // which clear glass you made: 'whiteEnd' (v5: white -> colour -> deep -> clear), 'reordered' (v6: deep -> colour -> light -> clear), 'gradual' (v7: the same, one long even fade)
  headFromTop: true,
  flipHead: false, flipBody: false,
  cleanFade: true,                       // Will: no grey/black band where colour turns to clear. Dark tones are lifted to full brightness as they fade
                                         // (keeping their hue), and the studio reflection on the clear part follows Fresnel instead of a flat grey wash.
                                         // Off = the fade exactly as v5-v8 first shipped.      // Will: switches to turn the head / body gradient the other way up, in every look
  // v5.1 light reaction (0 = off, so v5-v8 stay exactly as they were). Will: the clear side had one even ring all round,
  // which read flat. These make the glass answer a key light instead: the rim thins where it faces the light and
  // thickens/tints away from it, light pools inside the glass opposite the key (as a real glass ball focuses it),
  // a sharp key highlight + soft sheen, and soft form shading across the colour.
  lightShade: 0, lightAngle: 128, rimByLight: 0.8, innerLight: 0.7, highlight: 0.9, formShade: 0.45,                     // clear glass + marble: the head's colour pools at the top and clears toward the bottom (Will)
  marble: 0,                             // 1 = glass marble (orbs): a clear glass shell around a swirled colour core that fades to clear
  marbleSwirl: 2.4, marbleRipple: 3, marbleTilt: 0.8,   // how hard the core's colour bands twist, ripple and lean
  marbleCore: 0.86,                      // core radius inside the shell
  marbleHaze: 0.6,                      // milky tint the shell picks up toward its rim
  marbleShine: 0.3,                      // how strongly the shell mirrors the studio
  stop1: DEFAULT_GRADIENT_SETTINGS.stop1, stop2: DEFAULT_GRADIENT_SETTINGS.stop2, midpointBlend: DEFAULT_GRADIENT_SETTINGS.midpointBlend,
  chromaRichness: DEFAULT_GRADIENT_SETTINGS.chromaRichness, crownGlow: DEFAULT_GRADIENT_SETTINGS.crownGlow,
  gradientShift: DEFAULT_GRADIENT_SETTINGS.gradientShift, headLift: DEFAULT_GRADIENT_SETTINGS.headLift, tiltSpread: DEFAULT_GRADIENT_SETTINGS.tiltSpread,
  ease: [...DEFAULT_GRADIENT_SETTINGS.ease],
  palette: { ...GRADIENT_PALETTE_FOR },
};
export const G_DEFAULTS = structuredClone(G);

const clearGlass = { value: 0 };          // shared by every gradient material and the glass floor
export const clearGlassUniform = clearGlass;
const clearShape = { value: new THREE.Vector2(0, 1) };   // x: where the fade to clear starts along healthier's dark-end weight; y: 1 = eased, 0 = straight
export const clearShapeUniform = clearShape;
export const clearFadeGLSL = (dm) => `(uClearShape.y > 0.5 ? smoothstep(uClearShape.x, 1.0, ${dm}) : ${dm})`;
const lightShade = { value: new THREE.Vector4() }, keyView = { value: new THREE.Vector3() };   // (amount, rim, inner, highlight) + key light in view space
const formShadeU = { value: 0 }, cleanFadeU = { value: 1 };
// Tri-tone sets (top, middle, bottom), sampled from Will's reference; peach and violet extend it for the other two guys
export const TRI_TONES = {
  aqua:   { label: 'Aqua → blue',     top: '#46eede', mid: '#2b9bf1', bot: '#0a35e8' },
  sunset: { label: 'Sunset',          top: '#f4bb39', mid: '#f1421b', bot: '#ef1b5f' },
  lime:   { label: 'Cyan → lime',     top: '#3cede9', mid: '#77f578', bot: '#d9f62f' },
  peach:  { label: 'Peach',           top: '#ffd86b', mid: '#ff7a4d', bot: '#ff3d8b' },
  violet: { label: 'Ice → violet',    top: '#7cf0ff', mid: '#8a7bff', bot: '#c93dff' },
};
const headFlip = { value: 1 }, bodyFlip = { value: 1 }, twoTone = { value: 0 };
export const twoToneUniform = twoTone;
export const bodyFlipUniform = bodyFlip;            // -1 turns the head's gradient upside down (colour from the top)
export const headFlipUniform = headFlip;
export const clearOn = () => G.clearGlass > 0 || G.marble > 0;
// Head flip: healthier paints the head along world up; this lets the axis point down instead. Shared by the guys and the floor.
export function patchHeadFlip(fs) {
  const a = '    axis = vec3(0.0, 1.0, 0.0);', b = 'PatternSample evalRichGradientLower(', c = '  float gradCoord = dot(sampleDir, axis);';
  const d = '  col = mix(col, richCol, jewelBell * clamp(chromaRichness, 0.0, 1.0));', e = '  float grad = mix(1.08, 0.87, smoothstep(0.0, 1.0, t));';
  if (![a, b, c, d, e].every(x => fs.includes(x))) throw new Error('rich gradient: healthier shader changed (gradient axis)');
  return fs.replace(b, 'uniform float uHeadFlip;\nuniform float uBodyFlip;\nuniform float uTwoTone;\n' + b).replace(a, '    axis = vec3(0.0, uHeadFlip, 0.0);')
    .replace(c, '  float gradCoord = dot(sampleDir, axis) * (isHead ? 1.0 : uBodyFlip);')
    // two tone (v9.1): healthier deepens the middle (jewel chroma) and darkens / dims the top (crown falloff, lower
    // transmission, dark-end mask). Built for one hue going light -> dark; across two hues it reads as mud. Switch those off.
    .replace(d, '  col = mix(col, richCol, jewelBell * clamp(chromaRichness, 0.0, 1.0) * (1.0 - uTwoTone));')
    .replace(e, e + '\n  if (uTwoTone > 0.5) { grad = 1.0; tr = 1.0; dMask = 0.0; }');
}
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
  h.applyPalette(gradientStops(P, h.key));
  u.uPatternMode.value = patternModeToIndex('Rich gradient');
  u.uFixedTopCap.value = 1;              // studio default
  const marble = h.marbleCapable && G.marble > 0;
  u.uPatternFlow.value = marble ? G.marbleSwirl : G.breathing ? 1 : 0;   // marble: a strong static swirl even with breathing off
  u.uArtisanal.value = marble ? G.marbleRipple : 0.35;
  h.uMarble.value = marble ? 1 : 0;
  const [ease, stops] = gradientCurve(); u.uGradientEase.value.set(...ease); u.uGradientStops.value.set(...stops);
  u.uGradientStyle.value.set(G.crownGlow, G.gradientShift, G.headLift, marble ? G.marbleTilt : G.tiltSpread);
  u.uGlow.value = G.glow; u.uContrast.value = G.contrast; u.uLayerGradient.value = G.layerGradient;
  u.uWarmth.value = G.bulbWarmth; u.uEdgeSoftness.value = G.bandSoftness;
  u.uPeerReflection.value = 0;           // healthier ray-traces 5 neighbour spheres; a crowd of cone guys would need far more slots
  u.uSolidOpal.value = 0;                // headPattern: true
  u.uSceneBg.value.copy(bg); u.uBgLuminance.value = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
  const slot = Math.max(0, LINEUP.indexOf(G.palette[h.key]));
  u.uPatternSeed.value = slot + 1 + (h.isHead ? 0.37 : 0);
  h.material.clearcoat = marble ? 0.001 : Math.max(0.001, G.glassGloss);   // marble: the shell carries the gloss (never 0: the clear-glass fade lives in the clearcoat branch)
  clearGlass.value = G.marble > 0 ? 1 : G.clearStyle === 'twoToneSolid' || G.clearStyle === 'triTone' ? 0 : G.clearStyle === 'twoTone' ? G.clearGlass * G.twoToneClear : G.clearGlass; h.material.transparent = clearOn();
  headFlip.value = (clearOn() && G.headFromTop ? -1 : 1) * (G.flipHead ? -1 : 1);
  bodyFlip.value = G.flipBody ? -1 : 1; twoTone.value = clearOn() && G.marble <= 0 && (G.clearStyle === 'twoToneSolid' || G.clearStyle === 'triTone') ? 1 : 0; cleanFadeU.value = G.cleanFade ? 1 : 0;
  lightShade.value.set(G.lightShade, G.rimByLight, G.innerLight, G.highlight); formShadeU.value = G.formShade;
  { const a = G.lightAngle * Math.PI / 180; keyView.value.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.55).normalize(); }
  h.uTintA.value.set(P.band1); h.uTintB.value.set(P.band2);
  const st = G.marble > 0 ? 'gradual' : G.clearStyle;
  clearShape.value.set(st === 'reordered' ? 0.3 : st === 'twoTone' ? G.twoToneClearStart : 0, st === 'whiteEnd' ? 0 : 1);
  h.material.envMapIntensity = DEFAULT_LAMP.envIntensity * (0.2 + 0.8 * G.glassGloss);
}
// With clear glass on, the stops are reordered so the gradient runs deep tone -> colour -> light tone -> clear
// (Will: the white end read as fake). Same palette colours, no new ones: the light tone is the base pulled toward band1.
const tone = new THREE.Color(), toneB = new THREE.Color();
// Clear glass wants one long, even fade (Will: 'such a harsh line'), so it swaps healthier's eased, piecewise stops for a
// straight ease and the fully smooth Bezier blend of the four stops (midpointBlend 1), spread over the whole sphere.
export function gradientCurve() {
  if (clearOn() && G.marble <= 0 && G.clearStyle === 'triTone') return [[0.33, 0.33, 0.67, 0.67], [0.47, 0.53, G.triBlend, 0]];
  if (!clearOn() || (G.marble <= 0 && G.clearStyle !== 'gradual' && G.clearStyle !== 'twoToneSolid')) return [G.ease, [G.stop1, G.stop2, G.midpointBlend, G.chromaRichness]];
  return [[0.33, 0.33, 0.67, 0.67], [0.22, 0.62, 1.0, G.chromaRichness]];
}
export function gradientStops(P, key) {
  if (!clearOn() || (G.marble <= 0 && G.clearStyle === 'whiteEnd')) return P;
  if (G.marble <= 0 && G.clearStyle === 'triTone') {   // bottom -> middle -> middle -> top (t runs up the body)
    const T = TRI_TONES[G.triTone[key]] || TRI_TONES.aqua, mid = new THREE.Color(T.mid);
    return { base: new THREE.Color(T.bot), band1: mid, band2: mid.clone(), band3: new THREE.Color(T.top) };
  }
  if (G.marble <= 0 && G.clearStyle === 'twoToneSolid') {   // own colour (a touch lighter) -> own colour -> second colour -> second colour, lighter
    const Q = LAMP_PALETTES[G.secondTone[key]] || P;
    return { base: tone.set(P.band1).lerp(toneB.set(P.base), G.solidLift).clone(), band1: new THREE.Color(P.band1), band2: new THREE.Color(Q.band1),
      band3: tone.set(Q.band1).lerp(toneB.set(Q.base), G.solidLift * 1.6).clone() };
  }
  if (G.marble <= 0 && G.clearStyle === 'twoTone') {   // own deep tone -> own colour -> second colour -> second colour's light tone (-> a little clear)
    const Q = LAMP_PALETTES[G.secondTone[key]] || P;
    tone.set(Q.base).lerp(toneB.set(Q.band1), G.lightTone);
    return { base: P.band2, band1: P.band1, band2: Q.band1, band3: tone.clone() };
  }
  tone.set(P.base).lerp(toneB.set(P.band1), G.lightTone);
  return { base: P.band2, band1: P.band1, band2: tone.clone(), band3: tone.clone() };
}
export function refreshGradientDials() { live.forEach(applyDials); shells.forEach(applyShell); }
export function eyeColor(key) { return (LAMP_PALETTES[G.palette[key]] || LAMP_PALETTES.green).band3; }

// One handle per part. center/scale map the part's local vertices into the unit sphere the pattern is
// painted on: the bowl + cone share one body space, the head gets its own.
export function gradientMaterial(key, isHead, center, scale, stencil, opts = {}) {
  if (!peerState) peerState = createPeerReflectionState();
  const h = createDippingMaterial(LAMP_PALETTES[G.palette[key]] || LAMP_PALETTES.green, envMap(), peerState, 99, { isHead });
  h.key = key; h.isHead = isHead; h.marbleCapable = Boolean(opts.marble); h.uMarble = { value: 0 };
  h.uTintA = { value: new THREE.Color() }; h.uTintB = { value: new THREE.Color() };
  const m = h.material, uDip = { uDipCenter: { value: center.clone() }, uDipScale: { value: scale.clone() }, uViewTilt: viewTilt, uClearGlass: clearGlass, uClearShape: clearShape, uHeadFlip: headFlip, uBodyFlip: bodyFlip, uTwoTone: twoTone, uCleanFade: cleanFadeU, uMarble: h.uMarble,
    uLightShade: lightShade, uKeyView: keyView, uFormShade: formShadeU, uTintA: h.uTintA, uTintB: h.uTintB };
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
    sh.fragmentShader = patchHeadFlip(sh.fragmentShader).replace('#include <common>', `#include <common>\n${NEUTRAL_GLSL}\nuniform float uClearGlass;\nuniform vec2 uClearShape;\nuniform float uMarble;\nuniform float uCleanFade;\nuniform vec4 uLightShade;\nuniform vec3 uKeyView;\nuniform float uFormShade;\nuniform vec3 uTintA;\nuniform vec3 uTintB;\nfloat dipClear = 0.0;`)
      .replace('totalEmissiveRadiance = coreRadiance + rimGlass * uGlow;', 'totalEmissiveRadiance = coreRadiance + rimGlass * uGlow;\n          dipClear = uClearGlass * ' + clearFadeGLSL('ps.darkMask') + ';')
      .replace('outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc * mix(', `{ float mx = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);   // clean fade: lift the dark tone toward full brightness as it fades, so it never reads grey
   vec3 lifted = outgoingLight * (0.92 / max(mx, 0.02));
   outgoingLight = mix(outgoingLight, lifted, uCleanFade * smoothstep(0.0, 0.55, dipClear) * step(mx, 0.92)); }
 outgoingLight *= 1.0 - dipClear;
 outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc * mix(`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = rgNeutral(gl_FragColor.rgb);
        { float edge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);   // glass thickens toward the rim
          gl_FragColor.a = 1.0 - dipClear * (0.94 - 0.6 * edge);
          if (uCleanFade > 0.0 && uLightShade.x <= 0.0) {   // clean fade: the studio reflection on the clear part follows Fresnel (clear face-on)
            float ndvO = clamp(dot(normalize(normal), isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)), 0.0, 1.0);
            float fres = 0.15 + 0.85 * pow(1.0 - ndvO, 1.6);
            gl_FragColor.rgb *= mix(1.0, fres, uCleanFade * dipClear * dipClear);
            gl_FragColor.a = 1.0 - dipClear * (0.94 - 0.6 * mix(edge, pow(1.0 - ndvO, 3.0), uCleanFade));
          }
          if (uLightShade.x > 0.0) {   // v5.1 light reaction
            // the world camera is orthographic: every pixel looks straight down -z (vViewPosition is not the view ray there)
            vec3 n = normalize(normal), v = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), L = normalize(uKeyView);
            float ndv = clamp(dot(n, v), 0.0, 1.0), lit = dot(n, L) * 0.5 + 0.5, k = uLightShade.x;
            edge = pow(1.0 - ndv, 3.0);
            vec2 nd = length(n.xy) > 1e-4 ? normalize(n.xy) : vec2(0.0), ld = normalize(L.xy);
            float away = dot(nd, -ld) * 0.5 + 0.5;                       // 1 on the side of the disc facing away from the key
            // 0. see-through middle: the flat grey wash on the clear side was the studio reflection at full strength
            //    everywhere; real glass reflects little face-on and a lot at grazing angles (Fresnel)
            gl_FragColor.rgb *= mix(1.0, 0.12 + 0.88 * pow(1.0 - ndv, 1.6), dipClear * k);
            // 1. the rim: not one even ring. Thin and bright toward the light, thicker and colour-tinted away from it.
            float rimA = dipClear * 0.6 * edge * mix(1.0, mix(0.25, 1.35, away), uLightShade.y * k);
            vec3 tint = mix(uTintA, uTintB, 0.45);
            gl_FragColor.rgb += dipClear * k * uLightShade.y * edge * (mix(vec3(0.0), tint * 0.22, away) + vec3(0.1) * (1.0 - away));   // lit side: a thin bright edge; far side: a deeper, colour-tinted edge
            gl_FragColor.a = mix(gl_FragColor.a, 1.0 - dipClear * 0.94 + rimA, k);
            // 2. inner light: a glass ball focuses the key into a soft glow on the inside of its far side
            float band = smoothstep(0.08, 0.45, 1.0 - ndv) * (1.0 - smoothstep(0.7, 0.98, 1.0 - ndv));
            float pool = band * pow(away, 3.0) * uLightShade.z * k;
            vec3 poolCol = mix(vec3(1.0), tint, 0.55) * pool * mix(0.55, 1.0, dipClear);
            gl_FragColor.rgb += poolCol; gl_FragColor.a += pool * 0.18 * dipClear;
            // 3. form shading across the colour: a soft terminator so the coloured side has volume
            gl_FragColor.rgb *= mix(1.0, mix(0.7, 1.06, smoothstep(0.0, 1.0, lit)), uFormShade * k * (1.0 - dipClear));
            // 4. highlights: a crisp key highlight and a broad soft sheen
            vec3 hv = normalize(L + v);
            float nh = max(dot(n, hv), 0.0), spec = pow(nh, 1400.0) * 1.1 + pow(nh, 60.0) * 0.07;
            spec *= uLightShade.w * k;
            gl_FragColor.rgb += vec3(spec); gl_FragColor.a = clamp(gl_FragColor.a + spec * dipClear, 0.0, 1.0);
          }
          // marble core: no hard silhouette, the colour thins out toward its rim like a cloud inside glass (premultiplied)
          gl_FragColor *= mix(1.0, smoothstep(0.02, 0.62, 1.0 - pow(edge, 0.3333)), uMarble); }`);
  };
  const cacheKey = m.customProgramCacheKey;
  m.customProgramCacheKey = () => cacheKey() + '-cone-guy-2';
  const dispose = m.dispose.bind(m);
  m.dispose = () => { live.delete(h); dispose(); };
  live.add(h); applyDials(h);
  return m;
}

// Glass marble shell: a clear, glossy sphere around the core. Black diffuse, so it adds only reflections, plus a milky
// tint of the guy's light tone toward the rim (premultiplied, so the middle stays see-through).
const shells = new Set();
function applyShell(sh) {
  const P = LAMP_PALETTES[G.palette[sh.key]] || LAMP_PALETTES.green;
  sh.uTint.value.set(P.band1).lerp(toneB.set(P.band2), 0.3);   // the rim picks up the guy's colour sh.uHaze.value = G.marbleHaze;
  sh.mat.envMapIntensity = DEFAULT_LAMP.envIntensity * G.marbleShine;
}
export function marbleShell(key) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
    envMap: envMap(), transparent: true, depthWrite: false, toneMapped: false, ior: 1.5, specularIntensity: 1 });
  Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const sh = { key, mat, uTint: { value: new THREE.Color() }, uHaze: { value: 0.35 } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTint: sh.uTint, uHaze: sh.uHaze });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NEUTRAL_GLSL}\nuniform vec3 uTint;\nuniform float uHaze;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), fr = pow(1.0 - ndv, 2.5);
          vec3 refl = rgNeutral(gl_FragColor.rgb);
          float a = 0.03 + 0.5 * fr * uHaze;   // thin in the middle, thicker glass at the rim
          gl_FragColor = vec4(refl + uTint * a * 0.6, clamp(a, 0.0, 0.9)); }`);   // the rim tints a little darker than a white backdrop, so the glass reads
  };
  mat.customProgramCacheKey = () => 'marble-shell';
  const dispose = mat.dispose.bind(mat);
  mat.dispose = () => { shells.delete(sh); dispose(); };
  shells.add(sh); applyShell(sh);
  return mat;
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
