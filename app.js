/*!
 * Greeb — procedural greeble / displacement map generator (MIT, Brad Stefanov)
 * Desktop and phone UI from snicker-kit; shared themes and file names from snicker-ui.js.
 */
import { LOOKS, build, breed, surprise } from './looks.js?v=2.3.0';
import { OnPicture } from './ui/onpicture.js?v=2.3.0';
const VERSION = '2.3.0';
const $ = id => document.getElementById(id);
const E = window.GreebEngines;

// ============================================================
// STATE
// ============================================================
const DEFAULT_LAYERS = {
    base: {
        engine:'cragged',
        classic:{maxDepth:6,bias:40,seam:2,gradients:20,micro:40},
        cragged:{depth:5,roughness:18,bias:35,octaves:4,seam:3},
        wyre:{count:40,steps:15,pins:60,mode:'orthogonal'},
        radial:{depth:6,bias:35,tracks:4,cutout:15,seam:2},
        circles:{count:120,minRad:20,maxRad:120,overlap:70,style:'bevel'},
        scatter:{density:150,size:60,rotation:100,seam:2,square:true,circle:true,triangle:true,pentagon:true,decalType:'none',decalRatio:30},
        fractal:{scale:2,octaves:3,warp:3,lacunarity:45,contrast:45,shape:'mixed'},
        brownian:{count:30,steps:200,size:15,thickness:12,style:'beveled'},
        hex:{scale:12,border:3,style:'bevel'},
        voronoi:{count:40,contrast:50,jitter:80},
        pipes:{count:15,radius:8,joints:50,branches:40,tjoints:30,valves:25,style:'industrial'},
        silicon:{depth:5,bus:40,transistors:60},
        weave:{freq:32,amp:80,profile:'3d'},
        branches:{roots:8,depth:7,angle:35,decay:68,trunk:14,jitter:20,style:'tree'}
    },
    overlay: {
        engine:'wyre',
        classic:{maxDepth:6,bias:40,seam:2,gradients:20,micro:40},
        cragged:{depth:5,roughness:18,bias:35,octaves:4,seam:3},
        wyre:{count:45,steps:12,pins:75,mode:'isometric'},
        radial:{depth:5,bias:35,tracks:3,cutout:20,seam:2},
        circles:{count:80,minRad:15,maxRad:90,overlap:65,style:'rings'},
        scatter:{density:100,size:40,rotation:80,seam:2,square:true,circle:true,triangle:true,pentagon:false,decalType:'none',decalRatio:30},
        fractal:{scale:2,octaves:3,warp:2,lacunarity:40,contrast:60,shape:'mixed'},
        brownian:{count:20,steps:150,size:12,thickness:8,style:'glowing'},
        hex:{scale:16,border:2,style:'nested'},
        voronoi:{count:60,contrast:60,jitter:70},
        pipes:{count:20,radius:6,joints:60,branches:30,tjoints:20,valves:20,style:'micro'},
        silicon:{depth:6,bus:50,transistors:70},
        weave:{freq:40,amp:90,profile:'flat'},
        branches:{roots:5,depth:8,angle:25,decay:72,trunk:10,jitter:40,style:'lightning'}
    }
};
const DEFAULT_G = {
    seed:48291, res:1024, seamless:true, normalFmt:'gl',
    overlayOn:false, overlayOpacity:50, blend:'screen',
    bright:0, contrast:0, blur:0, glitch:'none', glitchFreq:30, glitchInt:40,
    palette:'cyberpunk', steps:0, glow:'#06b6d4', normalStr:18,
    custom:[{pos:0.0,color:'#4c1d95'},{pos:0.5,color:'#a855f7'},{pos:1.0,color:'#06b6d4'}]
};
const clone = o => JSON.parse(JSON.stringify(o));
let layers = clone(DEFAULT_LAYERS);
let G = clone(DEFAULT_G);
let editLayer = 'base';       // which layer the Pattern section edits (UI only)
let view = 'height';          // which map the view shows (UI only)
let kit = null;                // snicker-kit, once it is made
let decalImage = null;        // custom decal stamp (SVG or image), shared by both layers

