# Healthier experiments app (Next.js)

The plain white Experiments index is the single entry point at http://localhost:3000/.

## Run

From the repository root:

```bash
npm --prefix scroll-pilot install
npm run dev
```

## Current routes

- `/hero-iframe`: hero scroll using the Playground world in an iframe.
- `/hero-port`: hero scroll using `lib/heroWorld.js`.
- `/playground/index.html`: current Playground.
- `/playground/composer.html`: scene composer with native DialKit controls. Enter pixel dimensions in the top bar, or choose an aspect ratio preset. Dimensions save independently for each composition.
- `/hero-sim/index.html`: standalone hero simulation.

Static prototypes and shared model assets are served through the symlinks in `public/`. Keep the shared `.glb` assets and fonts used by current scenes.

`npm run build` from the repository root writes a static site to `scroll-pilot/out/`. Development uses `.next-dev/`, keeping production builds separate from the running server. `python3 relativize.py out preview` optionally creates a relative-path export from this directory.
