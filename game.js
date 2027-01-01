'use strict';
const $=id=>document.getElementById(id);
const R=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0], clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const N=28,S=54,W=14,H=W/2,SIZE=N*S;

/* ---------- renderer ---------- */
const cv=$('gl'),lab=$('lab'),lx=lab.getContext('2d');
const gl=cv.getContext('webgl',{antialias:true});
function shader(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o}
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,`attribute vec3 p,n,c;uniform mat4 vp,m;uniform vec3 tint,eye;uniform float day;varying vec3 col,rel,worldPos,worldNormal;
void main(){vec4 w=m*vec4(p,1.);vec3 nn=normalize(mat3(m)*n);float sun=max(dot(nn,normalize(vec3(.4,1.,.25))),0.);float l=(.24+.76*day)*(.48+.52*sun)+.06*nn.x;
col=c*tint*l;rel=w.xyz-eye;worldPos=w.xyz;worldNormal=nn;gl_Position=vp*w;}`));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`precision mediump float;uniform float fs,day;varying vec3 col,rel,worldPos,worldNormal;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 n=abs(normalize(worldNormal));vec3 q=worldPos;
float broad=hash(floor(q*vec3(.23,.31,.23)))*.10-.05;
float grain=hash(floor(q*vec3(2.7,3.1,2.7)))*.045-.0225;
float streak=sin(q.x*1.7+sin(q.z*1.3))*sin(q.y*2.1)*.012;
float textureShade=1.0+broad+grain+streak;
vec3 textured=col*textureShade;
float fog=clamp((length(rel)-fs)/(fs+20.),0.,1.);
vec3 sky=mix(vec3(.018,.028,.065),vec3(.62,.74,.88),day);gl_FragColor=vec4(mix(textured,sky,fog),1.);}`));
gl.linkProgram(prog);gl.useProgram(prog);
const loc={p:gl.getAttribLocation(prog,'p'),n:gl.getAttribLocation(prog,'n'),c:gl.getAttribLocation(prog,'c')};
for(const k in loc)gl.enableVertexAttribArray(loc[k]);
const U={};for(const k of ['vp','m','tint','eye','fs','day'])U[k]=gl.getUniformLocation(prog,k);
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
let base,chunks=[];
const AIR={i0:10,i1:14,j0:1,j1:2},PAD={i:2,j:3};
const isAir=(i,j)=>i>=AIR.i0&&i<=AIR.i1&&j>=AIR.j0&&j<=AIR.j1;
function buildWorld(){
 const bg=[],parts=new Map(),part=(x,z)=>{const k=Math.floor(x/108)+','+Math.floor(z/108);if(!parts.has(k))parts.set(k,{x:(Math.floor(x/108)+.5)*108,z:(Math.floor(z/108)+.5)*108,v:[]});return parts.get(k).v};
 const gray=[.22,.22,.25],walk=[.62,.62,.6],yellow=[.95,.8,.2],white=[.9,.9,.9];
 addBox(bg,SIZE/2,-.6,SIZE/2,SIZE+200,1,SIZE+200,[.25,.45,.3]);
 addBox(bg,SIZE/2,-.08,SIZE/2,SIZE+W,.1,SIZE+W,gray);
 for(let i=0;i<=N;i++)for(let t=0;t<SIZE;t+=6){const m=t%S;if(m<H+1||m>S-H-3)continue;
  addBox(part(i*S,t),i*S,0,t+1.5,.25,.02,3,yellow);addBox(part(t,i*S),t+1.5,0,i*S,3,.02,.25,yellow)}
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++)for(let k=-5;k<=5;k+=2){
  if(i<N)addBox(part(i*S,j*S),i*S+H+1.2,0,j*S+k,2,.02,.9,white);if(j<N)addBox(part(i*S,j*S),i*S+k,0,j*S+H+1.2,.9,.02,2,white)}
 const special={'2,2':['gun','food','job','bank'],'3,2':['hosp','cop','food','home'],'0,0':['home','food','gun','home'],'5,5':['bank','club','gun','home'],'1,4':['job','food','hosp','club'],'4,1':['gun','job','cop','food'],
  '7,2':['hosp','food','gun','bank'],'2,7':['cop','job','club','food'],'7,7':['bank','gun','hosp','food'],'4,5':['food','home','job','home'],'8,0':['club','gun','home','food']};
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){
  const x0=i*S+H,z0=j*S+H,w=S-W,cx=x0+w/2,cz=z0+w/2;if(isAir(i,j))continue;
  const g=part(cx,cz),low=g;blocks.push({x0,z0,w});
  addBox(g,cx,.02,cz,w,.1,w,walk);
  const pad=i===PAD.i&&j===PAD.j;
  if(pad){addBox(g,cx,.09,cz,26,.04,26,[.3,.3,.33]);addBox(g,cx,.12,cz,2,.02,14,white);addBox(g,cx-5,.12,cz,2,.02,14,white);addBox(g,cx+5,.12,cz,2,.02,14,white);addBox(g,cx,.13,cz,10,.02,2,white);continue}
  if(!special[i+','+j]&&(i+2*j)%6===1)special[i+','+j]=[['gun','food','home','home'],['hosp','home','cop','food'],['club','bank','food','home'],['job','home','gun','home']][i%4];
  const park=!special[i+','+j]&&(i*7+j*3)%9===4;
  if(park){addBox(g,cx,.09,cz,w-6,.04,w-6,[.3,.62,.3]);addBox(g,cx,.13,cz,w-6,.02,3,[.75,.68,.5]);
   for(let k=0;k<14;k++){const tx=x0+R(5,w-5),tz=z0+R(5,w-5);if(Math.abs(tz-cz)<3)continue;
    addBox(low,tx,1.2,tz,.6,2.4,.6,[.4,.26,.15]);addBox(low,tx,2.8,tz,3.2,2.1,3.2,[.16,R(.34,.48),.18]);addBox(low,tx,4.2,tz,2.6,2,2.6,[.18,R(.4,.55),.22]);addBox(low,tx,5.5,tz,1.7,1.5,1.7,[.22,.55,.25]);addBox(low,tx,6.35,tz,.8,.9,.8,[.25,.58,.27]);addCol(tx,tz,.7,.7)}
   continue}
  for(let q=0;q<4;q++){
   const bx=x0+(q%2?29.5:10.5),bz=z0+(q>1?29.5:10.5),type=(special[i+','+j]||[])[q]||'home';
   building(g,low,bx,bz,R(13,14.6),R(12,14),q>1?1:-1,type)}
  for(const [lxp,lzp] of [[1,1],[w-1,1],[1,w-1],[w-1,w-1]]){const px=x0+lxp,pz=z0+lzp;
   addBox(low,px,2.5,pz,.25,5,.25,[.2,.2,.22]);addBox(low,px,5.1,pz,.8,.35,.8,[1,.95,.6]);addCol(px,pz,.3,.3)}
 }
 { /* airport: one long apron and runway */
  const x0=AIR.i0*S-H,x1=(AIR.i1+1)*S+H,z0=AIR.j0*S-H,z1=(AIR.j1+1)*S+H,cx=(x0+x1)/2,rz=(AIR.j1+.5)*S;
  addBox(bg,cx,.03,(z0+z1)/2,x1-x0,.04,z1-z0,[.4,.4,.42]);addBox(bg,cx,.06,rz,x1-x0-6,.04,22,[.17,.17,.19]);
  for(let x=x0+8;x<x1-12;x+=12)addBox(bg,x,.09,rz,6,.02,.7,white);}
 base=mesh(bg);chunks=[...parts.values()].map(c=>({x:c.x,z:c.z,mesh:mesh(c.v)}));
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
 buildings.push({x,z,w,d,h,face,type,name:TYPES[type][0],mesh:mesh(up),doorz:z+face*d/2});
}
function white(){return[.93,.93,.96]}
const inside=o=>buildings.find(b=>Math.abs(o.x-b.x)<b.w/2&&Math.abs(o.z-b.z)<b.d/2);