const PALETTES = {
    grayscale:[{pos:0.0,color:'#000000'},{pos:1.0,color:'#ffffff'}],
    grayscaleInv:[{pos:0.0,color:'#ffffff'},{pos:1.0,color:'#000000'}],
    cyberpunk:[{pos:0.0,color:'#0d0221'},{pos:0.3,color:'#7a04eb'},{pos:0.75,color:'#ff007f'},{pos:1.0,color:'#00f0ff'}],
    neotokyo:[{pos:0.0,color:'#09090e'},{pos:0.35,color:'#00f0ff'},{pos:0.65,color:'#ff007f'},{pos:0.85,color:'#ffea00'},{pos:1.0,color:'#ffffff'}],
    matrixCode:[{pos:0.0,color:'#000000'},{pos:0.3,color:'#003300'},{pos:0.6,color:'#00aa00'},{pos:0.85,color:'#00ff41'},{pos:1.0,color:'#ccffcc'}],
    hologram:[{pos:0.0,color:'#000d1a'},{pos:0.35,color:'#004466'},{pos:0.65,color:'#00ccff'},{pos:0.85,color:'#80eeff'},{pos:1.0,color:'#ffffff'}],
    plasma:[{pos:0.0,color:'#0d0030'},{pos:0.25,color:'#5500cc'},{pos:0.5,color:'#cc00cc'},{pos:0.75,color:'#ff6600'},{pos:1.0,color:'#ffff00'}],
    vaporwave:[{pos:0.0,color:'#0a0018'},{pos:0.3,color:'#6600cc'},{pos:0.55,color:'#ff00aa'},{pos:0.75,color:'#ff6ec7'},{pos:1.0,color:'#ffe4f5'}],
    magma:[{pos:0.0,color:'#070000'},{pos:0.4,color:'#ab1c02'},{pos:0.8,color:'#f55e05'},{pos:1.0,color:'#ffea00'}],
    inferno:[{pos:0.0,color:'#000004'},{pos:0.25,color:'#320a5e'},{pos:0.5,color:'#9b179e'},{pos:0.75,color:'#f0521b'},{pos:1.0,color:'#fcffa4'}],
    thermal:[{pos:0.0,color:'#000033'},{pos:0.25,color:'#000099'},{pos:0.5,color:'#009900'},{pos:0.75,color:'#ffaa00'},{pos:1.0,color:'#ff0000'}],
    lava:[{pos:0.0,color:'#0a0000'},{pos:0.3,color:'#3d0000'},{pos:0.6,color:'#cc2200'},{pos:0.8,color:'#ff6600'},{pos:1.0,color:'#ffee88'}],
    volcano:[{pos:0.0,color:'#1a0000'},{pos:0.4,color:'#660000'},{pos:0.65,color:'#cc3300'},{pos:0.82,color:'#ff8800'},{pos:0.93,color:'#ffdd00'},{pos:1.0,color:'#ffffcc'}],
    aurora:[{pos:0.0,color:'#05021a'},{pos:0.4,color:'#130438'},{pos:0.7,color:'#10b981'},{pos:1.0,color:'#facc15'}],
    emerald:[{pos:0.0,color:'#020f08'},{pos:0.4,color:'#064e3b'},{pos:0.8,color:'#10b981'},{pos:1.0,color:'#34d399'}],
    deepOcean:[{pos:0.0,color:'#000205'},{pos:0.35,color:'#012030'},{pos:0.6,color:'#014080'},{pos:0.8,color:'#0077b6'},{pos:1.0,color:'#48cae4'}],
    bioluminescent:[{pos:0.0,color:'#000510'},{pos:0.4,color:'#001a2e'},{pos:0.65,color:'#005f5f'},{pos:0.82,color:'#00e5cc'},{pos:1.0,color:'#aaffee'}],
    forest:[{pos:0.0,color:'#050a03'},{pos:0.3,color:'#1a3a0a'},{pos:0.6,color:'#2d6a1f'},{pos:0.85,color:'#52b237'},{pos:1.0,color:'#a8e063'}],
    desert:[{pos:0.0,color:'#1a0f00'},{pos:0.35,color:'#5c3d00'},{pos:0.6,color:'#c47a1e'},{pos:0.82,color:'#e8c07a'},{pos:1.0,color:'#fff5d6'}],
    arctic:[{pos:0.0,color:'#0a0d12'},{pos:0.4,color:'#1a2a4a'},{pos:0.65,color:'#5588bb'},{pos:0.85,color:'#aaccee'},{pos:1.0,color:'#f0f8ff'}],
    amber:[{pos:0.0,color:'#080400'},{pos:0.5,color:'#e65c00'},{pos:1.0,color:'#ffbe3b'}],
    copper:[{pos:0.0,color:'#0e0b0a'},{pos:0.4,color:'#43261b'},{pos:0.7,color:'#b87333'},{pos:1.0,color:'#d4af37'}],
    gold:[{pos:0.0,color:'#0d0900'},{pos:0.3,color:'#3d2600'},{pos:0.6,color:'#b8860b'},{pos:0.85,color:'#ffd700'},{pos:1.0,color:'#fffacd'}],
    silver:[{pos:0.0,color:'#080808'},{pos:0.35,color:'#2a2a2a'},{pos:0.6,color:'#7a7a7a'},{pos:0.85,color:'#cccccc'},{pos:1.0,color:'#f5f5f5'}],
    rust:[{pos:0.0,color:'#0d0600'},{pos:0.35,color:'#3d1500'},{pos:0.6,color:'#8b2500'},{pos:0.82,color:'#c46210'},{pos:1.0,color:'#e8a87c'}],
    obsidian:[{pos:0.0,color:'#000000'},{pos:0.4,color:'#1a0033'},{pos:0.7,color:'#330066'},{pos:0.88,color:'#6600cc'},{pos:1.0,color:'#cc99ff'}],
    iceworld:[{pos:0.0,color:'#050c14'},{pos:0.4,color:'#1a365d'},{pos:0.75,color:'#63b3ed'},{pos:1.0,color:'#ebf8ff'}],
    retroCGA:[{pos:0.0,color:'#000000'},{pos:0.33,color:'#aa0055'},{pos:0.66,color:'#55aaff'},{pos:1.0,color:'#ffffff'}],
    gameboy:[{pos:0.0,color:'#0f380f'},{pos:0.33,color:'#306230'},{pos:0.66,color:'#8bac0f'},{pos:1.0,color:'#9bbc0f'}],
    synthwave:[{pos:0.0,color:'#0a0010'},{pos:0.3,color:'#2d0050'},{pos:0.55,color:'#cc0088'},{pos:0.75,color:'#ff6ec7'},{pos:0.9,color:'#ffaa00'},{pos:1.0,color:'#ffffff'}],
    neonNight:[{pos:0.0,color:'#000000'},{pos:0.3,color:'#001133'},{pos:0.55,color:'#0044aa'},{pos:0.75,color:'#00aaff'},{pos:0.9,color:'#88ffee'},{pos:1.0,color:'#ffffff'}],
    bloodMoon:[{pos:0.0,color:'#000000'},{pos:0.3,color:'#1a0000'},{pos:0.55,color:'#660000'},{pos:0.75,color:'#cc3300'},{pos:0.9,color:'#ff6600'},{pos:1.0,color:'#ffeecc'}]
};
const paletteStops = () => G.palette === 'custom' ? G.custom : (PALETTES[G.palette] || PALETTES.grayscale);

