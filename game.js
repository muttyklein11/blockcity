'use strict';
const $=id=>document.getElementById(id);
const R=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0], clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const N=6,S=54,W=14,H=W/2,SIZE=N*S;

/* ---------- renderer ---------- */
const cv=$('gl'),lab=$('lab'),lx=lab.getContext('2d');
const gl=cv.getContext('webgl',{antialias:true});
function shader(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o}
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,`attribute vec3 p,n,c;uniform mat4 vp,m;uniform vec3 tint,eye;varying vec3 col,rel;
void main(){vec4 w=m*vec4(p,1.);vec3 nn=normalize(mat3(m)*n);float l=.55+.45*max(dot(nn,normalize(vec3(.4,1.,.25))),0.)+.08*nn.x;
col=c*tint*l;rel=w.xyz-eye;gl_Position=vp*w;}`));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 col,rel;void main(){float fog=clamp((length(rel)-70.)/80.,0.,1.);gl_FragColor=vec4(mix(col,vec3(.62,.74,.88),fog),1.);}`));
gl.linkProgram(prog);gl.useProgram(prog);
const loc={p:gl.getAttribLocation(prog,'p'),n:gl.getAttribLocation(prog,'n'),c:gl.getAttribLocation(prog,'c')};
for(const k in loc)gl.enableVertexAttribArray(loc[k]);
const U={};for(const k of ['vp','m','tint','eye'])U[k]=gl.getUniformLocation(prog,k);
gl.enable(gl.DEPTH_TEST);
const FACES=[[[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],[[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],[[-1,0,0],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
[[0,0,1],[[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]]],[[0,0,-1],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]],[[0,-1,0],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]]];
function addBox(a,x,y,z,sx,sy,sz,c){for(const [n,v] of FACES)for(const i of [0,1,2,0,2,3])a.push(x+v[i][0]*sx/2,y+v[i][1]*sy/2,z+v[i][2]*sz/2,n[0],n[1],n[2],c[0],c[1],c[2])}
function mesh(a){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return{b,n:a.length/9}}
function bind(m){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,36,12);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,36,24)}
const IDENT=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),M=new Float32Array(16);
let bound=null,cube;
function drawStatic(m){bind(m);bound=m;gl.uniformMatrix4fv(U.m,false,IDENT);gl.uniform3f(U.tint,1,1,1);gl.drawArrays(gl.TRIANGLES,0,m.n)}
/* box of size s at local offset o, inside a frame at (x,y,z) turned by yaw */
function box(x,y,z,yaw,ox,oy,oz,sx,sy,sz,col){
 if(bound!==cube){bind(cube);bound=cube}
 const c=Math.cos(yaw),s=Math.sin(yaw);
 M[0]=c*sx;M[1]=0;M[2]=-s*sx;M[3]=0;M[4]=0;M[5]=sy;M[6]=0;M[7]=0;M[8]=s*sz;M[9]=0;M[10]=c*sz;M[11]=0;
 M[12]=x+c*ox+s*oz;M[13]=y+oy;M[14]=z-s*ox+c*oz;M[15]=1;
 gl.uniformMatrix4fv(U.m,false,M);gl.uniform3f(U.tint,col[0],col[1],col[2]);gl.drawArrays(gl.TRIANGLES,0,36)}

/* ---------- world ---------- */
const grid=new Map(),CELL=18;
function addCol(x,z,w,d){const c={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2};
 for(let i=Math.floor(c.x0/CELL);i<=Math.floor(c.x1/CELL);i++)for(let j=Math.floor(c.z0/CELL);j<=Math.floor(c.z1/CELL);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c)}}
const near=(x,z)=>grid.get(Math.floor(x/CELL)+','+Math.floor(z/CELL))||[];
/* push circle out of walls; returns true if it touched */
function collide(o,r){let hit=false;
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){for(const c of near(o.x+dx*r,o.z+dz*r)){
  const px=clamp(o.x,c.x0,c.x1),pz=clamp(o.z,c.z0,c.z1),ex=o.x-px,ez=o.z-pz,d=Math.hypot(ex,ez);
  if(d<r){hit=true;if(d>1e-4){o.x=px+ex/d*r;o.z=pz+ez/d*r}else{const a=o.x-c.x0,b=c.x1-o.x,e=o.z-c.z0,f=c.z1-o.z,m=Math.min(a,b,e,f);
    if(m===a)o.x=c.x0-r;else if(m===b)o.x=c.x1+r;else if(m===e)o.z=c.z0-r;else o.z=c.z1+r}}}}
 const lo=-H+r,hi=SIZE+H-r;if(o.x<lo||o.x>hi||o.z<lo||o.z>hi){o.x=clamp(o.x,lo,hi);o.z=clamp(o.z,lo,hi);hit=true}
 return hit}
function wallDist(x,z,dx,dz,max){for(let t=.5;t<max;t+=.5){const px=x+dx*t,pz=z+dz*t;for(const c of near(px,pz))if(px>c.x0&&px<c.x1&&pz>c.z0&&pz<c.z1)return t}return max}
const los=(a,b)=>{const d=dist(a,b);return d<1||wallDist(a.x,a.z,(b.x-a.x)/d,(b.z-a.z)/d,d)>=d};

const buildings=[],blocks=[],clerks=[];
const TYPES={gun:['AMMO SHACK',[.75,.25,.2]],food:['BURGER BARN',[.95,.65,.15]],hosp:['HOSPITAL',[.92,.92,.95]],bank:['CITY BANK',[.75,.72,.6]],
 job:['JOB OFFICE',[.25,.65,.55]],cop:['POLICE',[.2,.3,.7]],home:['APARTMENTS',null],club:['CLUB NEON',[.55,.2,.65]]};
const WALLS=[[.72,.42,.32],[.6,.62,.66],[.8,.7,.52],[.45,.55,.7],[.68,.52,.62],[.5,.62,.48]];
let ground,lower;
function buildWorld(){
 const g=[],low=[],gray=[.22,.22,.25],walk=[.62,.62,.6],yellow=[.95,.8,.2],white=[.9,.9,.9];
 addBox(g,SIZE/2,-.6,SIZE/2,SIZE+200,1,SIZE+200,[.25,.45,.3]);
 addBox(g,SIZE/2,-.08,SIZE/2,SIZE+W,.1,SIZE+W,gray);
 for(let i=0;i<=N;i++)for(let t=0;t<SIZE;t+=6){const m=t%S;if(m<H+1||m>S-H-3)continue;
  addBox(g,i*S,0,t+1.5,.25,.02,3,yellow);addBox(g,t+1.5,0,i*S,3,.02,.25,yellow)}
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++)for(let k=-5;k<=5;k+=2){
  if(i<N)addBox(g,i*S+H+1.2,0,j*S+k,2,.02,.9,white);if(j<N)addBox(g,i*S+k,0,j*S+H+1.2,.9,.02,2,white)}
 const special={'2,2':['gun','food','job','bank'],'3,2':['hosp','cop','food','home'],'0,0':['home','food','gun','home'],'5,5':['bank','club','gun','home'],'1,4':['job','food','hosp','club'],'4,1':['gun','job','cop','food']};
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){
  const x0=i*S+H,z0=j*S+H,w=S-W,cx=x0+w/2,cz=z0+w/2;blocks.push({x0,z0,w});
  addBox(g,cx,.02,cz,w,.1,w,walk);
  const park=!special[i+','+j]&&(i*7+j*3)%9===4;
  if(park){addBox(g,cx,.09,cz,w-6,.04,w-6,[.3,.62,.3]);addBox(g,cx,.13,cz,w-6,.02,3,[.75,.68,.5]);
   for(let k=0;k<14;k++){const tx=x0+R(5,w-5),tz=z0+R(5,w-5);if(Math.abs(tz-cz)<3)continue;
    addBox(low,tx,1.2,tz,.6,2.4,.6,[.4,.26,.15]);addBox(low,tx,3.2,tz,2.8,2,2.8,[.18,R(.4,.55),.22]);addBox(low,tx,4.5,tz,1.6,1,1.6,[.22,.55,.25]);addCol(tx,tz,.7,.7)}
   continue}
  for(let q=0;q<4;q++){
   const bx=x0+(q%2?29.5:10.5),bz=z0+(q>1?29.5:10.5),type=(special[i+','+j]||[])[q]||'home';
   building(g,low,bx,bz,R(13,14.6),R(12,14),q>1?1:-1,type)}
  for(const [lxp,lzp] of [[1,1],[w-1,1],[1,w-1],[w-1,w-1]]){const px=x0+lxp,pz=z0+lzp;
   addBox(low,px,2.5,pz,.25,5,.25,[.2,.2,.22]);addBox(low,px,5.1,pz,.8,.35,.8,[1,.95,.6]);addCol(px,pz,.3,.3)}
 }
 ground=mesh(g);lower=mesh(low);
}
function building(g,low,x,z,w,d,face,type){
 const col=TYPES[type][1]||pick(WALLS),T=.5,HH=3.2,door=3.4,h=type==='home'?R(7,22):type==='bank'?11:7.5;
 const front=z+face*(d/2-T/2),back=z-face*(d/2-T/2),side=(w-door)/2;
 const wall=(px,pz,sx,sz,c)=>{addBox(low,px,HH/2,pz,sx,HH,sz,c);addCol(px,pz,sx,sz)};
 addBox(g,x,.1,z,w,.08,d,type==='hosp'?[.75,.85,.85]:type==='club'?[.18,.12,.25]:[.55,.42,.3]);
 wall(x,back,w,T,col);wall(x-w/2+T/2,z,T,d-T*2,col);wall(x+w/2-T/2,z,T,d-T*2,col);
 wall(x-door/2-side/2,front,side,T,col);wall(x+door/2+side/2,front,side,T,col);
 const furn=(ox,oz,sx,sy,sz,c)=>{const px=x+ox,pz=z+oz*face;addBox(low,px,sy/2+.1,pz,sx,sy,sz,c);addCol(px,pz,sx,sz)};
 const wood=[.45,.28,.16];
 if(type==='home'){furn(-w/2+1.8,-d/2+2.4,2,.7,3.2,[.35,.4,.8]);furn(w/2-1.3,-1,1,1,3.4,[.65,.25,.25]);furn(2,-d/2+1.2,2,1.6,.8,wood);
  addBox(low,x,.16,z,4,.04,3,[.7,.55,.35])}
 else{
  furn(0,-d/2+3.4,w*.55,1.15,1,wood);
  const cz=z+(-d/2+2)*face;clerks.push({x,z:cz,type,face,cx:x,cz:z+(-d/2+5)*face});
  if(type==='gun')for(let k=-2;k<=2;k++)addBox(low,x+k*1.6,2.2,back+face*.4,1.1,.2,.25,[.12,.12,.12]);
  if(type==='food'||type==='club'){furn(-w/2+2,1.5,1.3,.9,1.3,[.85,.2,.2]);furn(w/2-2,1.5,1.3,.9,1.3,[.85,.2,.2])}
  if(type==='hosp'){furn(-w/2+1.6,1,1.6,.8,3,white());furn(w/2-1.6,1,1.6,.8,3,white())}
  if(type==='bank')addBox(low,x,1.8,back+face*.4,2.4,2.4,.3,[.4,.42,.45]);
  if(type==='cop'){furn(-w/2+2,1,2,.9,1.2,wood);furn(w/2-2,1,2,.9,1.2,wood)}
 }
 const up=[],dark=[col[0]*.8,col[1]*.8,col[2]*.8];
 addBox(up,x,HH+(h-HH)/2,z,w,h-HH,d,col);addBox(up,x,h+.2,z,w+.4,.4,d+.4,dark);
 for(let y=5;y<h-1;y+=3){for(let k=-w/2+2;k<w/2-1;k+=3){const c=Math.random()<.3?[1,.92,.55]:[.25,.38,.55];addBox(up,x+k,y,z+d/2,1.4,1.6,.08,c);addBox(up,x+k,y,z-d/2,1.4,1.6,.08,c)}}
 addBox(up,x,HH+.35,z+face*(d/2+.5),door+2,.3,1.2,dark);
 buildings.push({x,z,w,d,face,type,name:TYPES[type][0],mesh:mesh(up),doorz:z+face*d/2});
}
function white(){return[.93,.93,.96]}
const inside=o=>buildings.find(b=>Math.abs(o.x-b.x)<b.w/2&&Math.abs(o.z-b.z)<b.d/2);

/* ---------- entities ---------- */
const GUNS=[{n:'FISTS',dmg:14,cd:.4,range:2.2,pel:1,spread:0},{n:'PISTOL',dmg:34,cd:.32,range:40,pel:1,spread:.02},
 {n:'SMG',dmg:17,cd:.09,range:35,pel:1,spread:.07},{n:'SHOTGUN',dmg:20,cd:.8,range:20,pel:6,spread:.13}];
const player={x:2*S+3,z:2*S+H+20,a:0,hp:100,armor:0,money:200,gun:1,ammo:[Infinity,48,0,0],car:null,cd:0,walk:0};
try{const s=JSON.parse(localStorage.getItem('bch'));if(s){player.money=s.money;player.ammo=[Infinity,...s.ammo];player.gun=s.gun}}catch(e){}
const save=()=>{try{localStorage.setItem('bch',JSON.stringify({money:player.money,ammo:player.ammo.slice(1),gun:player.gun}))}catch(e){}};
let peds=[],cars=[],shots=[],sparks=[],drops=[],wanted=0,heat=0,lastSeen=0,time=0,job=null,yaw=0,lookT=0,msgT=0,sayT=0;
const SKIN=[[.95,.76,.6],[.78,.55,.38],[.5,.33,.22],[.98,.84,.72]];
const NAMES=['Rosa','Marco','Dee','Vinny','Lena','Omar','Tasha','Kurt','Mei','Andre','Paulie','Nia','Sal','Ines'];
const CARCOL=[[.85,.15,.12],[.12,.35,.8],[.95,.75,.1],[.15,.15,.17],[.9,.9,.92],[.2,.6,.3],[.6,.2,.6],[.95,.45,.1]];
function makePed(x,z,kind){return{x,z,a:R(0,6.28),kind,hp:kind==='gang'?90:kind==='cop'?80:50,state:'walk',t:0,walk:R(0,9),cd:1,
 shirt:kind==='cop'?[.12,.18,.45]:kind==='gang'?[.75,.1,.1]:pick(CARCOL),skin:pick(SKIN),name:pick(NAMES),brave:Math.random()<.2,path:null,pi:0}}
function sidewalkPed(){const b=pick(blocks),i=1.6,c=[[b.x0+i,b.z0+i],[b.x0+b.w-i,b.z0+i],[b.x0+b.w-i,b.z0+b.w-i],[b.x0+i,b.z0+b.w-i]];
 if(Math.random()<.5)c.reverse();const k=Math.random()*4|0,t=Math.random(),A=c[k],B=c[(k+1)%4];
 const p=makePed(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,Math.random()<.07?'gang':'civ');p.path=c;p.pi=(k+1)%4;return p}
const rightOf=d=>[-d[1],d[0]];
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
function makeCar(x,z,a,kind){return{x,z,a,v:0,kind,hp:100,col:kind==='cop'?[.1,.1,.12]:kind==='taxi'?[.98,.8,.1]:pick(CARCOL),driver:null,wp:[],node:null,dir:null,stuck:0,dead:0,cops:2}}
function laneCar(kind,i,j,d){const r=rightOf(d),t=R(12,S-12),x=i*S+d[0]*t+r[0]*3.5,z=j*S+d[1]*t+r[1]*3.5;
 const c=makeCar(x,z,Math.atan2(d[0],d[1]),kind);c.driver='ai';c.dir=d;c.node=[i+d[0],j+d[1]];c.wp=[entry(c.node,d)];return c}
const entry=(n,d)=>{const r=rightOf(d);return[n[0]*S-d[0]*H+r[0]*3.5,n[1]*S-d[1]*H+r[1]*3.5]};
function spawnTraffic(){for(let k=0;k<60;k++){const d=pick(DIRS),i=Math.random()*(N+1)|0,j=Math.random()*(N+1)|0;
 if(i+d[0]<0||i+d[0]>N||j+d[1]<0||j+d[1]>N)continue;const c=laneCar(Math.random()<.15?'taxi':'civ',i,j,d);
 if(dist(c,player)<25||cars.some(o=>dist(o,c)<9))continue;return c}return null}
function populate(){
 for(let i=0;i<70;i++)peds.push(sidewalkPed());
 for(let i=0;i<20;i++){const c=spawnTraffic();if(c)cars.push(c)}
 for(let i=0;i<14;i++){const b=pick(blocks);cars.push(makeCar(b.x0+b.w*R(.2,.8),b.z0-2.2,Math.PI/2,'civ'))}
 cars.push(makeCar(player.x+4,player.z,0,'civ'));
 for(const k of clerks){const p=makePed(k.x,k.z,'clerk');p.a=k.face>0?0:Math.PI;p.type=k.type;p.home=k;if(k.type==='cop')p.shirt=[.12,.18,.45];if(k.type==='hosp')p.shirt=white();peds.push(p)}
}

/* ---------- sound ---------- */
let ac,eng,engG,noiseBuf;
function initAudio(){try{ac=new AudioContext();noiseBuf=ac.createBuffer(1,ac.sampleRate*.4,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 eng=ac.createOscillator();eng.type='sawtooth';engG=ac.createGain();engG.gain.value=0;const f=ac.createBiquadFilter();f.frequency.value=400;eng.connect(f).connect(engG).connect(ac.destination);eng.start()}catch(e){ac=null}}
function bang(vol,freq,len){if(!ac)return;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.frequency.value=freq;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+len);s.connect(f).connect(g).connect(ac.destination);s.start();s.stop(ac.currentTime+len)}

/* ---------- gameplay ---------- */
const msg=(t,d=2.5)=>{$('msg').textContent=t;msgT=d};
const say=(t,d=3.5)=>{$('say').textContent=t;$('say').style.display='block';sayT=d};
function crime(h){heat=Math.min(5,heat+h);const w=Math.min(5,Math.floor(heat));if(w>wanted){wanted=w;msg('WANTED '+'★'.repeat(w))}lastSeen=time}
function scare(x,z){for(const p of peds)if(p.kind==='civ'&&p.state!=='dead'&&Math.hypot(p.x-x,p.z-z)<28)p.state=p.brave&&dist(p,player)<10?'fight':'flee'}
function hurtPed(p,dmg,byPlayer){if(p.state==='dead')return;p.hp-=dmg;
 for(let i=0;i<5;i++)sparks.push({x:p.x,y:1.2,z:p.z,vx:R(-3,3),vy:R(0,4),vz:R(-3,3),t:.4,c:[.7,0,0]});
 if(p.kind==='gang'||p.kind==='cop')p.state='fight';else if(p.kind==='civ')p.state=p.brave?'fight':'flee';
 if(byPlayer)crime(p.kind==='cop'?.8:p.kind==='gang'?.15:.35);
 if(p.hp<=0){p.state='dead';p.t=12;drops.push({x:p.x,z:p.z,cash:Math.round(R(10,p.kind==='gang'?150:60)),t:25});
  if(byPlayer){if(p.kind==='cop')crime(1);else if(p.kind!=='gang')crime(.7);if(job&&job.targets&&job.targets.includes(p))job.killed++}}}
function hurtPlayer(d){if(player.hp<=0)return;const a=Math.min(player.armor,d*.7);player.armor-=a;player.hp-=d-a;
 if(player.hp<=0)respawn('hosp','WASTED. Hospital bill: $',.1)}
function respawn(type,text,cut){const fee=Math.round(player.money*cut);player.money-=fee;msg(text+fee,5);
 const k=clerks.find(c=>c.type===type);player.car=null;player.x=k.cx;player.z=k.cz;player.hp=100;player.armor=0;clearWanted();job=null;save()}
function clearWanted(){wanted=0;heat=0;peds=peds.filter(p=>p.kind!=='cop');cars=cars.filter(c=>c.kind!=='cop')}
function damageCar(c,d){if(c.dead)return;c.hp-=d;if(c.hp<=0){c.dead=10;c.v=0;c.col=[.08,.07,.06];c.driver=null;bang(.9,500,.4);
  for(let i=0;i<40;i++)sparks.push({x:c.x,y:1,z:c.z,vx:R(-9,9),vy:R(2,12),vz:R(-9,9),t:R(.4,1.1),c:[1,R(.2,.8),0]});
  for(const p of peds)if(dist(p,c)<6)hurtPed(p,90,false);
  if(player.car===c){player.car=null;hurtPlayer(60)}else if(!player.car&&dist(player,c)<6)hurtPlayer(40)}}
function shoot(){const g=GUNS[player.gun];if(player.cd>0||player.hp<=0)return;
 if(player.ammo[player.gun]<=0){msg('Out of ammo');player.cd=.5;return}
 player.cd=g.cd;const src=player.car||player;
 /* auto-aim at the best target near the facing direction */
 const face=player.car?yaw:player.a;let best=null,bs=1e9;
 for(const p of peds){if(p.state==='dead'||p.kind==='clerk')continue;const d=dist(src,p);if(d>g.range)continue;
  const off=Math.abs(angDiff(Math.atan2(p.x-src.x,p.z-src.z),face));if(off>.7||!los(src,p))continue;
  const hostile=p.state==='fight'||p.kind==='gang'||(job&&job.targets&&job.targets.includes(p));const s=d+off*30-(hostile?25:0);if(s<bs){bs=s;best=p}}
 const aim=best?Math.atan2(best.x-src.x,best.z-src.z):face;if(!player.car)player.a=aim;
 if(player.gun===0){if(best&&dist(src,best)<g.range){hurtPed(best,g.dmg,true);bang(.3,300,.08);scare(src.x,src.z)}return}
 player.ammo[player.gun]--;bang(player.gun===3?.6:.35,player.gun===3?900:2200,player.gun===3?.3:.14);
 for(let i=0;i<g.pel;i++)fireRay(src,aim+R(-g.spread,g.spread),g,src);
 scare(src.x,src.z);if(heat<1&&peds.some(p=>p.kind==='cop'&&p.state!=='dead'&&dist(p,src)<30))crime(1)}
function fireRay(src,a,g,own){const dx=Math.sin(a),dz=Math.cos(a);let t=wallDist(src.x,src.z,dx,dz,g.range),hit=null;
 const test=(o,r)=>{const rx=o.x-src.x,rz=o.z-src.z,al=rx*dx+rz*dz;if(al>0&&al<t&&Math.abs(rx*dz-rz*dx)<r){t=al;hit=o}};
 for(const p of peds)if(p.state!=='dead'&&p.kind!=='clerk')test(p,.7);
 for(const c of cars)if(c!==own&&!c.dead)test(c,1.4);
 shots.push({x:src.x+dx,z:src.z+dz,a,len:Math.max(0,t-1),t:.06});
 if(hit){if(hit.wp){damageCar(hit,g.dmg*.6);if(hit.driver==='ai'&&hit.kind!=='cop')crime(.2)}else hurtPed(hit,g.dmg,true)}}
function toggleCar(){if(player.hp<=0)return;
 if(player.car){const c=player.car;if(Math.abs(c.v)>9){msg('Slow down to get out');return}
  c.driver=null;c.v*=.3;player.car=null;player.x=c.x+Math.cos(c.a)*2.4;player.z=c.z-Math.sin(c.a)*2.4;collide(player,.5);return}
 let best=null,bd=4.2;for(const c of cars){const d=dist(player,c);if(!c.dead&&d<bd){bd=d;best=c}}
 if(!best){msg('No car nearby');return}
 if(best.driver==='ai'){const p=makePed(best.x-Math.cos(best.a)*2.4,best.z+Math.sin(best.a)*2.4,best.kind==='cop'?'cop':'civ');
  p.state=best.kind==='cop'?'fight':'flee';collide(p,.5);peds.push(p);crime(best.kind==='cop'?2:.6);scare(best.x,best.z)}
 best.driver='player';best.wp=[];player.car=best;yaw=best.a}
const TALK={civ:["Happy New Year! Nearly, anyway.","You lost, pal?","Traffic in this city is a joke.","Best burgers are at the Burger Barn.","I didn't see anything. Ever.","The Job Office pays cash, if you're hungry.","Watch the red shirts. They bite.","Cops lose interest if you stay out of sight."],
 flee:["Get away from me!","Somebody call the cops!","Please, I've got a cat!"],gang:["This is our block.","Keep walking."],cop:["Move along.","I've got my eye on you."]};
function use(){if(player.car){msg('Get out of the car first');return}
 let t=null,bd=6;for(const p of peds){if(p.state==='dead')continue;const d=dist(player,p);if(d<(p.kind==='clerk'?5:3)&&d<bd){bd=d;t=p}}
 if(!t){say('Nobody to talk to here.',1.5);return}
 if(t.kind!=='clerk'){say(t.name+': "'+pick(TALK[t.state==='flee'?'flee':t.kind])+'"');t.t=2.5;t.a=Math.atan2(player.x-t.x,player.z-t.z);return}
 const buy=(cost,fn,text)=>{if(player.money<cost){say('"Come back with $'+cost+'."');return}player.money-=cost;fn();say(text);save()};
 switch(t.type){
  case'gun':{const o=t.n=((t.n??-1)+1)%4,offer=[['SMG + 90 rounds',300,()=>{player.ammo[2]+=90;player.gun=2}],['Shotgun + 24 shells',400,()=>{player.ammo[3]+=24;player.gun=3}],['Pistol ammo x60',80,()=>{player.ammo[1]+=60}],['Body armor',200,()=>{player.armor=100}]];
   if(t.offer!=null&&time-t.ot<6){const f=offer[t.offer];buy(f[1],f[2],'Sold: '+f[0]);t.offer=null}else{t.offer=o;t.ot=time;say('"'+offer[o][0]+', $'+offer[o][1]+'." (USE again to buy, wait to see another)',6)}}break;
  case'food':buy(15,()=>player.hp=100,'"One Barn Burger." Health restored. -$15');break;
  case'hosp':buy(50,()=>player.hp=100,'"All patched up." -$50');break;
  case'club':buy(100,()=>{heat=0;wanted=0;clearWanted()},'"You were here all night, got it?" Heat cleared. -$100');break;
  case'home':break;
  case'cop':if(wanted){buy(wanted*250,clearWanted,'"Fine paid. Behave." Wanted level cleared.')}else say('"Nothing on your record. Yet."');break;
  case'bank':if(time<(t.robbed||0)){say('"The vault is empty! Please!"')}else if(player.gun===0){say('"Welcome to City Bank." (Hold a gun and USE to rob)')}else{t.robbed=time+150;const c=Math.round(R(600,1400));player.money+=c;heat=Math.max(heat,3);crime(0);wanted=3;say('"Take it! Take it!" +$'+c);msg('BANK ROBBERY! ★★★');scare(t.x,t.z);save()}break;
  case'job':if(job)say('"Finish the job you have first."');else startJob();break}}
let jobN=0;
function randomSpot(){let p;do{const b=pick(blocks);p={x:b.x0+b.w/2,z:b.z0-1.5}}while(dist(p,player)<90);return p}
function startJob(){const k=jobN++%3,p=randomSpot();
 if(k===0){job={type:'go',text:'DELIVERY: drive a car to the yellow marker',x:p.x,z:p.z,car:true,pay:350,left:90}}
 else if(k===1){const t=[];for(let i=0;i<4;i++){const e=makePed(p.x+R(-6,6),p.z+R(-1,1),'gang');e.job=true;t.push(e);peds.push(e)}job={type:'hit',text:'TURF WAR: take out the 4 red shirts',x:p.x,z:p.z,targets:t,killed:0,pay:600,left:180}}
 else job={type:'go',text:'HOT RIDE: get a taxi to the marker',x:p.x,z:p.z,car:'taxi',pay:500,left:150};
 say('"'+job.text+'. Pays $'+job.pay+'."',5)}
function updateJob(dt){if(!job)return;job.left-=dt;
 if(job.left<=0){msg('JOB FAILED: out of time');job=null;return}
 let done=false;
 if(job.type==='hit'){done=job.killed>=4||job.targets.every(p=>p.state==='dead')}
 else if(player.car&&dist(player.car,job)<5&&(job.car!=='taxi'||player.car.kind==='taxi'))done=true;
 if(done){player.money+=job.pay;msg('JOB COMPLETE +$'+job.pay,4);job=null;save()}}

/* ---------- AI + physics ---------- */
function updateDriver(c,dt){
 const chase=c.kind==='cop'&&wanted>0,tgt=player.car||player;let tx,tz,max=chase?21:11;
 const direct=chase&&dist(c,tgt)<35&&los(c,tgt);
 if(direct){tx=tgt.x;tz=tgt.z;if(dist(c,tgt)<9&&!player.car){max=0;if(c.cops>0&&Math.abs(c.v)<3){c.cops--;const p=makePed(c.x+Math.cos(c.a)*2.4*(c.cops?1:-1),c.z-Math.sin(c.a)*2.4*(c.cops?1:-1),'cop');p.state='fight';collide(p,.5);peds.push(p)}}}
 else{if(!c.wp.length)c.wp=[entry(c.node,c.dir)];
  [tx,tz]=c.wp[0];
  if(Math.hypot(tx-c.x,tz-c.z)<4){c.wp.shift();
   if(!c.wp.length){let opts=DIRS.filter(d=>!(d[0]===-c.dir[0]&&d[1]===-c.dir[1])&&c.node[0]+d[0]>=0&&c.node[0]+d[0]<=N&&c.node[1]+d[1]>=0&&c.node[1]+d[1]<=N);
    let d=pick(opts);if(chase){const s=o=>Math.hypot((c.node[0]+o[0])*S-tgt.x,(c.node[1]+o[1])*S-tgt.z);d=opts.sort((a,b)=>s(a)-s(b))[0]}
    const r=rightOf(d),n=c.node,exit=[n[0]*S+d[0]*H+r[0]*3.5,n[1]*S+d[1]*H+r[1]*3.5];c.dir=d;c.node=[n[0]+d[0],n[1]+d[1]];c.wp=[exit,entry(c.node,d)]}}}
 const da=angDiff(Math.atan2(tx-c.x,tz-c.z),c.a);c.a+=clamp(da,-3*dt,3*dt);
 if(Math.abs(da)>.5)max=Math.min(max,6);
 const fx=Math.sin(c.a),fz=Math.cos(c.a);
 const ahead=o=>{const rx=o.x-c.x,rz=o.z-c.z,al=rx*fx+rz*fz;return al>0&&al<7&&Math.abs(rx*fz-rz*fx)<1.9};
 if(!direct&&(cars.some(o=>o!==c&&ahead(o))||(!chase&&(peds.some(p=>p.state!=='dead'&&ahead(p))||(!player.car&&ahead(player))))))max=0;
 c.v+=clamp(max-c.v,-30*dt,9*dt);
 /* un-jam */
 c.stuck=Math.abs(c.v)<.5?c.stuck+dt:0;if(c.stuck>6){c.x+=fx*4;c.z+=fz*4;c.stuck=0}}
function updateCar(c,dt){
 if(c.dead){c.dead-=dt;return}
 if(c.driver==='ai')updateDriver(c,dt);
 else if(c.driver==='player'){const gas=input.y,brake=input.run;
  if(brake)c.v-=clamp(c.v,-34*dt,34*dt);else if(gas>.15)c.v+=(c.v<0?30:14)*gas*dt;else if(gas<-.15)c.v+=(c.v>0?30:9)*gas*dt;else c.v*=1-.7*dt;
  c.v=clamp(c.v,-9,28);c.a-=input.x*2.3*dt*clamp(c.v/9,-1,1)}
 else{c.v*=1-2*dt}
 c.x+=Math.sin(c.a)*c.v*dt;c.z+=Math.cos(c.a)*c.v*dt;
 let hit=false;
 for(const off of [1.4,0,-1.4]){const q={x:c.x+Math.sin(c.a)*off,z:c.z+Math.cos(c.a)*off},ox=q.x,oz=q.z;if(collide(q,1.15)){hit=true;c.x+=q.x-ox;c.z+=q.z-oz}}
 if(hit){if(Math.abs(c.v)>9){damageCar(c,(Math.abs(c.v)-9)*(c.driver==='player'?1.2:.3));bang(.3,400,.15)}c.v*=c.driver==='ai'?.8:.55}
 for(const o of cars){if(o===c)continue;const d=dist(c,o);if(d<2.8&&d>.01){const push=(2.8-d)/2,ex=(c.x-o.x)/d,ez=(c.z-o.z)/d;c.x+=ex*push;c.z+=ez*push;o.x-=ex*push;o.z-=ez*push;
   const imp=Math.abs(c.v);if(imp>8){damageCar(o,imp*.7);damageCar(c,imp*.4);bang(.4,600,.2);o.v=c.v*.5;c.v*=.4;if(c.driver==='player'&&o.kind==='cop')crime(.5)}}}
 if(Math.abs(c.v)>4){for(const p of peds)if(p.state!=='dead'&&p.kind!=='clerk'&&dist(c,p)<1.8){hurtPed(p,Math.abs(c.v)*6,c.driver==='player');scare(c.x,c.z)}
  if(!player.car&&dist(c,player)<1.8){hurtPlayer(Math.abs(c.v)*1.5);player.x+=Math.sin(c.a)*2;player.z+=Math.cos(c.a)*2;collide(player,.5)}}}
function updatePed(p,dt){
 if(p.state==='dead'){p.t-=dt;return}
 if(p.kind==='clerk'){return}
 if(p.t>0){p.t-=dt;return}
 const tgt=player.car||player,d=dist(p,tgt);let speed=0,aim=p.a;
 if(p.kind==='cop')p.state=wanted?'fight':'walk';
 if(p.kind==='gang'&&p.state==='walk'&&d<(p.job?22:9)&&los(p,tgt))p.state='fight';
 if(p.state==='fight'){aim=Math.atan2(tgt.x-p.x,tgt.z-p.z);const armed=p.kind!=='civ',see=los(p,tgt),range=armed?16:1.8;
  speed=d>range*.75||!see?(p.kind==='cop'?5:4):0;p.cd-=dt;
  if(see&&d<range&&p.cd<=0){if(armed){if(p.kind==='cop'&&wanted<2&&d<2.2&&!player.car){respawn('cop','BUSTED. Fine: $',.15);return}
      if(!(p.kind==='cop'&&wanted<2)){p.cd=R(.9,1.6);shots.push({x:p.x,z:p.z,a:aim+R(-.06,.06),len:d,t:.06});bang(.15,1800,.1);if(Math.random()<.55)player.car?damageCar(player.car,5):hurtPlayer(p.kind==='cop'?7:8)}}
    else{p.cd=1;if(!player.car)hurtPlayer(5)}}
  if(p.kind==='cop'&&wanted<2&&!player.car)speed=d>1.5?5.5:0;
  if(see&&p.kind==='cop'&&d<40)lastSeen=time;
  if(d>45)p.state='walk'}
 else if(p.state==='flee'){aim=Math.atan2(p.x-tgt.x,p.z-tgt.z);speed=5.5;if(d>40)p.state='walk'}
 else if(p.path){const [tx,tz]=p.path[p.pi];aim=Math.atan2(tx-p.x,tz-p.z);speed=1.8;if(Math.hypot(tx-p.x,tz-p.z)<1)p.pi=(p.pi+1)%4}
 p.a=aim;if(speed){const ox=p.x,oz=p.z;p.x+=Math.sin(aim)*speed*dt;p.z+=Math.cos(aim)*speed*dt;
  if(collide(p,.45)&&Math.hypot(p.x-ox,p.z-oz)<speed*dt*.4){p.x+=Math.cos(aim)*speed*dt;p.z-=Math.sin(aim)*speed*dt;collide(p,.45)}p.walk+=speed*dt*2}}
let spawnT=0;
function director(dt){
 for(const c of cars)if(c.dead<0){c.gone=true}
 cars=cars.filter(c=>!c.gone&&!(c.kind==='cop'&&!wanted&&c!==player.car&&dist(c,player)>50));
 peds=peds.filter(p=>!(p.state==='dead'&&p.t<=0)&&!(p.kind==='cop'&&!wanted&&dist(p,player)>40));
 if(wanted){for(const c of cars)if(c.kind==='cop'&&c.driver&&dist(c,player)<40&&los(c,player))lastSeen=time;
  if(time-lastSeen>14){wanted--;heat=wanted;lastSeen=time-7;if(!wanted){heat=0;msg('You lost the cops')}}}
 else heat=Math.max(0,heat-dt*.015);
 if((spawnT-=dt)>0)return;spawnT=1.2;
 if(peds.filter(p=>p.kind==='civ'||p.kind==='gang').length<70){const p=sidewalkPed();if(dist(p,player)>40)peds.push(p)}
 if(cars.filter(c=>c.driver==='ai'&&c.kind!=='cop').length<20){const c=spawnTraffic();if(c&&dist(c,player)>60)cars.push(c)}
 if(cars.length>55){const i=cars.findIndex(c=>!c.driver&&dist(c,player)>80);if(i>=0)cars.splice(i,1)}
 if(wanted){if(cars.filter(c=>c.kind==='cop'&&c.driver).length<Math.min(4,wanted))for(let k=0;k<25;k++){const c=spawnTraffic();if(c&&dist(c,player)>40&&dist(c,player)<100){c.kind='cop';c.col=[.1,.1,.12];cars.push(c);break}}
  if(peds.filter(p=>p.kind==='cop'&&p.state!=='dead').length<wanted){const p=sidewalkPed(),d=dist(p,player);if(d>25&&d<60){p.kind='cop';p.shirt=[.12,.18,.45];p.hp=80;p.path=null;p.state='fight';peds.push(p)}}}}

/* ---------- input ---------- */
const input={x:0,y:0,fire:false,run:false},keys={};
let stickId=null,lookId=null,sx=0,sy=0,lastX=0,started=false;
const stick=$('stick'),knob=$('knob');
function stickMove(e){let dx=e.clientX-sx,dy=e.clientY-sy,m=Math.hypot(dx,dy);if(m>50){dx*=50/m;dy*=50/m}knob.style.left=32+dx+'px';knob.style.top=32+dy+'px';input.x=dx/50;input.y=-dy/50}
cv.addEventListener('pointerdown',e=>{if(e.clientX<innerWidth*.45&&stickId===null){stickId=e.pointerId;sx=e.clientX;sy=e.clientY;stick.style.left=sx-60+'px';stick.style.bottom=innerHeight-sy-60+'px'}else{lookId=e.pointerId;lastX=e.clientX}try{cv.setPointerCapture(e.pointerId)}catch(x){}});
cv.addEventListener('pointermove',e=>{if(e.pointerId===stickId)stickMove(e);else if(e.pointerId===lookId){yaw-=(e.clientX-lastX)*.008;lastX=e.clientX;lookT=2.5}});
const up=e=>{if(e.pointerId===stickId){stickId=null;input.x=input.y=0;knob.style.left=knob.style.top='32px'}if(e.pointerId===lookId)lookId=null};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
const hold=(id,k)=>{const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();input[k]=true});for(const n of ['pointerup','pointercancel','pointerleave'])el.addEventListener(n,()=>input[k]=false)};
hold('fire','fire');hold('run','run');
const swap=()=>{for(let i=1;i<=4;i++){const g=(player.gun+i)%4;if(player.ammo[g]>0){player.gun=g;break}}};
for(const [id,fn] of [['car',toggleCar],['act',use],['swap',swap]])$(id).addEventListener('pointerdown',e=>{e.preventDefault();fn()});
$('go').addEventListener('click',()=>{$('start').style.display='none';started=true;initAudio();msg('Find the JOB OFFICE (green J on the map)',5)});
addEventListener('keydown',e=>{if(e.repeat)return;keys[e.code]=true;if(e.code==='KeyF')toggleCar();if(e.code==='KeyE')use();if(e.code==='KeyQ')swap()});
addEventListener('keyup',e=>keys[e.code]=false);
function readKeys(){const k=(a)=>keys[a]?1:0;const x=k('KeyD')-k('KeyA'),y=k('KeyW')-k('KeyS');
 if(stickId===null){input.x=x;input.y=y}if(keys.ArrowLeft){yaw+=.04;lookT=2}if(keys.ArrowRight){yaw-=.04;lookT=2}}

/* ---------- update / draw ---------- */
function update(dt){
 time+=dt;readKeys();player.cd-=dt;lookT-=dt;
 if(input.fire||keys.Space)shoot();
 const run=input.run||keys.ShiftLeft;const keepRun=input.run;input.run=run;
 for(const c of cars)updateCar(c,dt);
 if(player.car){player.x=player.car.x;player.z=player.car.z;player.a=player.car.a;
  if(lookT<=0)yaw+=angDiff(player.car.a+(player.car.v<-2?Math.PI:0),yaw)*Math.min(1,3*dt)}
 else{const m=Math.min(1,Math.hypot(input.x,input.y));
  if(m>.12){const fx=Math.sin(yaw),fz=Math.cos(yaw),dx=fx*input.y-fz*input.x,dz=fz*input.y+fx*input.x;player.a=Math.atan2(dx,dz);
   const sp=(run?8.5:5)*m;player.x+=Math.sin(player.a)*sp*dt;player.z+=Math.cos(player.a)*sp*dt;collide(player,.5);player.walk+=sp*dt*2}
  else player.walk=0}
 input.run=keepRun;
 for(const p of peds)updatePed(p,dt);
 director(dt);updateJob(dt);
 drops=drops.filter(d=>{d.t-=dt;if(dist(d,player)<1.8){player.money+=d.cash;msg('+$'+d.cash,1);save();return false}return d.t>0});
 shots=shots.filter(s=>(s.t-=dt)>0);
 sparks=sparks.filter(s=>{s.t-=dt;s.vy-=20*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;return s.t>0});
 for(const c of cars)if(!c.dead&&c.hp<40&&Math.random()<.2)sparks.push({x:c.x+Math.sin(c.a)*1.5,y:1.2,z:c.z+Math.cos(c.a)*1.5,vx:R(-.5,.5),vy:R(6,9),vz:R(-.5,.5),t:.6,c:[.3,.3,.3]});
 if((msgT-=dt)<=0)$('msg').textContent='';if((sayT-=dt)<=0)$('say').style.display='none';
 if(ac){const c=player.car;engG.gain.value=c?.05:0;eng.frequency.value=c?45+Math.abs(c.v)*6:45}
}
function drawPed(p,shirt,skin,gun){
 const dead=p.state==='dead';if(dead){box(p.x,0,p.z,p.a,0,.25,0,.8,.35,1.8,shirt);box(p.x,0,p.z,p.a,0,.25,1.15,.45,.35,.45,skin);box(p.x,0,p.z,p.a,.3,.12,0,1.4,.05,1.4,[.4,0,0]);return}
 const s=Math.sin(p.walk||0)*.35,y=.1;
 box(p.x,y,p.z,p.a,-.2,.45,s,.28,.9,.3,[.16,.18,.28]);box(p.x,y,p.z,p.a,.2,.45,-s,.28,.9,.3,[.16,.18,.28]);
 box(p.x,y,p.z,p.a,0,1.25,0,.8,.75,.42,shirt);box(p.x,y,p.z,p.a,-.52,1.25,-s*.7,.2,.7,.24,skin);box(p.x,y,p.z,p.a,.52,1.25,s*.7,.2,.7,.24,skin);
 box(p.x,y,p.z,p.a,0,1.93,0,.48,.5,.46,skin);box(p.x,y,p.z,p.a,0,2.2,-.04,.52,.14,.52,p.kind==='cop'?[.08,.1,.3]:[.2,.12,.08]);
 if(gun)box(p.x,y,p.z,p.a,-.52,1.15,.5,.13,.18,.7,[.08,.08,.08])}
function drawCar(c){const b=(ox,oy,oz,sx,sy,sz,col)=>box(c.x,0,c.z,c.a,ox,oy,oz,sx,sy,sz,col),blk=[.07,.07,.08];
 b(0,.75,0,2.2,.65,4.5,c.col);b(0,1.35,-.35,2,.6,2.3,[.35,.55,.7]);b(0,1.72,-.4,2.05,.16,1.9,c.col);
 for(const x of [-1.1,1.1])for(const z of [-1.45,1.45])b(x,.42,z,.35,.8,.8,blk);
 for(const x of [-.7,.7]){b(x,.85,2.27,.45,.22,.06,[1,1,.75]);b(x,.85,-2.27,.45,.22,.06,[.9,.05,.05])}
 if(c.kind==='cop'){const f=(time*6|0)%2;b(-.4,1.92,-.4,.6,.22,.35,f?[1,0,0]:[.3,0,0]);b(.4,1.92,-.4,.6,.22,.35,f?[0,0,.3]:[0,.2,1]);b(-1.11,.8,0,.03,.5,1.6,white());b(1.11,.8,0,.03,.5,1.6,white())}
 if(c.kind==='taxi')b(0,1.92,-.4,.8,.28,.35,[1,1,.6])}
const vp=new Float32Array(16);let eye=[0,0,0],camD=12,camH=9;
function camera(aspect,tx,tz,ind){
 const car=player.car,wd=ind?4.5:car?13+Math.abs(car.v)*.18:10,wh=ind?13:car?8:7.5;camD+=(wd-camD)*.1;camH+=(wh-camH)*.1;
 const fx=Math.sin(yaw),fz=Math.cos(yaw);let d=camD;
 if(!ind){const w=wallDist(tx,tz,-fx,-fz,camD);if(w<camD){d=Math.max(2.5,w-.5)}}
 eye=[tx-fx*d,camH+(camD-d)*.6,tz-fz*d];
 const t=[tx+fx*2,1,tz+fz*2];let z=[eye[0]-t[0],eye[1]-t[1],eye[2]-t[2]];const n=v=>{const l=Math.hypot(...v);return v.map(a=>a/l)};
 z=n(z);const x=n([z[2],0,-z[0]]),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 const dot=(a)=>a[0]*eye[0]+a[1]*eye[1]+a[2]*eye[2];
 const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x),-dot(y),-dot(z),1];
 const f=1/Math.tan(.55),P=[f/aspect,0,0,0,0,f,0,0,0,0,-1.004,-1,0,0,-1.002,0];
 for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=P[k*4+r]*V[c*4+k];vp[c*4+r]=s}}
function project(x,y,z){const m=vp,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=0)return null;return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w+1)/2*lab.width,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)/2*lab.height]}
function render(){
 const dpr=Math.min(devicePixelRatio||1,1.5),w=innerWidth*dpr|0,h=innerHeight*dpr|0;
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}if(lab.width!==innerWidth){lab.width=innerWidth}if(lab.height!==innerHeight)lab.height=innerHeight;
 const me=player.car||player,ind=inside(me);camera(w/h,me.x,me.z,ind);
 gl.viewport(0,0,w,h);gl.clearColor(.62,.74,.88,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniformMatrix4fv(U.vp,false,vp);gl.uniform3f(U.eye,eye[0],eye[1],eye[2]);bound=null;
 drawStatic(ground);drawStatic(lower);
 /* hide upper floors of the building you are in, and any between you and the camera */
 const blocksView=b=>{for(let t=0;t<=1;t+=.1){const px=me.x+(eye[0]-me.x)*t,pz=me.z+(eye[2]-me.z)*t;if(Math.abs(px-b.x)<b.w/2+1&&Math.abs(pz-b.z)<b.d/2+1)return true}return false};
 for(const b of buildings)if(b!==ind&&dist(b,me)<150&&!blocksView(b))drawStatic(b.mesh);
 const vis=o=>Math.abs(o.x-me.x)<90&&Math.abs(o.z-me.z)<90;
 for(const c of cars)if(vis(c))drawCar(c);
 for(const p of peds)if(vis(p))drawPed(p,p.shirt,p.skin,p.state==='fight'&&p.kind!=='civ');
 if(!player.car)drawPed(player,[.1,.75,.7],SKIN[1],player.gun>0);
 for(const d of drops)box(d.x,0,d.z,time*3,0,.5,0,.5,.3,.15,[.2,1,.3]);
 for(const s of shots)box(s.x,1.3,s.z,s.a,0,0,s.len/2,.05,.05,s.len,[1,.95,.5]);
 for(const s of sparks)box(s.x,s.y,s.z,0,0,0,0,.22,.22,.22,s.c);
 if(job){box(job.x,0,job.z,time*2,0,6+Math.sin(time*3)*.5,0,1.2,1.2,1.2,[1,.9,.1]);box(job.x,0,job.z,0,0,.2,0,4,.08,4,[1,.85,.1])}
 lx.clearRect(0,0,lab.width,lab.height);lx.textAlign='center';lx.font='bold 13px sans-serif';
 const text=(t,x,y,z,col)=>{const p=project(x,y,z);if(!p)return;lx.fillStyle='#000a';lx.fillText(t,p[0]+1,p[1]+1);lx.fillStyle=col;lx.fillText(t,p[0],p[1])};
 for(const b of buildings)if(b.type!=='home'&&b!==ind&&dist(b,me)<45)text(b.name,b.x,4.2,b.doorz,'#ffe27a');
 for(const p of peds)if(p.state!=='dead'&&dist(p,me)<(p.kind==='clerk'?9:6)&&los(me,p))text(p.kind==='clerk'?'USE':p.name,p.x,2.8,p.z,p.kind==='gang'?'#f66':'#fff');
 hud();minimap(me)}
const ICON={gun:['G','#f55'],food:['F','#fa3'],hosp:['+','#fff'],bank:['$','#7f7'],job:['J','#3fd'],cop:['P','#69f'],club:['C','#d7f']};
function hud(){$('money').textContent='$'+player.money;$('hp').textContent='♥ '+Math.ceil(Math.max(0,player.hp))+(player.armor>0?'  ⛨ '+Math.ceil(player.armor):'');
 $('gun').textContent=GUNS[player.gun].n+(player.gun?' '+player.ammo[player.gun]:'');$('stars').textContent=wanted?'★'.repeat(wanted):'';
 $('job').textContent=job?job.text+' ('+Math.ceil(job.left)+'s)':''}
const mc=$('map').getContext('2d');
function minimap(me){const k=1.7;mc.setTransform(1,0,0,1,0,0);mc.fillStyle='#455';mc.fillRect(0,0,240,240);
 mc.translate(120,120);mc.rotate(yaw+Math.PI);mc.scale(k,k);mc.translate(-me.x,-me.z);
 mc.fillStyle='#99a';for(const b of blocks)mc.fillRect(b.x0,b.z0,b.w,b.w);
 mc.fillStyle='#667';for(const b of buildings)mc.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
 const mark=(o,t,c,clampIt)=>{let dx=o.x-me.x,dz=o.z-me.z,d=Math.hypot(dx,dz);if(d>62){if(!clampIt)return;dx*=62/d;dz*=62/d}
  mc.save();mc.translate(me.x+dx,me.z+dz);mc.rotate(-yaw-Math.PI);mc.fillStyle='#000c';mc.beginPath();mc.arc(0,0,5,0,7);mc.fill();mc.fillStyle=c;mc.font='bold 8px sans-serif';mc.textAlign='center';mc.fillText(t,0,3);mc.restore()};
 for(const b of buildings)if(ICON[b.type])mark(b,ICON[b.type][0],ICON[b.type][1]);
 for(const p of peds)if(p.state!=='dead'&&(p.kind==='cop'&&wanted||p.job)){mc.fillStyle=p.job?'#f22':'#36f';mc.fillRect(p.x-2,p.z-2,4,4)}
 for(const c of cars)if(c.kind==='cop'&&!c.dead){mc.fillStyle='#36f';mc.fillRect(c.x-2,c.z-2,4,4)}
 if(job)mark(job,'!','#ff0',true);
 mc.setTransform(1,0,0,1,120,120);mc.rotate(-angDiff(player.a,yaw));mc.fillStyle='#fff';mc.beginPath();mc.moveTo(0,-10);mc.lineTo(7,8);mc.lineTo(-7,8);mc.fill()}

buildWorld();{const a=[];addBox(a,0,0,0,1,1,1,[1,1,1]);cube=mesh(a)}populate();
let last=performance.now();
document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():ac.resume()});
function frame(t){const dt=Math.min(.05,(t-last)/1000);last=t;if(started&&!document.hidden)update(dt);render();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
