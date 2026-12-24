// Greeb — the ready-made looks, changed copies (Evolve, More like this) and brand-new ones (Surprise me).
// A look is what the app itself saves: { G: settings, layers: { base, overlay } }.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { any, nudge } from './ui/onpicture.js?v=2.3.0';

// [name, base engine, its settings, ramp, glow, other settings, overlay engine, its settings]
export const LOOKS = [
  ['Machines and ships', [
    ['Cragged plates', 'cragged', {}, 'cyberpunk', '#06b6d4', { overlayOpacity: 60 }, 'wyre', {}],
    ['Hull plating', 'classic', { maxDepth: 7, micro: 60 }, 'silver', '#38bdf8', { contrast: 10 }],
    ['Pipe works', 'classic', {}, 'rust', '#ff7a1a', { overlayOpacity: 90, blend: 'normal', bright: 30 }, 'pipes', { count: 30, radius: 14, joints: 70 }],
    ['Reactor deck', 'radial', { depth: 7, tracks: 6, cutout: 20 }, 'neonNight', '#22d3ee', { overlayOpacity: 45 }, 'classic', { maxDepth: 6, micro: 20 }],
    ['Boiler room', 'pipes', { count: 34, radius: 14, joints: 80, valves: 50, style: 'mixed' }, 'copper', '#ffb020', {}],
    ['Hazard deck', 'scatter', { density: 220, size: 45, rotation: 0, circle: false, triangle: false, pentagon: false, decalType: 'warning', decalRatio: 30 }, 'amber', '#ffae00', {}],
    ['Bolted armor', 'scatter', { density: 170, size: 60, rotation: 25, circle: false, triangle: false, decalType: 'bolt', decalRatio: 45 }, 'silver', '#7dd3fc', { blur: 1 }],
  ]],
  ['Circuits', [
    ['Microchip', 'silicon', {}, 'matrixCode', '#10b981', {}],
    ['Gold wafer', 'silicon', { depth: 6, bus: 70, transistors: 80 }, 'gold', '#ffd34d', {}],
    ['Neon traces', 'wyre', { count: 90, steps: 26, pins: 80, mode: 'isometric' }, 'synthwave', '#ff4fd8', {}],
    ['Circuit city', 'classic', { maxDepth: 8, bias: 30, micro: 70 }, 'neotokyo', '#ff007f', { overlayOpacity: 80, blend: 'add' }, 'wyre', { count: 60, mode: 'orthogonal' }],
    ['Motherboard', 'wyre', { count: 70, steps: 18, pins: 90, mode: 'orthogonal' }, 'emerald', '#a3e635', { overlayOpacity: 55, blend: 'lighten' }, 'silicon', { depth: 5 }],
  ]],
  ['Cells and weaves', [
    ['Hex armor', 'hex', { scale: 14 }, 'silver', '#38bdf8', { blur: 1 }],
    ['Honeycomb', 'hex', { scale: 10, border: 4, style: 'nested' }, 'amber', '#ffb020', {}],
    ['Dragon hide', 'voronoi', { count: 110, contrast: 45, jitter: 90 }, 'emerald', '#a3e635', { blur: 1 }],
    ['Cracked lava', 'voronoi', { count: 55, contrast: 75, jitter: 100 }, 'lava', '#ff5a1f', { overlayOpacity: 60 }, 'fractal', { octaves: 3, warp: 3 }],
    ['Carbon fiber', 'weave', {}, 'grayscale', '#38bdf8', {}],
    ['Woven copper', 'weave', { freq: 18, amp: 95 }, 'copper', '#ffb020', { bright: 10 }],
    ['Coins', 'circles', { count: 190, minRad: 24, maxRad: 90, overlap: 60, style: 'bevel' }, 'gold', '#ffd34d', {}],
    ['Ripples', 'circles', { count: 70, minRad: 50, maxRad: 230, overlap: 80, style: 'rings' }, 'deepOcean', '#48cae4', { bright: 70 }],
  ]],
  ['Wild', [
    ['Lightning on basalt', 'voronoi', {}, 'plasma', '#a855f7', { overlayOpacity: 70 }, 'branches', { style: 'lightning', roots: 6 }],
    ['Coral reef', 'branches', { roots: 14, depth: 8, angle: 38, trunk: 18, style: 'coral' }, 'vaporwave', '#ff6ec7', {}],
    ['Roots', 'branches', { roots: 16, depth: 8, angle: 30, decay: 74, trunk: 20, jitter: 45 }, 'forest', '#a8e063', { overlayOpacity: 40 }, 'voronoi', { count: 90 }],
    ['Neon worms', 'brownian', { count: 34, steps: 260, thickness: 9, style: 'glowing' }, 'hologram', '#22d3ee', {}],
    ['Noodles', 'brownian', { count: 60, steps: 320, size: 20, thickness: 18 }, 'desert', '#ffb020', {}],
    ['Sacred machine', 'fractal', { scale: 2, octaves: 4, warp: 5, lacunarity: 50, contrast: 30, shape: 'mixed' }, 'obsidian', '#c084fc', {}],
    ['Quilted squares', 'fractal', { scale: 3, octaves: 3, warp: 5, lacunarity: 55, contrast: 45, shape: 'square' }, 'arctic', '#7dd3fc', {}],
    ['Broken signal', 'classic', { maxDepth: 7, micro: 30 }, 'retroCGA', '#ff4fd8', { glitch: 'shear', glitchFreq: 55, glitchInt: 45 }],
  ]],
];
const copy = (o) => JSON.parse(JSON.stringify(o));
const GLOW = ['#06b6d4', '#10b981', '#ff4fd8', '#a855f7', '#ffb020', '#ff5a1f', '#38bdf8', '#a3e635', '#ffffff'];