// ============================================================
// UI SCHEMA — builds the panel markup the kit adopts
// ============================================================
const ENGINES = [
    ['classic','Classic grid'],['cragged','Cragged plates'],['wyre','Wyre circuit'],['radial','Radial panels'],
    ['circles','Overlapping circles'],['scatter','Mixed geometry scatter'],['fractal','Geometric fractals'],['brownian','Brownian curves'],
    ['hex','Nano hex lattice'],['voronoi','Voronoi tech cells'],['pipes','Tech pipe conduits'],['silicon','Silicon wafer die'],
    ['weave','Carbon fiber weave'],['branches','Fractal branch network']
];
// [key, label, min, max, fmt]  or  [key, label, {value: text}]  or  [key, label, 'check']
const ENGINE_UI = {
    classic:[['maxDepth','Max depth',3,9],['bias','Split bias',15,85,'%'],['seam','Seam padding',0,8,'px'],['gradients','Bevel slopes',0,100,'%'],['micro','Micro greebles',0,100,'%']],
    cragged:[['depth','Split depth',2,7],['roughness','Edge roughness',5,45,'%'],['bias','Division bias',15,45,'%'],['octaves','Line detail',2,6],['seam','Fissure width',0,8,'px']],
    wyre:[['count','Traces',10,120],['steps','Node jumps',5,40],['pins','Terminal pins',0,100,'%'],['mode','Routing',{orthogonal:'Orthogonal (90°)',isometric:'Angular (45° + 90°)'}]],
    radial:[['depth','Polar depth',3,8],['bias','Arc split bias',10,45,'%'],['tracks','Concentric tracks',2,10],['cutout','Core cutout',0,60,'%'],['seam','Seam width',0,8,'px']],
    circles:[['count','Circle count',10,400],['minRad','Min radius',5,100,'px'],['maxRad','Max radius',20,300,'px'],['overlap','Overlap bias',0,100,'%'],['style','Detailing',{bevel:'Concentric bevels',flat:'Flat overlaps',rings:'Target rings'}]],
    scatter:[['density','Density',10,500],['size','Size variance',10,100,'%'],['rotation','Rotation variance',0,100,'%'],['seam','Border seam',0,10,'px'],
        ['square','Squares','check'],['circle','Circles','check'],['triangle','Triangles','check'],['pentagon','Pentagons','check'],
        ['decalType','Decal stamp',{none:'None',bolt:'Bolt head',warning:'Hazard triangle',cross:'Crosshairs',radiation:'Radiation emblem',custom:'Custom image'}],
        ['decalRatio','Decal ratio',5,100,'%']],
    fractal:[['shape','Primitive',{mixed:'Mixed polygons',circle:'Circles',square:'Squares',triangle:'Triangles'}],['scale','Base grid',1,5,'grid'],['octaves','Recursion depth',1,5],['warp','Nested layers',1,6],['lacunarity','Nesting ratio',20,60,'r2'],['contrast','Step rotation',0,180,'°']],
    brownian:[['count','Walkers',5,100],['steps','Path length',50,1000],['size','Step size',5,50,'px'],['thickness','Thickness',2,40,'px'],['style','Rendering',{beveled:'Beveled tubes',flat:'Flat ribbons',glowing:'Neon trails'}]],
    hex:[['scale','Hex density',4,32],['border','Seam width',1,10,'px'],['style','Style',{bevel:'Beveled plates',nested:'Nested lattice'}]],
    voronoi:[['count','Cell count',10,150],['contrast','Seam sharpness',5,100,'%'],['jitter','Jitter',0,100,'%']],
    pipes:[['count','Conduits',5,60],['radius','Max radius',2,28,'px'],['joints','Flanges',0,100,'%'],['branches','Branch density',0,100,'%'],['tjoints','T-junctions',0,100,'%'],['valves','Valves / caps',0,100,'%'],['style','Gauge',{industrial:'Industrial heavy',micro:'Micro hydraulic',mixed:'Mixed gauge'}]],
    silicon:[['depth','Subdivisions',3,8],['bus','Bus lanes',10,100,'%'],['transistors','Transistors',10,100,'%']],
    weave:[['freq','Thread count',10,80],['amp','Thread depth',10,100,'%'],['profile','Profile',{'3d':'3D strands',flat:'Flat ribbons'}]],
    branches:[['roots','Roots',1,30],['depth','Recursion depth',3,11],['angle','Spread angle',5,80,'°'],['decay','Length decay',40,85,'r2'],['trunk','Trunk width',4,40,'px'],['jitter','Angle chaos',0,100,'%'],['style','Style',{tree:'Organic tree',lightning:'Lightning',coral:'Coral / mycelium',symmetric:'Symmetric L-system'}]]
};
const FMT = {
    '': v => String(v), '%': v => v + '%', 'px': v => v + 'px', '°': v => v + '°',
    'r2': v => (v / 100).toFixed(2), 'grid': v => { const n = Math.pow(2, v - 1); return n + ' × ' + n; },
    'pm': v => (v > 0 ? '+' : '') + v, 'bands': v => +v === 0 ? 'Smooth' : v + ' bands', 'x': v => v + '×', 'i10': v => (v / 10).toFixed(1)
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// a steady name for My setup, and which pattern the setting belongs to
const tipOf = key => ` data-lv="${key}" data-tip="${esc(ENGINES.find(e => e[0] === key.split('.')[0])[1])}"`;
function rowRange(attr, key, label, min, max, fmt, step) {
    return `<div class="row"${label.length > 12 ? ' data-wide' : ''}><label>${esc(label)}</label><input type="range" ${attr}="${key}"${tipOf(key)} min="${min}" max="${max}" step="${step || 1}" data-fmt="${fmt || ''}"><span class="val"></span></div>`;
}
function rowSelect(attr, key, label, opts) {
    const o = Object.entries(opts).map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
    return `<div class="row"><label>${esc(label)}</label><select ${attr}="${key}"${tipOf(key)}>${o}</select></div>`;
}
const rowCheck = (attr, key, label) => `<label class="row"${label.length > 12 ? ' data-wide' : ''}><input type="checkbox" ${attr}="${key}"${tipOf(key)}> ${esc(label)}</label>`;

function buildPatternUI() {
    const host = $('secPattern');
    host.innerHTML = Object.entries(ENGINE_UI).map(([eng, rows]) =>
        `<div class="eng" data-eng="${eng}" hidden>` + rows.map(r => {
            const k = eng + '.' + r[0];
            if (r[2] === 'check') return rowCheck('data-p', k, r[1]);
            if (typeof r[2] === 'object') return rowSelect('data-p', k, r[1], r[2]);
            return rowRange('data-p', k, r[1], r[2], r[3], r[4]);
        }).join('') +
        (eng === 'scatter' ? `<div class="row" data-decalrow data-item="decal" data-item-label="Load custom decal image"><button type="button" id="decalBtn">Load custom decal image…</button></div>` : '') +
        `</div>`).join('');
    $('selEngine').innerHTML = ENGINES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
}

// ============================================================
// CANVASES + PIPELINE
// ============================================================
const mk = () => { const c = document.createElement('canvas'); c.getContext('2d', { willReadFrequently: true }); return c; };
const cache = { base: { key: null, h: mk(), e: mk() }, overlay: { key: null, h: mk(), e: mk() } };
const out = { height: mk(), normal: mk(), emissive: mk(), color: mk(), mask: mk() };
const mainCanvas = $('mainCanvas'), mainCtx = mainCanvas.getContext('2d');

const layerSeed = (id, seed) => ((seed | 0) + (id === 'overlay' ? 88319 : 0)) >>> 0;
function layerKey(id) {
    const L = layers[id];
    return JSON.stringify([L.engine, L[L.engine], G.seed, G.res, G.seamless, L.engine === 'scatter' && L.scatter.decalType === 'custom' ? decalVersion : 0]);
}
let decalVersion = 0;
function renderLayerTo(id, size, target) {
    target.h.width = target.h.height = target.e.width = target.e.height = size;
    E.renderLayer(layers[id], layerSeed(id, G.seed), target.h, target.e, { seamless: G.seamless, decal: decalImage });
}
function dirtyLayers() {
    const d = [];
    if (cache.base.key !== layerKey('base')) d.push('base');
    if (G.overlayOn && cache.overlay.key !== layerKey('overlay')) d.push('overlay');
    return d;
}
function renderDirty() {
    dirtyLayers().forEach(id => { renderLayerTo(id, G.res, cache[id]); cache[id].key = layerKey(id); });
}

// --- post processing (height -> glitch -> blur -> levels -> normal / colour / emissive) ---
function boxBlurH(src,dest,w,h,r,wrap){const li=1/(r+r+1);for(let i=0;i<h;i++){let ti=i*w,li2=ti,ri=ti+r,vs=0;if(wrap){for(let j=-r;j<=r;j++)vs+=src[ti+((j%w)+w)%w];for(let j=0;j<w;j++){dest[ti+j]=vs*li;vs+=src[ti+(j+r+1)%w]-src[ti+((j-r)%w+w)%w];}}else{const fv=src[ti];vs=r*fv;for(let j=0;j<=r;j++)vs+=src[ti+Math.min(j,w-1)];for(let j=0;j<w;j++){dest[ti+j]=vs*li;vs+=src[ti+Math.min(w-1,j+r+1)]-src[ti+Math.max(0,j-r)];}}}}
function boxBlurV(src,dest,w,h,r,wrap){const li=1/(r+r+1);for(let i=0;i<w;i++){let vs=0;if(wrap){for(let j=-r;j<=r;j++)vs+=src[i+(((j%h)+h)%h)*w];for(let j=0;j<h;j++){dest[i+j*w]=vs*li;vs+=src[i+((j+r+1)%h)*w]-src[i+(((j-r)%h+h)%h)*w];}}else{const fv=src[i];vs=r*fv;for(let j=0;j<=r;j++)vs+=src[i+Math.min(j,h-1)*w];for(let j=0;j<h;j++){dest[i+j*w]=vs*li;vs+=src[i+Math.min(h-1,j+r+1)*w]-src[i+Math.max(0,j-r)*w];}}}}
function boxBlur(canvas,r,wrap){if(r<=0)return;const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,id=ctx.getImageData(0,0,w,h),p=id.data,a=new Float32Array(w*h),b=new Float32Array(w*h);for(let i=0;i<w*h;i++)a[i]=p[i*4];for(let k=0;k<2;k++){boxBlurH(a,b,w,h,r,wrap);boxBlurV(b,a,w,h,r,wrap);}for(let i=0;i<w*h;i++){const v=a[i],idx=i*4;p[idx]=p[idx+1]=p[idx+2]=v;}ctx.putImageData(id,0,0);}
function applyBrightnessContrast(canvas,b,c){const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,id=ctx.getImageData(0,0,w,h),p=id.data,cf=(259*(c+255))/(255*(259-c));for(let i=0;i<p.length;i+=4){const v=Math.max(0,Math.min(255,cf*(p[i]+b-128)+128));p[i]=p[i+1]=p[i+2]=v;}ctx.putImageData(id,0,0);}
function calculateNormalMap(hC,nC,seamless,strength,dx){const w=hC.width,h=hC.height,hp=hC.getContext('2d').getImageData(0,0,w,h).data;nC.width=w;nC.height=h;const nctx=nC.getContext('2d'),ni=nctx.createImageData(w,h),np=ni.data,ys=dx?1:-1;for(let y=0;y<h;y++){for(let x=0;x<w;x++){let xL=x-1,xR=x+1,yT=y-1,yB=y+1;if(seamless){xL=(xL+w)%w;xR=xR%w;yT=(yT+h)%h;yB=yB%h;}else{xL=Math.max(0,xL);xR=Math.min(w-1,xR);yT=Math.max(0,yT);yB=Math.min(h-1,yB);}const hTL=hp[(yT*w+xL)*4],hT=hp[(yT*w+x)*4],hTR=hp[(yT*w+xR)*4],hL=hp[(y*w+xL)*4],hR=hp[(y*w+xR)*4],hBL=hp[(yB*w+xL)*4],hB=hp[(yB*w+x)*4],hBR=hp[(yB*w+xR)*4];const dX=((hTL+2*hL+hBL)-(hTR+2*hR+hBR))/255,dY=((hTL+2*hT+hTR)-(hBL+2*hB+hBR))/255;const nx=dX*strength,ny=dY*strength*ys,len=Math.sqrt(nx*nx+ny*ny+1),idx=(y*w+x)*4;np[idx]=Math.round((nx/len*0.5+0.5)*255);np[idx+1]=Math.round((ny/len*0.5+0.5)*255);np[idx+2]=Math.round((1/len*0.5+0.5)*255);np[idx+3]=255;}}nctx.putImageData(ni,0,0);}
function generateLUT(stops,steps){const tc=mk();tc.width=256;tc.height=1;const tx=tc.getContext('2d'),g=tx.createLinearGradient(0,0,256,0);stops.forEach(s=>g.addColorStop(Math.max(0,Math.min(1,s.pos)),s.color));tx.fillStyle=g;tx.fillRect(0,0,256,1);const d=tx.getImageData(0,0,256,1).data;if(steps>0){const src=new Uint8ClampedArray(d);for(let i=0;i<256;i++){const band=Math.min(steps-1,Math.floor(i*steps/256)),qi=steps>1?Math.round(band*255/(steps-1)):128,ti=qi*4,ci=i*4;d[ci]=src[ti];d[ci+1]=src[ti+1];d[ci+2]=src[ti+2];}}return d;}
function applyColorRamp(src,dest,lut){const w=src.width,h=src.height;dest.width=w;dest.height=h;const sp=src.getContext('2d').getImageData(0,0,w,h).data,dctx=dest.getContext('2d'),di=dctx.createImageData(w,h),dp=di.data;for(let i=0;i<sp.length;i+=4){const li=sp[i]*4;dp[i]=lut[li];dp[i+1]=lut[li+1];dp[i+2]=lut[li+2];dp[i+3]=255;}dctx.putImageData(di,0,0);}
function applyGlitch(canvas,type,freq,intensity,seed,seamless){if(type==='none'||freq<=0||intensity<=0)return;const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,id=ctx.getImageData(0,0,w,h),p=id.data,r=E.getSeededRandom((seed|0)+997);
    if(type==='shear'){const ns=Math.floor((freq/100)*20)+1,ms=Math.floor((intensity/100)*w*0.25),sl=[];for(let i=0;i<ns;i++)sl.push({y:Math.floor(r()*h),h:Math.floor(r()*(h*0.08))+4,shift:Math.floor((r()-0.5)*2*ms)});const sp=new Uint8ClampedArray(p);for(let y=0;y<h;y++){let as=0;for(const s of sl){const dy=seamless?((y-s.y)%h+h)%h:y-s.y;if(dy>=0&&dy<s.h){as=s.shift;break;}}if(as!==0){for(let x=0;x<w;x++){const sx=seamless?(((x-as)%w)+w)%w:Math.max(0,Math.min(w-1,x-as)),di=(y*w+x)*4,si=(y*w+sx)*4;p[di]=sp[si];p[di+1]=sp[si+1];p[di+2]=sp[si+2];}}}}
    else if(type==='crush'){const bs=Math.pow(2,Math.floor((intensity/100)*3)+2),nb=Math.floor((freq/100)*15)+1,bm=0xFF<<(Math.floor((intensity/100)*6)+1),sp=new Uint8ClampedArray(p);for(let b=0;b<nb;b++){const bx=Math.floor(r()*(w/bs))*bs,by=Math.floor(r()*(h/bs))*bs,bw=Math.floor(r()*3+1)*bs,bh=Math.floor(r()*3+1)*bs;for(let y=by;y<by+bh;y++){for(let x=bx;x<bx+bw;x++){if(!seamless&&(x>=w||y>=h))continue;const ry=((y%h)+h)%h,rx=((x%w)+w)%w,ay=Math.floor(ry/bs)*bs,ax=Math.floor(rx/bs)*bs,si=(ay*w+ax)*4,di=(ry*w+rx)*4;p[di]=p[di+1]=p[di+2]=sp[si]&bm;}}}}
    else if(type==='wave'){const cy=Math.max(1,Math.round((freq/100)*16)),am=(intensity/100)*w*0.05,sp=new Uint8ClampedArray(p);for(let y=0;y<h;y++){const sh=Math.round(Math.sin((y/h)*Math.PI*2*cy)*am);for(let x=0;x<w;x++){const sx=seamless?(((x-sh)%w+w)%w):Math.max(0,Math.min(w-1,x-sh)),di=(y*w+x)*4,si=(y*w+sx)*4;p[di]=sp[si];p[di+1]=sp[si+1];p[di+2]=sp[si+2];}}}
    else if(type==='dropout'){const nd=Math.floor((freq/100)*12)+1,ms=Math.floor((intensity/100)*(w*0.25))+12;for(let d=0;d<nd;d++){const dw=Math.floor(r()*ms)+4,dh=Math.floor(r()*(ms*0.18))+2,dx=Math.floor(r()*w),dy=Math.floor(r()*h),fv=r()>0.5?0:255;for(let y=dy;y<dy+dh;y++)for(let x=dx;x<dx+dw;x++){if(!seamless&&(x>=w||y>=h))continue;const i=((((y%h)+h)%h)*w+(((x%w)+w)%w))*4;p[i]=p[i+1]=p[i+2]=fv;}}}
    else if(type==='smudge'){const bl=(intensity/100)*0.90+0.06,rs=Math.max(1,Math.floor(10-(freq/10))),sp=new Uint8ClampedArray(p);for(let y=0;y<h;y+=rs){let pv=sp[y*w*4];const lim=seamless?w*2:w;for(let x=0;x<lim;x++){const rx=x%w,idx=(y*w+rx)*4,nv=sp[idx]*(1-bl)+pv*bl;p[idx]=p[idx+1]=p[idx+2]=nv;pv=nv;}}}
    ctx.putImageData(id,0,0);}

// composite the layer caches and run every post step into `o` (the live maps, or a set made for export)
function post(o, src) {
    const size = src.base.h.width;
    for (const k of ['height', 'mask']) { o[k].width = o[k].height = size; }
    const hC = o.height.getContext('2d'), mC = o.mask.getContext('2d');
    hC.globalAlpha = 1; hC.globalCompositeOperation = 'source-over'; hC.drawImage(src.base.h, 0, 0);
    mC.globalAlpha = 1; mC.globalCompositeOperation = 'source-over'; mC.drawImage(src.base.e, 0, 0);
    if (G.overlayOn && src.overlay.h.width === size) {
        hC.save(); hC.globalAlpha = G.overlayOpacity / 100; hC.globalCompositeOperation = G.blend === 'normal' ? 'source-over' : (G.blend === 'add' ? 'lighter' : G.blend);
        hC.drawImage(src.overlay.h, 0, 0); hC.restore();
        mC.save(); mC.globalAlpha = G.overlayOpacity / 100; mC.globalCompositeOperation = 'screen'; mC.drawImage(src.overlay.e, 0, 0); mC.restore();
    }
    if (G.glitch !== 'none') applyGlitch(o.height, G.glitch, G.glitchFreq, G.glitchInt, G.seed, G.seamless);
    if (G.blur > 0) boxBlur(o.height, Math.max(1, Math.round(G.blur * size / 1024)), G.seamless);
    if (G.bright !== 0 || G.contrast !== 0) applyBrightnessContrast(o.height, G.bright, G.contrast);
    calculateNormalMap(o.height, o.normal, G.seamless, G.normalStr / 10, G.normalFmt === 'dx');
    applyColorRamp(o.height, o.color, generateLUT(paletteStops(), G.steps));
    // emissive: the white mask tinted with the glow colour
    o.emissive.width = o.emissive.height = size;
    const eC = o.emissive.getContext('2d');
    eC.globalCompositeOperation = 'source-over'; eC.drawImage(o.mask, 0, 0);
    eC.globalCompositeOperation = 'multiply'; eC.fillStyle = G.glow; eC.fillRect(0, 0, size, size);
    eC.globalCompositeOperation = 'source-over';
}

// a full set of maps at any size (export at another size than the live one)
function renderMapsAt(size) {
    const src = { base: { h: mk(), e: mk() }, overlay: { h: mk(), e: mk() } };
    const res0 = G.res; G.res = size;
    try {
        renderLayerTo('base', size, src.base);
        if (G.overlayOn) renderLayerTo('overlay', size, src.overlay);
    } finally { G.res = res0; }
    const o = { height: mk(), normal: mk(), emissive: mk(), color: mk(), mask: mk() };
    post(o, src);
    return o;
}

function mapCanvas(o, which) {
    if (which === 'tiled') {
        const s = o.height.width, c = mk(); c.width = c.height = s;
        const src = G.palette !== 'grayscale' ? o.color : o.height, t = s / 3, x = c.getContext('2d');
        for (let y = 0; y < 3; y++) for (let xx = 0; xx < 3; xx++) x.drawImage(src, xx * t, y * t, t, t);
        return c;
    }
    return o[which] || o.height;
}

function display() {
    if (view === '3d') { update3dTextures(); return; }
    const src = mapCanvas(out, view);
    if (mainCanvas.width !== src.width) { mainCanvas.width = mainCanvas.height = src.width; }
    mainCtx.drawImage(src, 0, 0);
    if (r3) update3dTextures();
}

// ============================================================
// UPDATE SCHEDULING + CONFIRM MODE
// ============================================================
const CONFIRM_KEY = 'greeb.confirm';
let confirmOn = (() => { try { const v = localStorage.getItem(CONFIRM_KEY); return v == null ? true : v === '1'; } catch (e) { return true; } })();
const shows = id => !!kit && kit.itemShown(id);
// changes wait only where the switch for it is in sight: Simple has no Apply button to press
const waits = () => confirmOn && shows('chkConfirm');
let pending = false, raf = 0, forceNext = false;
const applyBtn = document.createElement('button');
applyBtn.type = 'button'; applyBtn.className = 'greeb-apply'; applyBtn.hidden = true;
applyBtn.textContent = 'Apply'; applyBtn.title = 'Apply the pending changes (Enter)';
applyBtn.addEventListener('click', () => apply());

function setPending(p) { pending = p; applyBtn.hidden = !p; document.body.classList.toggle('greeb-pending', p); }
function runUpdate(force) {
    const dirty = dirtyLayers();
    if (dirty.length && !force && waits()) {
        setPending(true);
        if (cache.base.key == null) return;   // nothing rendered yet
    } else {
        if (dirty.length) renderDirty();
        setPending(false);
    }
    post(out, cache);
    display();
    syncNote();
}
function schedule(force) {
    if (force) forceNext = true;
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; const f = forceNext; forceNext = false; runUpdate(f); });
}
function apply() { schedule(true); }
document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !pending || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|color)$/.test(t.type)))) return;
    e.preventDefault(); apply();
});

