#!/usr/bin/env bash
# Rebuild playground/vendor/healthier-rich-gradient.js from a checkout of diego-segura/healthier.
# Usage: tools/build-rich-gradient.sh /path/to/healthier
# Bundles glowing-spheres' dipping-material.ts (+ pattern-shader.ts, palettes.ts) and floor-surface.ts (the glass floor) unchanged, plus
# createGlassStudioEnvironment from glowing-scene.tsx. three stays external (the playground's importmap).
set -euo pipefail
H="${1:?path to the healthier repo}"; GS="$H/app/sandbox/glowing-spheres"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; TMP="$(mktemp -d)"
cat > "$TMP/entry.ts" <<TS
import * as THREE from "three";
export { createDippingMaterial, createPeerReflectionState, patternModeToIndex } from "$GS/dipping-material";
export { LAMP_PALETTES } from "$GS/palettes";
export { createStageSystem, floorSurfaceToIndex } from "$GS/floor-surface";
export { MAX_PEER_SPHERES } from "$GS/pattern-shader";
// Defaults copied from glowing-controls.ts (gradient + lamp panels) and the "Light studio" style in glowing-scene.tsx.
export const DEFAULT_GRADIENT_SETTINGS = { ease: [0.28, 0.14, 0.72, 0.86], stop1: 0.34, stop2: 0.67, midpointBlend: 0.48, chromaRichness: 0.62, crownGlow: 0.19, gradientShift: 0.0, headLift: -0.04, tiltSpread: 0.24 };
export const DEFAULT_LAMP = { glow: 1.12, contrast: 1.0, layerGradient: 1.0, bulbWarmth: 0.45, bandSoftness: 0.0035, glassGloss: 1.0, envIntensity: 1.5, exposure: 1.04 };
$(sed -n '/^function createRadialTexture/,/^}/p' "$GS/glowing-scene.tsx")
export $(sed -n '/^function createGlassStudioEnvironment/,/^}/p' "$GS/glowing-scene.tsx")
TS
REV="$(git -C "$H" rev-parse --short HEAD 2>/dev/null || echo unknown)"
npx --yes esbuild@0.24.0 "$TMP/entry.ts" --bundle --format=esm --external:three --legal-comments=none --outfile="$TMP/out.js" --log-level=warning
{ echo "// Rich gradient glass material, bundled unchanged from diego-segura/healthier @ $REV:"
  echo "//   app/sandbox/glowing-spheres/{dipping-material,pattern-shader,palettes,floor-surface}.ts + createGlassStudioEnvironment (glowing-scene.tsx)."
  echo "// Regenerate with tools/build-rich-gradient.sh. Do not hand-edit: the theme adapter lives in ../rich-gradient-theme.js."
  sed -E -e 's#^// .*/app/sandbox/#// healthier/app/sandbox/#' -e 's#^// .*entry\.ts$#// entry.ts#' "$TMP/out.js"; } > "$ROOT/playground/vendor/healthier-rich-gradient.js"
rm -rf "$TMP"; echo "wrote playground/vendor/healthier-rich-gradient.js from healthier @ $REV"