/** The whole look behind a row of LOOKS; D: the app's own starting values { G, layers } */
export function build(row, D) {
  const [, eng, p, palette, glow, g, over, op] = row, l = copy(D);
  Object.assign(l.G, { seed: 48291, palette, glow, overlayOn: !!over }, g); l.layers.base.engine = eng; Object.assign(l.layers.base[eng], p);
  if (over) { l.layers.overlay.engine = over; Object.assign(l.layers.overlay[over], op); }
  return l;
}
// settings that would leave the picture empty, hide the pattern or take very long
const LIMIT = { 'branches.depth': [5, 9], 'branches.roots': [4, 18], 'branches.decay': [55, 78], 'brownian.count': [14, 70], 'brownian.steps': [120, 450], 'wyre.count': [30, 110], 'circles.count': [60, 320], 'circles.minRad': [8, 60], 'circles.maxRad': [70, 260],
  'scatter.density': [90, 380], 'scatter.size': [25, 90], 'pipes.count': [12, 50], 'pipes.radius': [5, 22], 'fractal.octaves': [2, 4], 'fractal.warp': [2, 6], 'fractal.scale': [1, 4], 'hex.scale': [6, 26], 'hex.border': [2, 6], 'voronoi.contrast': [30, 95],
  'weave.freq': [12, 56], 'weave.amp': [50, 100], 'classic.maxDepth': [4, 8], 'cragged.depth': [3, 7], 'radial.depth': [4, 8], 'silicon.depth': [4, 7], 'silicon.bus': [30, 90] };
const range = (eng, r) => LIMIT[eng + '.' + r[0]] || [r[2], r[3]];
const isNum = (r) => typeof r[2] === 'number';
const kinds = (r) => Object.keys(r[2]).filter((k) => k !== 'custom');