/* ---------- entities ---------- */
const GUNS=[{n:'FISTS',dmg:14,cd:.4,range:2.2,pel:1,spread:0},{n:'PISTOL',dmg:34,cd:.32,range:40,pel:1,spread:.02},
 {n:'SMG',dmg:17,cd:.09,range:35,pel:1,spread:.07},{n:'SHOTGUN',dmg:20,cd:.8,range:20,pel:6,spread:.13},
 {n:'RIFLE',dmg:30,cd:.14,range:55,pel:1,spread:.03},{n:'SNIPER',dmg:160,cd:1.3,range:100,pel:1,spread:0},{n:'ROCKET',dmg:220,cd:1.5,range:70,pel:1,spread:0}];
const SHOP=[['Pistol ammo x60',80,1,60],['SMG + 90 rounds',300,2,90],['Shotgun + 24 shells',400,3,24],['Rifle + 90 rounds',900,4,90],['Sniper + 10 rounds',1500,5,10],['Rocket launcher + 4',2500,6,4],['Body armor',200,0,0]];
const player={x:2*S+3,z:2*S+H+20,a:0,hp:100,armor:0,money:200,gun:1,ammo:[Infinity,48,0,0,0,0,0],car:null,cd:0,walk:0};
let story=0;
try{const s=JSON.parse(localStorage.getItem('bch'));if(s){player.money=s.money;player.ammo=GUNS.map((g,i)=>i?s.ammo[i-1]||0:Infinity);player.gun=s.gun;story=s.story||0}}catch(e){}
const save=()=>{try{localStorage.setItem('bch',JSON.stringify({money:player.money,ammo:player.ammo.slice(1),gun:player.gun,story}))}catch(e){}};
let rockets=[],shopEl,peds=[],cars=[],shots=[],sparks=[],drops=[],wanted=0,heat=0,lastSeen=0,time=0,job=null,yaw=0,lookT=0,msgT=0,sayT=0;
const SKIN=[[.95,.76,.6],[.78,.55,.38],[.5,.33,.22],[.98,.84,.72]];
const NAMES=['Rosa','Marco','Dee','Vinny','Lena','Omar','Tasha','Kurt','Mei','Andre','Paulie','Nia','Sal','Ines'];
const CARCOL=[[.85,.15,.12],[.12,.35,.8],[.95,.75,.1],[.15,.15,.17],[.9,.9,.92],[.2,.6,.3],[.6,.2,.6],[.95,.45,.1]];
function makePed(x,z,kind){return{x,z,a:R(0,6.28),kind,hp:kind==='gang'?90:kind==='cop'?80:50,state:'walk',t:0,walk:R(0,9),cd:1,
 shirt:kind==='cop'?[.12,.18,.45]:kind==='gang'?[.75,.1,.1]:pick(CARCOL),skin:pick(SKIN),name:pick(NAMES),brave:Math.random()<.2,path:null,pi:0}}
const nearBlocks=r=>{const a=blocks.filter(b=>Math.abs(b.x0+20-player.x)<r&&Math.abs(b.z0+20-player.z)<r);return a.length?a:blocks};
function sidewalkPed(){const b=pick(nearBlocks(140)),i=1.6,c=[[b.x0+i,b.z0+i],[b.x0+b.w-i,b.z0+i],[b.x0+b.w-i,b.z0+b.w-i],[b.x0+i,b.z0+b.w-i]];
 if(Math.random()<.5)c.reverse();const k=Math.random()*4|0,t=Math.random(),A=c[k],B=c[(k+1)%4];
 const p=makePed(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,Math.random()<.07?'gang':'civ');p.path=c;p.pi=(k+1)%4;return p}
const rightOf=d=>[-d[1],d[0]];
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
function makeCar(x,z,a,kind){return{x,z,a,v:0,kind,hp:kind==='bike'?70:100,col:kind==='cop'?[.1,.1,.12]:kind==='taxi'?[.98,.8,.1]:pick(CARCOL),driver:null,wp:[],node:null,dir:null,stuck:0,dead:0,cops:2}}
function laneCar(kind,i,j,d){const r=rightOf(d),t=R(12,S-12),x=i*S+d[0]*t+r[0]*3.5,z=j*S+d[1]*t+r[1]*3.5;
 const c=makeCar(x,z,Math.atan2(d[0],d[1]),kind);c.driver='ai';c.dir=d;c.node=[i+d[0],j+d[1]];c.wp=[entry(c.node,d)];return c}
const entry=(n,d)=>{const r=rightOf(d);return[n[0]*S-d[0]*H+r[0]*3.5,n[1]*S-d[1]*H+r[1]*3.5]};
function spawnTraffic(){for(let k=0;k<80;k++){const d=pick(DIRS),i=clamp(Math.round(player.x/S+R(-3,3)),0,N),j=clamp(Math.round(player.z/S+R(-3,3)),0,N);
 if(i+d[0]<0||i+d[0]>N||j+d[1]<0||j+d[1]>N)continue;const q=Math.random(),c=laneCar(q<.12?'taxi':q<.3?'bike':'civ',i,j,d);
 if(dist(c,player)<25||cars.some(o=>dist(o,c)<9))continue;return c}return null}
