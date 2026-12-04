// Rich gradient glass material, bundled unchanged from diego-segura/healthier @ afa6eb2:
//   app/sandbox/glowing-spheres/{dipping-material,pattern-shader,palettes,floor-surface}.ts + createGlassStudioEnvironment (glowing-scene.tsx).
// Regenerate with tools/build-rich-gradient.sh. Do not hand-edit: the theme adapter lives in ../rich-gradient-theme.js.
// entry.ts
import * as THREE4 from "three";

// healthier/app/sandbox/glowing-spheres/dipping-material.ts
import * as THREE from "three";

// healthier/app/sandbox/glowing-spheres/pattern-shader.ts
var MAX_PEER_SPHERES = 10;
var SHARED_PATTERN_GLSL = (
  /* glsl */
  `
#ifndef SHARED_SPHERE_PATTERN_GLSL
#define SHARED_SPHERE_PATTERN_GLSL

#define MAX_PEER_SPHERES ${MAX_PEER_SPHERES}

struct PatternSample {
  vec3 albedo;
  float trans;
  float bandGrad;
  float chromaPull;
  float colorMask;
  float darkMask;
};

float hash11(float n) {
  return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
}

mat3 seedFrame(float seed) {
  float a = hash11(seed * 1.37 + 0.7) * 6.2831853;
  float b = (hash11(seed * 2.91 + 4.1) - 0.5) * 2.0;
  float c = hash11(seed * 4.13 + 9.3) * 6.2831853;
  float ca = cos(a), sa = sin(a);
  float cb = cos(b), sb = sin(b);
  float cc = cos(c), sc = sin(c);
  mat3 ry = mat3(ca, 0.0, sa, 0.0, 1.0, 0.0, -sa, 0.0, ca);
  mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, cb, -sb, 0.0, sb, cb);
  mat3 rz = mat3(cc, -sc, 0.0, sc, cc, 0.0, 0.0, 0.0, 1.0);
  return ry * rx * rz;
}

void pickBodyTone(
  int idx,
  vec3 c0, vec3 c1, vec3 c2,
  float upperAtten,
  out vec3 col, out float tr, out float cMask, out float dMask
) {
  if (idx == 0) {
    col = c0; tr = 0.96; cMask = 0.0; dMask = 0.0;
  } else if (idx == 1) {
    col = c1; tr = 0.98; cMask = 1.0; dMask = 0.0;
  } else {
    col = c2; tr = upperAtten; cMask = 1.0; dMask = 1.0;
  }
}

vec3 evalKelvinBulb(float warmth) {
  vec3 coolBulb = vec3(0.62, 0.84, 1.18);
  vec3 neutralBulb = vec3(1.02, 0.95, 0.84);
  vec3 amberBulb = vec3(1.24, 0.54, 0.13);
  return warmth < 0.4
    ? mix(coolBulb, neutralBulb, warmth / 0.4)
    : mix(neutralBulb, amberBulb, (warmth - 0.4) / 0.6);
}

vec3 warpPatternDir(vec3 p, float seed, float flowTime, float flowAmt) {
  if (flowAmt <= 0.001) return p;

  float ph = hash11(seed * 3.71 + 1.9) * 6.2831853;
  float ph2 = hash11(seed * 6.13 + 4.7) * 6.2831853;
  float t1 = flowTime * (0.48 + hash11(seed * 2.17) * 0.22) + ph;
  float t2 = flowTime * (0.31 + hash11(seed * 4.53) * 0.18) + ph2;

  // Non-parallel helical twist varying with latitude so stripes gently curve & shift like fluid blown glass.
  float twist = (0.36 * sin(t1) + 0.16 * sin(t2 * 1.3 + 1.1)) * (p.y + 0.25 * sin(t2)) * flowAmt;
  float ct = cos(twist), st = sin(twist);
  vec3 q = vec3(p.x * ct - p.z * st, p.y, p.x * st + p.z * ct);

  // Seamless 3D harmonic breathing warp breaking strict parallelism.
  vec3 drift = vec3(
    sin(q.y * 2.4 + t1 * 0.9) * 0.11 + cos(q.z * 2.1 - t2) * 0.07,
    sin(q.x * 2.2 - t1 * 0.85) * 0.13 + sin(q.z * 2.5 + t2 * 1.1) * 0.08,
    cos(q.x * 2.3 + t2 * 0.95) * 0.11 + sin(q.y * 2.0 - t1 * 0.7) * 0.07
  );

  // Gentle slow breathing sway around Y so static Spheros stay subtly alive.
  float yaw = (0.28 * sin(t2 * 0.85) + 0.12 * cos(t1 * 0.6)) * flowAmt;
  float cy = cos(yaw), sy = sin(yaw);
  vec3 w = normalize(q + drift * flowAmt);
  return normalize(vec3(w.x * cy - w.z * sy, w.y, w.x * sy + w.z * cy));
}

void applyWorldTopCap(
  inout PatternSample res,
  float capY,
  bool useDerivatives,
  float edgeSoft,
  float bandShift,
  vec3 c3,
  float crownAtten,
  float layerGrad
) {
  // When fixedTopCap is enabled, capY = worldN.y (stays locked on top while lower graphics roll);
  // when disabled, capY = wp.y (rolls and breathes right along with the rest of the sphere pattern).
  float capEdge = 0.50 - bandShift * 0.5;
  float capAA = max(useDerivatives ? fwidth(capY) * 1.25 : 0.02, edgeSoft * 2.0);
  float capMask = smoothstep(capEdge - capAA, capEdge + capAA, capY);
  float uCap = clamp((capY - capEdge) / max(0.01, 1.0 - capEdge), 0.0, 1.0);
  float capGrad = mix(1.14, 0.84, uCap);
  float capRimGlow = exp(-abs(capY - capEdge) * 28.0) * 0.032;

  res.albedo = mix(res.albedo, c3, capMask);
  res.trans = mix(res.trans, crownAtten, capMask) + capRimGlow;
  res.bandGrad = mix(res.bandGrad, mix(1.0, capGrad, layerGrad), capMask);
  res.chromaPull = mix(res.chromaPull, 0.14 * uCap, capMask);
  res.colorMask = max(res.colorMask, capMask);
  res.darkMask = max(res.darkMask, capMask);
}

PatternSample evalGraphicCirclesLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2,
  float upperAtten,
  float layerGrad
) {
  PatternSample res;
  mat3 basis = seedFrame(seed);
  vec3 lp = basis * p;

  float j1 = (hash11(seed * 3.1 + 1.2) - 0.5) * 0.32;
  float j2 = (hash11(seed * 5.7 + 2.8) - 0.5) * 0.32;
  float j3 = (hash11(seed * 7.3 + 5.4) - 0.5) * 0.28;

  vec3 d1 = normalize(vec3(0.76 + j1, 0.34, 0.54 - j2));
  vec3 d2 = normalize(vec3(-0.62 + j2, 0.24, -0.72 + j1));
  vec3 d3 = normalize(vec3(-0.24 + j3, -0.58, 0.77 + j1));

  float r1 = 0.28 + (hash11(seed * 1.9 + 6.1) - 0.5) * 0.08;
  float r2 = 0.42 + (hash11(seed * 2.7 + 8.3) - 0.5) * 0.08;
  float r3 = 0.52 + (hash11(seed * 6.1 + 1.9) - 0.5) * 0.08;

  float s1 = dot(lp, d1);
  float s2 = dot(lp, d2);
  float s3 = dot(lp, d3);

  float aa1 = max(useDerivatives ? fwidth(s1) * 1.2 : 0.018, edgeSoft * 1.8);
  float aa2 = max(useDerivatives ? fwidth(s2) * 1.2 : 0.018, edgeSoft * 1.8);
  float aa3 = max(useDerivatives ? fwidth(s3) * 1.2 : 0.018, edgeSoft * 1.8);

  float w1 = smoothstep(r1 - aa1, r1 + aa1, s1);
  float w2 = smoothstep(r2 - aa2, r2 + aa2, s2);
  float w3 = smoothstep(r3 - aa3, r3 + aa3, s3);

  vec3 col = c0;
  float tr = 0.96;
  float cMask = 0.0;
  float dMask = 0.0;
  float grad = mix(1.04, 0.96, clamp(0.5 - lp.y * 0.5, 0.0, 1.0));
  float cPull = 0.0;

  float u3 = clamp((s3 - r3) / max(0.01, 1.0 - r3), 0.0, 1.0);
  col = mix(col, c1, w3);
  tr = mix(tr, 0.98, w3);
  cMask = max(cMask, w3);
  grad = mix(grad, mix(1.13, 0.87, u3), w3);
  cPull = mix(cPull, 0.13 * u3, w3);

  float u1 = clamp((s1 - r1) / max(0.01, 1.0 - r1), 0.0, 1.0);
  vec3 col1 = mix(c1, c2, w3);
  float tr1 = mix(0.98, upperAtten, w3);
  col = mix(col, col1, w1);
  tr = mix(tr, tr1, w1);
  cMask = max(cMask, w1);
  dMask = max(dMask, w1 * w3);
  grad = mix(grad, mix(1.15, 0.85, u1), w1);
  cPull = mix(cPull, 0.14 * u1, w1);

  float u2 = clamp((s2 - r2) / max(0.01, 1.0 - r2), 0.0, 1.0);
  col = mix(col, c2, w2);
  tr = mix(tr, upperAtten, w2);
  cMask = max(cMask, w2);
  dMask = max(dMask, w2);
  grad = mix(grad, mix(1.16, 0.84, u2), w2);
  cPull = mix(cPull, 0.15 * u2, w2);

  float rimGlow = exp(-abs(s1 - r1) * 24.0) * 0.045 + exp(-abs(s2 - r2) * 24.0) * 0.03;

  res.albedo = col;
  res.trans = tr + rimGlow;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = cMask;
  res.darkMask = dMask;
  return res;
}

PatternSample evalQuartersLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2,
  float upperAtten,
  float layerGrad
) {
  PatternSample res;
  mat3 basis = seedFrame(seed * 1.13 + 2.7);
  vec3 rp = basis * p;

  float aaY = max(useDerivatives ? fwidth(rp.y) * 1.2 : 0.018, edgeSoft * 1.8);
  float aaX = max(useDerivatives ? fwidth(rp.x) * 1.2 : 0.018, edgeSoft * 1.8);

  float upperMask = smoothstep(-aaY, aaY, rp.y);
  float q2Mask = smoothstep(-aaX, aaX, rp.x);

  int perm = int(mod(floor(abs(seed) * 1.0001), 3.0));
  int tH = 0, tQ1 = 1, tQ2 = 2;
  if (perm == 1) { tH = 1; tQ1 = 0; tQ2 = 2; }
  else if (perm == 2) { tH = 2; tQ1 = 0; tQ2 = 1; }

  vec3 colH, colQ1, colQ2;
  float trH, trQ1, trQ2;
  float cmH, cmQ1, cmQ2;
  float dmH, dmQ1, dmQ2;
  pickBodyTone(tH, c0, c1, c2, upperAtten, colH, trH, cmH, dmH);
  pickBodyTone(tQ1, c0, c1, c2, upperAtten, colQ1, trQ1, cmQ1, dmQ1);
  pickBodyTone(tQ2, c0, c1, c2, upperAtten, colQ2, trQ2, cmQ2, dmQ2);

  vec3 qCol = mix(colQ1, colQ2, q2Mask);
  float qTr = mix(trQ1, trQ2, q2Mask);
  float qCm = mix(cmQ1, cmQ2, q2Mask);
  float qDm = mix(dmQ1, dmQ2, q2Mask);

  vec3 col = mix(colH, qCol, upperMask);
  float tr = mix(trH, qTr, upperMask);
  float cMask = mix(cmH, qCm, upperMask);
  float dMask = mix(dmH, qDm, upperMask);

  float uH = clamp(-rp.y, 0.0, 1.0);
  float uQ = clamp(abs(rp.x) * 0.58 + max(rp.y, 0.0) * 0.42, 0.0, 1.0);
  float gH = mix(1.0 + 0.10 * cmH + 0.04, 1.0 - 0.10 * cmH - 0.04, uH);
  float gQ = mix(1.14, 0.86, uQ);
  float grad = mix(gH, mix(1.045, 0.955, uQ) * (1.0 - qCm) + gQ * qCm, upperMask);
  float cPull = mix(0.12 * uH * cmH, 0.15 * uQ * qCm, upperMask);

  float seamGlow = exp(-abs(rp.y) * 28.0) * 0.05 + upperMask * exp(-abs(rp.x) * 28.0) * 0.04;

  res.albedo = col;
  res.trans = tr + seamGlow;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = cMask;
  res.darkMask = dMask;
  return res;
}

PatternSample evalOrbitalBandLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2,
  float upperAtten,
  float layerGrad
) {
  // Motif 0: Sculptural tilted equatorial belt (c1) flanked by a crisp deep accent ribbon (c2) over c0.
  PatternSample res;
  mat3 basis = seedFrame(seed * 1.41 + 0.6);
  vec3 lp = basis * p;
  float v = lp.y;
  float aa = max(useDerivatives ? fwidth(v) * 1.2 : 0.018, edgeSoft * 1.8);

  float midBelt = smoothstep(-0.24 - aa, -0.24 + aa, v) * (1.0 - smoothstep(0.28 - aa, 0.28 + aa, v));
  float deepBand = smoothstep(0.28 - aa, 0.28 + aa, v);

  vec3 col = mix(c0, c1, midBelt);
  col = mix(col, c2, deepBand);

  float tr = mix(0.96, 0.98, midBelt);
  tr = mix(tr, upperAtten, deepBand);

  float uMid = clamp((v + 0.24) / 0.52, 0.0, 1.0);
  float uDeep = clamp((v - 0.28) / 0.72, 0.0, 1.0);
  float grad = mix(mix(1.04, 0.96, clamp((v + 1.0) / 0.76, 0.0, 1.0)), mix(1.14, 0.86, uMid), midBelt);
  grad = mix(grad, mix(1.16, 0.84, uDeep), deepBand);

  float cPull = mix(0.0, 0.13 * uMid, midBelt);
  cPull = mix(cPull, 0.15 * uDeep, deepBand);

  float seam = exp(-abs(v + 0.24) * 30.0) * 0.05 + exp(-abs(v - 0.28) * 30.0) * 0.04;

  res.albedo = col;
  res.trans = tr + seam;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = max(midBelt, deepBand);
  res.darkMask = deepBand;
  return res;
}

PatternSample evalTwinLensLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2,
  float upperAtten,
  float layerGrad
) {
  // Motif 3: Oversized vivid portal (c1) with an eccentric overlapping deep crescent lens (c2) over c0.
  PatternSample res;
  mat3 basis = seedFrame(seed * 1.73 + 3.2);
  vec3 lp = basis * p;

  vec3 dA = normalize(vec3(0.68, 0.14, 0.72));
  vec3 dB = normalize(vec3(0.24, -0.32, 0.92));
  vec3 dC = normalize(vec3(-0.78, -0.18, -0.60));

  float sA = dot(lp, dA);
  float sB = dot(lp, dB);
  float sC = dot(lp, dC);

  float aaA = max(useDerivatives ? fwidth(sA) * 1.2 : 0.018, edgeSoft * 1.8);
  float aaB = max(useDerivatives ? fwidth(sB) * 1.2 : 0.018, edgeSoft * 1.8);
  float aaC = max(useDerivatives ? fwidth(sC) * 1.2 : 0.018, edgeSoft * 1.8);

  float wA = smoothstep(0.18 - aaA, 0.18 + aaA, sA);
  float wB = smoothstep(0.46 - aaB, 0.46 + aaB, sB);
  float wC = smoothstep(0.32 - aaC, 0.32 + aaC, sC);

  vec3 col = mix(c0, c1, wA);
  col = mix(col, c2, max(wB, wC));

  float tr = mix(0.96, 0.98, wA);
  tr = mix(tr, upperAtten, max(wB, wC));

  float uA = clamp((sA - 0.18) / 0.82, 0.0, 1.0);
  float uB = clamp((sB - 0.46) / 0.54, 0.0, 1.0);
  float grad = mix(mix(1.04, 0.96, clamp(0.5 - lp.y * 0.5, 0.0, 1.0)), mix(1.14, 0.86, uA), wA);
  grad = mix(grad, mix(1.16, 0.84, uB), max(wB, wC));

  float cPull = mix(0.0, 0.13 * uA, wA);
  cPull = mix(cPull, 0.15 * uB, max(wB, wC));

  float seam = exp(-abs(sA - 0.18) * 26.0) * 0.045 + exp(-abs(sB - 0.46) * 26.0) * 0.035;

  res.albedo = col;
  res.trans = tr + seam;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = max(wA, max(wB, wC));
  res.darkMask = max(wB, wC);
  return res;
}

PatternSample evalRibbonDiscLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2,
  float upperAtten,
  float layerGrad
) {
  // Motif 4: Bold diagonal meridian ribbon (c1) intersecting a contrasting deep polar disc (c2) over c0.
  PatternSample res;
  mat3 basis = seedFrame(seed * 2.11 + 5.1);
  vec3 lp = basis * p;

  float ribbonCoord = lp.x * 0.82 + lp.y * 0.57;
  float aaR = max(useDerivatives ? fwidth(ribbonCoord) * 1.2 : 0.018, edgeSoft * 1.8);
  float ribbon = smoothstep(-0.32 - aaR, -0.32 + aaR, ribbonCoord) * (1.0 - smoothstep(0.32 - aaR, 0.32 + aaR, ribbonCoord));

  vec3 discDir = normalize(vec3(-0.62, -0.38, 0.68));
  float sD = dot(lp, discDir);
  float aaD = max(useDerivatives ? fwidth(sD) * 1.2 : 0.018, edgeSoft * 1.8);
  float disc = smoothstep(0.34 - aaD, 0.34 + aaD, sD);

  vec3 col = mix(c0, c1, ribbon);
  col = mix(col, c2, disc);

  float tr = mix(0.96, 0.98, ribbon);
  tr = mix(tr, upperAtten, disc);

  float uR = clamp((ribbonCoord + 0.32) / 0.64, 0.0, 1.0);
  float uD = clamp((sD - 0.34) / 0.66, 0.0, 1.0);
  float grad = mix(mix(1.04, 0.96, clamp(0.5 - lp.y * 0.5, 0.0, 1.0)), mix(1.14, 0.86, uR), ribbon);
  grad = mix(grad, mix(1.16, 0.84, uD), disc);

  float cPull = mix(0.0, 0.13 * uR, ribbon);
  cPull = mix(cPull, 0.15 * uD, disc);

  float seam = exp(-abs(abs(ribbonCoord) - 0.32) * 28.0) * 0.045 + exp(-abs(sD - 0.34) * 26.0) * 0.035;

  res.albedo = col;
  res.trans = tr + seam;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = max(ribbon, disc);
  res.darkMask = disc;
  return res;
}

PatternSample evalSixPoleRingsLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2, vec3 c3,
  float upperAtten,
  float crownAtten,
  float layerGrad,
  float fixedTopCap
) {
  // Six cube-face poles (+X, -X, +Y, -Y, +Z, -Z): north/south plus four poles around the equator.
  // At default seed (1..5), keep poles squarely aligned to the sphere's cube axes; Shuffle rotates the frame.
  PatternSample res;
  float shuffleIndex = floor((abs(seed) - 0.999) / 6.0);
  vec3 lp = shuffleIndex >= 1.0 ? (seedFrame(seed * 1.29 + 0.4) * p) : p;

  vec3 ap = abs(lp);
  float maxDot = max(ap.x, max(ap.y, ap.z));
  // Spherical angular distance from nearest cube pole: 0 at pole, 0.7854 (45 deg) where neighbors kiss,
  // 0.9553 (54.74 deg) at the 8 cube corners where three expanding rings converge.
  float theta = acos(clamp(maxDot, 0.0, 1.0));
  float r = theta / 0.9553166;

  float aa = max(useDerivatives ? fwidth(r) * 1.25 : 0.022, edgeSoft * 2.2);

  // Bold, minimal 3-zone radial expansion from each of the 6 poles:
  // [0.00..0.52] large sculptural cap-like pole circle (c3/c2)
  // [0.52..0.82] single wide vibrant color stripe expanding right until neighboring poles kiss at 45 deg (c1)
  // [0.82..1.00] luminous pastel 3-pointed corner cushions where three expanding rings meet (c0)
  float m1 = smoothstep(0.52 - aa, 0.52 + aa, r);
  float m2 = smoothstep(0.82 - aa, 0.82 + aa, r);

  vec3 dotCol = mix(c3, c2, fixedTopCap);
  float dotTr = mix(crownAtten, upperAtten, fixedTopCap);

  vec3 col = mix(dotCol, c1, m1);
  col = mix(col, c0, m2);

  float tr = mix(dotTr, 0.98, m1);
  tr = mix(tr, 0.96, m2);

  float u0 = clamp(r / 0.52, 0.0, 1.0);
  float u1 = clamp((r - 0.52) / 0.30, 0.0, 1.0);
  float u2 = clamp((r - 0.82) / 0.18, 0.0, 1.0);

  float grad = mix(mix(1.14, 0.86, u0), mix(1.14, 0.86, u1), m1);
  grad = mix(grad, mix(1.04, 0.96, u2), m2);

  float cPull = mix(0.15 * u0, 0.13 * u1, m1);
  cPull = mix(cPull, 0.0, m2);

  float cMask = mix(1.0, 0.0, m2);
  float dMask = 1.0 - m1;

  float seam =
    exp(-abs(r - 0.52) * 28.0) * 0.045 +
    exp(-abs(r - 0.82) * 28.0) * 0.05;

  res.albedo = col;
  res.trans = tr + seam;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = cMask;
  res.darkMask = dMask;
  return res;
}

PatternSample evalVerticalStripesLower(
  vec3 p,
  float seed,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2, vec3 c3,
  float upperAtten,
  float crownAtten,
  float layerGrad
) {
  // Directional vertical stripes in the sphere's own local facing frame (local +Z = forward nose,
  // local x = 0 = center vertical meridian): darkest stripe (c3) runs right down the center line
  // denoting travel & gaze direction, stepping progressively lighter (c2 -> c1 -> c0) to both flanks.
  PatternSample res;
  vec3 lp = p;
  float shuffleIndex = floor((abs(seed) - 0.999) / 6.0);
  if (shuffleIndex >= 1.0) {
    float a = (hash11(seed * 2.13 + 0.7) - 0.5) * 0.55;
    float ca = cos(a), sa = sin(a);
    lp.xy = mat2(ca, -sa, sa, ca) * lp.xy;
  }

  float ax = abs(lp.x);
  float aa = max(useDerivatives ? fwidth(ax) * 1.25 : 0.02, edgeSoft * 2.0);

  // Balanced vertical bands stepping outward from center meridian (0.0) to left/right flanks (1.0):
  // [0.00..0.22] darkest center stripe (c3) -> [0.22..0.48] deep (c2) -> [0.48..0.74] vibrant (c1) -> [0.74..1.00] pastel edge (c0).
  float m1 = smoothstep(0.22 - aa, 0.22 + aa, ax);
  float m2 = smoothstep(0.48 - aa, 0.48 + aa, ax);
  float m3 = smoothstep(0.74 - aa, 0.74 + aa, ax);

  vec3 col = mix(c3, c2, m1);
  col = mix(col, c1, m2);
  col = mix(col, c0, m3);

  float tr = mix(crownAtten, upperAtten, m1);
  tr = mix(tr, 0.98, m2);
  tr = mix(tr, 0.96, m3);

  float u0 = clamp(ax / 0.22, 0.0, 1.0);
  float u1 = clamp((ax - 0.22) / 0.26, 0.0, 1.0);
  float u2 = clamp((ax - 0.48) / 0.26, 0.0, 1.0);
  float u3 = clamp((ax - 0.74) / 0.26, 0.0, 1.0);

  float grad = mix(mix(1.12, 0.88, u0), mix(1.14, 0.86, u1), m1);
  grad = mix(grad, mix(1.13, 0.87, u2), m2);
  grad = mix(grad, mix(1.04, 0.96, u3), m3);

  float cPull = mix(0.14 * u0, 0.15 * u1, m1);
  cPull = mix(cPull, 0.13 * u2, m2);
  cPull = mix(cPull, 0.0, m3);

  float seam =
    exp(-abs(ax - 0.22) * 30.0) * 0.04 +
    exp(-abs(ax - 0.48) * 30.0) * 0.045 +
    exp(-abs(ax - 0.74) * 30.0) * 0.05;

  res.albedo = col;
  res.trans = tr + seam;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = 1.0 - m3;
  res.darkMask = 1.0 - m2;
  return res;
}

void pickAllTone(
  int idx,
  vec3 c0, vec3 c1, vec3 c2, vec3 c3,
  float upperAtten, float crownAtten,
  out vec3 col, out float tr, out float cMask, out float dMask
) {
  if (idx == 0) {
    col = c0; tr = 0.96; cMask = 0.0; dMask = 0.0;
  } else if (idx == 1) {
    col = c1; tr = 0.98; cMask = 1.0; dMask = 0.0;
  } else if (idx == 2) {
    col = c2; tr = upperAtten; cMask = 1.0; dMask = 1.0;
  } else {
    col = c3; tr = crownAtten; cMask = 1.0; dMask = 1.0;
  }
}

vec2 rotateTileUV(vec2 uv, int rot) {
  if (rot == 1) return vec2(1.0 - uv.y, uv.x);
  if (rot == 2) return vec2(1.0 - uv.x, 1.0 - uv.y);
  if (rot == 3) return vec2(uv.y, 1.0 - uv.x);
  return uv;
}

float evalMosaicShape(vec2 uv, int shapeType, int rot, float aa) {
  vec2 q = rotateTileUV(uv, rot);
  if (shapeType == 0) {
    // Quarter-circle (joins across mirrored quadrants into bold circles, half-circles & calm curves)
    float d = length(q) - 1.0;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  if (shapeType == 1) {
    // Edge-flush semicircle
    float d = length(vec2(q.x - 0.5, q.y)) - 0.5;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  if (shapeType == 2) {
    // Clean diagonal half-triangle
    float d = (q.x + q.y) - 1.0;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  if (shapeType == 3) {
    // Centered Bauhaus rhombus / diamond
    float d = abs(q.x - 0.5) + abs(q.y - 0.5) - 0.5;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  // Solid square block (calm breathing room)
  return 1.0;
}

PatternSample evalMosaicLower(
  vec3 p,
  float seed,
  bool isHead,
  bool useDerivatives,
  float edgeSoft,
  vec3 c0, vec3 c1, vec3 c2, vec3 c3,
  float upperAtten,
  float crownAtten,
  float layerGrad
) {
  // Equiangular 6-face cube-map projection gives distortion-free square mosaic cells
  // across the entire sphere with zero polar pinching.
  PatternSample res;
  vec3 ap = abs(p);
  vec2 rawUV;
  float faceId;
  if (ap.x >= ap.y && ap.x >= ap.z) {
    float s = p.x >= 0.0 ? 1.0 : -1.0;
    rawUV = vec2(-s * p.z, p.y) / max(ap.x, 0.0001);
    faceId = s > 0.0 ? 0.0 : 1.0;
  } else if (ap.y >= ap.x && ap.y >= ap.z) {
    float s = p.y >= 0.0 ? 1.0 : -1.0;
    rawUV = vec2(p.x, -s * p.z) / max(ap.y, 0.0001);
    faceId = s > 0.0 ? 2.0 : 3.0;
  } else {
    float s = p.z >= 0.0 ? 1.0 : -1.0;
    rawUV = vec2(s * p.x, p.y) / max(ap.z, 0.0001);
    faceId = s > 0.0 ? 4.0 : 5.0;
  }

  // Equiangular map [-1, 1] -> [0, 1] keeps squares uniform in angular width across each face.
  vec2 faceUV = 0.5 + atan(rawUV) * 0.63661977237 * 0.5;

  // Calm, architectural tile density matched to physical sphere size:
  // Body = 4x4 squares per face (2x2 mirrored), Head = 2x2 squares per face (1x1 mirrored).
  float halfCells = isHead ? 1.0 : 2.0;
  vec2 symPos = abs(faceUV * 2.0 - 1.0) * halfCells;
  vec2 symCell = floor(symPos);
  vec2 cellUV = fract(symPos);

  vec2 fullPos = faceUV * (halfCells * 2.0);
  vec2 fullCell = floor(fullPos);

  float faceSeed = faceId * 3.7 + floor(abs(seed)) * 19.3;
  float geomKey = symCell.x * 7.1 + symCell.y * 13.7 + faceSeed;
  float colorKey = fullCell.x * 11.3 + fullCell.y * 17.9 + faceId * 5.7 + seed * 23.1;

  bool isCenterCell = symCell.x < 0.5 && symCell.y < 0.5;
  bool isHeadFront = isHead && faceId > 3.5 && faceId < 4.5;

  // Weighted shape mix with generous solid blocks (~30%) and smooth curves (quarter-circles & semicircles)
  // so the mosaic feels composed and Bauhaus rather than visually hectic.
  int shapeType;
  int rot;
  float sh = hash11(geomKey + 2.7);
  if (isHeadFront) {
    // Calm bold geometry behind the head's forward face circle: solid blocks, diagonals, or quarter-circles.
    shapeType = sh < 0.40 ? 4 : (sh < 0.72 ? 2 : 0);
    rot = int(floor(hash11(geomKey + 6.1) * 4.0));
  } else if (isCenterCell) {
    // Center tiles favor clean large curves, diagonals, or diamonds that join seamlessly across the center.
    shapeType = sh < 0.36 ? 0 : (sh < 0.56 ? 1 : (sh < 0.76 ? 2 : (sh < 0.90 ? 3 : 4)));
    rot = shapeType == 0 ? 0 : int(floor(hash11(geomKey + 6.1) * 4.0));
  } else {
    // Outer cells balance calm solid blocks (~34%) with bold quarter-circles, semicircles, triangles & rhombuses.
    shapeType = sh < 0.34 ? 4 : (sh < 0.56 ? 0 : (sh < 0.72 ? 1 : (sh < 0.88 ? 2 : 3)));
    rot = int(floor(hash11(geomKey + 6.1) * 4.0));
  }

  float aa = max(
    useDerivatives ? (length(fwidth(faceUV)) * halfCells * 1.45) : 0.028,
    edgeSoft * 3.0
  );
  float mask = evalMosaicShape(cellUV, shapeType, rot, aa);

  // Coherent, calm palette assignment:
  // Each face shares a unifying ground tone, and most cells follow symmetric color pairing with
  // ~35% asymmetrical accent variations so shapes read as larger unified motifs rather than confetti.
  int faceGround = int(mod(floor(hash11(faceSeed + 0.9) * 3.0), 3.0)); // 0, 1, or 2
  if (hash11(faceSeed + 5.1) > 0.65) faceGround = 3;

  float asymPick = hash11(colorKey + 8.3);
  float toneSeed = asymPick > 0.65 ? colorKey : geomKey;

  int bgIdx;
  int fgIdx;
  if (isHeadFront) {
    // Keep tiles behind the luminous forward face circle in rich mid-to-deep tones (c1..c3).
    bgIdx = hash11(toneSeed + 1.1) < 0.55 ? 3 : 2;
    fgIdx = bgIdx == 3 ? (hash11(toneSeed + 3.9) < 0.5 ? 2 : 1) : 3;
  } else {
    // Anchor ~60% of tile grounds to faceGround for calm negative space & larger flowing silhouettes.
    bgIdx = hash11(toneSeed + 1.1) < 0.60
      ? faceGround
      : int(floor(hash11(toneSeed + 2.3) * 4.0));
    int fgStep = 1 + int(floor(hash11(toneSeed + 4.7) * 3.0));
    fgIdx = int(mod(float(bgIdx + fgStep), 4.0));
  }

  vec3 bgCol, fgCol;
  float bgTr, fgTr, bgCm, fgCm, bgDm, fgDm;
  pickAllTone(bgIdx, c0, c1, c2, c3, upperAtten, crownAtten, bgCol, bgTr, bgCm, bgDm);
  pickAllTone(fgIdx, c0, c1, c2, c3, upperAtten, crownAtten, fgCol, fgTr, fgCm, fgDm);

  vec3 col = mix(bgCol, fgCol, mask);
  float tr = mix(bgTr, fgTr, mask);
  float cMask = mix(bgCm, fgCm, mask);
  float dMask = mix(bgDm, fgDm, mask);

  // Subtle blown-glass intra-tile depth gradient.
  float uTile = clamp((cellUV.x + cellUV.y) * 0.5, 0.0, 1.0);
  float grad = mix(1.06, 0.94, uTile);
  float cPull = mix(0.05, 0.11, cMask) * uTile;

  res.albedo = col;
  res.trans = tr;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = cMask;
  res.darkMask = dMask;

  // On the head, always place a single crisp little circle on its forward (+Z) pole
  // so its facing direction reads immediately as a friendly modernist face against the mosaic.
  if (isHead) {
    float frontDot = dot(normalize(p), vec3(0.0, 0.0, 1.0));
    float faceAngle = acos(clamp(frontDot, -1.0, 1.0));
    float faceAA = max(useDerivatives ? fwidth(faceAngle) * 1.25 : 0.022, edgeSoft * 2.2);
    float faceCircle = 1.0 - smoothstep(0.27 - faceAA, 0.27 + faceAA, faceAngle);

    res.albedo = mix(res.albedo, c0, faceCircle);
    res.trans = mix(res.trans, 0.99, faceCircle);
    res.colorMask = mix(res.colorMask, 0.0, faceCircle);
    res.darkMask = mix(res.darkMask, 0.0, faceCircle);
    res.bandGrad = mix(res.bandGrad, 1.04, faceCircle);
  }

  return res;
}

float sampleBezierAxis(float u, float p1, float p2) {
  float inv = 1.0 - u;
  return 3.0 * inv * inv * u * p1 + 3.0 * inv * u * u * p2 + u * u * u;
}

float sampleBezierDeriv(float u, float p1, float p2) {
  float inv = 1.0 - u;
  return 3.0 * inv * inv * p1 + 6.0 * inv * u * (p2 - p1) + 3.0 * u * u * (1.0 - p2);
}

float evalCubicBezierEase(float x, vec4 ease) {
  float cx = clamp(x, 0.0, 1.0);
  if (cx <= 0.0001) return 0.0;
  if (cx >= 0.9999) return 1.0;

  float x1 = clamp(ease.x, 0.0, 1.0);
  float y1 = ease.y;
  float x2 = clamp(ease.z, 0.0, 1.0);
  float y2 = ease.w;

  // Bracketed Newton-Raphson + bisection guarantees monotonic convergence for any cubic-bezier.
  float lo = 0.0;
  float hi = 1.0;
  float u = cx;
  for (int i = 0; i < 8; i++) {
    float bx = sampleBezierAxis(u, x1, x2);
    float err = bx - cx;
    if (abs(err) < 0.0004) break;
    if (err < 0.0) {
      lo = u;
    } else {
      hi = u;
    }
    float d = sampleBezierDeriv(u, x1, x2);
    float nextU = abs(d) > 0.0005 ? (u - err / d) : (0.5 * (lo + hi));
    if (nextU <= lo || nextU >= hi) {
      nextU = 0.5 * (lo + hi);
    }
    u = nextU;
  }
  return clamp(sampleBezierAxis(u, y1, y2), 0.0, 1.0);
}

PatternSample evalRichGradientLower(
  vec3 p,
  vec3 worldN,
  float seed,
  bool isHead,
  float artisanal,
  float bandShift,
  vec3 c0, vec3 c1, vec3 c2, vec3 c3,
  float upperAtten,
  float crownAtten,
  float layerGrad,
  float flowTime,
  float flowAmt,
  float fixedTopCap,
  vec4 gradEase,
  vec4 gradStops,
  vec4 gradStyle
) {
  // Continuous 4-stop blown-glass gradient using each stripe palette color (c0 -> c1 -> c2 -> c3)
  // remapped through an interactive cubic-bezier easing curve (gradEase = x1, y1, x2, y2).
  PatternSample res;

  float stop1 = clamp(gradStops.x, 0.04, 0.90);
  float stop2 = clamp(max(gradStops.y, stop1 + 0.04), 0.08, 0.96);
  float midpointBlend = clamp(gradStops.z, 0.0, 1.0);
  float chromaRichness = max(gradStops.w, 0.0);

  float crownGlow = clamp(gradStyle.x, 0.02, 0.85);
  float gradShift = gradStyle.y;
  float headLift = gradStyle.z;
  float tiltSpread = clamp(gradStyle.w, 0.0, 1.2);

  // Body rolls its gradient physically with the Sphero's 3D surface as it moves & spins;
  // head stays cleanly upright in world space with subtle living breath.
  vec3 sampleDir;
  vec3 axis;
  if (isHead) {
    sampleDir = warpPatternDir(worldN, seed, flowTime, flowAmt * 0.72);
    axis = vec3(0.0, 1.0, 0.0);
  } else {
    sampleDir = warpPatternDir(p, seed, flowTime, flowAmt * 0.85);
    float tiltAngle = (0.28 + hash11(seed * 3.17 + 1.4) * 0.58) * tiltSpread;
    float tiltAz = hash11(seed * 5.41 + 2.9) * 6.2831853;
    axis = normalize(vec3(
      sin(tiltAngle) * cos(tiltAz),
      cos(tiltAngle),
      sin(tiltAngle) * sin(tiltAz)
    ));
  }

  float gradCoord = dot(sampleDir, axis);

  // Subtle organic hand-blown contour ripple so the gradient feels sculptural rather than flat.
  float az = atan(sampleDir.z, sampleDir.x);
  float ripple = (sin(az * 2.0 + seed * 1.7) * 0.014 + cos(az * 3.0 - seed * 0.9) * 0.007) * artisanal;

  float headOffset = isHead ? headLift : 0.0;
  float rawT = clamp(gradCoord * 0.5 + 0.5 + ripple + bandShift + gradShift + headOffset, 0.0, 1.0);

  // Apply the user-editable cubic-bezier easing curve directly to the gradient progression.
  float t = evalCubicBezierEase(rawT, gradEase);

  // Perceptual gamma-compressed color stops (c0 -> c1 -> c2 -> c3).
  vec3 p0 = pow(max(c0, vec3(0.0001)), vec3(0.45));
  vec3 p1 = pow(max(c1, vec3(0.0001)), vec3(0.45));
  vec3 p2 = pow(max(c2, vec3(0.0001)), vec3(0.45));
  vec3 p3 = pow(max(c3, vec3(0.0001)), vec3(0.45));

  // Piecewise 4-stop perceptual blend at custom stop1 / stop2 positions.
  vec3 pieceP;
  float tr0 = 0.99;
  float tr1 = 1.04;
  float richUpperAtten = max(upperAtten, 0.44);
  float richCrownAtten = max(crownAtten, crownGlow);
  float pieceTr;

  if (t <= stop1) {
    float f = clamp(t / max(stop1, 0.0001), 0.0, 1.0);
    pieceP = mix(p0, p1, f);
    pieceTr = mix(tr0, tr1, f);
  } else if (t <= stop2) {
    float f = clamp((t - stop1) / max(stop2 - stop1, 0.0001), 0.0, 1.0);
    pieceP = mix(p1, p2, f);
    pieceTr = mix(tr1, richUpperAtten, f);
  } else {
    float f = clamp((t - stop2) / max(1.0 - stop2, 0.0001), 0.0, 1.0);
    pieceP = mix(p2, p3, f);
    pieceTr = mix(richUpperAtten, richCrownAtten, f);
  }

  // Smooth cubic Bezier envelope across all 4 stops blended by midpointBlend.
  float mt = 1.0 - t;
  vec3 bezierP = mt * mt * mt * p0
    + 3.0 * mt * mt * t * p1
    + 3.0 * mt * t * t * p2
    + t * t * t * p3;
  float trBezier = mt * mt * mt * tr0
    + 3.0 * mt * mt * t * tr1
    + 3.0 * mt * t * t * richUpperAtten
    + t * t * t * richCrownAtten;

  vec3 blendedP = mix(pieceP, bezierP, midpointBlend);
  vec3 col = pow(max(blendedP, vec3(0.0001)), vec3(2.2222));

  // Deepen mid-gradient jewel chroma so transitions feel like rich backlit blown glass.
  float jewelBell = sin(clamp(t, 0.0, 1.0) * 3.14159265);
  vec3 richCol = pow(max(col, vec3(0.0001)), vec3(1.0 + 0.18 * layerGrad * chromaRichness));
  col = mix(col, richCol, jewelBell * clamp(chromaRichness, 0.0, 1.0));

  float tr = mix(pieceTr, trBezier, midpointBlend);
  float cMask = smoothstep(0.04, max(stop1 + 0.08, 0.2), t);
  float dMask = smoothstep(max(stop1, 0.15), max(stop2 + 0.22, 0.5), t);
  float cPull = mix(0.02, 0.19 * chromaRichness, jewelBell) + dMask * 0.04;

  // Smooth continuous luminous falloff from glowing opal belly to velvet jewel crown.
  float grad = mix(1.08, 0.87, smoothstep(0.0, 1.0, t));

  res.albedo = col;
  res.trans = tr;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = cMask;
  res.darkMask = dMask;
  return res;
}

PatternSample evalSpherePattern(
  vec3 p,
  vec3 worldN,
  float seed,
  int mode,
  bool isHead,
  bool solidOpal,
  bool useDerivatives,
  float edgeSoft,
  float artisanal,
  float bandShift,
  vec3 c0, vec3 c1, vec3 c2, vec3 c3,
  float contrastAmt,
  float layerGrad,
  float flowTime,
  float flowAmt,
  float fixedTopCap,
  vec4 gradEase,
  vec4 gradStops,
  vec4 gradStyle
) {
  PatternSample res;
  float upperAtten = max(0.12, mix(0.76, 0.38, contrastAmt));
  float crownAtten = max(0.03, mix(0.40, 0.095, contrastAmt));

  if (solidOpal) {
    res.albedo = c0;
    res.trans = 0.96;
    res.bandGrad = 1.0;
    res.chromaPull = 0.0;
    res.colorMask = 0.0;
    res.darkMask = 0.0;
    return res;
  }

  // Apply subtle breathing/twisting warp to the pattern coordinates; capY selects world-up vs rolling local-up.
  vec3 wp = warpPatternDir(p, seed, flowTime, flowAmt);
  float capY = mix(wp.y, worldN.y, fixedTopCap);

  if (mode == 0) {
    // Pattern 0 (Mixed arrangements): each Sphero carries its own distinct rolling graphic motif
    // underneath a consistent world-up glossy dark crown cap.
    int motif = int(mod(floor(abs(seed) + 0.001) - 1.0, 5.0));
    if (motif < 0) motif += 5;

    if (motif == 0) {
      res = evalOrbitalBandLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    } else if (motif == 1) {
      res = evalGraphicCirclesLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    } else if (motif == 2) {
      res = evalQuartersLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    } else if (motif == 3) {
      res = evalTwinLensLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    } else {
      res = evalRibbonDiscLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    }
    applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
    return res;
  }

  if (mode == 1) {
    // Pattern 1: Graphic circles across all spheres + glossy dark cap.
    res = evalGraphicCirclesLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
    return res;
  }

  if (mode == 2) {
    // Pattern 2: Hemisphere & quarters across all spheres + glossy dark cap.
    res = evalQuartersLower(wp, seed, useDerivatives, edgeSoft, c0, c1, c2, upperAtten, layerGrad);
    applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
    return res;
  }

  if (mode == 4) {
    // Pattern 4: Six-pole cube-dot concentric rings expanding until neighboring poles meet.
    res = evalSixPoleRingsLower(
      wp,
      seed,
      useDerivatives,
      edgeSoft,
      c0,
      c1,
      c2,
      c3,
      upperAtten,
      crownAtten,
      layerGrad,
      fixedTopCap
    );
    if (fixedTopCap > 0.5) {
      applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
    }
    return res;
  }

  if (mode == 5) {
    // Pattern 5: Directional vertical stripes following the sphere's travel & gaze orientation.
    vec3 vwp = warpPatternDir(p, seed, flowTime, flowAmt * 0.6);
    res = evalVerticalStripesLower(
      vwp,
      seed,
      useDerivatives,
      edgeSoft,
      c0,
      c1,
      c2,
      c3,
      upperAtten,
      crownAtten,
      layerGrad
    );
    if (fixedTopCap > 0.5) {
      applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
    }
    return res;
  }

  if (mode == 6) {
    // Pattern 6: Bauhaus geometric mosaic (arches, semicircles, triangles, rhombuses, blocks)
    // with a crisp forward-facing little face circle on the head.
    vec3 mwp = warpPatternDir(p, seed, flowTime, flowAmt * 0.42);
    res = evalMosaicLower(
      mwp,
      seed,
      isHead,
      useDerivatives,
      edgeSoft,
      c0,
      c1,
      c2,
      c3,
      upperAtten,
      crownAtten,
      layerGrad
    );
    if (fixedTopCap > 0.5) {
      applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
    }
    return res;
  }

  if (mode == 7) {
    // Pattern 7: Rich 4-stop blown-glass gradient using all four stripe tones as seamless stops.
    return evalRichGradientLower(
      p,
      worldN,
      seed,
      isHead,
      artisanal,
      bandShift,
      c0,
      c1,
      c2,
      c3,
      upperAtten,
      crownAtten,
      layerGrad,
      flowTime,
      flowAmt,
      fixedTopCap,
      gradEase,
      gradStops,
      gradStyle
    );
  }

  // Pattern 3: Classic dipped horizontal stripes + glossy dark cap.
  float dipH = wp.y * 0.5 + 0.5;
  float dipAngle = atan(wp.z, wp.x);
  float dipWave = (sin(dipAngle * 2.0 + 0.5) * 0.0036 + sin(dipAngle * 5.0 - 1.2) * 0.0014) * artisanal;
  float dipY = dipH + dipWave + bandShift;

  float aa = max(useDerivatives ? fwidth(dipY) * 1.15 : 0.018, edgeSoft);
  float m1 = smoothstep(0.32 - aa, 0.32 + aa, dipY);
  float m2 = smoothstep(0.58 - aa, 0.58 + aa, dipY);

  vec3 col = mix(c0, c1, m1);
  col = mix(col, c2, m2);

  float u0 = clamp(dipY / 0.32, 0.0, 1.0);
  float u1 = clamp((dipY - 0.32) / (0.58 - 0.32), 0.0, 1.0);
  float u2 = clamp((dipY - 0.58) / 0.42, 0.0, 1.0);

  float grad = mix(mix(1.045, 0.955, u0), mix(1.14, 0.86, u1), m1);
  grad = mix(grad, mix(1.18, 0.83, u2), m2);

  float cPull = mix(0.0, 0.14 * u1, m1);
  cPull = mix(cPull, 0.16 * u2, m2);

  float tr = mix(0.96, 0.98, m1);
  tr = mix(tr, upperAtten, m2);
  tr += exp(-abs(dipY - 0.32) * 34.0) * 0.06 + exp(-abs(dipY - 0.58) * 34.0) * 0.035;

  res.albedo = col;
  res.trans = tr;
  res.bandGrad = mix(1.0, grad, layerGrad);
  res.chromaPull = cPull;
  res.colorMask = m1;
  res.darkMask = m2;
  applyWorldTopCap(res, capY, useDerivatives, edgeSoft, bandShift, c3, crownAtten, layerGrad);
  return res;
}

#endif
`
);

