# Greeb

Procedural greeble and displacement map generator. Live at **https://snicker02.github.io/Greeb/**

- 14 pattern engines: classic grid, cragged plates, wyre circuit, radial panels, overlapping circles, mixed geometry scatter (with decal stamps, including your own image), geometric fractals, Brownian curves, nano hex lattice, Voronoi tech cells, tech pipe conduits, silicon die, carbon fibre weave and fractal branch networks.
- A base layer and an overlay layer, blended (screen, add, overlay, multiply, lighten, darken, replace).
- Height, albedo (35 colour ramps, custom stops, Iris gradients), normal (OpenGL or DirectX) and emissive glow maps, seamless tiling, a tiled 3 × 3 view and a 3D preview (plane, cube, sphere).
- Post: brightness, contrast, blur and five glitch effects.
- Export any map at 512–4096 px as PNG, JPG or WebP, all four maps at once, or the 3D view.
- Desktop and phone UI from the shared snicker-kit; themes and export names from `snicker-ui.js`; the shared Shelf (send the current map to other apps, or load an image as a custom decal).

**Confirm changes before applying** (Canvas section, on by default): pattern changes wait for **Apply** (top bar) or **Enter**; colour, height post-processing, view and 3D stay live.

## Files

- `index.html` — markup the kit adopts
- `engines.js` — the pattern engines (grayscale height + emissive mask)
- `app.js` — state, post-processing, export, 3D, kit + shelf wiring
- `vendor/` — three.js r128 + OrbitControls (MIT, see `vendor/three-LICENSE`)
- `snicker-ui.js` — shared UI helpers (copy of the site-root file)

## Changelog

- **2.2.0** — Moved to snicker-kit (rail, palettes, phone tabs, search, Export panel, undo/redo, presets), snicker-ui themes and file names, the shared Shelf and Iris gradients; three.js vendored, Tailwind / Font Awesome / Google Fonts dropped. Confirm-before-apply mode; only changed layers re-render. Fixes: seamless tiling for hex lattice, pipes, branches and fractal glows (every tiled copy now uses the same random sequence), Brownian / wyre / branch paths that wandered past the neighbouring tiles now wrap, carbon weave forces an even thread count when seamless; normal map defaults to OpenGL (the old map was DirectX-style, so the 3D preview lit bumps upside down) with a DirectX option and strength slider, and its blue channel now uses the standard 0.5–1 range; blur was off by one pixel and now scales with resolution; glitch effects wrap when seamless; the glow colour no longer needs a re-render; decal stamps keep their own height.
- **2.1** — Original single-file version.

Created with help from Claude AI.

MIT License — Copyright (c) 2026 Brad Stefanov (snicker02)