function populate(){
 for(let i=0;i<120;i++)peds.push(sidewalkPed());
 for(let i=0;i<36;i++){const c=spawnTraffic();if(c)cars.push(c)}
 for(let i=0;i<60;i++){const b=pick(i<16?nearBlocks(140):blocks);cars.push(makeCar(b.x0+b.w*R(.2,.8),b.z0-2.2,Math.PI/2,'civ'))}
 cars.push(makeCar(player.x+4,player.z,0,'civ'));cars.push(makeCar(player.x,player.z+7,0,'bike'));
 for(let i=0;i<30;i++){const b=pick(i<8?nearBlocks(140):blocks);cars.push(makeCar(b.x0+b.w*R(.2,.8),b.z0+b.w+2.2,Math.PI/2,'bike'))}
 cars.push(makeCar(PAD.i*S+H+20,PAD.j*S+H+20,0,'heli'));
 {const rz=(AIR.j1+.5)*S;for(let k=0;k<3;k++)cars.push(makeCar(AIR.i0*S+14+k*16,rz,Math.PI/2,'plane'));for(let k=0;k<3;k++)cars.push(makeCar(AIR.i0*S+30+k*30,AIR.j0*S+20,0,k?'heli':'plane'))}
 {const p=makePed(sal.x,sal.z,'clerk');p.type='story';p.name='Sal';p.a=-Math.PI/2;p.shirt=[.95,.95,.95];peds.push(p)}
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
function hurtPed(p,dmg,byPlayer){if(p.state==='dead'||p.kind==='clerk')return;p.hp-=dmg;
 for(let i=0;i<5;i++)sparks.push({x:p.x,y:1.2,z:p.z,vx:R(-3,3),vy:R(0,4),vz:R(-3,3),t:.4,c:[.7,0,0]});
 if(p.kind==='gang'||p.kind==='cop')p.state='fight';else if(p.kind==='civ')p.state=p.brave?'fight':'flee';
 if(byPlayer)crime(p.kind==='cop'?.8:p.kind==='gang'?.15:.35);
 if(p.hp<=0){p.state='dead';p.t=12;drops.push({x:p.x,z:p.z,cash:Math.round(R(10,p.kind==='gang'?150:60)),t:25});
  if(byPlayer){if(p.kind==='cop')crime(1);else if(p.kind!=='gang')crime(.7);if(job&&job.targets&&job.targets.includes(p))job.killed++}}}
function hurtPlayer(d){if(player.hp<=0)return;const a=Math.min(player.armor,d*.7);player.armor-=a;player.hp-=d-a;
 if(player.hp<=0)respawn('hosp','WASTED. Hospital bill: $',.1)}
function respawn(type,text,cut){const fee=Math.round(player.money*cut);player.money-=fee;msg(text+fee,5);
 const k=clerks.filter(c=>c.type===type).sort((a,b)=>dist(a,player)-dist(b,player))[0];if(player.car&&flies(player.car))player.car.driver=null;player.car=null;player.x=k.cx;player.z=k.cz;player.hp=100;player.armor=0;closeShop();if(job&&job.story)dropStoryPeds();clearWanted();job=null;save()}
function clearWanted(){wanted=0;heat=0;peds=peds.filter(p=>p.kind!=='cop');cars=cars.filter(c=>c.kind!=='cop')}
function damageCar(c,d){if(c.dead)return;c.hp-=d;if(c.hp<=0){c.dead=10;c.v=0;c.col=[.08,.07,.06];c.driver=null;bang(.9,500,.4);
  for(let i=0;i<40;i++)sparks.push({x:c.x,y:1,z:c.z,vx:R(-9,9),vy:R(2,12),vz:R(-9,9),t:R(.4,1.1),c:[1,R(.2,.8),0]});
  for(const p of peds)if(dist(p,c)<6)hurtPed(p,90,false);
  if(player.car===c){player.car=null;hurtPlayer(60)}else if(!player.car&&dist(player,c)<6)hurtPlayer(40)}}
function shoot(){const g=GUNS[player.gun];if(player.cd>0||player.hp<=0)return;
 if(flies(player.car)){const c=player.car,y=c.y||0;player.cd=.8;bang(.5,900,.3);
  rockets.push({x:c.x+Math.sin(c.a)*4,y:y+.8,z:c.z+Math.cos(c.a)*4,a:c.a,vy:-(y+.8)/1.1,left:80,own:c});return}
 if(player.ammo[player.gun]<=0){msg('Out of ammo');player.cd=.5;return}
 player.cd=g.cd;const src=player.car||player;
 /* auto-aim at the best target near the facing direction */
 const face=player.car?yaw:player.a;let best=null,bs=1e9;
 for(const p of peds){if(p.state==='dead'||p.kind==='clerk')continue;const d=dist(src,p);if(d>g.range)continue;
  const off=Math.abs(angDiff(Math.atan2(p.x-src.x,p.z-src.z),face));if(off>.7||!los(src,p))continue;
  const hostile=p.state==='fight'||p.kind==='gang'||(job&&job.targets&&job.targets.includes(p));const s=d+off*30-(hostile?25:0);if(s<bs){bs=s;best=p}}
 const aim=best?Math.atan2(best.x-src.x,best.z-src.z):face;if(!player.car)player.a=aim;
 if(player.gun===0){if(best&&dist(src,best)<g.range){hurtPed(best,g.dmg,true);bang(.3,300,.08);scare(src.x,src.z)}return}
 player.ammo[player.gun]--;const heavy=player.gun===3||player.gun>=5;bang(heavy?.6:.35,heavy?900:2200,heavy?.3:.14);
 if(player.gun===6){rockets.push({x:src.x+Math.sin(aim)*2,z:src.z+Math.cos(aim)*2,a:aim,left:g.range,own:src});scare(src.x,src.z);return}
 for(let i=0;i<g.pel;i++)fireRay(src,aim+R(-g.spread,g.spread),g,src);
 scare(src.x,src.z);if(heat<1&&peds.some(p=>p.kind==='cop'&&p.state!=='dead'&&dist(p,src)<30))crime(1)}
function fireRay(src,a,g,own){const dx=Math.sin(a),dz=Math.cos(a);let t=wallDist(src.x,src.z,dx,dz,g.range),hit=null;
 const test=(o,r)=>{const rx=o.x-src.x,rz=o.z-src.z,al=rx*dx+rz*dz;if(al>0&&al<t&&Math.abs(rx*dz-rz*dx)<r){t=al;hit=o}};
 for(const p of peds)if(p.state!=='dead'&&p.kind!=='clerk')test(p,.7);
 for(const c of cars)if(c!==own&&!c.dead&&!((c.y||0)>3))test(c,flies(c)?2.2:1.4);
 shots.push({x:src.x+dx,z:src.z+dz,a,len:Math.max(0,t-1),t:.06});
 if(hit){if(hit.wp){damageCar(hit,g.dmg*.6);if(hit.driver==='ai'&&hit.kind!=='cop')crime(.2)}else hurtPed(hit,g.dmg,true)}}
function explode(x,z){bang(.9,450,.5);
 for(let i=0;i<45;i++)sparks.push({x,y:1,z,vx:R(-10,10),vy:R(2,13),vz:R(-10,10),t:R(.4,1.1),c:[1,R(.2,.8),0]});
 const p={x,z};for(const q of peds)if(q.state!=='dead'&&dist(q,p)<7)hurtPed(q,220,true);
 for(const c of cars)if(dist(c,p)<6)damageCar(c,130);if(dist(player,p)<5&&!player.car)hurtPlayer(55);crime(.5);scare(x,z)}
function updateRockets(dt){rockets=rockets.filter(r=>{for(let i=0;i<4;i++){const st=45*dt/4,nx=r.x+Math.sin(r.a)*st,nz=r.z+Math.cos(r.a)*st;r.left-=st;
  const o={x:nx,z:nz},air=r.vy!==undefined;if(air)r.y+=r.vy*dt/4;const low=!air||r.y<2.5;
  if(r.left<=0||(air?r.y<=.2||r.y<roofAt(nx,nz):wallDist(r.x,r.z,Math.sin(r.a),Math.cos(r.a),st+.6)<st+.6)||(low&&(peds.some(p=>p.state!=='dead'&&p.kind!=='clerk'&&dist(p,o)<1)||cars.some(c=>c!==r.own&&!c.dead&&dist(c,o)<2&&!((c.y||0)>3))))){explode(r.x,r.z);return false}
  r.x=nx;r.z=nz}return true})}
const flies=c=>c&&(c.kind==='heli'||c.kind==='plane');
const altitude=()=>player.car?player.car.y||0:0;
const roofAt=(x,z)=>{const b=inside({x,z});return b?b.h+.4:0};
function updateAir(c,dt){
 c.y=c.y||0;const mine=c.driver==='player',plane=c.kind==='plane',floor=roofAt(c.x,c.z),airborne=c.y>floor+.3;
 const gas=mine?input.y:0,turn=mine?input.x:0,climb=mine?(input.up?1:0)-(input.down?1:0):0;
 if(plane){
  if(mine&&input.run)c.v-=16*dt;else if(Math.abs(gas)>.15)c.v+=(gas>0?13:16)*gas*dt;else if(!airborne)c.v*=1-.5*dt;
  c.v=clamp(c.v,0,60);c.a-=turn*(airborne?1.1:1.4)*dt*clamp(c.v/10,0,1);
  if(c.v>24&&mine)c.y+=climb*14*dt;else if(airborne)c.y-=(c.v<22?(22-c.v)*.6+1:climb<0?12:0)*dt}
 else{
  const want=mine?gas*30:0;c.v+=clamp(want-c.v,-18*dt,14*dt);if(mine&&input.run)c.v*=1-2*dt;
  c.a-=turn*1.9*dt;c.y+=(mine?climb*13:-6)*dt}
 c.y=clamp(c.y,0,90);
 const ox=c.x,oz=c.z;c.x+=Math.sin(c.a)*c.v*dt;c.z+=Math.cos(c.a)*c.v*dt;
 const roof=roofAt(c.x,c.z);
 if(roof&&c.y<roof-.8){if(Math.abs(c.v)>14){damageCar(c,999);return}c.x=ox;c.z=oz;c.v*=-.3}
 c.y=Math.max(c.y,roofAt(c.x,c.z));
 if(c.y<4){const q={x:c.x,z:c.z};if(collide(q,2)){if(Math.abs(c.v)>20){damageCar(c,999);return}c.x=q.x;c.z=q.z;c.v*=.5}}
 c.x=clamp(c.x,-H,SIZE+H);c.z=clamp(c.z,-H,SIZE+H);
 if(mine&&(c.x<=-H||c.x>=SIZE+H||c.z<=-H||c.z>=SIZE+H))c.a+=2*dt;
 c.spin=(c.spin||0)+dt*(mine||c.y>.5?22:0)}
function drawAir(c){const y=c.y||0,b=(ox,oy,oz,sx,sy,sz,col)=>box(c.x,y,c.z,c.a,ox,oy,oz,sx,sy,sz,col),dark=[.1,.1,.12];
 if(y>1)box(c.x,roofAt(c.x,c.z)+.14,c.z,c.a,0,0,0,c.kind==='plane'?9:3,.02,c.kind==='plane'?3:5,[.08,.08,.09]);
 if(c.kind==='plane'){const col=c.dead?c.col:[.93,.93,.95];
  b(0,1.4,0,1.5,1.4,7,col);b(0,1.4,3.9,1,1,1,c.col);b(0,2.2,1,1.3,.6,1.8,[.3,.5,.75]);b(0,1.5,.4,12,.2,1.9,c.col);b(0,1.6,-3.2,4.4,.16,1,c.col);b(0,2.7,-3.2,.18,2,1.1,c.col);
  b(0,1.4,4.5,Math.abs(Math.cos(c.spin||0))*3+.2,.18,.1,dark);b(0,1.4,4.5,.18,Math.abs(Math.sin(c.spin||0))*3+.2,.1,dark);
  for(const x of [-1.2,1.2]){b(x,.65,.8,.16,.9,.16,dark);b(x,.3,.8,.3,.6,.6,dark)}}
 else{b(0,1.5,.3,2.2,1.8,3,c.col);b(0,1.7,1.75,1.9,1.1,.3,[.35,.6,.8]);b(0,1.8,-2.8,.45,.45,3.4,c.col);b(0,2.4,-4.4,.15,1.4,.6,c.col);
  b(0,2.65,.2,.3,.6,.3,dark);const r=c.spin||0;for(const k of [0,1])box(c.x,y,c.z,c.a+r+k*1.5708,0,3,0,9,.08,.35,dark);
  for(const x of [-1,1]){b(x,.15,.3,.18,.18,3.4,dark);b(x,.5,.3,.12,.6,.12,dark)}}}
function toggleCar(){if(player.hp<=0)return;
 if(player.car){const c=player.car;if(flies(c)&&(c.y||0)>.8){msg(inside(c)?'Land on a street or park to get out':'Land before getting out');return}
  if(Math.abs(c.v)>9){msg('Slow down to get out');return}
  c.driver=null;c.v*=.3;player.car=null;const side=flies(c)?3.4:2.4;player.x=c.x+Math.cos(c.a)*side;player.z=c.z-Math.sin(c.a)*side;collide(player,.5);return}
 let best=null,bd=4.2;for(const c of cars){const d=dist(player,c)-(flies(c)?2:0);if((c.y||0)>1)continue;if(!c.dead&&d<bd){bd=d;best=c}}
 if(!best){msg('No car nearby');return}
 if(best.driver==='ai'){const p=makePed(best.x-Math.cos(best.a)*2.4,best.z+Math.sin(best.a)*2.4,best.kind==='cop'?'cop':'civ');
  p.state=best.kind==='cop'?'fight':'flee';collide(p,.5);peds.push(p);crime(best.kind==='cop'?2:.6);scare(best.x,best.z)}
 best.driver='player';best.wp=[];player.car=best;yaw=best.a;if(flies(best))msg(best.kind==='plane'?'Push up to speed past 25, then hold UP':'Hold UP to lift off. FIRE launches missiles',5)}
const TALK={civ:["Happy New Year! Nearly, anyway.","You lost, pal?","Traffic in this city is a joke.","Best burgers are at the Burger Barn.","I didn't see anything. Ever.","The Job Office pays cash, if you're hungry.","Watch the red shirts. They bite.","Cops lose interest if you stay out of sight."],
 flee:["Get away from me!","Somebody call the cops!","Please, I've got a cat!"],gang:["This is our block.","Keep walking."],cop:["Move along.","I've got my eye on you."]};
function closeShop(){if(shopEl){shopEl.remove();shopEl=null}}
function openShop(){closeShop();shopEl=document.createElement('div');
 shopEl.style.cssText='position:fixed;left:20%;right:20%;top:8px;bottom:8px;background:#111e;border:2px solid #fc3;border-radius:12px;padding:8px;z-index:8;overflow-y:auto;touch-action:pan-y;text-align:center';
 const row=(text,fn)=>{const d=document.createElement('div');d.textContent=text;d.style.cssText='background:#fff2;border-radius:8px;padding:9px;margin:4px;touch-action:pan-y';d.onclick=fn;shopEl.appendChild(d)};
 row('✕ CLOSE  (you have $'+player.money+')',closeShop);
 for(const [name,cost,gun,n] of SHOP)row(name+'  —  $'+cost,()=>{if(player.money<cost){say('"Come back with $'+cost+'."');return}
  player.money-=cost;if(gun){player.ammo[gun]+=n;player.gun=gun}else player.armor=100;say('Sold: '+name);save();openShop()});
 document.body.appendChild(shopEl)}
function use(){if(player.car){msg('Get out of the car first');return}
 let t=null,bd=6;for(const p of peds){if(p.state==='dead')continue;const d=dist(player,p);if(d<(p.kind==='clerk'?5:3)&&d<bd){bd=d;t=p}}
 if(!t){say('Nobody to talk to here.',1.5);return}
 if(t.kind!=='clerk'){say(t.name+': "'+pick(TALK[t.state==='flee'?'flee':t.kind])+'"');t.t=2.5;t.a=Math.atan2(player.x-t.x,player.z-t.z);return}
 const buy=(cost,fn,text)=>{if(player.money<cost){say('"Come back with $'+cost+'."');return}player.money-=cost;fn();say(text);save()};
 switch(t.type){
  case'gun':openShop();break;
  case'story':startStory();break;
  case'food':buy(15,()=>player.hp=100,'"One Barn Burger." Health restored. -$15');break;
  case'hosp':buy(50,()=>player.hp=100,'"All patched up." -$50');break;
  case'club':buy(100,()=>{heat=0;wanted=0;clearWanted()},'"You were here all night, got it?" Heat cleared. -$100');break;
  case'home':break;
  case'cop':if(wanted){buy(wanted*250,clearWanted,'"Fine paid. Behave." Wanted level cleared.')}else say('"Nothing on your record. Yet."');break;
  case'bank':if(time<(t.robbed||0)){say('"The vault is empty! Please!"')}else if(player.gun===0){say('"Welcome to City Bank." (Hold a gun and USE to rob)')}else{t.robbed=time+150;const c=Math.round(R(600,1400));player.money+=c;heat=Math.max(heat,3);crime(0);wanted=3;say('"Take it! Take it!" +$'+c);if(job&&job.type==='heist')job.robbed=true;msg('BANK ROBBERY! ★★★');scare(t.x,t.z);save()}break;
  case'job':if(job)say('"Finish the job you have first."');else startJob();break}}
const sal={x:2*S+9.3,z:2*S+25};
function target(x,z,hp,name){const e=makePed(x,z,'gang');e.job=true;if(hp){e.hp=hp;e.name=name;e.shirt=[.95,.75,.1]}peds.push(e);return e}
const arm=(gun,n)=>{player.ammo[gun]=Math.max(player.ammo[gun],n);player.gun=gun};
const blockSpot=(i,j)=>({x:i*S+H+20,z:j*S+H-1.5});
const crew=(spot,n)=>Array.from({length:n},(_,i)=>target(spot.x+(i-(n-1)/2)*2.2,spot.z+R(-1,1)));
const STORY=[
 {title:'FRESH OFF THE BUS',line:'New in town? Go grab a burger. The Barn is right across this block. On foot.',pay:150,make(){const b=buildings.find(b=>b.type==='food');return{type:'go',car:false,x:b.x,z:b.doorz+b.face*1.5,text:'Walk to the Burger Barn'}}},
 {title:'TWO WHEELS',line:'I need a courier with wheels. Two of them. Bring me a motorbike.',pay:300,make(){return{type:'go',car:'bike',x:sal.x-5,z:sal.z,text:'Take any motorbike and ride it to Sal'}}},
 {title:'SEND A MESSAGE',line:'Red shirts are squatting on my corner. Move them. Take this SMG.',pay:700,make(){arm(2,150);const p=blockSpot(4,3);return{type:'hit',x:p.x,z:p.z,targets:crew(p,5),text:'Clear out the red shirts'}}},
 {title:'HOT MONEY',line:'Time for real cash. Rob a City Bank, then shake the cops.',pay:1200,make(){if(player.ammo[1]<30)arm(1,30);else player.gun=1;const b=buildings.find(b=>b.type==='bank');return{type:'heist',x:b.x,z:b.doorz+b.face*1.5,text:'Rob a bank (USE at the counter), then lose the cops'}}},
 {title:'LONG SHOT',line:'Their lieutenant, Dutch, wears gold. Here is a sniper rifle. Keep your distance.',pay:2000,make(){arm(5,12);const p=blockSpot(6,6),t=target(p.x,p.z,150,'Dutch');crew({x:p.x,z:p.z+1},4);return{type:'hit',x:p.x,z:p.z,targets:[t],text:'Take out Dutch (gold shirt)'}}},
 {title:'KING OF BLOCK CITY',line:'Big Rex is all that is left. Bring the rockets. End it.',pay:10000,make(){arm(6,8);if(player.ammo[4]<120)player.ammo[4]=120;player.armor=100;const p=blockSpot(8,8),t=target(p.x,p.z,600,'Big Rex');return{type:'hit',x:p.x,z:p.z,targets:[t,...crew({x:p.x,z:p.z+1},6)],text:'Defeat Big Rex and his crew'}}}];
function dropStoryPeds(){peds=peds.filter(p=>!p.job)}
function startStory(){if(job&&!job.story){say('Sal: "Finish your side job first."');return}
 const m=STORY[story];if(!m){say('Sal: "You run this city now, boss."');return}
 dropStoryPeds();job=m.make();Object.assign(job,{story:true,pay:m.pay,left:Infinity,killed:0});job.text=m.title+': '+job.text;msg(m.title,4);say('Sal: "'+m.line+'"',7);save()}
let jobN=0;
function randomSpot(){let p;do{const b=pick(nearBlocks(300));p={x:b.x0+b.w/2,z:b.z0-1.5}}while(dist(p,player)<90);return p}
function startJob(){const k=jobN++%3,p=randomSpot();
 if(k===0){job={type:'go',text:'DELIVERY: drive a car to the yellow marker',x:p.x,z:p.z,car:true,pay:350,left:90}}
 else if(k===1){const t=[];for(let i=0;i<4;i++){const e=makePed(p.x+R(-6,6),p.z+R(-1,1),'gang');e.job=true;t.push(e);peds.push(e)}job={type:'hit',text:'TURF WAR: take out the 4 red shirts',x:p.x,z:p.z,targets:t,killed:0,pay:600,left:180}}
 else job={type:'go',text:'HOT RIDE: get a taxi to the marker',x:p.x,z:p.z,car:'taxi',pay:500,left:150};
 say('"'+job.text+'. Pays $'+job.pay+'."',5)}
function updateJob(dt){if(!job)return;job.left-=dt;
 if(job.left<=0){msg('JOB FAILED: out of time');job=null;return}
 let done=false;
 if(job.type==='hit'){done=job.targets.every(p=>p.state==='dead'||!peds.includes(p))}
 else if(job.type==='heist')done=job.robbed&&!wanted;
 else if(job.car===false)done=!player.car&&dist(player,job)<4;
 else if(player.car&&dist(player.car,job)<5&&(job.car===true||player.car.kind===job.car))done=true;
 if(done){player.money+=job.pay;msg((job.story?'MISSION PASSED +$':'JOB COMPLETE +$')+job.pay,4);if(job.story){story++;if(story<STORY.length)say('Go see Sal (★) for the next mission.',5);else say('You are the King of Block City!',8)}job=null;save()}}

/* ---------- AI + physics ---------- */
function updateDriver(c,dt){
 const chase=c.kind==='cop'&&wanted>0&&altitude()<8,tgt=player.car||player;let tx,tz,max=chase?21:11;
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
 if(c.dead){c.dead-=dt;c.y=Math.max(0,(c.y||0)-30*dt);return}
 if(flies(c))return updateAir(c,dt);
 if(c.driver==='ai')updateDriver(c,dt);
 if(c.driver==='player'){
  const gas=input.y,handbrake=input.run,bike=c.kind==='bike';
  const fx=Math.sin(c.a),fz=Math.cos(c.a),rx=Math.cos(c.a),rz=-Math.sin(c.a);
  if(!Number.isFinite(c.vx)||!Number.isFinite(c.vz)){c.vx=fx*(c.v||0);c.vz=fz*(c.v||0)}
  let forward=c.vx*fx+c.vz*fz,lateral=c.vx*rx+c.vz*rz;
  if(gas>.08)forward+=gas*(bike?19:15)*dt;
  else if(gas<-.08){const braking=Math.min(Math.abs(forward),Math.abs(gas)*(handbrake?38:27)*dt);forward-=Math.sign(forward)*braking;if(Math.abs(forward)<.15)forward+=gas*(bike?9:7)*dt}
  else forward*=Math.exp(-(handbrake?1.5:.48)*dt);
  const max=bike?34:42;forward=clamp(forward,-10,max);
  const speed=Math.abs(forward),steer=clamp(speed/(bike?5:7),0,1);
  const steerRate=(bike?2.65:2.05)*(handbrake?1.28:1)*steer;
  c.a-=input.x*steerRate*dt*(forward<-.5?-1:1);
  const grip=handbrake?(bike?.91:.965):(bike?.72:.83);
  lateral*=Math.pow(grip,dt*60);
  const nf=Math.sin(c.a),nz=Math.cos(c.a),nr=Math.cos(c.a),nrz=-Math.sin(c.a);
  c.vx=nf*forward+nr*lateral;c.vz=nz*forward+nrz*lateral;
  c.v=Math.hypot(c.vx,c.vz)*(forward<0?-1:1);
  c.drift=clamp(Math.abs(lateral)/Math.max(5,speed),0,1);
  c.steer=input.x;
 }else{
  if(c.driver!=='ai'){c.v*=Math.exp(-2.2*dt);c.vx=c.vz=0}
  c.vx=Math.sin(c.a)*c.v;c.vz=Math.cos(c.a)*c.v;
 }
 const speedNow=Math.hypot(c.vx||0,c.vz||0),steps=Math.max(1,Math.ceil(speedNow*dt/.65)),sx=(c.vx||0)*dt/steps,sz=(c.vz||0)*dt/steps;
 let hit=false;const thin=c.kind==='bike',radius=thin?.58:1.12;
 for(let step=0;step<steps;step++){
  const q={x:c.x+sx,z:c.z+sz},ox=q.x,oz=q.z;
  if(collide(q,radius)){hit=true;c.x=q.x;c.z=q.z;if(c.driver==='player'){c.vx*=.55;c.vz*=.55}else c.v*=.55;break}
  c.x=q.x;c.z=q.z;
 }
 if(hit&&speedNow>7){damageCar(c,(speedNow-7)*(c.driver==='player'?1.0:.25));bang(.25,380,.12)}
 for(const o of cars){
  if(o===c||(o.y||0)>2||o.dead)continue;
  const d=dist(c,o),gap=thin||o.kind==='bike'?2.05:2.9;
  if(d<gap&&d>.01){
   const nx=(c.x-o.x)/d,nz=(c.z-o.z)/d,push=(gap-d)*.52;
   c.x+=nx*push;c.z+=nz*push;o.x-=nx*push;o.z-=nz*push;
   const ovx=Number.isFinite(o.vx)?o.vx:Math.sin(o.a)*o.v,ovz=Number.isFinite(o.vz)?o.vz:Math.cos(o.a)*o.v;
   const rel=(c.vx-ovx)*nx+(c.vz-ovz)*nz;
   if(rel>2){c.vx-=nx*rel*.48;c.vz-=nz*rel*.48;o.vx=ovx+nx*rel*.48;o.vz=ovz+nz*rel*.48;
    c.v=Math.hypot(c.vx,c.vz)*(c.v<0?-1:1);o.v=Math.hypot(o.vx,o.vz);damageCar(o,rel*.22);damageCar(c,rel*.14);bang(.28,500,.12);
    if(c.driver==='player'&&o.kind==='cop')crime(.5)}
  }
 }
 if(Math.abs(c.v)>4){
  for(const p of peds)if(p.state!=='dead'&&p.kind!=='clerk'&&dist(c,p)<1.8){hurtPed(p,Math.abs(c.v)*6,c.driver==='player');scare(c.x,c.z)}
  if(!player.car&&dist(c,player)<1.8){hurtPlayer(Math.abs(c.v)*1.5);player.x+=Math.sin(c.a)*2;player.z+=Math.cos(c.a)*2;collide(player,.5)}
 }
 if(c.driver!=='player'){c.vx=Math.sin(c.a)*c.v;c.vz=Math.cos(c.a)*c.v}
}
function updatePed(p,dt){
 if(p.state==='dead'){p.t-=dt;return}
 if(p.kind==='clerk'){return}
 if(p.t>0){p.t-=dt;return}
 const tgt=player.car||player,d=altitude()>8?999:dist(p,tgt);let speed=0,aim=p.a;
 if(p.kind==='cop')p.state=wanted?'fight':'walk';
 if(p.kind==='gang'&&p.state==='walk'&&d<(p.job?22:9)&&los(p,tgt))p.state='fight';
 if(p.state==='fight'){aim=Math.atan2(tgt.x-p.x,tgt.z-p.z);const armed=p.kind!=='civ',see=altitude()<=8&&los(p,tgt),range=armed?16:1.8;
  speed=d>range*.75||!see?(p.kind==='cop'?5:4):0;p.cd-=dt;
  if(see&&d<range&&p.cd<=0){if(armed){if(p.kind==='cop'&&wanted<2&&d<2.2&&!player.car){respawn('cop','BUSTED. Fine: $',.15);return}
      if(!(p.kind==='cop'&&wanted<2)){p.cd=R(.9,1.6);shots.push({x:p.x,z:p.z,a:aim+R(-.06,.06),len:d,t:.06});bang(.15,1800,.1);if(Math.random()<.55)player.car?damageCar(player.car,5):hurtPlayer(p.kind==='cop'?7:8)}}
    else{p.cd=1;if(!player.car)hurtPlayer(5)}}
  if(p.kind==='cop'&&wanted<2&&!player.car)speed=d>1.5?5.5:0;
  if(see&&p.kind==='cop'&&d<40)lastSeen=time;
  if(d>45&&d<999)p.state='walk'}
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
 if(peds.filter(p=>p.kind==='civ'||p.kind==='gang').length<110){const p=sidewalkPed();if(dist(p,player)>40)peds.push(p)}
 if(cars.filter(c=>c.driver==='ai'&&c.kind!=='cop').length<36){const c=spawnTraffic();if(c&&dist(c,player)>60)cars.push(c)}
 peds=peds.filter(p=>p.kind==='clerk'||p.job||p.kind==='cop'||dist(p,player)<220);
 cars=cars.filter(c=>c.kind==='cop'||c.driver!=='ai'||dist(c,player)<240);
 if(cars.length>220){const i=cars.findIndex(c=>!c.driver&&!flies(c)&&dist(c,player)>150);if(i>=0)cars.splice(i,1)}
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
for(const [id,label,css] of [['up','▲ UP','right:118px;bottom:186px'],['down','▼ DOWN','right:196px;bottom:110px']]){
 const el=document.createElement('div');el.className='b';el.id=id;el.textContent=label;el.style.cssText=css+';display:none;background:#39f6';document.body.insertBefore(el,$('start'));hold(id,id)}
const swap=()=>{for(let i=1;i<=GUNS.length;i++){const g=(player.gun+i)%GUNS.length;if(player.ammo[g]>0){player.gun=g;break}}};
for(const [id,fn] of [['car',toggleCar],['act',use],['swap',swap]])$(id).addEventListener('pointerdown',e=>{e.preventDefault();fn()});
$('go').addEventListener('click',()=>{$('start').style.display='none';started=true;initAudio();msg('NEW: talk to Sal (★) to start the story',6)});
addEventListener('keydown',e=>{if(e.repeat)return;keys[e.code]=true;if(e.code==='KeyF')toggleCar();if(e.code==='KeyE')use();if(e.code==='KeyQ')swap()});
addEventListener('keyup',e=>keys[e.code]=false);
function readKeys(){const k=(a)=>keys[a]?1:0;if(keys.KeyR||keys.KeyC||input.kb){input.up=!!keys.KeyR;input.down=!!keys.KeyC;input.kb=keys.KeyR||keys.KeyC}const x=k('KeyD')-k('KeyA'),y=k('KeyW')-k('KeyS');
 if(stickId===null){input.x=x;input.y=y}if(keys.ArrowLeft){yaw+=.04;lookT=2}if(keys.ArrowRight){yaw-=.04;lookT=2}}

/* ---------- update / draw ---------- */
function update(dt){
 time+=dt;readKeys();player.cd-=dt;lookT-=dt;
 if(input.fire||keys.Space)shoot();
 const run=input.run||keys.ShiftLeft;const keepRun=input.run;input.run=run;
 for(const c of cars)if(c.driver||c.dead||Math.abs(c.v)>.1||c.y>0||dist(c,player)<150)updateCar(c,dt);
 updateRockets(dt);if(shopEl&&(player.car||!clerks.some(k=>k.type==='gun'&&dist(player,k)<8)))closeShop();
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
 $('up').style.display=$('down').style.display=flies(player.car)?'flex':'none';
 if(ac){const c=player.car;engG.gain.value=c?.05:0;eng.frequency.value=c?45+Math.abs(c.v)*6:45}
}
function drawPed(p,shirt,skin,gun){
 const dead=p.state==='dead';if(dead){box(p.x,0,p.z,p.a,0,.25,0,.8,.35,1.8,shirt);box(p.x,0,p.z,p.a,0,.25,1.15,.45,.35,.45,skin);box(p.x,0,p.z,p.a,.3,.12,0,1.4,.05,1.4,[.4,0,0]);return}
 const s=Math.sin(p.walk||0)*.35,y=.1;
 box(p.x,y,p.z,p.a,-.2,.45,s,.28,.9,.3,[.16,.18,.28]);box(p.x,y,p.z,p.a,.2,.45,-s,.28,.9,.3,[.16,.18,.28]);
 box(p.x,y,p.z,p.a,0,1.25,0,.8,.75,.42,shirt);box(p.x,y,p.z,p.a,-.52,1.25,-s*.7,.2,.7,.24,skin);box(p.x,y,p.z,p.a,.52,1.25,s*.7,.2,.7,.24,skin);
 box(p.x,y,p.z,p.a,0,1.93,0,.48,.5,.46,skin);box(p.x,y,p.z,p.a,0,2.2,-.04,.52,.14,.52,p.kind==='cop'?[.08,.1,.3]:[.2,.12,.08]);
 if(gun)box(p.x,y,p.z,p.a,-.52,1.15,.5,.13,.18,.7,[.08,.08,.08])}
function drawBike(c){const b=(ox,oy,oz,sx,sy,sz,col)=>box(c.x,0,c.z,c.a,ox,oy,oz,sx,sy,sz,col),blk=[.07,.07,.08];
 b(0,.45,.95,.22,.85,.85,blk);b(0,.45,-.95,.22,.85,.85,blk);b(0,.75,0,.5,.45,1.6,c.col);b(0,1.02,-.35,.45,.18,.8,blk);
 b(0,1.05,.75,.16,.8,.16,[.5,.5,.55]);b(0,1.45,.75,1,.12,.12,blk);b(0,1.15,.95,.28,.22,.12,[1,1,.75]);
 if(c.driver){const me=c.driver==='player',shirt=me?[.1,.75,.7]:[.3,.3,.34];
  b(-.3,.95,0,.24,.3,.8,[.16,.18,.28]);b(.3,.95,0,.24,.3,.8,[.16,.18,.28]);b(0,1.55,-.15,.7,.75,.4,shirt);b(0,1.65,.35,.9,.18,.65,shirt);b(0,2.17,0,.5,.48,.5,me?SKIN[1]:[.8,.1,.1])}}
function drawCar(c){
 if(flies(c))return drawAir(c);if(c.kind==='bike')return drawBike(c);
 const b=(ox,oy,oz,sx,sy,sz,col)=>box(c.x,0,c.z,c.a,ox,oy,oz,sx,sy,sz,col);
 const blk=[.045,.05,.06],glass=[.12,.25,.34],trim=[.16,.17,.18],body=c.col;const night=1-(.5+.5*Math.sin(time*.012-Math.PI/2));
 const moving=c.driver==='player'||c.driver==='ai',braking=moving&&Math.abs(c.v)>1&&input.run&&c.driver==='player';
 b(0,.68,0,2.18,.62,4.55,body);b(0,.96,-.05,2.08,.25,3.75,body);
 b(0,1.35,-.38,1.9,.65,2.25,glass);b(0,1.69,-.38,1.98,.13,2.15,body);
 b(0,1.27,1.48,1.85,.58,1.35,body);b(0,1.24,-1.45,1.85,.56,1.25,body);
 b(0,.58,2.31,1.92,.24,.16,trim);b(0,.57,-2.31,1.92,.24,.16,trim);
 for(const x of [-1.1,1.1]){
  for(const z of [-1.48,1.48]){
   b(x,.43,z,.34,.82,.86,blk);b(x*1.012,.43,z,.19,.48,.52,[.32,.34,.36]);
  }
  b(x,1.26,.05,.08,.5,2.65,trim);
  b(x*1.05,1.34,.53,.08,.55,.92,glass);
  b(x*1.05,1.34,-1.48,.08,.55,.72,glass);
  b(x*1.12,1.02,1.35,.28,.18,.28,body);
  b(x*1.12,1.12,1.48,.32,.13,.25,glass);
  b(x,.84,2.32,.52,.22,.07,[1,.91,.62]);b(x,.84,2.39,.24,.12,.04,night>.48?[1,.98,.72]:[.72,.68,.48]);
  b(x,.83,-2.32,.48,.22,.07,braking?[1,.03,.01]:[.65,.04,.025]);b(x,.83,-2.4,.22,.1,.04,braking?[1,.04,.015]:[.38,.025,.02]);
 }
 b(0,.88,2.34,.8,.18,.08,trim);b(0,.88,-2.34,.8,.18,.08,trim);
 b(0,1.95,-.35,.18,.08,.18,trim);
 if(c.kind==='cop'){
  const f=(time*6|0)%2;b(-.4,1.92,-.4,.6,.22,.35,f?[1,.02,.02]:[.3,0,0]);b(.4,1.92,-.4,.6,.22,.35,f?[0,.2,1]:[0,0,.3]);
  b(-1.11,.8,0,.035,.5,1.6,white());b(1.11,.8,0,.035,.5,1.6,white());
 }
 if(c.kind==='taxi'){b(0,1.92,-.4,.8,.28,.35,[1,1,.6]);b(0,1.05,.05,1.4,.08,.08,[.95,.85,.2])}
 if(c.driver){
  const me=c.driver==='player',shirt=me?[.1,.75,.7]:[.3,.3,.34];
  b(-.3,1.02,-.1,.24,.3,.8,[.16,.18,.28]);b(.3,1.02,-.1,.24,.3,.8,[.16,.18,.28]);
  b(0,1.55,-.15,.7,.75,.4,shirt);b(0,1.65,.35,.9,.18,.65,shirt);b(0,2.17,0,.5,.48,.5,me?SKIN[1]:[.8,.1,.1]);
 }
}
const vp=new Float32Array(16);let eye=[0,0,0],camD=12,camH=9;
function camera(aspect,tx,tz,ind){
 const car=player.car,al=altitude(),air=flies(car),wd=ind?4.5:air?19+Math.abs(car.v)*.12:car?13+Math.abs(car.v)*.18:10,wh=ind?13:air?9+al*.12:car?8:7.5;camD+=(wd-camD)*.1;camH+=(wh-camH)*.1;
 const fx=Math.sin(yaw),fz=Math.cos(yaw);let d=camD;
 if(!ind&&al<6){const w=wallDist(tx,tz,-fx,-fz,camD);if(w<camD){d=Math.max(2.5,w-.5)}}
 eye=[tx-fx*d,al+camH+(camD-d)*.6,tz-fz*d];
 const t=[tx+fx*2,al*.92+1,tz+fz*2];let z=[eye[0]-t[0],eye[1]-t[1],eye[2]-t[2]];const n=v=>{const l=Math.hypot(...v);return v.map(a=>a/l)};
 z=n(z);const x=n([z[2],0,-z[0]]),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 const dot=(a)=>a[0]*eye[0]+a[1]*eye[1]+a[2]*eye[2];
 const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x),-dot(y),-dot(z),1];
 const f=1/Math.tan(.55),near=1.2,far=800,P=[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
 for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=P[k*4+r]*V[c*4+k];vp[c*4+r]=s}}
