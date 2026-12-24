# Greeb

Procedural greeble and displacement map generator. Live at **https://snicker02.github.io/Greeb/**

- 14 pattern engines: classic grid, cragged plates, wyre circuit, radial panels, overlapping circles, mixed geometry scatter (with decal stamps, including your own image), geometric fractals, Brownian curves, nano hex lattice, Voronoi tech cells, tech pipe conduits, silicon die, carbon fibre weave and fractal branch networks.
- A base layer and an overlay layer, blended (screen, add, overlay, multiply, lighten, darken, replace).
- Height, albedo (35 colour ramps, custom stops, Iris gradients), normal (OpenGL or DirectX) and emissive glow maps, seamless tiling, a tiled 3 × 3 view and a 3D preview (plane, cube, sphere).
- Post: brightness, contrast, blur and five glitch effects.
- Export any map at 512–4096 px as PNG, JPG or WebP, all four maps at once, or the 3D view.
- Desktop and phone UI from snicker-kit; themes and export names from `snicker-ui.js`; the shared Shelf (send the current map to other apps, or load an image as a custom decal).

**Confirm changes before applying** (Canvas section, on by default): pattern changes wait for **Apply** (top bar) or **Enter**; colour, height post-processing, view and 3D stay live.

## Simple, My setup and Full

Three buttons in the top bar decide how much of the app you see. Your pattern stays the same whichever you pick.

- **Simple** (the default, never changes): Looks, Colors, More like this, Evolve, Surprise me, See in 3D and Reset view on the picture; Save (the picture or all four maps, at 2048 px), undo/redo, theme, Shelf, fullscreen and help in the top bar.
- **My setup**: starts as a copy of Simple. **Add or remove** lets you tick any other setting in the app.
- **Full**: everything.

**Looks** has 28 ready-made patterns. **Colors** shows your own pattern in every color ramp. **More like this** shows eight variations, **Evolve** changes the pattern a little, and **Surprise me** makes a new one. Changes wait for **Apply** only where the *Confirm changes* switch is shown.

## Files

- `index.html` — markup the kit adopts
- `engines.js` — the pattern engines (grayscale height + emissive mask)
- `app.js` — state, post-processing, export, 3D, kit + shelf wiring
- `looks.js` — the ready-made looks, variations and surprises; `thumbs/` holds their pictures, made by `tools/thumbs.py`
- `ui/`, `css/simple.css` — the buttons, gallery and grid on the picture
- `kit/` — this app's own copy of snicker-kit, with the three setups
- `vendor/` — three.js r128 + OrbitControls (MIT, see `vendor/three-LICENSE`)
- `snicker-ui.js` — shared UI helpers (copy of the site-root file)

## Changelog

- **2.3.0** — Three setups: **Simple** has the few buttons most people need, **My setup** shows only the settings you tick, and **Full** is the whole app.
  - **Looks**: 28 ready-made patterns to pick by their picture.
  - **Colors**, **More like this**, **Evolve**, **Surprise me** and **See in 3D** right on the picture.
  - Fix: a map exported at another size than the one on screen could come out as a different pattern. Now every size gives the same picture, only sharper.
  - Fix: on a phone the 3D view no longer cuts off the sides.
- **2.2.0** — Moved to snicker-kit (rail, palettes, phone tabs, search, Export panel, undo/redo, presets), snicker-ui themes and file names, the shared Shelf and Iris gradients; three.js vendored, Tailwind / Font Awesome / Google Fonts dropped. Confirm-before-apply mode; only changed layers re-render. Fixes: seamless tiling for hex lattice, pipes, branches and fractal glows (every tiled copy now uses the same random sequence), Brownian / wyre / branch paths that wandered past the neighbouring tiles now wrap, carbon weave forces an even thread count when seamless; normal map defaults to OpenGL (the old map was DirectX-style, so the 3D preview lit bumps upside down) with a DirectX option and strength slider, and its blue channel now uses the standard 0.5–1 range; blur was off by one pixel and now scales with resolution; glitch effects wrap when seamless; the glow colour no longer needs a re-render; decal stamps keep their own height.
- **2.1** — Original single-file version.

Created with help from Claude AI.

## License

MIT License — Copyright (c) 2026 Brad Stefanov (snicker02)