// ============================================================
// BINDING (panel controls <-> state)
// ============================================================
function readCtrl(c) {
    if (c.type === 'checkbox') return c.checked;
    if (c.type === 'range') return +c.value;
    if (c.dataset.num !== undefined) return +c.value;
    return c.value;
}
function writeCtrl(c, v) {
    if (c.type === 'checkbox') c.checked = !!v; else c.value = String(v);
    showVal(c);
}
function showVal(c) {
    if (c.type !== 'range') return;
    const row = c.closest('.row'), ve = row && row.querySelector('.val');
    if (ve) ve.textContent = (FMT[c.dataset.fmt || ''] || FMT[''])(+c.value);
}
const engData = key => { const [eng, k] = key.split('.'); return [layers[editLayer][eng], k]; };

let restoring = false;
document.addEventListener('input', onCtrl, true);
document.addEventListener('change', onCtrl, true);
function onCtrl(e) {
    const c = e.target;
    if (!c || !c.dataset) return;
    if (c.type === 'range' && c.dataset.fmt !== undefined) showVal(c);
    if (c.dataset.p) {
        const [obj, k] = engData(c.dataset.p); obj[k] = readCtrl(c); showVal(c);
        if (c.dataset.p === 'scatter.decalType') syncVisibility();
        if (!restoring) schedule();
    } else if (c.dataset.g) {
        const k = c.dataset.g; G[k] = readCtrl(c); showVal(c);
        if (k === 'palette' && e.type === 'change') buildStopEditor();
        syncVisibility();
        if (!restoring) schedule();
        if (k === 'normalFmt' && material3d) material3d.normalScale.set(1, G.normalFmt === 'dx' ? -1 : 1);
    }
}

