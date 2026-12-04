# Healthy Living Simulation

A living, breathing map of little characters doing research. The main characters are the **cone guys**: soft cel-shaded heads on a cone that rocks on a rounded bowl. They plan routes across a light grid — or roam free on the plain floor — and lay down coloured ribbons as they go.

The project started from [murmur.living](https://murmur.living): a city block where every shape follows its own movement rules and leaves a trail. The theme is health and cancer research. Each character is an "agent" doing work ("PULLING 3 NEW TRIALS"), and the map shows that work as motion.

The repo holds the prototypes and a set of 3D characters. The plain white [Experiments index](http://localhost:3000/) is the single entry point, implemented in [`scroll-pilot/app/page.jsx`](scroll-pilot/app/page.jsx):

| Folder | What it is | Tech |
| --- | --- | --- |
| [`playground/`](playground/) | **The Living Block playground.** One HTML file with both flat grounds, every trail and camera as a switchable option; the cast is the cone guys. This is the main sandbox. | Plain HTML + three.js r160 (from a CDN) + lil-gui |
| [`hero-sim/`](hero-sim/) | **The Healthier hero sim.** The website hero: cone guys make paths around the headline, with a frosted nav and a dial kit for every look setting. | Plain HTML, 2D canvas + three.js r160 for the heads, lil-gui |
| [`assets/3d/`](assets/3d/) | **Cone guys:** the five characters as 3D `.glb` models. | glTF 2.0 |
| [`scroll-pilot/`](scroll-pilot/) | **Experiments app.** The white index and two hero scroll studies; serves all current prototypes on port 3000. | Next.js 15, React 19, three.js r170 |

![Cone guys laying ribbon paths on flat ground](docs/shots/v012-cone-guys-paths.png)

---

## Quick start

Run one development server from the repository root:

```bash
npm --prefix scroll-pilot install   # first checkout only
npm run dev                        # http://localhost:3000/
```

Use the plain white [Experiments index](http://localhost:3000/) for every study. The Next.js server also serves the shared static prototypes through the symlinks in `scroll-pilot/public/`; a separate Python/static server is not needed.

- [Playground](http://localhost:3000/playground/index.html)
- [Scene composer](http://localhost:3000/playground/composer.html)
- [Hero iframe](http://localhost:3000/hero-iframe)
- [Hero port](http://localhost:3000/hero-port)

Development and production use separate build directories, so `npm run build` does not disrupt the running development server. Browser-saved compositions belong to their origin; keep using `http://localhost:3000` consistently.

### Playground (no separate install)

Open the Playground through the Experiments index. It loads three.js and lil-gui from jsDelivr, so the first load needs an internet connection. Append `?preset=sketch`, `?preset=night` or `?preset=hero` to open a specific version, and `?world=flat-grid` or `?world=flat` to pick the ground.

### Experiments app

`npm run build` creates the optional static export in `scroll-pilot/out/`. Generated exports are git-ignored. The development entry point remains `http://localhost:3000/`.

### Hero sim

Open [the hero simulation](http://localhost:3000/hero-sim/index.html) from the same index. The three optional ABC Diatype `.otf` files belong in `hero-sim/fonts/`; see its README. Without them, the page falls back to system fonts. Press **D** to show or hide the dial kit.

### What's committed vs. fetched

- **Committed:** all HTML/JS/CSS source, the `.glb` models, screenshots, and the generated `preview/` is *not* committed (git-ignored, like `out/`).
- **Local font files (licensed, not committed):** the two KMR `.otf` files for the hero scroll studies (optional — system-font fallback) and the three ABC Diatype `.otf` files for the hero sim (optional — system-font fallback).
- **CDN:** playground and hero sim pull three.js/lil-gui from jsDelivr at runtime; the experiments app bundles its own three.js into the export.

---

## The playground in depth

### Layout

- **Sidebar:** one panel on the left holds every control — screen picker, the active screen's view buttons, version/world selects, sim buttons, and the tweak panel below. Press **H** or use **Hide controls** to get a clean frame for screenshots.

Your choices for screen, world, preset and trail are saved in `localStorage`, so the page reopens the way you left it.

### Sidebar controls

| Control | Options | What it does |
| --- | --- | --- |
| Screen | World · 16:9 · Street cam · 9:16 | Which camera view is shown — only one renders at a time, and only its view buttons appear |
| View (world screen) | Isometric · Top-down · Side · Fisheye | Camera angle and lens of the world view |
| Street cam (street screen) | Corner · High · Far | Framing of the street camera |
| Version | Sketch · Night · Hero | Colour and lighting presets (see below) |
| World | Flat ground · **Light grid** · Flat ground · Plain | The floor: plain, or marked with a light grid the guys route on |
| Pause / Clear trails / Auto phrases | | Freeze the sim, wipe trails, or toggle ambient status phrases (on by default, max two at a time; hovering a character still shows what it's doing) |
| Tweak panel (lil-gui) | | Every tuning number — trail style, rhythm, cone guys, street cam, night light — plus a **Reset to defaults** button at the top |

### Versions (colour presets)

- **Sketch:** light greys and the team's head colours. This is the default.
- **Night (murmur-ish):** a dark scene lit from within. The ground is a faint low-poly triangle mesh on near-black, and the characters glow softly.
- **Hero:** a clean white background with stamp-style trails, built for a hero image.

### Worlds

#### Flat ground · Light grid (default)
One open floor marked with a faint neutral grid. Every cone guy plans a route across the grid before it moves — routes run through the **centres** of the grid squares, in the white space between the lines:

- Routes use long straight legs that are whole numbers of grid cells.
- Every turn is an exact **90°** corner — no diagonals, no rounded fillets.
- Routes never cross themselves, and guys keep a little space from each other's ribbons.
- Spawns snap to grid cell centres inside the floor, and the visible grid lines stay on the cell edges and rebuild if you change the cell size.
- Lines and dots are laid straight along the route, so they keep the same right angles; the ribbon band follows the path exactly.

#### Flat ground · Plain
The same floor with no grid marking. The cone guys keep the older movement options: the **grid routes** knob still works (with the hero sim's rounded corners and occasional diagonals), or turn it off and they roam freely, steering around the edges and each other.

### Character look: Cel or Rich gradient

The cone guys can wear either their default **Cel** look or the **Rich gradient** glass from the healthier repo's Glowing spheres study (Light studio · "Rich gradient"). It is a straight material swap: the same meshes, motion, stencil outlines, trails and labels, so switching back to Cel is exact.

- **Playground:** *Cone guy look* in the sidebar, plus a *Rich gradient* folder (healthier's lamp and gradient dials, a palette per guy, ink outline and eyes toggles, and *eye-level gradient*, which paints the gradient as healthier's level camera sees it even from the iso view). `?theme=gradient` opens straight into it, and the choice is remembered.
- **Scene composer:** *Look → Characters* on every composition (saved with it). `composer.html?theme=gradient` opens the current composition in that look.
- **Palettes:** green → Green, red circle → Pink, orange star → Orange, blue square → Blue, mint triangle → Cashmere beige (healthier's "Patient"). Trails and tags switch to each palette's chip colour, with white tag type as in healthier.
- **No calibration:** [`playground/vendor/healthier-rich-gradient.js`](playground/vendor/healthier-rich-gradient.js) is healthier's shader and palettes bundled unchanged (rebuild with `tools/build-rich-gradient.sh /path/to/healthier`). [`playground/rich-gradient-theme.js`](playground/rich-gradient-theme.js) only maps each guy into the unit-sphere space the shader expects and applies healthier's tone mapping (Neutral, exposure 1.04) inside these materials, so nothing else in the scene shifts. Sphere-to-sphere reflections are off (healthier traces five neighbours; the crowd here is bigger).

### Gradient orbs (a second cast)

*Cast → Gradient orbs (healthier)* swaps the cone guys for healthier's Spheros: a body sphere and a head sphere in healthier's proportions (`app/sandbox/sphero-model.ts`: head diameter 0.555 of the body's, gap 0.2 head diameters), both in the Rich gradient glass. The body's gradient rolls with the ball as it travels; the head stays upright, as in healthier. Orbs use the same routes, trails, stamps and tags, in healthier's palettes. In the composer it is *Look → Cast*; `?cast=orbs` opens either page with them.

### Glass floor (under the gradient guys)

Whenever the guys are in the gradient glass (the orbs, or cone guys in Rich gradient), they stand on healthier's glass floor from the Glowing spheres studio (`floor-surface.ts`, *Smoked glass* in the Light studio). Each guy is mirrored in the floor, its lamp colour bounces onto the floor around it, and a soft contact shadow sits under it, all traced in the floor shader with no extra render passes. It replaces the round drop shadows while it is on.

- **Playground:** *Gradient floor* (Glass (healthier) / Plain) in the sidebar, and a *Glass floor* folder with healthier's surface (Smoked glass, Mirror glass, Satin matte), floor brightness (lifted to 1.2 by default, with ambient fill at 1, so the floor reads light rather than grey from above), reflections, lamp light on floor and ambient fill dials. `?floor=plain` opens without it.
- **Scene composer:** *Look → Floor* on every composition.
- **Adapter only** ([`playground/glass-floor.js`](playground/glass-floor.js)): the shader is bundled unchanged with the gradient. healthier's floor has slots for 5 Spheros, so the slot count is raised to 24 guys; the floor applies healthier's tone mapping itself; reflections use the guys' eye-level gradient; and with the orthographic world camera every pixel uses the camera's direction for its reflection ray. Cone guys are traced as their two glass parts (body and head) as spheres. Fog is 0 by default because healthier's distance haze turns into a flat veil under the far orthographic camera.

### Dark gallery (gradient guys on the dark version)

On *Version → Hero · Dark explore*, the gradient guys (the orbs, or cone guys in Rich gradient) move into healthier's dark Glowing spheres studio: its *Charcoal gallery* backdrop (#1b1b21), the same glass floor in its dark mode (the floor is the backdrop lifted slightly, and reflections and lamp glow add light to it), healthier's dimmer key and fill lights (as ratios of its Light studio, applied to the playground's own lights) and its soft bloom (strength 0.12, radius 0.42, threshold 0.78). *Glass floor → dark studio* switches between healthier's dark backdrops (Charcoal gallery, Deep midnight, Warm slate), and *ambient fill (dark)* is healthier's ambient dial (0.72). Cel cone guys keep the existing dark version unchanged. Open it straight away with `?cast=orbs&preset=dark`. The playground always opens on the white environment; the dark version is never restored from a previous visit.

### Clear glass end (a variant of the gradient)

*Gradient glass → Clear glass end* (or *Rich gradient → clear glass (dark end)* as a 0–1 dial, or `?glass=clear`) reorders healthier's gradient into one long, even fade (straight ease, smooth Bezier blend of the stops) that runs deep tone (the palette's band2) → colour (band1) → a light tone (the base pulled toward the colour, *clear glass · light tone*, never white) → clear, see-through glass. The colour fades out over the far end of the shader's own dark-end weight (`darkMask`), the studio reflections and rim stay, and the glass gets a little thicker toward the rim. The glass floor mirrors the clear part as clear. Works on the light and dark versions, for orbs and Rich gradient cone guys.

### The cast

#### Cone guys
The characters from the hero sim, in full 3D — the only cast. Each guy is a cel-shaded head on a cone standing on a dark bowl, with one head shape per colour. They use the new default palette:

| Colour | Head shape | Fill (head, cone, ribbon) | Stroke (eyes, bowl, outline) |
| --- | --- | --- | --- |
| Green | Hexagon | `#cefc6f` | `#458a00` |
| Orange | Star | `#ffd53d` | `#dd5703` |
| Mint | Triangle | `#c7feff` | `#3600b3` |
| Blue | Square | `#cfccff` | `#5900ff` |
| Red | Circle | `#ffc2ef` | `#ff00ae` |

- **Weeble body:** the bowl rocks about its centre. The guy leans into speeding up, slowing down and turning, with a small wobble as it goes.
- **Steady head:** the head stays fixed on the neck and only turns left and right, toward where the guy is heading and partly toward the viewer.
- **Outline:** an even ink line in the stroke colour, drawn with a stencil so only the silhouette shows. The head and body each keep their own outline, so the chin is always outlined, and no thin lines show inside the heads.
- **Grid routes:** each guy plans a whole route before it moves. In the light-grid world the legs are whole grid cells with exact 90° corners, snapped to cell centres so the paths run through the squares' white space; in the plain world the hero sim's rounded corners and occasional diagonals apply. Each guy rolls at its own pace — a personal tempo and drifting mood set the base speed, and every route eases toward its own target with the occasional surge, so nobody moves at exactly the same speed for long. The ribbon lingers when the route ends, then lifts away from its start while the guy sets off again.

**Tweak → Cone guys:** how many, size, wobble + nod, eye size, eye spacing, grid routes on/off (plain world only — the light-grid world is always on the grid), grid cell size (rebuilds the grid and respawns), ribbon width, how long ribbons stay.

### Trails

All trails are a **rope**: a chain of points dragged behind each character that fades over time. In the light-grid world the lines and dots instead follow the planned route point for point, so they keep the same right-angle corners as the ribbon.

- **Ribbon (hero sim):** a solid flat band in each guy's fill colour with round ends. It doesn't fade: it lingers, then lifts away from its start. This is the default. Each trail gets a slight hue/saturation/lightness jitter so ribbons vary without transparency (which used to blend badly on corners).
- **Ribbon + line:** the same translucent ribbon, with a thin opaque line in the guy's stronger stroke colour laid exactly on top of it.
- **Dots (murmur):** evenly spaced dots that fade away.
- **Lines + nodes:** a fat line with node dots.
- **Stamps:** the character's outline printed along its path.
- **Mixed (per shape):** each colour/shape gets its own trail kind — lines, dots, stamps, ribbon or ribbon+stamps — so all five kinds show at once. The deal is reshuffled every time the cast repopulates.
- **Off:** no trails. This choice stays when you switch versions.

**Tweak → Trails + phrases:** trail style, fade time, width, phrase frequency, and how long phrases stay up. Ambient status phrases are on by default and capped at two visible at once; hovering a character optionally pins a phrase.

### How the code is organised

`playground/index.html` is one file, top to bottom:

1. **Settings (`S`) and presets (`PRESETS`).** All tunables live in `S`. Each version is a preset of colours.
2. **Scene:** the flat ground plane, the light grid, lights, presets and the night ground mesh.
3. **Trails:** the shared rope/trail renderer (fat lines, dot points, stamps) plus the route-following grid trails.
4. **Characters:** an `Agent` base class plus `ConeGuy`, the only cast. Each guy plans grid routes or roams freely, and always poses through `conePose`.
5. **Heads:** `CONE_PAL`/`CONE_CHARS` (the five colours, shapes and phrases), Will's procedural soft-head geometry (`softHead`, shared with the GLB exporter) and the toon/ink materials.
6. **Grid routes:** `planRoute` picks a route (cardinal legs and exact 90° turns in the light-grid world, rounded corners and occasional diagonals in the plain world), `planPath`/`pathAt` sample it, `gridStep` rolls the guy along it, and `PathRibbon` draws the ribbon.
7. **Cameras and rendering:** the orthographic world camera, the perspective street cam, the bloom/depth-blur/fisheye post passes, and the `frame()` loop.
8. **UI:** the sidebar handlers and the lil-gui folders.

`window.__lb` exposes a few hooks for testing in the console. For example, `__lb.step(300)` fast-forwards 10 seconds, `__lb.applyWorld('flat')` switches ground, and `__lb.trails()` lists the live trail entries.

---

## The hero sim in depth

![The hero sim with the new palette and the dial kit](docs/shots/hero-sim.png)

[`hero-sim/index.html`](hero-sim/index.html) is the Healthier website hero. Cone guys roll in and make ribbon paths around the headline, show "thinking" tags with their head-shape icon, and wander the iso grid in the second scene. The world is drawn on a 2D canvas. Each head is rendered live in 3D by a small offscreen three.js scene and stamped into place, so the heads really turn.

**Nav:** a white frosted bar runs edge to edge across the top, with 20px padding. It holds the black Healthier logo on the left, a black "Tell us about your case" pill, and a round menu button.

**Dial kit** (press **D**). Every dial has a ↺ button to put it back to its default, each folder has "reset this folder", and there's a "reset everything" button at the bottom. Settings are remembered in the browser, "copy settings" copies them as JSON, and the panel scrolls.

| Folder | What it controls |
| --- | --- |
| Eyes | Spacing, size, height |
| Head | Size, thickness, puffiness, corner roundness, edge bevel, outline weight, turn speed |
| Head shape per colour | Which head each colour wears |
| Size per head shape | Fine size balance per shape (the square starts at 0.84 so it doesn't read big) |
| Body | Bowl size, cone height, head height on the neck |
| Type | Headline, logo and tags: font, weight, size, tracking, leading. It offers the three Diatype cuts plus Google variable fonts (the Diatype files have one weight each, so the browser fakes other weights on them) |
| Colours | A fill and a stroke picker per guy, plus a **colour profile** switch between the new default palette and the original saturated one |

---

## Cone guys (3D models)

![The five cone guys](docs/shots/cone-guys-3d.png)

Five ready-made 3D characters live in [`assets/3d/`](assets/3d/) as `.glb` files. They still use the original saturated palette. The new default palette is in the cone-guys cast and the hero sim. Each is a soft head sitting on a cone that stands on a rounded bowl, so it can rock like a weeble. There is one head shape per colour:

| File | Head | Light (head, cone) | Dark (eyes, bowl) |
| --- | --- | --- | --- |
| `cone-hexagon-green.glb` | Hexagon | `#cefc6f` | `#36e057` |
| `cone-star-orange.glb` | Star | `#fcb66f` | `#e07836` |
| `cone-triangle-mint.glb` | Triangle | `#6ffcbb` | `#36e0a2` |
| `cone-square-blue.glb` | Square | `#6fbcfc` | `#3676e0` |
| `cone-circle-red.glb` | Circle | `#fc6f80` | `#e0364e` |
| `cone-guys-all.glb` | All five in a row | | |

**Scale and orientation.** One unit = the bowl's diameter (the bowl radius is 0.5). The ground is at `y = 0`, the figures stand about 2.1 units tall, and they face `+z`.

**Mesh names.** Each figure is a group named `cone-<shape>-<colour>` with four parts: `bowl`, `cone`, `head` (made of `head-shell` plus two `eye` meshes). Materials are named `<colour>-light` and `<colour>-dark`, so you can recolour them in Blender, Spline or code.

**Getting the cel look.** glTF only stores base colours (PBR standard materials). For the flat cel style, swap each material for a `MeshToonMaterial` in the same colour, as the snippet below shows.

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
new GLTFLoader().load('cone-star-orange.glb', (gltf) => {
  gltf.scene.traverse((m) => { if (m.isMesh) m.material = new THREE.MeshToonMaterial({ color: m.material.color }); });
  scene.add(gltf.scene);
});
```

**Rebuilding them.** [`tools/export-cone-guys-glb.cjs`](tools/export-cone-guys-glb.cjs) regenerates every `.glb` from the head geometry in the playground and the palette in `tools/cone-guy-palette.json`. It needs Node, Playwright and a local copy of `three@0.160.0` in `tools/node_modules`.

---

## Gallery

| | |
| --- | --- |
| ![Subway world](docs/shots/v011-subway.png) Subway world, close up | ![Roads world grown](docs/shots/v011-roads-grown.png) Roads world after growing |
| ![Roads at night](docs/shots/v010-roads-night.png) Roads world, Night version | ![Soft vs cel heads](docs/shots/heads-soft-vs-cel.png) Soft 3D vs Cel heads |
| ![Cone guys from above](docs/shots/v012-cone-guys-top.png) Cone guys, top-down | ![Cone guys on the subway](docs/shots/v012-cone-guys-subway.png) Cone guys riding the subway lines |
| ![Flat ground world](docs/shots/v012-flat.png) Flat ground world | |

## Roadmap

- **Growth-patterns world:** heads hop out of a hole in the ground and grow organic, branching paths as they go, like roots or coral.
- **The real build:** move the chosen pieces into Next.js with React Three Fiber, drei, postprocessing, Leva and Zustand, deployed on Vercel. This waits until the direction is approved.

## Credits

Concept and art direction by Will. Inspired by [murmur.living](https://murmur.living). Head geometry ported from the team's healthier d1 page. Built with [three.js](https://threejs.org), [lil-gui](https://lil-gui.georgealways.com), [Next.js](https://nextjs.org).

## Glass marble, saved looks and the Glass panel

- **Saved looks** (top of the Playground controls, or `?look=v1` … `?look=v8`) brings back every gradient-guy iteration:
  v1 Rich gradient orbs · v2 + glass floor · v3 + lighter floor · v4 Dark gallery · v5 Clear glass, white end ·
  v5.1 Clear glass, white end + light reaction (`?look=v51`) · v6 Clear glass, deep → light → clear · v7 Clear glass, gradual fade · v8 Glass marble.
- **Glass marble** (`?glass=marble`, orbs only): the gradient becomes a core inside a clear, glossy shell; the core's colour
  swirls and thins to clear glass toward its rim. The heads' colour comes from the top in all clear-glass looks unless
  *head colour from the top* is off (v5–v7 keep their original bottom-up heads).
- **Glass (gradient guys)** panel: clear glass style, clear amount, light tone, head direction, gloss, glow, and the marble
  shell shine, rim tint, core size, swirl, ripple and band lean.
- **v5.1 light reaction** (Glass panel, *v5.1 ·* dials): on the clear side the studio reflection now follows Fresnel (see-through
  face-on, reflective at the edge), the rim thins and brightens toward the key light and deepens with the guy's colour away
  from it, light pools inside the far side of the glass, a crisp key highlight + soft sheen, and soft form shading on the colour.
  Key light angle is a dial. Off (0) in every other look, so they stay as they were.
- **Flip head gradient / Flip body gradient** (top of the controls, also in the Glass panel): turn either gradient the other way up, in every look.
- **Clean fade to clear** (on by default): where colour fades to clear, dark tones lift to full brightness with their hue instead of passing through grey/black, and the clear part's studio reflection follows Fresnel. Switch it off to see v5–v8 exactly as first made.
- **v9 Two tone** (`?look=v9`, Glass panel *v9 ·* dials): each guy fades from its own colour into a second palette colour (pickable per guy; default green→blue, pink→orange, orange→pink, blue→green, beige→pink), ending in its light tone with a little clear at the very end (amount and start are dials).
- **v9.1 Clean two tone** (`?look=v91`): the v9 colour pairs with no clear and without healthier's mid-gradient chroma deepening and top darkening (built for one hue going light to dark, it muddied two hues), plus the v5.1 light reaction for volume. *v9.1 · lighten the ends* dial.
- **v10 Chrome pellets** (`?look=v10` or Gradient glass → Chrome pellets): the orbs as polished metal tinted with our palette, reflecting a purpose-built spotlight studio (overhead softbox, black walls, pale floor), on a dark stage with a soft light pool, contact shadow and colour bounce under each guy, plus glint bloom. Dials in *Chrome stage (v10)*. Code: playground/metal-spot.js.
- **v11 Tri tone** (`?look=v11`): Will's flat three-colour gradients (Aqua → blue, Sunset, Cyan → lime, plus Peach and Ice → violet for the other two guys; pick per guy in the Glass panel), body top → bottom and head the other way up, with the v5.1 glass light reaction on the white glass floor. *v11 · tri tone smoothness* dial.