function project(x,y,z){const m=vp,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=0)return null;return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w+1)/2*lab.width,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)/2*lab.height]}
function render(){
 const dpr=Math.min(devicePixelRatio||1,1.5),w=innerWidth*dpr|0,h=innerHeight*dpr|0;
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}if(lab.width!==innerWidth){lab.width=innerWidth}if(lab.height!==innerHeight)lab.height=innerHeight;
 const me=player.car||player,al=altitude(),ind=al<3?inside(me):undefined,range=90+al*3,far=Math.min(380,150+al*5);camera(w/h,me.x,me.z,ind);
 const daylight=.5+.5*Math.sin(time*.012-Math.PI/2);gl.viewport(0,0,w,h);gl.clearColor(.018+.602*daylight,.028+.712*daylight,.065+.805*daylight,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniformMatrix4fv(U.vp,false,vp);gl.uniform3f(U.eye,eye[0],eye[1],eye[2]);gl.uniform1f(U.fs,70+Math.min(180,al*4));gl.uniform1f(U.day,daylight);bound=null;
 drawStatic(base);for(const c of chunks)if(Math.hypot(c.x-me.x,c.z-me.z)<far+90)drawStatic(c.mesh);
 /* hide upper floors of the building you are in, and any between you and the camera */
 const blocksView=b=>{if(al>3)return false;for(let t=0;t<=1;t+=.1){const px=me.x+(eye[0]-me.x)*t,pz=me.z+(eye[2]-me.z)*t;if(Math.abs(px-b.x)<b.w/2+1&&Math.abs(pz-b.z)<b.d/2+1)return true}return false};
 for(const b of buildings)if(b!==ind&&dist(b,me)<far&&!blocksView(b))drawStatic(b.mesh);
 const vis=o=>Math.abs(o.x-me.x)<90&&Math.abs(o.z-me.z)<90;
 for(const c of cars)if(Math.abs(c.x-me.x)<range&&Math.abs(c.z-me.z)<range)flies(c)?drawAir(c):drawCar(c);
 for(const p of peds)if(vis(p)&&al<45)drawPed(p,p.shirt,p.skin,p.state==='fight'&&p.kind!=='civ');
 for(const r of rockets)box(r.x,r.y??1.3,r.z,r.a,0,0,0,.3,.3,1.1,[1,.5,.1]);
 if(!player.car)drawPed(player,[.1,.75,.7],SKIN[1],player.gun>0);
 for(const d of drops)box(d.x,0,d.z,time*3,0,.5,0,.5,.3,.15,[.2,1,.3]);
 for(const s of shots)box(s.x,1.3,s.z,s.a,0,0,s.len/2,.05,.05,s.len,[1,.95,.5]);
 for(const s of sparks)box(s.x,s.y,s.z,0,0,0,0,.22,.22,.22,s.c);
 if(job){box(job.x,0,job.z,time*2,0,6+Math.sin(time*3)*.5,0,1.2,1.2,1.2,[1,.9,.1]);box(job.x,0,job.z,0,0,.2,0,4,.08,4,[1,.85,.1])}
 lx.clearRect(0,0,lab.width,lab.height);lx.textAlign='center';lx.font='bold 13px sans-serif';
 const text=(t,x,y,z,col)=>{const p=project(x,y,z);if(!p)return;lx.fillStyle='#000a';lx.fillText(t,p[0]+1,p[1]+1);lx.fillStyle=col;lx.fillText(t,p[0],p[1])};
 for(const b of buildings)if(b.type!=='home'&&b!==ind&&al<6&&dist(b,me)<45)text(b.name,b.x,4.2,b.doorz,'#ffe27a');
 for(const p of peds)if(p.state!=='dead'&&dist(p,me)<(p.kind==='clerk'?9:6)&&los(me,p))text(p.type==='story'?'★ SAL (USE)':p.kind==='clerk'?'USE':p.name,p.x,2.8,p.z,p.kind==='gang'?'#f66':'#fff');
 hud();minimap(me)}