function syncVisibility() {
    const L = layers[editLayer];
    document.querySelectorAll('#secPattern .eng').forEach(d => { d.hidden = d.dataset.eng !== L.engine; });
    const dr = document.querySelector('[data-decalrow]'); if (dr) dr.hidden = L.scatter.decalType !== 'custom';
    $('glitchFreqRow').hidden = $('glitchIntRow').hidden = G.glitch === 'none';
    $('overlayRows').hidden = !G.overlayOn;
    $('customRow').hidden = G.palette !== 'custom';
    updateGradientPreview();
}
function syncUI() {
    restoring = true;
    $('selEdit').value = editLayer;
    $('selEngine').value = layers[editLayer].engine;
    document.querySelectorAll('[data-p]').forEach(c => { const [obj, k] = engData(c.dataset.p); if (obj && obj[k] !== undefined) writeCtrl(c, obj[k]); });
    document.querySelectorAll('[data-g]').forEach(c => { if (G[c.dataset.g] !== undefined) writeCtrl(c, G[c.dataset.g]); });
    $('chkConfirm').checked = confirmOn;
    document.querySelectorAll('input[type=range][data-fmt]').forEach(showVal);
    buildStopEditor();
    syncVisibility();
    restoring = false;
}

$('selEdit').addEventListener('change', e => { editLayer = e.target.value; syncUI(); });
$('selEngine').addEventListener('change', e => { layers[editLayer].engine = e.target.value; syncVisibility(); syncUI(); if (editLayer === 'overlay' && !G.overlayOn) { G.overlayOn = true; syncUI(); } schedule(); });
$('chkConfirm').addEventListener('change', e => { confirmOn = e.target.checked; try { localStorage.setItem(CONFIRM_KEY, confirmOn ? '1' : '0'); } catch (x) {} if (!confirmOn && pending) apply(); });
$('selView').addEventListener('change', e => setView(e.target.value));