function changeEngine(L, ui, k) {   // moves some of the settings of the layer's engine
  const P = L[L.engine];
  for (const r of ui[L.engine]) {
    if (r[2] === 'check') { if (Math.random() < 0.15 * k) P[r[0]] = !P[r[0]]; continue; }
    if (!isNum(r)) { if (P[r[0]] !== 'custom' && Math.random() < 0.25 * k) P[r[0]] = any(kinds(r)); continue; }
    if (Math.random() < 0.65) { const [lo, hi] = range(L.engine, r); P[r[0]] = nudge(P[r[0]], Math.min(lo, P[r[0]]), Math.max(hi, P[r[0]]), 1, 0.5 * k); }
  }
  fix(L);
}
function newEngine(L, eng, ui) {
  L.engine = eng; const P = L[eng];
  for (const r of ui[eng]) {
    if (r[2] === 'check') P[r[0]] = Math.random() < 0.6;
    else if (!isNum(r)) P[r[0]] = r[0] === 'decalType' && Math.random() < 0.5 ? 'none' : any(kinds(r));
    else { const [lo, hi] = range(eng, r); P[r[0]] = Math.round(lo + (0.1 + 0.8 * (Math.random() + Math.random()) / 2) * (hi - lo)); }
  }
  fix(L);
}
function fix(L) {
  const s = L.scatter, c = L.circles; if (!(s.square || s.circle || s.triangle || s.pentagon)) s.square = true;
  if (c.maxRad < c.minRad + 20) c.maxRad = c.minRad + 20;
}
const seed = () => Math.floor(Math.random() * 999999);
const OVER = { wyre: 3, branches: 2, pipes: 2, brownian: 2, classic: 1, silicon: 1, fractal: 1, circles: 1, hex: 1 };   // what reads well on top of another pattern
const overlay = () => any(Object.entries(OVER).flatMap(([k, n]) => Array(n).fill(k)));

/** A copy of a look changed by about k (0.1 a touch, 1 a lot); ui: the app's list of settings; palettes: the ramps to pick from */
export function breed(look, k, ui, palettes) {
  const l = copy(look), G = l.G, { base, overlay: over } = l.layers;
  changeEngine(base, ui, k); if (G.overlayOn) changeEngine(over, ui, k);
  if (Math.random() < 0.3 + 0.4 * k) G.seed = seed();
  if (Math.random() < 0.5 * k) G.palette = any(palettes);
  if (Math.random() < 0.4 * k) G.glow = any(GLOW);
  if (Math.random() < 0.35 * k) { if (G.overlayOn) G.overlayOn = false; else { newEngine(over, overlay(), ui); Object.assign(G, { overlayOn: true, overlayOpacity: 40 + Math.floor(Math.random() * 45), blend: any(['screen', 'lighten', 'overlay', 'normal']) }); } }
  else if (G.overlayOn) G.overlayOpacity = nudge(G.overlayOpacity, 25, 95, 1, 0.4 * k);
  if (Math.random() < 0.12 * k) newEngine(base, any(Object.keys(ui)), ui);
  return l;
}
/** A brand-new look */
export function surprise(D, ui, palettes) {
  const l = copy(D), G = l.G, eng = any(Object.keys(ui)); newEngine(l.layers.base, eng, ui);
  Object.assign(G, { seed: seed(), palette: any(palettes), glow: any(GLOW), overlayOn: Math.random() < 0.45 });
  if (G.overlayOn) { let o = overlay(); if (o === eng) o = 'wyre'; newEngine(l.layers.overlay, o, ui); Object.assign(G, { overlayOpacity: 40 + Math.floor(Math.random() * 50), blend: any(['screen', 'screen', 'lighten', 'overlay', 'add', 'normal']) }); }
  if (Math.random() < 0.12) Object.assign(G, { glitch: any(['shear', 'wave', 'smudge']), glitchFreq: 15 + Math.floor(Math.random() * 45), glitchInt: 15 + Math.floor(Math.random() * 40) });
  if (Math.random() < 0.15) G.steps = 4 + Math.floor(Math.random() * 6);
  return l;
}