const ICON={gun:['G','#f55'],food:['F','#fa3'],hosp:['+','#fff'],bank:['$','#7f7'],job:['J','#3fd'],cop:['P','#69f'],club:['C','#d7f']};
function hud(){$('money').textContent='$'+player.money;$('hp').textContent='♥ '+Math.ceil(Math.max(0,player.hp))+(player.armor>0?'  ⛨ '+Math.ceil(player.armor):'');
 $('gun').textContent=flies(player.car)?'MISSILES  ▲ '+Math.round(player.car.y||0)+'m':GUNS[player.gun].n+(player.gun?' '+player.ammo[player.gun]:'');$('stars').textContent=wanted?'★'.repeat(wanted):'';
 $('job').textContent=job?job.text+(isFinite(job.left)?' ('+Math.ceil(job.left)+'s)':''):''}
const mc=$('map').getContext('2d');
function minimap(me){const k=1.7;mc.setTransform(1,0,0,1,0,0);mc.fillStyle='#455';mc.fillRect(0,0,240,240);
 mc.translate(120,120);mc.rotate(yaw+Math.PI);mc.scale(k,k);mc.translate(-me.x,-me.z);
 mc.fillStyle='#99a';const close=(x,z)=>Math.abs(x-me.x)<100&&Math.abs(z-me.z)<100;for(const b of blocks)if(close(b.x0,b.z0))mc.fillRect(b.x0,b.z0,b.w,b.w);
 mc.fillStyle='#555';mc.fillRect(AIR.i0*S-H,AIR.j0*S-H,(AIR.i1-AIR.i0+1)*S+W,(AIR.j1-AIR.j0+1)*S+W);
 mc.fillStyle='#667';for(const b of buildings)if(close(b.x,b.z))mc.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
 const mark=(o,t,c,clampIt)=>{let dx=o.x-me.x,dz=o.z-me.z,d=Math.hypot(dx,dz);if(d>62){if(!clampIt)return;dx*=62/d;dz*=62/d}
  mc.save();mc.translate(me.x+dx,me.z+dz);mc.rotate(-yaw-Math.PI);mc.fillStyle='#000c';mc.beginPath();mc.arc(0,0,5,0,7);mc.fill();mc.fillStyle=c;mc.font='bold 8px sans-serif';mc.textAlign='center';mc.fillText(t,0,3);mc.restore()};
 for(const b of buildings)if(ICON[b.type])mark(b,ICON[b.type][0],ICON[b.type][1]);
 if(story<STORY.length&&!(job&&job.story))mark(sal,'★','#fc3',true);
 for(const p of peds)if(p.state!=='dead'&&(p.kind==='cop'&&wanted||p.job)){mc.fillStyle=p.job?'#f22':'#36f';mc.fillRect(p.x-2,p.z-2,4,4)}
 for(const c of cars)if(c.kind==='cop'&&!c.dead){mc.fillStyle='#36f';mc.fillRect(c.x-2,c.z-2,4,4)}
 mark({x:(AIR.i0+2.5)*S,z:(AIR.j1+.5)*S},'✈','#fff',true);mark({x:PAD.i*S+27,z:PAD.j*S+27},'H','#f80',true);
 if(job)mark(job,'!','#ff0',true);
 mc.setTransform(1,0,0,1,120,120);mc.rotate(-angDiff(player.a,yaw));mc.fillStyle='#fff';mc.beginPath();mc.moveTo(0,-10);mc.lineTo(7,8);mc.lineTo(-7,8);mc.fill()}

buildWorld();{const a=[];addBox(a,0,0,0,1,1,1,[1,1,1]);cube=mesh(a)}populate();
let last=performance.now();
document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():ac.resume()});
function frame(t){const dt=Math.min(.05,(t-last)/1000);last=t;if(started&&!document.hidden)update(dt);render();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
/* revision tag: bump on every upload */
{const v=document.createElement('div');v.textContent='REV 8 • '+(window.BUILTIN?'built-in copy':'online');v.style.cssText='position:fixed;left:6px;bottom:4px;font-size:11px;opacity:.8;z-index:10;pointer-events:none';document.body.appendChild(v)}