// gradient preview + custom stop editor
function updateGradientPreview() {
    const s = paletteStops(), steps = G.steps;
    let css;
    if (steps > 0) {
        const l = generateLUT(s, steps), parts = [];
        for (let i = 0; i < steps; i++) { const li = Math.min(255, Math.floor((i + 0.5) * 256 / steps)) * 4, c = `rgb(${l[li]},${l[li + 1]},${l[li + 2]})`; parts.push(`${c} ${(i / steps) * 100}%`, `${c} ${((i + 1) / steps) * 100}%`); }
        css = parts.join(',');
    } else css = s.map(st => `${st.color} ${st.pos * 100}%`).join(',');
    $('gradPreview').style.background = `linear-gradient(to right, ${css})`;
}
function buildStopEditor() {
    const host = $('customStops');
    if (G.palette !== 'custom') { if (host.childElementCount) host.innerHTML = ''; return; }
    host.innerHTML = G.custom.map((st, i) => {
        const pct = Math.round(st.pos * 100), lab = i === 0 ? 'Shadow' : i === G.custom.length - 1 ? 'Highlight' : `Mid ${pct}%`;
        return `<div class="row"><label>${lab}</label><input type="color" value="${st.color}" data-stop="${i}"></div>`;
    }).join('');
}
$('customStops').addEventListener('input', e => {
    const i = e.target.dataset && e.target.dataset.stop; if (i == null) return;
    G.custom[+i].color = e.target.value; updateGradientPreview(); schedule();
});
function randomRamp() {
    const n = 3 + Math.floor(Math.random() * 3); G.custom = [];
    for (let i = 0; i < n; i++) { const c = [0, 0, 0].map(() => Math.floor(Math.random() * 210) + 25); G.custom.push({ pos: i / (n - 1), color: '#' + c.map(v => v.toString(16).padStart(2, '0')).join('') }); }
    G.palette = 'custom'; syncUI(); schedule(); kit.commit();
}
$('btnRamp').addEventListener('click', randomRamp);
$('btnSeed').addEventListener('click', () => { G.seed = Math.floor(Math.random() * 999999); syncUI(); apply(); kit.commit(); });

// decal image (scatter: Custom image) — from a file, the shelf or Open
const decalFile = $('decalFile');
function loadDecal(file) {
    if (!file) return;
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
        decalImage = img; decalVersion++;
        const L = layers[editLayer]; L.engine = 'scatter'; L.scatter.decalType = 'custom';
        if (editLayer === 'overlay') G.overlayOn = true;
        syncUI(); apply(); kit.commit(); kit.toast('Decal loaded: ' + (file.name || 'image'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); kit.toast('That file could not be read as an image'); };
    img.src = url;
}
decalFile.addEventListener('change', e => { loadDecal(e.target.files[0]); e.target.value = ''; });
document.addEventListener('click', e => { if (e.target && e.target.id === 'decalBtn') decalFile.click(); });

// Iris gradients (shared library), if available
if (window.SnickerGradients && SnickerGradients.buttons) {
    try {
        const btns = SnickerGradients.buttons({
            title: 'Greeb colour ramp',
            onPick: rec => {
                const st = SnickerGradients.stops(rec, 8);
                if (!st || !st.length) return;
                G.custom = st.map(s => ({ pos: s.t, color: s.c })); G.palette = 'custom';
                syncUI(); schedule(); kit.commit(); kit.toast('Ramp: ' + (rec.name || 'Iris gradient'));
            }
        });
        const row = $('irisRow'); btns.forEach(b => { b.type = 'button'; row.appendChild(b); }); row.hidden = false;
    } catch (e) { console.warn('Iris gradients unavailable', e); }
}

// ============================================================
// VIEW + 3D
// ============================================================
function setView(v) {
    view = v; $('selView').value = v;
    const is3d = v === '3d';
    $('view2d').hidden = is3d; $('view3d').hidden = !is3d;
    if (kit) kit.setSectionHidden('d3', !is3d);
    if (is3d) { if (!r3) init3d(); else resize3d(); }
    display(); syncNote();
}
let r3 = null, scene3d, camera3d, controls3d, material3d, mesh3d, geometry3d, mainLight, pointLight, tex = null;
function init3d() {
    if (!window.THREE) { kit.toast('3D needs three.js (vendor/three.min.js)'); return; }
    const host = $('view3d');
    scene3d = new THREE.Scene(); scene3d.background = new THREE.Color('#0a0c10');
    camera3d = new THREE.PerspectiveCamera(45, 1, 0.1, 1000); camera3d.position.set(0, 100, 150);
    r3 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r3.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(r3.domElement); r3.domElement.style.touchAction = 'none';
    controls3d = new THREE.OrbitControls(camera3d, r3.domElement);
    controls3d.enableDamping = true; controls3d.dampingFactor = 0.08; controls3d.maxPolarAngle = Math.PI / 2 - 0.05;
    controls3d.saveState();
    controls3d.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    scene3d.add(new THREE.AmbientLight('#2a2e3a', 0.6));
    mainLight = new THREE.DirectionalLight('#ffffff', 1.8); scene3d.add(mainLight);
    pointLight = new THREE.PointLight(G.glow, 0.8, 160); pointLight.position.set(-60, 20, -30); scene3d.add(pointLight);
    tex = { h: new THREE.CanvasTexture(out.height), n: new THREE.CanvasTexture(out.normal), e: new THREE.CanvasTexture(out.emissive), c: new THREE.CanvasTexture(out.color) };
    Object.values(tex).forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    tex.c.encoding = THREE.sRGBEncoding; tex.e.encoding = THREE.sRGBEncoding;
    r3.outputEncoding = THREE.sRGBEncoding;
    material3d = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.85, displacementMap: tex.h, normalMap: tex.n, emissiveMap: tex.e, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1.6 });
    material3d.normalScale.set(1, G.normalFmt === 'dx' ? -1 : 1);
    build3dGeometry($('sel3dMesh').value);
    mesh3d = new THREE.Mesh(geometry3d, material3d); scene3d.add(mesh3d);
    sync3d();
    if (window.ResizeObserver) new ResizeObserver(resize3d).observe(host); else window.addEventListener('resize', resize3d);
    resize3d(); update3dTextures();
    (function anim() { requestAnimationFrame(anim); if (view !== '3d') return; controls3d.update(); r3.render(scene3d, camera3d); })();
}
const moved3d = () => !!r3 && (camera3d.position.distanceTo(controls3d.position0) > 0.5 || controls3d.target.distanceTo(controls3d.target0) > 0.5);
function reset3d() { if (!r3) return; controls3d.enableDamping = false; controls3d.update(); controls3d.reset(); controls3d.enableDamping = true; }   // without what was left of the last swing
function resize3d() {
    if (!r3) return;
    const b = $('view3d').getBoundingClientRect(), w = Math.max(1, Math.round(b.width)), h = Math.max(1, Math.round(b.height));
    r3.setSize(w, h, false); r3.domElement.style.width = '100%'; r3.domElement.style.height = '100%';
    camera3d.aspect = w / h;
    camera3d.fov = 2 * Math.atan(Math.tan(Math.PI / 8) * Math.max(1, 1.25 / camera3d.aspect)) * 180 / Math.PI;   // a tall view opens wider, so the sides stay in
    camera3d.updateProjectionMatrix();
}
function build3dGeometry(type) {
    if (geometry3d) geometry3d.dispose();
    if (type === 'cube') geometry3d = new THREE.BoxGeometry(70, 70, 70, 128, 128, 128);
    else if (type === 'sphere') geometry3d = new THREE.SphereGeometry(45, 192, 192);
    else { geometry3d = new THREE.PlaneGeometry(120, 120, 384, 384); geometry3d.rotateX(-Math.PI / 2); }
    if (mesh3d) mesh3d.geometry = geometry3d;
}
function update3dTextures() {
    if (!tex) return;
    const rep = +$('in3dRepeat').value;
    Object.values(tex).forEach(t => { t.needsUpdate = true; t.repeat.set(rep, rep); });
    const colored = G.palette !== 'grayscale';
    material3d.map = colored ? tex.c : null;
    material3d.color.set(colored ? '#ffffff' : '#3a3f4a');
    material3d.needsUpdate = true;
    if (pointLight) pointLight.color.set(G.glow);
}
function sync3d() {
    if (!r3) return;
    const az = +$('in3dAz').value * Math.PI / 180, el = +$('in3dEl').value * Math.PI / 180, d = 130;
    mainLight.position.set(Math.cos(el) * Math.sin(az) * d, Math.sin(el) * d, Math.cos(el) * Math.cos(az) * d);
    mainLight.intensity = +$('in3dInt').value / 10;
    material3d.displacementScale = +$('in3dDepth').value;
    update3dTextures();
}
['in3dAz', 'in3dEl', 'in3dInt', 'in3dDepth', 'in3dRepeat'].forEach(id => $(id).addEventListener('input', sync3d));
$('sel3dMesh').addEventListener('change', e => { if (r3) build3dGeometry(e.target.value); });