// healthier/app/sandbox/glowing-spheres/dipping-material.ts
function patternModeToIndex(mode) {
  if (mode === "Mixed arrangements") return 0;
  if (mode === "Graphic circles") return 1;
  if (mode === "Hemisphere & quarters") return 2;
  if (mode === "Six-pole rings") return 4;
  if (mode === "Vertical stripes") return 5;
  if (mode === "Geometric mosaic") return 6;
  if (mode === "Rich gradient") return 7;
  return 3;
}
function createPeerReflectionState() {
  return {
    spheres: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Vector4(0, -100, 0, 0)),
    upAxes: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Vector3(0, 1, 0)),
    rightAxes: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Vector3(1, 0, 0)),
    seeds: Array.from({ length: MAX_PEER_SPHERES }, (_, i) => i + 1),
    baseColors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#ffffff")),
    band1Colors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#ffffff")),
    band2Colors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#888888")),
    band3Colors: Array.from({ length: MAX_PEER_SPHERES }, () => new THREE.Color("#222222"))
  };
}
function createDippingMaterial(palette, envMap, peerState, selfIndex, options = {}) {
  const isHead = options.isHead ?? false;
  const uniforms = {
    uBaseColor: { value: new THREE.Color(palette.base) },
    uBand1Color: { value: new THREE.Color(palette.band1) },
    uBand2Color: { value: new THREE.Color(palette.band2) },
    uBand3Color: { value: new THREE.Color(palette.band3) },
    uGlow: { value: 1.12 },
    uContrast: { value: 1 },
    uLayerGradient: { value: 1 },
    uWarmth: { value: 0.45 },
    uEdgeSoftness: { value: 35e-4 },
    uArtisanal: { value: 0.35 },
    uBandShift: { value: isHead ? 0.02 : 0 },
    uHeadBoost: { value: isHead ? 1.03 : 1 },
    uIsHead: { value: isHead ? 1 : 0 },
    uPatternMode: { value: 0 },
    uPatternSeed: { value: options.seed ?? selfIndex + 1 },
    uPatternTime: { value: 0 },
    uPatternFlow: { value: 1 },
    uFixedTopCap: { value: 1 },
    uGradientEase: { value: new THREE.Vector4(0.28, 0.14, 0.72, 0.86) },
    uGradientStops: { value: new THREE.Vector4(0.34, 0.67, 0.48, 0.62) },
    uGradientStyle: { value: new THREE.Vector4(0.19, 0, -0.04, 0.24) },
    uSolidOpal: { value: 0 },
    uSceneBg: { value: new THREE.Color("#1b1b21") },
    uBgLuminance: { value: 0.015 },
    uSelfIndex: { value: selfIndex },
    uPeerReflection: { value: 1 },
    uPeerSpheres: { value: peerState.spheres },
    uPeerUpAxes: { value: peerState.upAxes },
    uPeerRightAxes: { value: peerState.rightAxes },
    uPeerSeeds: { value: peerState.seeds },
    uPeerBaseColors: { value: peerState.baseColors },
    uPeerBand1Colors: { value: peerState.band1Colors },
    uPeerBand2Colors: { value: peerState.band2Colors },
    uPeerBand3Colors: { value: peerState.band3Colors }
  };
  const material = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    emissive: "#000000",
    roughness: 0.96,
    metalness: 0,
    specularIntensity: 0,
    ior: 1.52,
    reflectivity: 0.9,
    clearcoat: 1,
    clearcoatRoughness: 0.026,
    envMap,
    envMapIntensity: 1.35
  });
  material.customProgramCacheKey = () => "dipping-light-glass-v25-rolling-gradient";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
        varying vec3 vDipLocalPos;
        varying vec3 vDipWorldPos;
        varying vec3 vDipWorldNormal;`
    ).replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
        vDipLocalPos = position;
        vDipWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vDipWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
        #define MAX_PEER_SPHERES ${MAX_PEER_SPHERES}
        varying vec3 vDipLocalPos;
        varying vec3 vDipWorldPos;
        varying vec3 vDipWorldNormal;
        uniform vec3 uBaseColor;
        uniform vec3 uBand1Color;
        uniform vec3 uBand2Color;
        uniform vec3 uBand3Color;
        uniform float uGlow;
        uniform float uContrast;
        uniform float uLayerGradient;
        uniform float uWarmth;
        uniform float uEdgeSoftness;
        uniform float uArtisanal;
        uniform float uBandShift;
        uniform float uHeadBoost;
        uniform float uIsHead;
        uniform int uPatternMode;
        uniform float uPatternSeed;
        uniform float uPatternTime;
        uniform float uPatternFlow;
        uniform float uFixedTopCap;
        uniform vec4 uGradientEase;
        uniform vec4 uGradientStops;
        uniform vec4 uGradientStyle;
        uniform float uSolidOpal;
        uniform vec3 uSceneBg;
        uniform float uBgLuminance;
        uniform int uSelfIndex;
        uniform float uPeerReflection;
        uniform vec4 uPeerSpheres[MAX_PEER_SPHERES];
        uniform vec3 uPeerUpAxes[MAX_PEER_SPHERES];
        uniform vec3 uPeerRightAxes[MAX_PEER_SPHERES];
        uniform float uPeerSeeds[MAX_PEER_SPHERES];
        uniform vec3 uPeerBaseColors[MAX_PEER_SPHERES];
        uniform vec3 uPeerBand1Colors[MAX_PEER_SPHERES];
        uniform vec3 uPeerBand2Colors[MAX_PEER_SPHERES];
        uniform vec3 uPeerBand3Colors[MAX_PEER_SPHERES];

        ${SHARED_PATTERN_GLSL}

        // Exact analytical ray-traced reflection of neighboring glowing Spheros on the glass shell.
        vec3 tracePeerGlassReflection(vec3 worldPos, vec3 worldNormal, vec3 bulbTint, float contrastAmt) {
          if (uPeerReflection <= 0.001) return vec3(0.0);
          vec3 viewDir = normalize(cameraPosition - worldPos);
          vec3 reflDir = reflect(-viewDir, worldNormal);
          vec3 rayOrigin = worldPos + worldNormal * 0.003;

          float closestT = 1e6;
          float hitEdge = 0.0;
          bool hasHit = false;
          bool hitOwnPair = false;
          bool hitIsHead = false;
          vec4 hitSph = vec4(0.0);
          vec3 hitUp = vec3(0.0, 1.0, 0.0);
          vec3 hitRight = vec3(1.0, 0.0, 0.0);
          float hitSeed = 1.0;
          vec3 hitBase = vec3(0.0);
          vec3 hitBand1 = vec3(0.0);
          vec3 hitBand2 = vec3(0.0);
          vec3 hitBand3 = vec3(0.0);

          for (int i = 0; i < MAX_PEER_SPHERES; i++) {
            if (i == uSelfIndex) continue;
            vec4 sph = uPeerSpheres[i];
            if (sph.w <= 0.001) continue;

            vec3 oc = rayOrigin - sph.xyz;
            float b = dot(oc, reflDir);
            float c = dot(oc, oc) - sph.w * sph.w;
            float disc = b * b - c;
            if (disc > 0.0) {
              float root = sqrt(disc);
              float t = -b - root;
              if (t > 0.01 && t < closestT) {
                closestT = t;
                hitEdge = smoothstep(0.0, 0.28, root / sph.w);
                hasHit = true;
                hitOwnPair = (i - uSelfIndex == 5) || (uSelfIndex - i == 5);
                hitIsHead = i >= 5;
                hitSph = sph;
                hitUp = uPeerUpAxes[i];
                hitRight = uPeerRightAxes[i];
                hitSeed = uPeerSeeds[i];
                hitBase = uPeerBaseColors[i];
                hitBand1 = uPeerBand1Colors[i];
                hitBand2 = uPeerBand2Colors[i];
                hitBand3 = uPeerBand3Colors[i];
              }
            }
          }

          if (!hasHit) return vec3(0.0);

          vec3 hitPos = rayOrigin + reflDir * closestT;
          vec3 hitNormal = normalize(hitPos - hitSph.xyz);

          // Reconstruct exact local 3D point on the rolled peer sphere so 3D patterns reflect accurately.
          vec3 peerUp = normalize(hitUp);
          vec3 peerRight = normalize(hitRight);
          vec3 peerFwd = normalize(cross(peerRight, peerUp));
          vec3 hitLocal = normalize(vec3(dot(hitNormal, peerRight), dot(hitNormal, peerUp), dot(hitNormal, peerFwd)));

          PatternSample ps = evalSpherePattern(
            hitLocal,
            hitNormal,
            abs(hitSeed),
            uPatternMode,
            hitIsHead,
            hitSeed < 0.0,
            false,
            0.015,
            0.0,
            0.0,
            hitBase,
            hitBand1,
            hitBand2,
            hitBand3,
            contrastAmt,
            uLayerGradient,
            uPatternTime,
            uPatternFlow,
            uFixedTopCap,
            uGradientEase,
            uGradientStops,
            uGradientStyle
          );

          vec3 rAlbedo = pow(max(ps.albedo, vec3(0.0001)), vec3(1.0 + ps.chromaPull * uLayerGradient));
          float hitFacing = clamp(dot(hitNormal, -reflDir), 0.0, 1.0);
          float rCore = mix(0.62, 1.12, pow(hitFacing, 0.6));
          vec3 rFilter = mix(bulbTint, mix(vec3(1.0), bulbTint, 0.62), ps.colorMask);

          float distFalloff = 1.0 / (1.0 + 0.012 * closestT * closestT);
          float pairBalance = hitOwnPair ? 0.52 : 1.08;

          float nv = clamp(dot(worldNormal, viewDir), 0.0, 1.0);
          float glassFresnel = mix(0.15, 0.84, pow(1.0 - nv, 2.5));

          return rAlbedo * rFilter * ps.trans * ps.bandGrad * rCore * uGlow * glassFresnel * distFalloff * pairBalance * hitEdge * uPeerReflection;
        }`
    ).replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
        vec3 dipPeerRefl = vec3(0.0);
        vec3 dipRoomFresnel = vec3(0.0);
        {
          vec3 dipP = normalize(vDipLocalPos);
          vec3 wNormal = normalize(vDipWorldNormal);
          float contrastAmt = clamp(uContrast, 0.0, 1.4);

          PatternSample ps = evalSpherePattern(
            dipP,
            wNormal,
            uPatternSeed,
            uPatternMode,
            uIsHead > 0.5,
            uSolidOpal > 0.5,
            true,
            uEdgeSoftness,
            uArtisanal,
            uBandShift,
            uBaseColor,
            uBand1Color,
            uBand2Color,
            uBand3Color,
            contrastAmt,
            uLayerGradient,
            uPatternTime,
            uPatternFlow,
            uFixedTopCap,
            uGradientEase,
            uGradientStops,
            uGradientStyle
          );

          vec3 shadedAlbedo = pow(max(ps.albedo, vec3(0.0001)), vec3(1.0 + ps.chromaPull * uLayerGradient));

          vec3 dipNormal = normalize(normal);
          vec3 dipView = normalize(vViewPosition);
          float ndotv = clamp(dot(dipNormal, dipView), 0.0, 1.0);

          // Adapt inner grazing falloff to the live scene background:
          // - Dark scenes keep deeper rim contrast (0.50 -> 1.14).
          // - Light / white scenes keep a balanced grazing floor (0.78 -> 1.02) so edges stay crisp
          //   and sculptural against white without either dark inner shadows OR blown-out invisible rims.
          float lightMix = smoothstep(0.08, 0.68, uBgLuminance);
          float rimFloor = mix(0.50, 0.78, lightMix);
          float coreProfile = mix(rimFloor, mix(1.14, 1.02, lightMix), pow(ndotv, 0.62));

          // Vertical bulb falloff stays gentle on 3D patterns, minimal on rolling body gradients,
          // and stronger on horizontal stripes.
          float dipH = wNormal.y * 0.5 + 0.5;
          float verticalWeight = uPatternMode == 3 ? 0.9 : (uPatternMode == 7 && uIsHead < 0.5 ? 0.12 : 0.35);
          float bulbGrad = mix(1.0, mix(1.06, mix(0.80, 0.50, contrastAmt), smoothstep(0.18, 0.96, dipH)), verticalWeight);

          vec3 bulbTint = evalKelvinBulb(uWarmth);
          vec3 bulbFilter = mix(mix(vec3(1.0), bulbTint, 0.82), mix(vec3(1.0), bulbTint, 0.62), ps.colorMask);
          vec3 internalColor = shadedAlbedo * bulbFilter;

          // Keep pastel and colored silhouettes clearly legible on white & blue sky.
          vec3 coreRadiance = internalColor * ps.trans * ps.bandGrad * coreProfile * bulbGrad * uGlow * uHeadBoost;

          // Subtle blown-glass rim catchlight tinted by the sphere's own pigment so edges stay defined.
          float glassEdge = pow(1.0 - ndotv, 4.6);
          vec3 darkRim = mix(shadedAlbedo * 0.48, bulbTint * 0.95, 0.32);
          vec3 lightRim = mix(shadedAlbedo * 0.72, uSceneBg * 0.85, 0.25);
          vec3 rimGlass = mix(darkRim, lightRim, lightMix) * glassEdge * mix(0.14 + 0.20 * (1.0 - ps.darkMask), 0.10, lightMix);

          // Restrained room-color Fresnel reflection on the clearcoat: eliminates dark-room black rim
          // on light/colored scenes while keeping sphere edges crisp and well-defined against white.
          dipRoomFresnel = mix(uSceneBg * 0.78, shadedAlbedo * 0.55 + uSceneBg * 0.35, lightMix)
            * mix(0.05, 0.34, lightMix);

          dipPeerRefl = tracePeerGlassReflection(vDipWorldPos, wNormal, bulbTint, contrastAmt) * mix(0.42, 1.0, ps.colorMask);

          diffuseColor.rgb = shadedAlbedo * mix(0.14, 0.22, lightMix);
          totalEmissiveRadiance = coreRadiance + rimGlass * uGlow;
        }`
    ).replace(
      "outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;",
      "outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc * mix(1.0, 0.48, smoothstep(0.08, 0.68, uBgLuminance)) ) + ( clearcoatSpecularDirect * 0.04 + clearcoatSpecularIndirect + dipRoomFresnel * Fcc + dipPeerRefl ) * material.clearcoat;"
    );
  };
  return {
    material,
    uniforms,
    applyPalette(next) {
      uniforms.uBaseColor.value.set(next.base);
      uniforms.uBand1Color.value.set(next.band1);
      uniforms.uBand2Color.value.set(next.band2);
      uniforms.uBand3Color.value.set(next.band3);
    },
    dispose() {
      material.dispose();
    }
  };
}

// healthier/app/sandbox/glowing-spheres/palettes.ts
var LAMP_PALETTES = {
  green: {
    id: "green",
    label: "Green",
    base: "#d4fbe0",
    band1: "#08df69",
    band2: "#04822e",
    band3: "#023311",
    lightColor: "#26e87c",
    haloColor: "#14cf68",
    chipColor: "#068c3a"
  },
  blue: {
    id: "blue",
    label: "Blue",
    base: "#d4e6ff",
    band1: "#0059ff",
    band2: "#041f9c",
    band3: "#020c40",
    lightColor: "#2b7aff",
    haloColor: "#125eff",
    chipColor: "#1449e8"
  },
  pink: {
    id: "pink",
    label: "Pink",
    base: "#ffd4e7",
    band1: "#ff2982",
    band2: "#a80d52",
    band3: "#3d041f",
    lightColor: "#ff5ca4",
    haloColor: "#f22e82",
    chipColor: "#d91668"
  },
  orange: {
    id: "orange",
    label: "Orange",
    base: "#ffe0c4",
    band1: "#ff6b08",
    band2: "#ba3004",
    band3: "#471002",
    lightColor: "#ff8833",
    haloColor: "#f26410",
    chipColor: "#d64506"
  },
  beige: {
    id: "beige",
    label: "Cashmere beige",
    base: "#f6ebd7",
    band1: "#e6cfa9",
    band2: "#a67f58",
    band3: "#47311e",
    lightColor: "#f7d4a3",
    haloColor: "#d9b584",
    chipColor: "#7a5b3b"
  }
};
var PALETTE_ORDER = ["green", "blue", "pink", "orange", "beige"];
var PALETTE_LABELS = PALETTE_ORDER.map((id) => LAMP_PALETTES[id].label);

// healthier/app/sandbox/glowing-spheres/floor-surface.ts
import * as THREE3 from "three";

// healthier/app/sandbox/glowing-spheres/sky-backdrop.ts
import * as THREE2 from "three";

// healthier/app/sandbox/hospital/gradient/clouds/daylight.ts
var studyDaylight = (
  /* glsl */
  `
  vec3 studyDaylightBlue(vec3 direction) {
    vec3 d = normalize(direction);
    float elevation = atan(d.y, max(0.001, length(d.xz)));
    float t = clamp(0.5 - elevation / 0.53 - 0.07 * d.x, 0.0, 1.0);
    vec3 top = vec3(0., 163., 236.);
    vec3 upper = vec3(42., 186., 253.);
    vec3 middle = vec3(100., 202., 251.);
    vec3 lower = vec3(144., 209., 247.);
    vec3 horizon = vec3(187., 222., 245.);
    vec3 blue = mix(top, upper, clamp(t * 4.0, 0.0, 1.0));
    blue = mix(blue, middle, clamp(t * 4.0 - 1.0, 0.0, 1.0));
    blue = mix(blue, lower, clamp(t * 4.0 - 2.0, 0.0, 1.0));
    blue = mix(blue, horizon, clamp(t * 4.0 - 3.0, 0.0, 1.0)) / 255.0;
    return sRGBTransferEOTF(vec4(blue, 1.0)).rgb;
  }
