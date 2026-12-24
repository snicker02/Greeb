/*!
 * Greeb engines — procedural greeble / displacement generators (MIT, Brad Stefanov)
 * Every engine draws a grayscale height layer and a white emissive mask; the app tints the mask.
 *   GreebEngines.renderLayer(data, seed, heightCanvas, emissiveCanvas, { seamless, decal })
 */
(function () {
'use strict';

let isSeamless = true;
let customSVGImage = null;
const activeGlowColor = '#ffffff';   // emissive is drawn as a white mask; the app tints it with the glow colour

function getSeededRandom(s){let a=s>>>0;return function(){let t=a+=0x6D2B79F5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const gray = v => `rgb(${v},${v},${v})`;

// offsets (multiples of size) at which a shape with these bounds touches the tile; one copy when not seamless
function offsetsFor(b, size){
    if(!isSeamless) return [[0,0]];
    const xs=[],ys=[];
    for(let k=Math.floor(-b.x1/size)-1;k<=Math.ceil((size-b.x0)/size)+1;k++){const o=k*size;if(b.x1+o>=0&&b.x0+o<=size)xs.push(o);}
    for(let k=Math.floor(-b.y1/size)-1;k<=Math.ceil((size-b.y0)/size)+1;k++){const o=k*size;if(b.y1+o>=0&&b.y0+o<=size)ys.push(o);}
    const out=[];xs.forEach(x=>ys.forEach(y=>out.push([x,y])));return out;
}
function boundsOf(pts, pad){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const p of pts){if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.y<y0)y0=p.y;if(p.y>y1)y1=p.y;}return{x0:x0-pad,y0:y0-pad,x1:x1+pad,y1:y1+pad};}
const NINE = size => [-size,0,size].flatMap(ox=>[-size,0,size].map(oy=>[ox,oy]));

function drawDecal(ctx,type,size,shade){const col=shade||'#ffffff';ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=size*0.08;ctx.lineCap='round';ctx.lineJoin='round';if(type==='bolt'){ctx.beginPath();ctx.arc(0,0,size*0.35,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(0,0,size*0.45,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#000000';ctx.lineWidth=size*0.12;ctx.beginPath();ctx.moveTo(-size*0.25,-size*0.25);ctx.lineTo(size*0.25,size*0.25);ctx.moveTo(size*0.25,-size*0.25);ctx.lineTo(-size*0.25,size*0.25);ctx.stroke();}else if(type==='warning'){ctx.beginPath();ctx.moveTo(0,-size*0.45);ctx.lineTo(size*0.42,size*0.35);ctx.lineTo(-size*0.42,size*0.35);ctx.closePath();ctx.stroke();ctx.fillRect(-size*0.04,-size*0.15,size*0.08,size*0.3);ctx.beginPath();ctx.arc(0,size*0.23,size*0.05,0,Math.PI*2);ctx.fill();}else if(type==='cross'){ctx.beginPath();ctx.moveTo(-size*0.4,0);ctx.lineTo(size*0.4,0);ctx.moveTo(0,-size*0.4);ctx.lineTo(0,size*0.4);ctx.stroke();ctx.strokeRect(-size*0.23,-size*0.23,size*0.46,size*0.46);}else if(type==='radiation'){ctx.beginPath();ctx.arc(0,0,size*0.12,0,Math.PI*2);ctx.fill();ctx.lineWidth=size*0.02;for(let i=0;i<3;i++){ctx.save();ctx.rotate(i*120*Math.PI/180);ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,size*0.4,-Math.PI/6-Math.PI/2,Math.PI/6-Math.PI/2);ctx.closePath();ctx.fill();ctx.restore();}ctx.fillStyle='#000000';ctx.beginPath();ctx.arc(0,0,size*0.16,0,Math.PI*2);ctx.fill();ctx.fillStyle=col;ctx.beginPath();ctx.arc(0,0,size*0.08,0,Math.PI*2);ctx.fill();}else if(type==='custom'){if(customSVGImage){try{ctx.drawImage(customSVGImage,-size/2,-size/2,size,size);}catch(e){ctx.strokeRect(-size/2,-size/2,size,size);}}else ctx.strokeRect(-size/2,-size/2,size,size);}}

// ============================================================
// SUBDIVISION CONSTRUCTORS
// ============================================================
class ClassicPanel{constructor(x,y,w,h,r){this.x=x;this.y=y;this.w=w;this.h=h;this.heightValue=Math.floor(r()*190)+30;this.style=r()>0.85?'gradient':'flat';this.gradDir=r()>0.5?'H':'V';this.hasMicro=r()>0.6;this.glowProbability=r()>0.9;}}
class CraggedPlate{constructor(top,right,bottom,left,r){this.top=top;this.right=right;this.bottom=bottom;this.left=left;this.heightValue=Math.floor(r()*180)+40;this.glowProbability=r()>0.88;this.style=r()>0.8?'gradient':'flat';}}
class RadialPanel{constructor(rMin,rMax,aMin,aMax,r){this.rMin=rMin;this.rMax=rMax;this.aMin=aMin;this.aMax=aMax;this.heightValue=Math.floor(r()*190)+30;this.style=r()>0.85?'radial-gradient':'flat';this.glowProbability=r()>0.85;}}
class ScatteredCircle{constructor(cx,cy,r2,r){this.cx=cx;this.cy=cy;this.r=r2;this.heightValue=Math.floor(r()*180)+40;this.bevelLayers=Math.floor(r()*4)+2;this.glowProbability=r()>0.85;}}
class ScatteredShape{constructor(type,x,y,size,rot,r){this.type=type;this.x=x;this.y=y;this.size=size;this.rotation=rot;this.heightValue=Math.floor(r()*190)+30;this.style=r()>0.75?'gradient':'flat';this.glowProbability=r()>0.9;}}

// ============================================================
// CLASSIC GRID
// ============================================================
function generateClassicGrid(r,w,h,maxD,bias,slope,micro){const list=[],root=new ClassicPanel(0,0,w,h,r),bv=bias/100;function split(p,d){const m=24;if(d>=maxD||p.w<m*2||p.h<m*2||(d>2&&r()<0.15)){p.style=r()<slope/100?'gradient':'flat';p.hasMicro=r()<micro/100;list.push(p);return;}const sh=p.w===p.h?(r()>0.5):(p.w<p.h),rt=bv+r()*(1-bv*2);if(sh){const c=Math.floor(p.h*rt);split(new ClassicPanel(p.x,p.y,p.w,c,r),d+1);split(new ClassicPanel(p.x,p.y+c,p.w,p.h-c,r),d+1);}else{const c=Math.floor(p.w*rt);split(new ClassicPanel(p.x,p.y,c,p.h,r),d+1);split(new ClassicPanel(p.x+c,p.y,p.w-c,p.h,r),d+1);}}split(root,0);return list;}

function drawClassicPanel(hC,eC,p,dX,dY,dW,dH,rX,rY){
    if(p.style==='gradient'){const g=p.gradDir==='H'?hC.createLinearGradient(dX+(rX?dW:0),dY,dX+(rX?0:dW),dY):hC.createLinearGradient(dX,dY+(rY?dH:0),dX,dY+(rY?0:dH));g.addColorStop(0,gray(p.heightValue));g.addColorStop(1,gray(Math.max(0,p.heightValue-70)));hC.fillStyle=g;}else hC.fillStyle=gray(p.heightValue);
    hC.fillRect(dX,dY,dW,dH);
    if(p.style==='flat'&&p.hasMicro&&dW>48&&dH>48){hC.fillStyle=gray(Math.min(255,p.heightValue+35));hC.fillRect(dX+dW*0.15,dY+dH*0.15,dW*0.7,dH*0.7);}
    if(p.glowProbability&&dW>16&&dH>16){eC.fillStyle=activeGlowColor;const s=Math.min(dW*0.3,12);eC.fillRect(dX+(dW/2)-(s/2),dY+(dH/2)-(s/2),s,s);}
}

// ============================================================
// CRAGGED PLATES
// ============================================================
function getPathLength(pts){let l=0;for(let i=0;i<pts.length-1;i++){const dx=pts[i+1].x-pts[i].x,dy=pts[i+1].y-pts[i].y;l+=Math.sqrt(dx*dx+dy*dy);}return l;}
function splitPath(pts,ratio){if(pts.length<2)return{left:pts,right:pts};const tot=getPathLength(pts),tgt=ratio*tot;let cur=0,si=0,sp=pts[0];for(let i=0;i<pts.length-1;i++){const dx=pts[i+1].x-pts[i].x,dy=pts[i+1].y-pts[i].y,seg=Math.sqrt(dx*dx+dy*dy);if(cur+seg>=tgt){const t=seg>0?(tgt-cur)/seg:0;sp={x:pts[i].x+dx*t,y:pts[i].y+dy*t};si=i;break;}cur+=seg;}const L=pts.slice(0,si+1);L.push(sp);const R=[sp];for(let j=si+1;j<pts.length;j++)R.push(pts[j]);return{left:L,right:R};}
function generateJaggedPath(A,B,roughness,octaves,r){let path=[A,B];for(let g=0;g<octaves;g++){const np=[];for(let i=0;i<path.length-1;i++){const P1=path[i],P2=path[i+1],dx=P2.x-P1.x,dy=P2.y-P1.y,len=Math.sqrt(dx*dx+dy*dy),mx=(P1.x+P2.x)/2,my=(P1.y+P2.y)/2;let nx=-dy,ny=dx;if(len>0){nx/=len;ny/=len;}np.push(P1,{x:mx+nx*(r()-0.5)*len*roughness,y:my+ny*(r()-0.5)*len*roughness});}np.push(path[path.length-1]);path=np;}return path;}
function subdivideCragged(plate,d,maxD,bias,roughness,oct,r){const w=getPathLength(plate.top),h=getPathLength(plate.left);if(d>=maxD||w<80||h<80||(d>1&&r()<0.15))return[plate];const sh=w===h?(r()>0.5):(w<h),rt=bias/100+r()*(1-bias/100*2);const plates=[];if(sh){const sL=splitPath(plate.left,rt),sR=splitPath(plate.right,rt),pL=sL.left[sL.left.length-1],pR=sR.left[sR.left.length-1],sp=generateJaggedPath(pL,pR,roughness,oct,r);plates.push(new CraggedPlate(plate.top,sR.left,[...sp].reverse(),sL.right,r),new CraggedPlate(sp,sR.right,plate.bottom,sL.left,r));}else{const sT=splitPath(plate.top,rt),sB=splitPath(plate.bottom,rt),pT=sT.left[sT.left.length-1],pB=sB.left[sB.left.length-1],sp=generateJaggedPath(pT,pB,roughness,oct,r);plates.push(new CraggedPlate(sT.left,sp,sB.left,plate.left,r),new CraggedPlate(sT.right,plate.right,sB.right,[...sp].reverse(),r));}return[...subdivideCragged(plates[0],d+1,maxD,bias,roughness,oct,r),...subdivideCragged(plates[1],d+1,maxD,bias,roughness,oct,r)];}
function getPlatePolygon(p){const pts=[...p.top];pts.push(...p.right.slice(1));pts.push(...p.bottom.slice(1));pts.push(...p.left.slice(1));return pts;}
function getPolygonBounds(pts){let mx=Infinity,mX=-Infinity,my=Infinity,mY=-Infinity;pts.forEach(p=>{if(p.x<mx)mx=p.x;if(p.x>mX)mX=p.x;if(p.y<my)my=p.y;if(p.y>mY)mY=p.y;});return{x:mx,y:my,w:Math.max(1,mX-mx),h:Math.max(1,mY-my)};}
function drawPlate(hC,eC,mp,plate,sw){hC.beginPath();hC.moveTo(mp[0].x,mp[0].y);for(let i=1;i<mp.length;i++)hC.lineTo(mp[i].x,mp[i].y);hC.closePath();if(plate.style==='gradient'){const b=getPolygonBounds(mp),g=hC.createLinearGradient(b.x,b.y,b.x+b.w,b.y+b.h);g.addColorStop(0,gray(plate.heightValue));g.addColorStop(1,gray(Math.max(0,plate.heightValue-75)));hC.fillStyle=g;}else hC.fillStyle=gray(plate.heightValue);hC.fill();if(sw>0){hC.strokeStyle='#000000';hC.lineWidth=sw;hC.stroke();}if(plate.glowProbability){const b=getPolygonBounds(mp);eC.fillStyle=activeGlowColor;eC.beginPath();eC.arc(b.x+b.w*0.5,b.y+b.h*0.5,4,0,Math.PI*2);eC.fill();}}

// ============================================================
// WYRE / RADIAL / CIRCLES / SCATTER / BROWNIAN
// ============================================================
function generateWyrePaths(r,cW,cH,pc,steps,mode,pins){const paths=[];for(let i=0;i<pc;i++){const path=[],x0=Math.floor(r()*(cW/16))*16,y0=Math.floor(r()*(cH/16))*16;let x=x0,y=y0;const dX=r()>0.5?1:-1,dY=r()>0.5?1:-1;path.push({x,y});for(let s=0;s<steps;s++){const sd=16*(Math.floor(r()*6)+2),ch=r();if(mode==='orthogonal'){if(ch<0.5)x+=dX*sd;else y+=dY*sd;}else{if(ch<0.33)x+=dX*sd;else if(ch<0.66)y+=dY*sd;else{x+=dX*sd;y+=dY*sd;}}if(!isSeamless){x=Math.max(0,Math.min(cW,x));y=Math.max(0,Math.min(cH,y));}path.push({x,y});}paths.push({segments:path,width:r()>0.7?4:(r()>0.4?2:1),brightness:Math.floor(r()*160)+60,hasPin:(r()>0.3)&&(r()<pins/100)});}return paths;}
function generateRadialGrid(r,maxD,bias){const list=[];function split(p,d){const rR=p.rMax-p.rMin,aR=p.aMax-p.aMin;if(d>=maxD||rR<24||aR<0.08||(d>2&&r()<0.15)){list.push(p);return;}const sr=(rR/90>aR)?(r()>0.35):(r()>0.65),rt=bias+r()*(1-bias*2);if(sr){const m=p.rMin+rR*rt;split(new RadialPanel(p.rMin,m,p.aMin,p.aMax,r),d+1);split(new RadialPanel(m,p.rMax,p.aMin,p.aMax,r),d+1);}else{const m=p.aMin+aR*rt;split(new RadialPanel(p.rMin,p.rMax,p.aMin,m,r),d+1);split(new RadialPanel(p.rMin,p.rMax,m,p.aMax,r),d+1);}}return{split,list};}
function generateOverlappingCircles(r,w,h,cnt,minR,maxR,ov){const list=[],ob=ov/100;if(maxR<minR){const t=minR;minR=maxR;maxR=t;}for(let i=0;i<cnt;i++){const bX=w*ob,bY=h*ob;list.push(new ScatteredCircle((r()*(w+bX*2))-bX,(r()*(h+bY*2))-bY,minR+r()*(maxR-minR),r));}return list;}
function generateScatterShapes(r,w,h,density,sizeV,rotV,sq,ci,tr,pe){const shapes=[],types=[];if(sq)types.push('square');if(ci)types.push('circle');if(tr)types.push('triangle');if(pe)types.push('pentagon');if(!types.length)types.push('square');for(let i=0;i<density;i++){const t=types[Math.floor(r()*types.length)],x=r()*w,y=r()*h,bs=30+r()*120,sz=Math.max(10,bs+(r()-0.5)*bs*(sizeV/100));shapes.push(new ScatteredShape(t,x,y,sz,(r()*Math.PI*2)*(rotV/100),r));}return shapes;}
function generateBrownianPaths(r,w,h,cnt,steps,stepSize){const curves=[];for(let i=0;i<cnt;i++){const path=[];let x=r()*w,y=r()*h,angle=r()*Math.PI*2;path.push({x,y});for(let s=0;s<steps;s++){angle+=(r()-0.5)*1.2;x+=Math.cos(angle)*stepSize;y+=Math.sin(angle)*stepSize;if(!isSeamless){if(x<0||x>w){angle=Math.PI-angle;x=Math.max(0,Math.min(w,x));}if(y<0||y>h){angle=-angle;y=Math.max(0,Math.min(h,y));}}path.push({x,y});}curves.push({path,baseHeight:Math.floor(r()*150)+40,hasGlowTerminals:r()>0.6});}return curves;}
function strokePath(ctx,pts){ctx.beginPath();pts.forEach((pt,i)=>{if(i===0)ctx.moveTo(pt.x,pt.y);else ctx.lineTo(pt.x,pt.y);});ctx.stroke();}

// ============================================================
// HEX LATTICE — a whole number of cells per tile, so it wraps exactly
// ============================================================
function renderHex(hCtx,eCtx,size,data,r){
    let cols=Math.max(2,Math.round(data.scale));if(cols%2)cols++;          // odd columns are offset by half a row: an even count wraps
    const hexR=size/(cols*1.5);
    const rows=Math.max(1,Math.round(size/(Math.sqrt(3)*hexR))),hexH=size/rows,sy=hexH/(Math.sqrt(3)*hexR);
    const border=data.border;
    const cells=[];for(let c=0;c<cols;c++){cells[c]=[];for(let rw=0;rw<rows;rw++)cells[c][rw]={hv:Math.floor(r()*160)+40,glow:r()>0.88};}
    function hexPath(cx,cy,rad){hCtx.beginPath();for(let i=0;i<6;i++){const a=(i*60)*Math.PI/180,x=cx+rad*Math.cos(a),y=cy+rad*Math.sin(a)*sy;if(i===0)hCtx.moveTo(x,y);else hCtx.lineTo(x,y);}hCtx.closePath();}
    function drawHex(cx,cy,cell){const hv=cell.hv,innerR=hexR-border;if(innerR<=0)return;
        if(data.style==='bevel'){for(let l=0;l<5;l++){const lr=innerR*(1-l*0.18);if(lr<=0)break;const lh=Math.max(0,hv-l*28);hexPath(cx,cy,lr);hCtx.fillStyle=gray(lh);hCtx.fill();}}
        else{hexPath(cx,cy,innerR);hCtx.fillStyle=gray(hv);hCtx.fill();hexPath(cx,cy,innerR*0.55);hCtx.fillStyle=gray(Math.min(255,hv+50));hCtx.fill();}
        if(cell.glow){eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(cx,cy,3,0,Math.PI*2);eCtx.fill();}}
    const c0=isSeamless?-1:-1,c1=isSeamless?cols+1:Math.ceil(size/(hexR*1.5))+2,r0=-1,r1=isSeamless?rows+1:Math.ceil(size/hexH)+2;
    for(let col=c0;col<=c1;col++)for(let row=r0;row<=r1;row++){
        const cell=cells[((col%cols)+cols)%cols][((row%rows)+rows)%rows];
        const cx=col*hexR*1.5,cy=row*hexH+(((col%2)+2)%2!==0?hexH/2:0);
        drawHex(cx,cy,cell);}
}

// ============================================================
// VORONOI TECH-CELLS
// ============================================================
function renderVoronoi(hCtx,eCtx,size,data,r){
    const jitter=data.jitter/100,contrastF=data.contrast/100;
    const cols=Math.max(1,Math.round(Math.sqrt(data.count))),rows=Math.ceil(data.count/cols);
    const cellW=size/cols,cellH=size/rows,seeds=[];
    for(let gy=0;gy<rows&&seeds.length<data.count;gy++)for(let gx=0;gx<cols&&seeds.length<data.count;gx++){
        const cx=(gx+0.5)*cellW,cy=(gy+0.5)*cellH,x=cx+(r()-0.5)*cellW*jitter,y=cy+(r()-0.5)*cellH*jitter;
        seeds.push({x:Math.max(0,Math.min(size-1,x)),y:Math.max(0,Math.min(size-1,y)),hv:Math.floor(r()*180)+40,glow:r()>0.85});}
    const S=hCtx.canvas.width,k=size/S,block=S<1024?1:2,id=hCtx.createImageData(S,S),p=id.data;   // S: real pixels, size: the pattern's own units
    for(let by=0;by<S;by+=block)for(let bx=0;bx<S;bx+=block){
        const px=(bx+block/2)*k,py=(by+block/2)*k;let d1=Infinity,d2=Infinity,ns=seeds[0];
        for(const s of seeds){let dx=Math.abs(px-s.x),dy=Math.abs(py-s.y);if(isSeamless){if(dx>size/2)dx=size-dx;if(dy>size/2)dy=size-dy;}const d=dx*dx+dy*dy;if(d<d1){d2=d1;d1=d;ns=s;}else if(d<d2)d2=d;}
        const edgeRatio=isFinite(d2)?Math.sqrt(d1)/(Math.sqrt(d2)-Math.sqrt(d1)+0.1):1e9;
        let hv=ns.hv;if(edgeRatio<contrastF)hv=Math.floor(hv*(edgeRatio/contrastF));hv=Math.max(0,Math.min(255,hv));
        for(let dy2=0;dy2<block&&by+dy2<S;dy2++)for(let dx2=0;dx2<block&&bx+dx2<S;dx2++){const idx=((by+dy2)*S+(bx+dx2))*4;p[idx]=p[idx+1]=p[idx+2]=hv;p[idx+3]=255;}}
    hCtx.putImageData(id,0,0);
    eCtx.fillStyle=activeGlowColor;
    seeds.forEach(s=>{if(s.glow)offsetsFor({x0:s.x-5,y0:s.y-5,x1:s.x+5,y1:s.y+5},size).forEach(([ox,oy])=>{eCtx.beginPath();eCtx.arc(s.x+ox,s.y+oy,5,0,Math.PI*2);eCtx.fill();});});
}

// ============================================================
// TECH-PIPE CONDUIT NETWORK
// ============================================================
function renderPipes(hCtx,eCtx,size,data,r){
    const style=data.style||'industrial',branchF=(data.branches??40)/100,tjointF=(data.tjoints??30)/100,valveF=(data.valves??25)/100;
    function shade(hv,k){return gray(Math.max(0,Math.min(255,Math.floor(k))));}
    function pipeFill(ax,ay,bx,by,rad,hv){
        const isH=Math.abs(bx-ax)>=Math.abs(by-ay);
        const g=isH?hCtx.createLinearGradient(ax,ay-rad,ax,ay+rad):hCtx.createLinearGradient(ax-rad,ay,ax+rad,ay);
        g.addColorStop(0,shade(hv,hv*0.25));g.addColorStop(0.28,shade(hv,hv+60));g.addColorStop(0.45,shade(hv,hv+100));g.addColorStop(0.6,shade(hv,hv+60));g.addColorStop(1,shade(hv,hv*0.15));
        hCtx.fillStyle=g;
        if(isH)hCtx.fillRect(Math.min(ax,bx),ay-rad,Math.abs(bx-ax),rad*2);else hCtx.fillRect(ax-rad,Math.min(ay,by),rad*2,Math.abs(by-ay));
    }
    function drawElbow(x,y,rad,hv){const jr=rad*1.3,jg=hCtx.createRadialGradient(x-jr*0.25,y-jr*0.25,0,x,y,jr);jg.addColorStop(0,shade(hv,hv+110));jg.addColorStop(1,shade(hv,hv*0.2));hCtx.fillStyle=jg;hCtx.beginPath();hCtx.arc(x,y,jr,0,Math.PI*2);hCtx.fill();}
    function drawFlange(x,y,rad,hv){const fr=rad*2.0,fg=hCtx.createRadialGradient(x,y,rad*0.5,x,y,fr);fg.addColorStop(0,shade(hv,hv+80));fg.addColorStop(0.5,shade(hv,hv));fg.addColorStop(1,shade(hv,hv*0.3));hCtx.fillStyle=fg;hCtx.beginPath();hCtx.arc(x,y,fr,0,Math.PI*2);hCtx.fill();
        for(let b=0;b<6;b++){const ba=(b/6)*Math.PI*2;hCtx.fillStyle=shade(hv,hv*0.15);hCtx.beginPath();hCtx.arc(x+Math.cos(ba)*(fr*0.72),y+Math.sin(ba)*(fr*0.72),rad*0.22,0,Math.PI*2);hCtx.fill();}
        eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(x,y,3,0,Math.PI*2);eCtx.fill();}
    function drawTjoint(x,y,rad,hv,isH){const jr=rad*1.8,jg=hCtx.createRadialGradient(x-jr*0.2,y-jr*0.2,0,x,y,jr);jg.addColorStop(0,shade(hv,hv+90));jg.addColorStop(1,shade(hv,hv*0.2));hCtx.fillStyle=jg;hCtx.beginPath();hCtx.arc(x,y,jr,0,Math.PI*2);hCtx.fill();
        eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(x,y,4,0,Math.PI*2);eCtx.fill();
        const bl=rad*8+(r()*0.4+0.2)*size*0.18,branchHv=Math.floor(hv*0.9);
        if(isH)pipeFill(x,y,x,y+bl,rad*0.75,branchHv);else pipeFill(x,y,x+bl,y,rad*0.75,branchHv);}
    function drawValve(x,y,rad,hv){const vr=rad*1.6;hCtx.fillStyle=shade(hv,hv+40);hCtx.fillRect(x-vr,y-vr,vr*2,vr*2);hCtx.fillStyle=shade(hv,hv+100);hCtx.fillRect(x-vr*1.3,y-rad*0.4,vr*2.6,rad*0.8);hCtx.fillRect(x-rad*0.4,y-vr*1.3,rad*0.8,vr*2.6);eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(x,y,3,0,Math.PI*2);eCtx.fill();}
    function drawPipeRun(ox,oy){
        const isH=r()>0.5,hv=Math.floor(r()*130)+60;let rad;
        if(style==='micro')rad=(r()*0.5+0.15)*data.radius*0.6;
        else if(style==='mixed')rad=r()>0.5?(r()*0.8+0.3)*data.radius:(r()*0.3+0.1)*data.radius*0.5;
        else rad=(r()*0.6+0.4)*data.radius;
        const pos=r()*size,start=-size*0.05,len=(r()*0.8+0.2)*size*1.1;
        const ax=isH?start+ox:pos+ox,ay=isH?pos+oy:start+oy,bx=isH?start+len+ox:pos+ox,by2=isH?pos+oy:start+len+oy;
        pipeFill(ax,ay,bx,by2,rad,hv);
        if(r()*100<data.joints){const nf=Math.floor(r()*3)+1;for(let f=0;f<nf;f++){const t=0.15+r()*0.7;drawFlange(isH?ax+(bx-ax)*t:ax,isH?ay:ay+(by2-ay)*t,rad,hv);}}
        drawElbow(ax,ay,rad,hv);drawElbow(bx,by2,rad,hv);
        if(r()<tjointF){const t=0.2+r()*0.6;drawTjoint(isH?ax+(bx-ax)*t:ax,isH?ay:ay+(by2-ay)*t,rad,hv,isH);}
        if(r()<valveF)drawValve(bx,by2,rad,hv);
        if(r()<branchF){const t=0.3+r()*0.4,brx=isH?ax+(bx-ax)*t:ax+(r()-0.5)*20,bry=isH?ay+(r()-0.5)*20:ay+(by2-ay)*t,brLen=(r()*0.3+0.1)*size,brRad=rad*(r()*0.4+0.3),brHv=Math.min(255,hv+20);
            if(isH)pipeFill(brx,bry,brx,bry+brLen,brRad,brHv);else pipeFill(brx,bry,brx+brLen,bry,brRad,brHv);drawElbow(brx,bry,brRad,brHv);}
    }
    // every tiled copy replays the same random sequence, so the copies match across the seams
    const base=(r()*4294967296)>>>0;
    const drawAll=(ox,oy)=>{r=getSeededRandom(base);for(let i=0;i<data.count;i++)drawPipeRun(ox,oy);};
    (isSeamless?NINE(size):[[0,0]]).forEach(([ox,oy])=>drawAll(ox,oy));
}

// ============================================================
// SILICON MICROCHIP DIE
// ============================================================
function renderSilicon(hCtx,eCtx,size,data,r){
    const half=isSeamless?size/2:size,busF=data.bus/100,transF=data.transistors/100;
    const panels=generateClassicGrid(r,half,half,data.depth,30,5,0).map(p=>({
        x:p.x,y:p.y,w:p.w,h:p.h,hv:Math.floor(r()*180)+20,
        hasBus:r()<busF&&p.w>28,busPos:0.2+r()*0.6,busH:Math.max(2,Math.floor(p.h*0.08)),
        transistors:(r()<transF&&p.w>22&&p.h>22)?Array.from({length:Math.floor(r()*4)+1},()=>({rx:r()*(p.w-12)+2,ry:r()*(p.h-12)+2,s:Math.floor(r()*7)+4,glow:r()>0.65})):[],
        hasMetal:r()>0.55&&p.w>18,metalDir:r()>0.5,hasVia:r()>0.72&&p.w>14&&p.h>14,viaX:r(),viaY:r()}));
    const drawQuadrant=(ox,oy,mX,mY)=>{panels.forEach(p=>{
        const px=(mX?half-p.x-p.w:p.x)+ox,py=(mY?half-p.y-p.h:p.y)+oy,hv=p.hv;
        hCtx.fillStyle=gray(hv);hCtx.fillRect(px,py,p.w,p.h);
        hCtx.strokeStyle='#000';hCtx.lineWidth=1.5;hCtx.strokeRect(px+0.75,py+0.75,p.w-1.5,p.h-1.5);
        if(p.hasMetal){hCtx.fillStyle=gray(Math.min(255,hv+140));if(p.metalDir){hCtx.fillRect(px,py+Math.floor(p.h*0.35),p.w,Math.max(1,Math.floor(p.h*0.07)));hCtx.fillRect(px,py+Math.floor(p.h*0.65),p.w,Math.max(1,Math.floor(p.h*0.05)));}else hCtx.fillRect(px+Math.floor(p.w*0.4),py,Math.max(1,Math.floor(p.w*0.07)),p.h);}
        if(p.hasBus){const by=py+Math.floor(p.h*p.busPos);hCtx.fillStyle=gray(Math.min(255,hv+160));hCtx.fillRect(px,by,p.w,p.busH);eCtx.fillStyle=activeGlowColor;eCtx.globalAlpha=0.9;eCtx.fillRect(px,by,p.w,Math.max(1,Math.ceil(p.busH*0.5)));eCtx.globalAlpha=1;}
        p.transistors.forEach(t=>{const tx=px+t.rx,ty=py+t.ry;hCtx.fillStyle=gray(Math.min(255,hv+130));hCtx.fillRect(tx,ty,t.s,t.s);hCtx.fillStyle=gray(Math.min(255,hv+200));hCtx.fillRect(tx+t.s*0.3,ty,Math.max(1,t.s*0.2),t.s);if(t.glow){eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(tx+t.s/2,ty+t.s/2,1.5,0,Math.PI*2);eCtx.fill();}});
        if(p.hasVia){const vx=px+p.viaX*(p.w-6)+3,vy=py+p.viaY*(p.h-6)+3,vg=hCtx.createRadialGradient(vx-0.5,vy-0.5,0,vx,vy,3);vg.addColorStop(0,gray(Math.min(255,hv+180)));vg.addColorStop(1,gray(Math.floor(hv*0.6)));hCtx.fillStyle=vg;hCtx.beginPath();hCtx.arc(vx,vy,3,0,Math.PI*2);hCtx.fill();eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(vx,vy,2,0,Math.PI*2);eCtx.fill();}
    });};
    if(isSeamless){drawQuadrant(0,0,false,false);drawQuadrant(half,0,true,false);drawQuadrant(0,half,false,true);drawQuadrant(half,half,true,true);}
    else drawQuadrant(0,0,false,false);
}

// ============================================================
// CARBON FIBER WEAVE
// ============================================================
function renderWeave(hCtx,eCtx,size,data,r){
    let freq=Math.max(2,Math.round(data.freq));if(isSeamless&&freq%2)freq++;   // the checker needs an even count to wrap
    const amp=data.amp/100,prof=data.profile,S=hCtx.canvas.width,cellSize=S/freq,id=hCtx.createImageData(S,S),p=id.data;
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){
        const col=Math.floor(x/cellSize),row=Math.floor(y/cellSize),fx=(x%cellSize)/cellSize,fy=(y%cellSize)/cellSize,even=(col+row)%2===0;let hv;
        if(prof==='3d'){if(even){hv=Math.floor(128+Math.sin(fy*Math.PI)*127*amp);if(fx<0.12||fx>0.88)hv=Math.floor(hv*0.45);}else{hv=Math.floor(128+Math.sin(fx*Math.PI)*127*amp);if(fy<0.12||fy>0.88)hv=Math.floor(hv*0.45);}}
        else{const pos=even?fy:fx;hv=Math.floor((even?175:65)*amp*(0.65+0.35*Math.sin(pos*Math.PI)));}
        hv=Math.max(0,Math.min(255,hv));const idx=(y*S+x)*4;p[idx]=p[idx+1]=p[idx+2]=hv;p[idx+3]=255;}
    hCtx.putImageData(id,0,0);
    eCtx.fillStyle=activeGlowColor;
    for(let i=0;i<freq;i++)if(r()>0.7)eCtx.fillRect(Math.floor(i*size/freq),0,1,size);
}

// ============================================================
// FRACTAL BRANCH NETWORK — grown once, then drawn wherever it touches the tile
// ============================================================
function renderBranches(hCtx,eCtx,size,data,r){
    const maxDepth=data.depth,spreadAngle=data.angle*(Math.PI/180),decay=data.decay/100,jitterF=data.jitter/100,style=data.style||'tree';
    const branchColor=(depth,baseHv)=>Math.max(20,Math.min(255,Math.floor(baseHv*(0.3+(depth/maxDepth)*0.7))));
    let segs,tips;
    function grow(x,y,angle,length,width,depth,baseHv){
        if(depth>=maxDepth||length<1.5||width<0.4||segs.length>60000)return;
        const ex=x+Math.cos(angle)*length,ey=y+Math.sin(angle)*length;
        segs.push({x,y,ex,ey,w:width,hv:branchColor(depth,baseHv)});
        if(depth===maxDepth-1||length*decay<2)tips.push({x:ex,y:ey,r:Math.max(1,width*0.6)});
        const jitter=(r()-0.5)*spreadAngle*jitterF,nl=length*decay,nw=width*decay;
        if(style==='lightning'){grow(ex,ey,angle+(r()-0.5)*spreadAngle*1.4+jitter,nl,nw,depth+1,baseHv);if(r()<0.35)grow(ex,ey,angle+(r()-0.5)*spreadAngle*2,nl*0.7,nw*0.6,depth+1,baseHv);}
        else if(style==='coral'){const n=2+Math.floor(r()*2);for(let b=0;b<n;b++){const frac=b/(n-1)-0.5;grow(ex,ey,angle+frac*spreadAngle*1.6+jitter,nl,nw,depth+1,baseHv);}}
        else if(style==='symmetric'){grow(ex,ey,angle-spreadAngle+jitter,nl,nw,depth+1,baseHv);grow(ex,ey,angle+spreadAngle+jitter,nl,nw,depth+1,baseHv);}
        else{const la=angle-spreadAngle*(0.6+r()*0.4)+jitter,ra=angle+spreadAngle*(0.6+r()*0.4)+jitter;grow(ex,ey,la,nl,nw,depth+1,baseHv);grow(ex,ey,ra,nl*(0.8+r()*0.2),nw*(0.8+r()*0.2),depth+1,baseHv);if(r()<0.25)grow(ex,ey,angle+jitter,nl*0.65,nw*0.5,depth+1,baseHv);}
    }
    for(let i=0;i<data.roots;i++){
        const baseHv=Math.floor(r()*80)+120;let sx,sy,sa;
        if(style==='symmetric'){sx=(i/(data.roots-1||1))*size;sy=size;sa=-Math.PI/2+(r()-0.5)*0.3;}
        else if(style==='lightning'){sx=r()*size;sy=0;sa=Math.PI/2+(r()-0.5)*0.4;}
        else{const edge=Math.floor(r()*4);if(edge===0){sx=r()*size;sy=0;sa=Math.PI/2;}else if(edge===1){sx=r()*size;sy=size;sa=-Math.PI/2;}else if(edge===2){sx=0;sy=r()*size;sa=0;}else{sx=size;sy=r()*size;sa=Math.PI;}sa+=(r()-0.5)*0.5;}
        segs=[];tips=[];
        grow(sx,sy,sa,size*(0.18+r()*0.2),data.trunk,0,baseHv);
        if(!segs.length)continue;
        const pts=[];segs.forEach(s=>{pts.push({x:s.x,y:s.y},{x:s.ex,y:s.ey});});
        const b=boundsOf(pts,data.trunk+4);
        offsetsFor(b,size).forEach(([ox,oy])=>{
            hCtx.lineCap='round';
            segs.forEach(s=>{
                hCtx.beginPath();hCtx.moveTo(s.x+ox,s.y+oy);hCtx.lineTo(s.ex+ox,s.ey+oy);hCtx.strokeStyle=gray(s.hv);hCtx.lineWidth=Math.max(0.5,s.w);hCtx.stroke();
                if(s.w>2){hCtx.beginPath();hCtx.moveTo(s.x+ox,s.y+oy);hCtx.lineTo(s.ex+ox,s.ey+oy);hCtx.strokeStyle=gray(Math.min(255,s.hv+60));hCtx.lineWidth=Math.max(0.3,s.w*0.3);hCtx.stroke();}
            });
            eCtx.fillStyle=activeGlowColor;
            tips.forEach(t=>{eCtx.beginPath();eCtx.arc(t.x+ox,t.y+oy,t.r,0,Math.PI*2);eCtx.fill();});
        });
    }
}

// ============================================================
// FRACTAL NESTED SHAPES
// ============================================================
function drawNestedFractalShape(hCtx,eCtx,cx,cy,size,depth,maxD,warp,lac,rotDeg,shape,r,hv){
    if(size<2||depth>=maxD)return;
    const rotR=(rotDeg*Math.PI)/180;let rs=shape;if(shape==='mixed')rs=['square','circle','triangle'][depth%3];
    for(let l=0;l<warp;l++){const ls=size*Math.pow(lac,l);if(ls<1.5)break;const lh=Math.max(0,Math.min(255,hv-l*28));hCtx.save();hCtx.translate(cx,cy);hCtx.rotate(rotR*(depth+l));hCtx.fillStyle=gray(lh);hCtx.strokeStyle='rgba(0,0,0,0.5)';hCtx.lineWidth=0.8;hCtx.beginPath();if(rs==='circle')hCtx.arc(0,0,ls*0.5,0,Math.PI*2);else if(rs==='square')hCtx.rect(-ls/2,-ls/2,ls,ls);else{const rad=ls*0.5;for(let v=0;v<3;v++){const a=(v/3)*Math.PI*2-Math.PI/2;if(v===0)hCtx.moveTo(Math.cos(a)*rad,Math.sin(a)*rad);else hCtx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);}hCtx.closePath();}hCtx.fill();hCtx.stroke();hCtx.restore();}
    if(depth===0&&r()>0.72){eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(cx,cy,3.5,0,Math.PI*2);eCtx.fill();}
    if(depth<maxD-1){const cs=size*lac,spread=size*0.38,nc=rs==='triangle'?3:4;for(let c=0;c<nc;c++){const a=(c/nc)*Math.PI*2+rotR*depth;drawNestedFractalShape(hCtx,eCtx,cx+Math.cos(a)*spread,cy+Math.sin(a)*spread,cs,depth+1,maxD,warp,lac,rotDeg,shape,r,hv);}}
}

// ============================================================
// RENDER LAYER — all 14 engines
// ============================================================
function renderLayer(data,seedVal,canHeight,canEmissive,opt){
    isSeamless=!!(opt&&opt.seamless);
    customSVGImage=(opt&&opt.decal)||null;
    // every pattern is laid out on a 1024 x 1024 plan and drawn at the size asked for, so it is the same picture at any size
    const size=1024,k=canHeight.width/size,hCtx=canHeight.getContext('2d'),eCtx=canEmissive.getContext('2d');
    hCtx.setTransform(k,0,0,k,0,0);eCtx.setTransform(k,0,0,k,0,0);
    hCtx.fillStyle='#000000';hCtx.fillRect(0,0,size,size);
    eCtx.fillStyle='#000000';eCtx.fillRect(0,0,size,size);
    const r=getSeededRandom(seedVal),E=data.engine;

    if(E==='classic'){
        const {maxDepth,bias,seam,gradients,micro}=data.classic;
        if(isSeamless){const h2=size/2;generateClassicGrid(r,h2,h2,maxDepth,bias,gradients,micro).forEach(p=>{const dX=p.x+seam,dY=p.y+seam,dW=p.w-seam*2,dH=p.h-seam*2;if(dW<=0||dH<=0)return;
            drawClassicPanel(hCtx,eCtx,p,dX,dY,dW,dH,false,false);drawClassicPanel(hCtx,eCtx,p,size-dX-dW,dY,dW,dH,true,false);drawClassicPanel(hCtx,eCtx,p,dX,size-dY-dH,dW,dH,false,true);drawClassicPanel(hCtx,eCtx,p,size-dX-dW,size-dY-dH,dW,dH,true,true);});}
        else generateClassicGrid(r,size,size,maxDepth,bias,gradients,micro).forEach(p=>{const dX=p.x+seam,dY=p.y+seam,dW=p.w-seam*2,dH=p.h-seam*2;if(dW>0&&dH>0)drawClassicPanel(hCtx,eCtx,p,dX,dY,dW,dH,false,false);});
    }
    else if(E==='cragged'){
        const {depth:maxD,roughness,bias,octaves,seam:sw}=data.cragged,rf=roughness/100;
        if(isSeamless){const h2=size/2,tE=[{x:0,y:0},{x:h2,y:0}],lE=[{x:0,y:h2},{x:0,y:0}],rE=generateJaggedPath({x:h2,y:0},{x:h2,y:h2},rf,octaves,r),bE=generateJaggedPath({x:h2,y:h2},{x:0,y:h2},rf,octaves,r);
            subdivideCragged(new CraggedPlate(tE,rE,bE,lE,r),0,maxD,bias,rf,octaves,r).forEach(plate=>{const poly=getPlatePolygon(plate);if(poly.length<3)return;
                [[false,false],[true,false],[false,true],[true,true]].forEach(([mX,mY])=>drawPlate(hCtx,eCtx,poly.map(pt=>({x:mX?size-pt.x:pt.x,y:mY?size-pt.y:pt.y})),plate,sw));});}
        else{const tE=[{x:0,y:0},{x:size,y:0}],rE=[{x:size,y:0},{x:size,y:size}],bE=[{x:size,y:size},{x:0,y:size}],lE=[{x:0,y:size},{x:0,y:0}];
            subdivideCragged(new CraggedPlate(tE,rE,bE,lE,r),0,maxD,bias,rf,octaves,r).forEach(plate=>{const poly=getPlatePolygon(plate);if(poly.length>=3)drawPlate(hCtx,eCtx,poly,plate,sw);});}
    }
    else if(E==='wyre'){
        const net=generateWyrePaths(r,size,size,data.wyre.count,data.wyre.steps,data.wyre.mode,data.wyre.pins);
        hCtx.lineJoin='miter';hCtx.miterLimit=2;
        net.forEach(w2=>{offsetsFor(boundsOf(w2.segments,10),size).forEach(([ox,oy])=>{
            hCtx.save();hCtx.translate(ox,oy);
            hCtx.strokeStyle=gray(w2.brightness);hCtx.lineWidth=w2.width*2;strokePath(hCtx,w2.segments);
            if(w2.width>2){hCtx.strokeStyle='#000000';hCtx.lineWidth=w2.width*0.6;strokePath(hCtx,w2.segments);}
            if(w2.hasPin){const t=w2.segments[w2.segments.length-1];hCtx.fillStyle='#ffffff';hCtx.beginPath();hCtx.arc(t.x,t.y,7,0,Math.PI*2);hCtx.fill();
                eCtx.save();eCtx.translate(ox,oy);eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(t.x,t.y,6,0,Math.PI*2);eCtx.fill();eCtx.restore();}
            hCtx.restore();});});
    }
    else if(E==='radial'){
        const cx=size/2,cy=size/2,maxR=size*0.48,minR=maxR*(data.radial.cutout/100);
        const {split,list}=generateRadialGrid(r,data.radial.depth,data.radial.bias/100),tH=(maxR-minR)/data.radial.tracks;
        for(let i=0;i<data.radial.tracks;i++){const rMin=minR+i*tH,rMax=rMin+tH,bQ=Math.floor(r()*3)+2,qA=(Math.PI*2)/bQ;for(let q=0;q<bQ;q++)split(new RadialPanel(rMin,rMax,q*qA,(q+1)*qA,r),0);}
        const seam=data.radial.seam;
        list.forEach(p=>{const rM=p.rMin+(p.rMax-p.rMin)/2,pA=rM>0?(seam/rM):0,dRMin=p.rMin+seam,dRMax=p.rMax-seam,dAMin=p.aMin+pA,dAMax=p.aMax-pA;if(dRMax<=dRMin||dAMax<=dAMin)return;
            hCtx.beginPath();hCtx.arc(cx,cy,dRMin,dAMin,dAMax);hCtx.lineTo(cx+Math.cos(dAMax)*dRMax,cy+Math.sin(dAMax)*dRMax);hCtx.arc(cx,cy,dRMax,dAMax,dAMin,true);hCtx.closePath();
            if(p.style==='radial-gradient'){const g=hCtx.createLinearGradient(cx+Math.cos(dAMin)*dRMin,cy+Math.sin(dAMin)*dRMin,cx+Math.cos(dAMin)*dRMax,cy+Math.sin(dAMin)*dRMax);g.addColorStop(0,gray(p.heightValue));g.addColorStop(1,gray(Math.max(0,p.heightValue-70)));hCtx.fillStyle=g;}else hCtx.fillStyle=gray(p.heightValue);
            hCtx.fill();
            if(p.glowProbability&&(dRMax-dRMin)>12){const am=dAMin+(dAMax-dAMin)*0.5,rm=dRMin+(dRMax-dRMin)*0.5;eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(cx+Math.cos(am)*rm,cy+Math.sin(am)*rm,4,0,Math.PI*2);eCtx.fill();}});
    }
    else if(E==='circles'){
        const C=data.circles,circles=generateOverlappingCircles(r,size,size,C.count,C.minRad,C.maxRad,C.overlap);
        const draw=(ox,oy)=>{circles.forEach(c=>{hCtx.save();hCtx.translate(ox,oy);
            if(C.style==='flat'){hCtx.fillStyle=gray(c.heightValue);hCtx.beginPath();hCtx.arc(c.cx,c.cy,c.r,0,Math.PI*2);hCtx.fill();hCtx.strokeStyle='#000000';hCtx.lineWidth=2;hCtx.stroke();}
            else if(C.style==='bevel'){const rs=c.r/c.bevelLayers;for(let s=0;s<c.bevelLayers;s++){const rc=c.r-s*rs;if(rc<=0)break;hCtx.fillStyle=gray(Math.max(0,c.heightValue-s*25));hCtx.beginPath();hCtx.arc(c.cx,c.cy,rc,0,Math.PI*2);hCtx.fill();}}
            else{hCtx.strokeStyle=gray(c.heightValue);hCtx.lineWidth=2;hCtx.beginPath();hCtx.arc(c.cx,c.cy,c.r,0,Math.PI*2);hCtx.stroke();}
            hCtx.restore();
            if(c.glowProbability){eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(c.cx+ox,c.cy+oy,5,0,Math.PI*2);eCtx.fill();}});};
        (isSeamless?NINE(size):[[0,0]]).forEach(([ox,oy])=>draw(ox,oy));
    }
    else if(E==='scatter'){
        const S=data.scatter,shapes=generateScatterShapes(r,size,size,S.density,S.size,S.rotation,S.square,S.circle,S.triangle,S.pentagon);
        const decalType=S.decalType||'none',decalRatio=S.decalRatio??30;
        const draw=(ox,oy)=>{shapes.forEach((s,sIdx)=>{hCtx.save();hCtx.translate(s.x+ox,s.y+oy);hCtx.rotate(s.rotation);const h2=s.size/2,isDcl=(decalType!=='none')&&((((sIdx*17+seedVal)%100)+100)%100<decalRatio);
            if(isDcl)drawDecal(hCtx,decalType,s.size,gray(Math.max(140,s.heightValue)));
            else{hCtx.fillStyle=gray(s.heightValue);hCtx.beginPath();
                if(s.type==='square')hCtx.rect(-h2,-h2,s.size,s.size);else if(s.type==='circle')hCtx.arc(0,0,h2,0,Math.PI*2);
                else if(s.type==='triangle'){hCtx.moveTo(0,-h2);hCtx.lineTo(h2,h2);hCtx.lineTo(-h2,h2);hCtx.closePath();}
                else{for(let pv=0;pv<5;pv++){const a=(pv*2*Math.PI)/5-Math.PI/2;if(pv===0)hCtx.moveTo(Math.cos(a)*h2,Math.sin(a)*h2);else hCtx.lineTo(Math.cos(a)*h2,Math.sin(a)*h2);}hCtx.closePath();}
                hCtx.fill();if(S.seam>0){hCtx.strokeStyle='#000000';hCtx.lineWidth=S.seam;hCtx.stroke();}}
            hCtx.restore();
            if(s.glowProbability){eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(s.x+ox,s.y+oy,4,0,Math.PI*2);eCtx.fill();}});};
        (isSeamless?NINE(size):[[0,0]]).forEach(([ox,oy])=>draw(ox,oy));
    }
    else if(E==='fractal'){
        const F=data.fractal,divs=Math.pow(2,F.scale-1),step=size/divs,cH=[];
        for(let gy=0;gy<divs;gy++){cH[gy]=[];for(let gx=0;gx<divs;gx++)cH[gy][gx]=Math.floor(r()*80)+160;}
        const base=(r()*4294967296)>>>0;
        const draw=(ox,oy)=>{const rr=getSeededRandom(base);for(let gy=0;gy<divs;gy++)for(let gx=0;gx<divs;gx++)drawNestedFractalShape(hCtx,eCtx,(gx+0.5)*step+ox,(gy+0.5)*step+oy,step*0.9,0,F.octaves,F.warp,F.lacunarity/100,F.contrast,F.shape,rr,cH[gy][gx]);};
        (isSeamless?NINE(size):[[0,0]]).forEach(([ox,oy])=>draw(ox,oy));
    }
    else if(E==='brownian'){
        const B=data.brownian,curves=generateBrownianPaths(r,size,size,B.count,B.steps,B.size);
        curves.forEach(cv=>{offsetsFor(boundsOf(cv.path,B.thickness+8),size).forEach(([ox,oy])=>{
            hCtx.save();hCtx.translate(ox,oy);hCtx.lineCap='round';hCtx.lineJoin='round';
            if(B.style==='beveled'){for(let l=0;l<6;l++){hCtx.strokeStyle=gray(Math.floor(cv.baseHeight+(255-cv.baseHeight)*(l/5)*0.5));hCtx.lineWidth=Math.max(0.5,B.thickness*(1-l/6));strokePath(hCtx,cv.path);}}
            else{hCtx.strokeStyle=gray(cv.baseHeight);hCtx.lineWidth=B.thickness;strokePath(hCtx,cv.path);
                if(B.style==='glowing'){eCtx.save();eCtx.translate(ox,oy);eCtx.strokeStyle=activeGlowColor;eCtx.lineWidth=B.thickness*0.3;eCtx.lineCap='round';eCtx.lineJoin='round';strokePath(eCtx,cv.path);eCtx.restore();}}
            hCtx.restore();
            if(cv.hasGlowTerminals&&cv.path.length>0){const lp=cv.path[cv.path.length-1];eCtx.fillStyle=activeGlowColor;eCtx.beginPath();eCtx.arc(lp.x+ox,lp.y+oy,B.thickness*0.5+2,0,Math.PI*2);eCtx.fill();}});});
    }
    else if(E==='hex')renderHex(hCtx,eCtx,size,data.hex,r);
    else if(E==='voronoi')renderVoronoi(hCtx,eCtx,size,data.voronoi,r);
    else if(E==='pipes')renderPipes(hCtx,eCtx,size,data.pipes,r);
    else if(E==='silicon')renderSilicon(hCtx,eCtx,size,data.silicon,r);
    else if(E==='weave')renderWeave(hCtx,eCtx,size,data.weave,r);
    else if(E==='branches')renderBranches(hCtx,eCtx,size,data.branches,r);
    hCtx.setTransform(1,0,0,1,0,0);eCtx.setTransform(1,0,0,1,0,0);
}

window.GreebEngines={renderLayer,getSeededRandom};
})();