function syncNote() {
    const names = { height: 'height', color: 'albedo', normal: 'normal (' + (G.normalFmt === 'dx' ? 'DirectX' : 'OpenGL') + ')', emissive: 'emissive', tiled: 'tiled 3 × 3', '3d': '3D' };
    $('stageNote').textContent = `${cache.base.h.width || G.res} × ${cache.base.h.width || G.res} · ${G.seamless ? 'seamless' : 'free'} · ${names[view] || view}${pending ? ' · changes waiting (Apply / Enter)' : ''}`;
}

// ============================================================
// DOCUMENT (undo / presets), RANDOM, RESET
// ============================================================
function getDoc() { return { v: 1, G: clone(G), layers: clone(layers) }; }
function setDoc(d) {
    if (!d) return;
    G = Object.assign(clone(DEFAULT_G), d.G ? clone(d.G) : {});
    const L = clone(DEFAULT_LAYERS);
    if (d.layers) ['base', 'overlay'].forEach(id => { const s = d.layers[id]; if (!s) return; if (s.engine) L[id].engine = s.engine; Object.keys(L[id]).forEach(k => { if (k !== 'engine' && s[k]) Object.assign(L[id][k], s[k]); }); });
    layers = L;
    syncUI(); apply();
}
function randomizeLayer() {
    const L = layers[editLayer], rows = ENGINE_UI[L.engine], P = L[L.engine];
    rows.forEach(r => {
        if (r[2] === 'check') P[r[0]] = Math.random() < 0.65;
        else if (typeof r[2] === 'object') { const keys = Object.keys(r[2]).filter(k => k !== 'custom' || decalImage); P[r[0]] = keys[Math.floor(Math.random() * keys.length)]; }
        else P[r[0]] = Math.round(r[2] + Math.random() * (r[3] - r[2]));
    });
    if (L.engine === 'scatter' && !(P.square || P.circle || P.triangle || P.pentagon)) P.square = true;
    G.seed = Math.floor(Math.random() * 999999);
}
const PRESETS = [
    { name: 'Cragged plates + circuit overlay', set() { layers.base.engine = 'cragged'; layers.overlay.engine = 'wyre'; Object.assign(G, { overlayOn: true, overlayOpacity: 60, blend: 'screen', palette: 'cyberpunk' }); } },
    { name: 'Hex armour', set() { layers.base.engine = 'hex'; Object.assign(layers.base.hex, { scale: 14, border: 3, style: 'bevel' }); Object.assign(G, { overlayOn: false, palette: 'silver', blur: 1 }); } },
    { name: 'Pipe works', set() { layers.base.engine = 'classic'; layers.overlay.engine = 'pipes'; Object.assign(G, { overlayOn: true, overlayOpacity: 85, blend: 'normal', palette: 'rust' }); } },
    { name: 'Microchip die', set() { layers.base.engine = 'silicon'; Object.assign(G, { overlayOn: false, palette: 'matrixCode', glow: '#10b981' }); } },
    { name: 'Lightning on basalt', set() { layers.base.engine = 'voronoi'; layers.overlay.engine = 'branches'; Object.assign(layers.overlay.branches, { style: 'lightning', roots: 6 }); Object.assign(G, { overlayOn: true, overlayOpacity: 70, blend: 'screen', palette: 'plasma', glow: '#a855f7' }); } },
    { name: 'Carbon fibre', set() { layers.base.engine = 'weave'; Object.assign(G, { overlayOn: false, palette: 'grayscale' }); } }
];

// ============================================================
// EXPORT + SHELF
// ============================================================
const MAP_FILE = { height: 'height', color: 'albedo', normal: 'normal', emissive: 'emissive', tiled: 'tiled' };
function downloadBlob(blob, name) { const a = document.createElement('a'); a.download = name; a.href = URL.createObjectURL(blob); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function toBlob(c, mime, q) { return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('encode failed')), mime || 'image/png', q)); }
function mapsFor(size) {
    if (size === G.res && !pending) { if (dirtyLayers().length) { renderDirty(); post(out, cache); } return out; }
    return renderMapsAt(size);
}
async function exportRun(o) {
    const ext = o.ext || 'png', mime = o.mime || 'image/png';
    if (view === '3d') { await save3d(mime, ext, o.quality); return; }
    if (pending) runUpdate(true);
    const maps = mapsFor(o.w);
    const c = mapCanvas(maps, view);
    downloadBlob(await toBlob(c, mime, o.quality), `greeb_${MAP_FILE[view] || 'map'}.${ext}`);
    kit.toast(`Exported ${c.width} × ${c.height} ${MAP_FILE[view] || 'map'} map`);
}
async function exportAll(o) {
    if (pending) runUpdate(true);
    const maps = mapsFor(o.w), ext = o.ext || 'png', mime = o.mime || 'image/png';
    kit.toast(`Exporting 4 maps at ${o.w} × ${o.w}…`);
    for (const k of ['height', 'normal', 'color', 'emissive']) {
        downloadBlob(await toBlob(maps[k], k === 'height' || k === 'normal' ? 'image/png' : mime, o.quality), `greeb_${MAP_FILE[k]}.${k === 'height' || k === 'normal' ? 'png' : ext}`);
        await new Promise(r => setTimeout(r, 300));
    }
}
async function save3d(mime, ext, q) {
    if (!r3) { setView('3d'); await new Promise(r => setTimeout(r, 200)); }
    r3.render(scene3d, camera3d);
    downloadBlob(await toBlob(r3.domElement, mime || 'image/png', q), `greeb_3d.${ext || 'png'}`);
}
function currentImageBlob() {
    if (view === '3d' && r3) { r3.render(scene3d, camera3d); return toBlob(r3.domElement); }
    return toBlob(mapCanvas(out, view));
}