`
);

// healthier/app/sandbox/glowing-spheres/sky-backdrop.ts
var CLEAR_SKY_SHADER_GLSL = (
  /* glsl */
  `
${studyDaylight}

vec3 sampleClearSkyDir(vec3 direction) {
  return studyDaylightBlue(normalize(direction));
}
`
);

// healthier/app/sandbox/glowing-spheres/floor-surface.ts
function floorSurfaceToIndex(mode) {
  if (mode === "Smoked glass") return 0;
  if (mode === "Mirror glass") return 1;
  return 2;
}
function createShelfBodyGeometry(width, depth, thickness) {
  const r = thickness / 2;
  const halfFlatZ = Math.max(0.1, depth / 2 - r);
  const profile = new THREE3.Shape();
  profile.absarc(halfFlatZ, -r, r, -Math.PI / 2, Math.PI / 2, false);
  profile.absarc(-halfFlatZ, -r, r, Math.PI / 2, 3 * Math.PI / 2, false);
  profile.closePath();
  const geo = new THREE3.ExtrudeGeometry(profile, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 28
  });
  geo.translate(0, -15e-4, -width / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}
function createShelfTopGeometry(width, depth, thickness) {
  const flatDepth = Math.max(0.2, depth - thickness);
  const geo = new THREE3.PlaneGeometry(width, flatDepth);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
function createStageSystem(peerState) {
  const uniforms = {
    uSurfaceMode: { value: 0 },
    uIsShelf: { value: 0 },
    uShelfHalfSize: { value: new THREE3.Vector2(5.5, 4.15) },
    uShelfCenter: { value: new THREE3.Vector2(0.2, -0.35) },
    uFloorColor: { value: new THREE3.Color("#23232b") },
    uBackgroundColor: { value: new THREE3.Color("#18181f") },
    uFogDensity: { value: 0.022 },
    uAmbientFill: { value: 0.65 },
    uFloorLight: { value: 0.55 },
    uFloorReflections: { value: 1 },
    uHasSky: { value: 0 },
    uPatternMode: { value: 0 },
    uPatternTime: { value: 0 },
    uPatternFlow: { value: 1 },
    uFixedTopCap: { value: 1 },
    uGradientEase: { value: new THREE3.Vector4(0.28, 0.14, 0.72, 0.86) },
    uGradientStops: { value: new THREE3.Vector4(0.34, 0.67, 0.48, 0.62) },
    uGradientStyle: { value: new THREE3.Vector4(0.19, 0, -0.04, 0.24) },
    uGlow: { value: 1.12 },
    uContrast: { value: 1 },
    uLayerGradient: { value: 1 },
    uWarmth: { value: 0.45 },
    uPeerSpheres: { value: peerState.spheres },
    uPeerUpAxes: { value: peerState.upAxes },
    uPeerRightAxes: { value: peerState.rightAxes },
    uPeerSeeds: { value: peerState.seeds },
    uPeerBaseColors: { value: peerState.baseColors },
    uPeerBand1Colors: { value: peerState.band1Colors },
    uPeerBand2Colors: { value: peerState.band2Colors },
    uPeerBand3Colors: { value: peerState.band3Colors },
    uPeerLightColors: {
      value: Array.from({ length: 5 }, () => new THREE3.Color("#ffffff"))
    }
  };
  const vertexShader = (
    /* glsl */
    `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `
  );
  const fragmentShader = (
    /* glsl */
    `
    precision highp float;
    varying vec3 vWorldPos;

    uniform int uSurfaceMode;
    uniform float uIsShelf;
    uniform vec2 uShelfHalfSize;
    uniform vec2 uShelfCenter;
    uniform vec3 uFloorColor;
    uniform vec3 uBackgroundColor;
    uniform float uFogDensity;
    uniform float uAmbientFill;
    uniform float uFloorLight;
    uniform float uFloorReflections;
    uniform float uHasSky;
    uniform int uPatternMode;
    uniform float uPatternTime;
    uniform float uPatternFlow;
    uniform float uFixedTopCap;
    uniform vec4 uGradientEase;
    uniform vec4 uGradientStops;
    uniform vec4 uGradientStyle;
    uniform float uGlow;
    uniform float uContrast;
    uniform float uLayerGradient;
    uniform float uWarmth;
    uniform vec4 uPeerSpheres[10];
    uniform vec3 uPeerUpAxes[10];
    uniform vec3 uPeerRightAxes[10];
    uniform float uPeerSeeds[10];
    uniform vec3 uPeerBaseColors[10];
    uniform vec3 uPeerBand1Colors[10];
    uniform vec3 uPeerBand2Colors[10];
    uniform vec3 uPeerBand3Colors[10];
    uniform vec3 uPeerLightColors[5];

    #include <common>
    ${SHARED_PATTERN_GLSL}
    ${CLEAR_SKY_SHADER_GLSL}

    void main() {
      vec3 viewVec = cameraPosition - vWorldPos;
      float camDist = length(viewVec);
      vec3 viewDir = viewVec / max(camDist, 0.0001);
      float nv = clamp(viewDir.y, 0.0, 1.0);

      // Base architectural surface illuminated by quiet overhead gallery fill.
      float bgLum = dot(uBackgroundColor, vec3(0.2126, 0.7152, 0.0722));
      float lightMode = smoothstep(0.22, 0.78, bgLum);
      vec2 glowOrigin = mix(uShelfCenter, vec2(uShelfCenter.x, -1.6), uIsShelf);
      float centerGlow = exp(-dot(vWorldPos.xz - glowOrigin, vWorldPos.xz - glowOrigin) * 0.0032);

      // On a deep glass shelf, give a natural studio perspective light gradient from back edge to front lip
      // so the surface reads as real light-catching architectural glass rather than a flat gray box.
      float depthU = clamp((vWorldPos.z - (uShelfCenter.y - uShelfHalfSize.y)) / max(uShelfHalfSize.y * 2.0, 0.01), 0.0, 1.0);
      float shelfGrad = mix(0.93, 1.04, smoothstep(0.0, 1.0, depthU));
      vec3 surfaceBase = uFloorColor * mix(0.42 + 0.58 * uAmbientFill, 0.88 + 0.14 * uAmbientFill, lightMode)
        * mix(0.76, 1.12, centerGlow) * mix(1.0, shelfGrad, uIsShelf);

      // Soft physical spherical area-light diffuse bounce + background-harmonized contact AO.
      vec3 bulbTint = evalKelvinBulb(uWarmth);
      vec3 diffuseBounce = vec3(0.0);
      float contactMask = 0.0;

      for (int i = 0; i < 5; i++) {
        vec4 sph = uPeerSpheres[i];
        if (sph.w <= 0.001) continue;
        vec2 d = vWorldPos.xz - sph.xz;
        float d2 = dot(d, d);
        float r = sph.w;

        // Smooth cosine-weighted spherical emitter irradiance across the plane.
        float form = pow(r / sqrt(d2 + r * r * 1.15), 2.35);
        vec3 lampCol = uPeerLightColors[i] * mix(vec3(1.0), bulbTint, 0.35);
        diffuseBounce += lampCol * form;

        // Soft, crisp contact occlusion directly where the sphere rests on the surface.
        float ao = exp(-d2 / (r * r * 0.42));
        contactMask = max(contactMask, ao);
      }

      float matteFactor = uSurfaceMode == 2 ? 1.18 : (uSurfaceMode == 0 ? 0.62 : 0.32);
      vec3 baseLit = surfaceBase + diffuseBounce * mix(0.42, 0.18, lightMode) * uFloorLight * matteFactor * (0.45 + 0.55 * uGlow);
      // Tint contact shadow as a richer darker shade of the background instead of muddy pure black.
      vec3 shadowColor = mix(baseLit * 0.28, uBackgroundColor * 0.66, smoothstep(0.08, 0.65, bgLum));
      float shadowStrength = mix(0.72, 0.36, smoothstep(0.15, 0.75, bgLum));
      vec3 litSurface = mix(baseLit, shadowColor, contactMask * shadowStrength);

      // Analytical real-time mirror / smoked-glass reflection of all visible bodies & hovering heads.
      vec3 reflDir = normalize(vec3(-viewDir.x, viewDir.y, -viewDir.z));
      vec3 rayOrigin = vWorldPos + vec3(0.0, 0.0015, 0.0);

      float closestT = 1e6;
      float hitEdge = 0.0;
      bool hasHit = false;
      bool hitIsHead = false;
      vec4 hitSph = vec4(0.0);
      vec3 hitUp = vec3(0.0, 1.0, 0.0);
      vec3 hitRight = vec3(1.0, 0.0, 0.0);
      float hitSeed = 1.0;
      vec3 hitBase = vec3(0.0);
      vec3 hitBand1 = vec3(0.0);
      vec3 hitBand2 = vec3(0.0);
      vec3 hitBand3 = vec3(0.0);

      for (int i = 0; i < MAX_PEER_SPHERES; i++) {
        vec4 sph = uPeerSpheres[i];
        if (sph.w <= 0.001) continue;

        vec3 oc = rayOrigin - sph.xyz;
        float b = dot(oc, reflDir);
        float c = dot(oc, oc) - sph.w * sph.w;
        float disc = b * b - c;
        if (disc > 0.0) {
          float root = sqrt(disc);
          float t = -b - root;
          if (t > 0.001 && t < closestT) {
            closestT = t;
            // Crisp right near contact; gently feathered for higher reflections like smoked architectural glass.
            float edgeWidth = uSurfaceMode == 1 ? 0.08 : (uSurfaceMode == 0 ? 0.18 : 0.45);
            hitEdge = smoothstep(0.0, edgeWidth, root / sph.w);
            hasHit = true;
            hitIsHead = i >= 5;
            hitSph = sph;
            hitUp = uPeerUpAxes[i];
            hitRight = uPeerRightAxes[i];
            hitSeed = uPeerSeeds[i];
            hitBase = uPeerBaseColors[i];
            hitBand1 = uPeerBand1Colors[i];
            hitBand2 = uPeerBand2Colors[i];
            hitBand3 = uPeerBand3Colors[i];
          }
        }
      }

      vec3 reflectedRadiance = vec3(0.0);
      float reflWeight = 0.0;
      if (hasHit && uFloorReflections > 0.001) {
        vec3 hitPos = rayOrigin + reflDir * closestT;
        vec3 hitNormal = normalize(hitPos - hitSph.xyz);

        vec3 peerUp = normalize(hitUp);
        vec3 peerRight = normalize(hitRight);
        vec3 peerFwd = normalize(cross(peerRight, peerUp));
        vec3 hitLocal = normalize(vec3(dot(hitNormal, peerRight), dot(hitNormal, peerUp), dot(hitNormal, peerFwd)));

        float contrastAmt = clamp(uContrast, 0.0, 1.4);
        PatternSample ps = evalSpherePattern(
          hitLocal,
          hitNormal,
          abs(hitSeed),
          uPatternMode,
          hitIsHead,
          hitSeed < 0.0,
          false,
          uSurfaceMode == 1 ? 0.008 : 0.016,
          0.0,
          0.0,
          hitBase,
          hitBand1,
          hitBand2,
          hitBand3,
          contrastAmt,
          uLayerGradient,
          uPatternTime,
          uPatternFlow,
          uFixedTopCap,
          uGradientEase,
          uGradientStops,
          uGradientStyle
        );

        vec3 rAlbedo = pow(max(ps.albedo, vec3(0.0001)), vec3(1.0 + ps.chromaPull * uLayerGradient));
        float hitFacing = clamp(dot(hitNormal, -reflDir), 0.0, 1.0);
        float rCore = mix(mix(0.55, 0.76, lightMode), 1.08, pow(hitFacing, 0.65));
        vec3 rFilter = mix(bulbTint, mix(vec3(1.0), bulbTint, 0.62), ps.colorMask);

        reflectedRadiance = rAlbedo * rFilter * ps.trans * ps.bandGrad * rCore * uGlow;

        if (uSurfaceMode == 0) {
          // Smoked / architectural glass: smooth distance fade + dielectric Fresnel reflection.
          float fresnel = mix(0.26, 0.80, pow(1.0 - nv, 2.5));
          float distFade = exp(-closestT * 0.13);
          reflWeight = clamp(fresnel * distFade * hitEdge * uFloorReflections, 0.0, 0.92);
        } else if (uSurfaceMode == 1) {
          // Mirror glass: high clarity, crisp reflection extending gracefully to the hovering heads.
          float fresnel = mix(0.50, 0.94, pow(1.0 - nv, 2.0));
          float distFade = exp(-closestT * 0.045);
          reflWeight = clamp(fresnel * distFade * hitEdge * uFloorReflections, 0.0, 0.96);
        } else {
          // Satin matte: whisper-soft grazing sheen only.
          float fresnel = mix(0.04, 0.18, pow(1.0 - nv, 3.2));
          float distFade = exp(-closestT * 0.34);
          reflWeight = clamp(fresnel * distFade * hitEdge * uFloorReflections, 0.0, 0.45);
        }
      }

      // Physically accurate dielectric reflection compositing:
      // - On dark glass, additive radiance preserves glowing reflection richness.
      // - On light/sky glass, first reflect the live Baked Cumulus sky & clouds across the glass pane
      //   via dielectric Fresnel, then composite any Sphero reflection cleanly in front of the sky!
      vec3 lightSurface = litSurface;
      if (uHasSky > 0.5 && uFloorReflections > 0.001) {
        vec3 skyRefl = sampleClearSkyDir(reflDir) * 1.12;
        float skyFresnel = uSurfaceMode == 1
          ? mix(0.68, 0.96, pow(1.0 - nv, 1.8))
          : (uSurfaceMode == 0 ? mix(0.46, 0.88, pow(1.0 - nv, 2.2)) : mix(0.08, 0.24, pow(1.0 - nv, 3.0)));
        float skyMix = clamp(skyFresnel * clamp(uFloorReflections, 0.0, 1.4) * (1.0 - contactMask * 0.65), 0.0, 0.94);
        lightSurface = mix(litSurface, skyRefl, skyMix);
      }

      vec3 darkComposite = litSurface + reflectedRadiance * reflWeight;
      vec3 lightComposite = mix(lightSurface, reflectedRadiance, reflWeight * 0.82);
      vec3 finalCol = mix(darkComposite, lightComposite, lightMode);

      // Subtle crisp studio specular reflection on the top surface of the glass shelf (breaks up flat gray look).
      if (uIsShelf > 0.5) {
        float backHairline = smoothstep(0.975, 1.0, 1.0 - depthU);
        float frontSheen = smoothstep(0.84, 1.0, depthU) * (0.04 + 0.04 * (1.0 - nv));
        vec3 glassSheenCol = mix(vec3(0.55, 0.62, 0.72), vec3(1.0, 1.0, 1.0), lightMode);
        finalCol += glassSheenCol * (frontSheen * 0.55 + backHairline * mix(0.08, 0.16, lightMode));
      } else {
        float fogFactor = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
        finalCol = mix(finalCol, uBackgroundColor, clamp(fogFactor, 0.0, 1.0));
      }

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `
  );
  const floorMaterial = new THREE3.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    toneMapped: true
  });
  const openFloorGeo = new THREE3.PlaneGeometry(240, 240);
  openFloorGeo.rotateX(-Math.PI / 2);
  const openFloor = new THREE3.Mesh(openFloorGeo, floorMaterial);
  openFloor.position.y = 0;
  const shelfGroup = new THREE3.Group();
  shelfGroup.visible = true;
  const glassEdgeVertexShader = (
    /* glsl */
    `
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `
  );
  const glassEdgeFragmentShader = (
    /* glsl */
    `
    precision highp float;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    uniform vec3 uFloorColor;
    uniform vec3 uBackgroundColor;
    uniform float uAmbientFill;
    uniform float uFloorLight;
    uniform float uFloorReflections;
    uniform float uGlow;
    uniform float uWarmth;
    uniform vec4 uPeerSpheres[10];
    uniform vec3 uPeerLightColors[5];

    vec3 evalKelvin(float warmth) {
      vec3 coolBulb = vec3(0.62, 0.84, 1.18);
      vec3 neutralBulb = vec3(1.02, 0.95, 0.84);
      vec3 amberBulb = vec3(1.24, 0.54, 0.13);
      return warmth < 0.4
        ? mix(coolBulb, neutralBulb, warmth / 0.4)
        : mix(neutralBulb, amberBulb, (warmth - 0.4) / 0.6);
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float nv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - nv, 3.0);

      float bgLum = dot(uBackgroundColor, vec3(0.2126, 0.7152, 0.0722));
      float lightMix = smoothstep(0.18, 0.78, bgLum);

      // Edge-lit internal light piping: each glowing Sphero on the shelf transmits soft colored
      // light horizontally through the glass sheet out along the polished bullnose edge.
      vec3 bulbTint = evalKelvin(uWarmth);
      vec3 edgePipedLight = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        vec4 sph = uPeerSpheres[i];
        if (sph.w <= 0.001) continue;
        float dx = vWorldPos.x - sph.x;
        float dz = vWorldPos.z - sph.z;
        float dist2 = dx * dx * 0.55 + dz * dz * 0.18;
        float spread = 1.0 / (1.0 + dist2 * 0.24);
        vec3 lampCol = uPeerLightColors[i] * mix(vec3(1.0), bulbTint, 0.35);
        edgePipedLight += lampCol * spread;
      }

      // Optical glass absorption across the 180-deg curved edge:
      // Distinct cool starphire/float-glass refraction band through the core (N.y ~ 0)
      // framed by crisp glossy top & bottom refraction lines \u2014 the unmistakable signature of real cut glass.
      float coreBand = exp(-N.y * N.y * 6.5);

      // On pure white / light backdrops: distinct cool starphire float-glass edge tint so the edge
      // clearly reads as physical polished glass thickness instead of blending into a flat gray box.
      // On colored backdrops: rich deeper translucent glass matching the background hue.
      // On dark backdrops: glossy dark smoked-glass edge catching clean rim highlights.
      vec3 whiteStarphire = vec3(0.68, 0.75, 0.77);
      vec3 clearGlassTint = mix(uBackgroundColor * 0.72, whiteStarphire, smoothstep(0.78, 0.98, bgLum));
      vec3 darkGlassTint = uFloorColor * (0.52 + 0.32 * uAmbientFill);
      vec3 glassBody = mix(darkGlassTint, clearGlassTint, lightMix);

      // Distinct internal total-reflection optical darkening strictly in the thick core of the bullnose.
      glassBody *= mix(1.0, mix(0.72, 0.76, lightMix), coreBand);

      // Crisp glossy top tangent specular highlight (overhead light catching the rounded top lip).
      vec3 L1 = normalize(vec3(-0.14, 0.90, 0.41));
      vec3 H1 = normalize(L1 + V);
      float upperSpec = pow(max(dot(N, H1), 0.0), 110.0);

      // Razor-clean horizontal glass rim highlight along the upper curve (N.y ~ 0.68).
      float lipHighlight = exp(-pow((N.y - 0.68) * 5.2, 2.0)) * (0.42 + 0.45 * fresnel);

      // Lower internal-reflection caustic glint along the underside curve (N.y ~ -0.58).
      float bottomCaustic = exp(-pow((N.y + 0.58) * 5.6, 2.0)) * (0.28 + 0.35 * fresnel);

      vec3 specColor = mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 1.0, 1.0), lightMix);
      float reflBoost = 0.55 + 0.45 * clamp(uFloorReflections, 0.0, 1.5);

      vec3 col = glassBody;
      // Edge-lit Sphero light piped horizontally through the glass slab out into the rounded front edge.
      col += edgePipedLight * (0.18 + 0.16 * coreBand) * (0.35 + 0.65 * uFloorLight) * (0.45 + 0.55 * uGlow) * mix(1.0, 0.52, lightMix);
      // Crisp glossy glass specular & internal reflection glints.
      col += specColor * (upperSpec * 1.25 + lipHighlight * 0.78 + bottomCaustic * 0.48) * reflBoost;

      // Optical transparency: crisp & tangible in the refraction core, lighter at grazing edges.
      float alpha = clamp(mix(0.68, 0.94, coreBand * 0.65 + fresnel * 0.45 + lipHighlight * 0.35), 0.58, 0.98);

      gl_FragColor = vec4(col, alpha);
    }
  `
  );
  const shelfTrimMaterial = new THREE3.ShaderMaterial({
    uniforms,
    vertexShader: glassEdgeVertexShader,
    fragmentShader: glassEdgeFragmentShader,
    transparent: true,
    depthWrite: true,
    toneMapped: true
  });
  const initialWidth = 220;
  const initialDepth = 24;
  const shelfThickness = 0.14;
  const shelfBody = new THREE3.Mesh(
    createShelfBodyGeometry(initialWidth, initialDepth, shelfThickness),
    shelfTrimMaterial
  );
  shelfBody.renderOrder = 2;
  const shelfTop = new THREE3.Mesh(
    createShelfTopGeometry(initialWidth, initialDepth, shelfThickness),
    floorMaterial
  );
  shelfTop.position.y = 0;
  shelfGroup.add(shelfBody, shelfTop);
  shelfGroup.position.set(0, 0, -7.8);
  let currentWidth = initialWidth;
  let currentDepth = initialDepth;
  return {
    openFloor,
    shelfGroup,
    uniforms,
    setShelfDimensions(width, depth, centerX, centerZ) {
      shelfGroup.position.set(centerX, 0, centerZ);
      uniforms.uShelfCenter.value.set(centerX, centerZ);
      uniforms.uShelfHalfSize.value.set(width / 2, (depth - shelfThickness) / 2);
      if (Math.abs(width - currentWidth) > 0.01 || Math.abs(depth - currentDepth) > 0.01) {
        currentWidth = width;
        currentDepth = depth;
        shelfBody.geometry.dispose();
        shelfTop.geometry.dispose();
        shelfBody.geometry = createShelfBodyGeometry(width, depth, shelfThickness);
        shelfTop.geometry = createShelfTopGeometry(width, depth, shelfThickness);
      }
    },
    dispose() {
      openFloorGeo.dispose();
      shelfBody.geometry.dispose();
      shelfTop.geometry.dispose();
      floorMaterial.dispose();
      shelfTrimMaterial.dispose();
    }
  };
}

// entry.ts
var DEFAULT_GRADIENT_SETTINGS = { ease: [0.28, 0.14, 0.72, 0.86], stop1: 0.34, stop2: 0.67, midpointBlend: 0.48, chromaRichness: 0.62, crownGlow: 0.19, gradientShift: 0, headLift: -0.04, tiltSpread: 0.24 };
var DEFAULT_LAMP = { glow: 1.12, contrast: 1, layerGradient: 1, bulbWarmth: 0.45, bandSoftness: 35e-4, glassGloss: 1, envIntensity: 1.5, exposure: 1.04 };
function createRadialTexture(stops) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE4.CanvasTexture(canvas);
  texture.colorSpace = THREE4.SRGBColorSpace;
  return texture;
}
function createGlassStudioEnvironment(pmrem) {
  const envScene = new THREE4.Scene();
  envScene.background = new THREE4.Color("#060609");
  const stripTexture = createRadialTexture([
    [0, "rgba(255, 253, 248, 1.0)"],
    [0.55, "rgba(255, 252, 246, 0.72)"],
    [0.85, "rgba(245, 248, 255, 0.16)"],
    [1, "rgba(245, 248, 255, 0.0)"]
  ]);
  const makeStrip = (w, h, pos, lookAt, color, intensity) => {
    const mat = new THREE4.MeshBasicMaterial({
      color: new THREE4.Color(color).multiplyScalar(intensity),
      map: stripTexture,
      transparent: true,
      side: THREE4.DoubleSide
    });
    const mesh = new THREE4.Mesh(new THREE4.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
    return mesh;
  };
  const strips = [
    makeStrip(2.4, 9.5, [-11, 7.5, 6.5], [0, 1, 0], "#fffbf4", 2.4),
    makeStrip(1.7, 8.5, [12.5, 5.5, -3.5], [0, 1, 0], "#dce8ff", 1.75),
    makeStrip(7.5, 1.2, [0.5, 14.5, -1.5], [0, 0, 0], "#f8f6f2", 1.2),
    makeStrip(3.2, 4.5, [-10, 2.2, -9.5], [0, 1, 0], "#ffe8cc", 0.65)
  ];
  const target = pmrem.fromScene(envScene, 0.014);
  for (const mesh of strips) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  stripTexture.dispose();
  return target;
}
export {
  DEFAULT_GRADIENT_SETTINGS,
  DEFAULT_LAMP,
  LAMP_PALETTES,
  MAX_PEER_SPHERES,
  createDippingMaterial,
  createGlassStudioEnvironment,
  createPeerReflectionState,
  createStageSystem,
  floorSurfaceToIndex,
  patternModeToIndex
};