// ============================================================
// SIMPLE AND MY SETUP: looks, colours, variations, Evolve, Surprise me
// ============================================================
const PALETTE_GROUPS = [...document.querySelectorAll('[data-g=palette] optgroup')].map(o => [o.label, [...o.children].filter(c => PALETTES[c.value]).map(c => ({ key: c.value, name: c.textContent }))]).filter(g => g[1].length);
const RAMPS = Object.keys(PALETTES).filter(k => k !== 'grayscaleInv');
const SMALL = 512;
// another document as a square picture, drawn beside the live one
function drawDoc(d, size) {
    const g0 = G, l0 = layers;
    G = Object.assign(clone(DEFAULT_G), clone(d.G)); layers = d.layers;
    try { return renderMapsAt(size).color; } finally { G = g0; layers = l0; }
}
function fitted(c, w, h) {   // the middle of a square picture, filling w x h
    const o = document.createElement('canvas'); o.width = w; o.height = h;
    const x = o.getContext('2d', { willReadFrequently: true }), k = Math.max(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(c, (w - k) / 2, (h - k) / 2, k, k); return o;
}
// how the maps are made (size, tiling, normal format) stays as it is when a look comes in
const keepG = () => ({ res: G.res, seamless: G.seamless, normalFmt: G.normalFmt });
const starting = () => ({ G: Object.assign(clone(DEFAULT_G), keepG()), layers: clone(DEFAULT_LAYERS) });
const rowOf = name => LOOKS.flatMap(g => g[1]).find(l => l[0] === name);
async function adoptDoc(d) { kit.commit(); await new Promise(res => setTimeout(res, 20)); setDoc({ G: Object.assign({}, d.G, keepG()), layers: d.layers }); runUpdate(true); kit.commit(); }
let swatches = null;   // the live pattern at a small size, for the pictures of the ramps
const pic = new OnPicture({
    version: VERSION, stage: $('stage'), aspect: () => 1, toast: m => kit.toast(m), ready: () => true, grit: 0.3,
    looks: () => LOOKS.map(([g, l]) => [g, l.map(x => ({ key: x[0], name: x[0] }))]),
    pick: k => adoptDoc(build(rowOf(k), starting())), state: getDoc, adopt: adoptDoc,
    draw: (d, w, h) => fitted(drawDoc(d, SMALL), w, h),
    breed: (d, k) => breed(d, k, ENGINE_UI, RAMPS), surprise: () => surprise(starting(), ENGINE_UI, RAMPS),
    colors: () => PALETTE_GROUPS, color: () => G.palette, pickColor: k => { kit.commit(); G.palette = k; syncUI(); runUpdate(true); kit.commit(); },
    swatchStart: () => { swatches = mk(); swatches.width = 240; swatches.height = 150; swatches.getContext('2d').drawImage(fitted(out.height, 240, 150), 0, 0); },
    swatch: (k, c) => applyColorRamp(swatches, c, generateLUT(PALETTES[k], G.steps)),
    solid: () => view === '3d', flip: () => setView(view === '3d' ? 'color' : '3d'),
    moved: () => view === '3d' && moved3d(), resetView: reset3d
});
new ResizeObserver(() => { const h = pic.bar.offsetHeight; $('stage').style.setProperty('--bar', (h ? h + 18 : 0) + 'px'); }).observe(pic.bar);

// Save in Simple asks one thing: this picture, or the four maps a 3D program wants
const strip = document.createElement('div'); strip.className = 'sb-strip'; strip.hidden = true; $('stage').append(strip);
const choice = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { strip.hidden = true; if (fn) pic.job(fn); }; strip.append(b); };
const SAVE = 2048;
choice('Save picture', () => exportRun({ w: SAVE, h: SAVE, ext: 'png', mime: 'image/png' }));
choice('Save all 4 maps', () => exportAll({ w: SAVE, h: SAVE, ext: 'png', mime: 'image/png' }));
choice('Cancel');
for (const t of ['pointerdown', 'wheel', 'dblclick']) strip.addEventListener(t, e => e.stopPropagation());

const onPic = 'On the picture', B = pic.btn;
const levels = {
    simple: ['top.undo', 'top.export', 'bar.looks', 'bar.colors', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.solid', 'bar.view'],
    labels: { export: 'Save' },
    save: () => { strip.hidden = !strip.hidden; },
    items: [
        { id: 'bar.looks', label: 'Looks', group: onPic, tip: 'Ready-made patterns, picked by their picture', els: [B.looks] },
        { id: 'bar.colors', label: 'Colors', group: onPic, tip: 'Your pattern in other colors', els: [B.colors] },
        { id: 'bar.more', label: 'More like this', group: onPic, tip: 'Eight variations to pick from', els: [B.more] },
        { id: 'bar.evolve', label: 'Evolve', group: onPic, tip: 'Change it a little', els: [B.evolve] },
        { id: 'bar.surprise', label: 'Surprise me', group: onPic, tip: 'A brand-new pattern', els: [B.surprise] },
        { id: 'bar.solid', label: '3D and flat', group: onPic, tip: 'The pattern as a solid surface', els: [B.solid] },
        { id: 'bar.view', label: 'Reset view', group: onPic, tip: 'Shows once you have turned the 3D view', els: [B.view] },
        { id: 'note', label: 'Size and map', group: onPic, tip: 'In the corner', els: [$('stageNote')] }
    ],
    note: false,   // a look sets dozens of values: "hidden in use" would always be on
    onChange: () => { if (kit) shown(); }
};
// Simple shows the pattern in color or in 3D; the other maps need the Map setting to come back from
function shown() {
    strip.hidden = true;
    if (!shows('selView') && view !== 'color' && view !== '3d') setView('color');
    if (pending && !waits()) apply();
}

// ============================================================
// KIT
// ============================================================
buildPatternUI();
document.querySelectorAll('[data-g]').forEach(c => { c.dataset.lv = c.dataset.g; });
syncUI();
let shelfApi = null;
kit = window.SnickerKit.create({
    app: 'Greeb', version: VERSION, levels,
    viewer: $('stage'),
    sections: [
        { id: 'layers', title: 'Layers', icon: 'layers', el: $('secLayers') },
        { id: 'pattern', title: 'Pattern', icon: 'shape', el: $('secPattern') },
        { id: 'canvas', title: 'Canvas', icon: 'render', el: $('secCanvas') },
        { id: 'height', title: 'Height', icon: 'curve', el: $('secHeight') },
        { id: 'color', title: 'Colour', icon: 'color', el: $('secColor') },
        { id: 'view', title: 'View', icon: 'lens', el: $('secView') },
        { id: 'd3', title: '3D', icon: 'light', el: $('sec3d') }
    ],
    state: { get: getDoc, set: setDoc },
    presets: PRESETS.map(p => ({ name: p.name, run() { layers = clone(DEFAULT_LAYERS); G = Object.assign(clone(DEFAULT_G), { seed: G.seed, res: G.res }); p.set(); syncUI(); apply(); kit.commit(); } })),
    presetIn: j => j.values || { __app: j },
    actions: {
        open() { decalFile.click(); },
        random() { randomizeLayer(); syncUI(); apply(); kit.commit(); },
        reset() { layers = clone(DEFAULT_LAYERS); G = clone(DEFAULT_G); editLayer = 'base'; syncUI(); apply(); kit.commit(); },
        shelf: window.SnickerShelf ? () => { if (shelfApi) shelfApi.toggle(); } : null
    },
    export: {
        square: [512, 1024, 2048, 4096], maxSize: 4096,
        source: () => [G.res, G.res],
        run: o => { exportRun(o).catch(e => kit.toast('Export failed: ' + e.message)); },
        extra: [
            { label: 'Export all maps (height, normal, albedo, emissive)', run: o => { exportAll(o).catch(e => kit.toast('Export failed: ' + e.message)); } },
            { label: 'Save the 3D view', run: o => { save3d(o.mime, o.ext, o.quality).catch(e => kit.toast('Export failed: ' + e.message)); } }
        ]
    },
    keys: [['Enter', 'Apply pending changes (when Confirm changes is on)']],
    about: 'Procedural greeble and displacement maps: 14 pattern engines on a base and an overlay layer, with height, normal, albedo and emissive maps, seamless tiling and a 3D preview. The custom decal stamp (Pattern → Mixed geometry scatter) takes any image: Open, or Load here from the Shelf.'
});
kit.addTop(applyBtn);
window.__kit = kit;
kit.setSectionHidden('d3', true);

if (window.SnickerShelf) {
    shelfApi = window.SnickerShelf.mount({
        app: 'Greeb', button: null,
        getImage: currentImageBlob,
        getMeta: () => ({ name: `greeb_${MAP_FILE[view] || '3d'}.png` }),
        onImage: file => loadDecal(file)
    });
}

if (matchMedia('(pointer: coarse)').matches) $('hint3d').textContent = 'One finger orbits · pinch zooms · two fingers pan';
window.greeb = { kit, pic, get G() { return G; }, get layers() { return layers; }, apply, setView };
runUpdate(true);
setView(shows('selView') ? 'height' : 'color');
kit.resetHistory();
