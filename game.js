'use strict';
/* show any crash on screen so it can be reported */
addEventListener('error',e=>{let d=document.getElementById('err');if(!d){d=document.createElement('div');d.id='err';d.style.cssText='position:fixed;left:0;right:0;top:45%;background:#900e;color:#fff;font:12px monospace;padding:6px;z-index:20';document.body.appendChild(d)}d.textContent='GAME ERROR (screenshot this): '+e.message+' @'+e.lineno});
const $=id=>document.getElementById(id);
const R=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0], clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const N=16,S=54,W=14,H=W/2,SIZE=N*S;

/* ---------- renderer ---------- */
const cv=$('gl'),lab=$('lab'),lx=lab.getContext('2d');
const gl=cv.getContext('webgl2',{antialias:true});
if(!gl){$('start').textContent='This phone browser view has no WebGL2.';throw 'no webgl2'}
function shader(t,src){const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o}
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,`#version 300 es
in vec3 p,n,c;in float mt;uniform mat4 vp,m,lvp;uniform vec3 tint,eye;uniform float um;out vec3 lp;
out vec3 col,rel,nn,wp;flat out int mat;
void main(){vec4 w=m*vec4(p,1.);nn=normalize(mat3(m)*n);col=c*tint;rel=w.xyz-eye;wp=w.xyz;mat=int((um<0.?mt:um)+.5);lp=(lvp*vec4(w.xyz+nn*.12,1.)).xyz*.5+.5;gl_Position=vp*w;}`));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;precision highp sampler2DArray;precision highp sampler2DShadow;
in vec3 lp;uniform sampler2DShadow sh;uniform float shOn,depthOnly;
in vec3 col,rel,nn,wp;flat in int mat;uniform sampler2DArray tx;uniform vec3 sky,amb,sunc;uniform float fs,time;out vec4 o;
const float SC[13]=float[13](1.,3.,4.,3.,9.,3.,6.,2.5,11.,1.4,4.,1.,1.);
void main(){if(depthOnly>.5){o=vec4(1.);return;}vec3 n=normalize(nn);vec2 uv=abs(n.y)>.5?wp.xz:(abs(n.x)>.5?vec2(wp.z,-wp.y):vec2(wp.x,-wp.y));uv/=SC[mat];
 if(mat==8)uv+=vec2(time*.03,sin(time*.4+wp.z*.08)*.06);
 vec3 t=texture(tx,vec3(uv,float(mat))).rgb;
 float d=max(dot(n,normalize(vec3(.4,1.,.25))),0.);
 float lit=1.;
 if(shOn>.5&&d>0.&&all(greaterThan(lp,vec3(0.)))&&all(lessThan(lp,vec3(1.)))){lit=0.;for(int i=0;i<2;i++)for(int j=0;j<2;j++)lit+=texture(sh,lp+vec3((vec2(i,j)-.5)/1400.,-.0015));lit*=.25;}
 vec3 c=col*t*(amb*(.75+.12*n.x)+sunc*d*lit);
 if(mat==11)c=col;
 vec3 v=normalize(-rel);
 if(mat==12||mat==9||mat==8){float sp=pow(max(dot(reflect(-normalize(vec3(.4,1.,.25)),n),v),0.),mat==8?60.:24.);
   c+=sunc*sp*1.3*lit+sky*pow(1.-max(dot(n,v),0.),3.)*.35;}
 float f=clamp((length(rel)-fs)/(fs+20.),0.,1.);o=vec4(mix(c,sky,f),1.);}`));
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw gl.getProgramInfoLog(prog);gl.useProgram(prog);
const loc={p:gl.getAttribLocation(prog,'p'),n:gl.getAttribLocation(prog,'n'),c:gl.getAttribLocation(prog,'c'),mt:gl.getAttribLocation(prog,'mt')};
for(const k in loc)if(loc[k]>=0)gl.enableVertexAttribArray(loc[k]);
const U={};for(const k of ['vp','m','tint','eye','fs','um','sky','amb','sunc','time','tx','lvp','sh','shOn','depthOnly'])U[k]=gl.getUniformLocation(prog,k);
gl.enable(gl.DEPTH_TEST);
{ /* textures: 0 plain 1 brick 2 panel 3 stucco 4 asphalt 5 paving 6 grass 7 planks 8 water 9 glass 10 gravel 11 glow 12 paint */
 const Z=128,LAYERS=13,data=new Uint8Array(Z*Z*4*LAYERS),cn=document.createElement('canvas');cn.width=cn.height=Z;const x=cn.getContext('2d',{willReadFrequently:true});
 const g=v=>`rgb(${v},${v},${v})`,fill=(v,a=0,b=0,w=Z,h=Z)=>{x.fillStyle=g(v|0);x.fillRect(a,b,w,h)};
 const noise=(n,lo,hi,sz)=>{for(let i=0;i<n;i++)fill(R(lo,hi),R(0,Z),R(0,Z),sz,sz)};
 for(let l=0;l<LAYERS;l++){fill(255);
  if(l===1){fill(165);for(let r=0;r<8;r++)for(let k=-1;k<4;k++)fill(R(205,255),k*32+(r%2)*16+1,r*16+1,30,14);noise(500,150,230,2)}
  if(l===2){fill(232);noise(700,215,250,3);fill(160,0,0,Z,3);fill(170,0,0,3,Z);fill(185,64,0,2,Z);fill(255,0,3,Z,3)}
  if(l===3){fill(236);noise(2600,205,255,2)}
  if(l===4){fill(225);noise(3500,170,255,2);x.strokeStyle=g(150);x.beginPath();x.moveTo(10,0);x.lineTo(30,40);x.lineTo(22,80);x.stroke()}
  if(l===5){fill(240);noise(900,215,255,2);for(let i=0;i<=Z;i+=42){fill(165,i,0,2,Z);fill(165,0,i,Z,2)}}
  if(l===6){fill(215);noise(1500,160,255,2);for(let i=0;i<900;i++)fill(R(150,255),R(0,Z),R(0,Z),1,R(3,7))}
  if(l===7){for(let k=0;k<6;k++){fill(R(200,250),0,k*22,Z,22);fill(140,0,k*22,Z,2);fill(150,R(0,Z),k*22,2,22)}for(let i=0;i<300;i++)fill(R(180,235),R(0,Z),R(0,Z),R(6,20),1)}
  if(l===8){fill(220);for(let i=0;i<160;i++){x.strokeStyle=g(R(190,255)|0);x.lineWidth=2;const a=R(0,Z),b=R(0,Z);x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+8,b-5,a+18,b);x.stroke()}}
  if(l===9){const gr=x.createLinearGradient(0,0,Z,Z);gr.addColorStop(0,g(255));gr.addColorStop(.45,g(190));gr.addColorStop(.55,g(245));gr.addColorStop(1,g(175));x.fillStyle=gr;x.fillRect(0,0,Z,Z);fill(110,0,0,Z,6);fill(110,0,0,6,Z)}
  if(l===10){fill(210);noise(2000,140,255,4)}
  data.set(x.getImageData(0,0,Z,Z).data,l*Z*Z*4)}
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,Z,Z,LAYERS,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
 gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D_ARRAY,an.TEXTURE_MAX_ANISOTROPY_EXT,4);gl.uniform1i(U.tx,0)}
const FACES=[[[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],[[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],[[-1,0,0],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
[[0,0,1],[[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]]],[[0,0,-1],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]],[[0,-1,0],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]]];
function addBox(a,x,y,z,sx,sy,sz,c,m=0){for(const [n,v] of FACES)for(const i of [0,1,2,0,2,3])a.push(x+v[i][0]*sx/2,y+v[i][1]*sy/2,z+v[i][2]*sz/2,n[0],n[1],n[2],c[0],c[1],c[2],m)}
/* tapered block: bottom runs z0..z1 at y0 (width w0), top z2..z3 at y1 (width w1) */
function hex(a,z0,z1,y0,w0,z2,z3,y1,w1,c,m=0){
 const P=[[-w0/2,y0,z0],[w0/2,y0,z0],[w0/2,y0,z1],[-w0/2,y0,z1],[-w1/2,y1,z2],[w1/2,y1,z2],[w1/2,y1,z3],[-w1/2,y1,z3]];
 const mid=[0,1,2].map(k=>P.reduce((s,p)=>s+p[k],0)/8);
 for(const f of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[3,0,4,7]]){
  const [A,B,C,D]=f.map(i=>P[i]),u=[0,1,2].map(k=>C[k]-A[k]),v=[0,1,2].map(k=>D[k]-B[k]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n)||1;
  const out=[0,1,2].reduce((s,k)=>s+n[k]*((A[k]+C[k])/2-mid[k]),0)<0?-1:1;n=n.map(q=>q*out/l);
  for(const p of [A,B,C,A,C,D])a.push(...p,...n,...c,m)}}
function mesh(a){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return{b,n:a.length/10}}
function bind(m){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,40,0);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,40,12);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,40,24);gl.vertexAttribPointer(loc.mt,1,gl.FLOAT,false,40,36)}
const IDENT=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),M=new Float32Array(16);
let bound=null,cube;
function drawStatic(m){bind(m);bound=m;gl.uniformMatrix4fv(U.m,false,IDENT);gl.uniform3f(U.tint,1,1,1);gl.uniform1f(U.um,-1);gl.drawArrays(gl.TRIANGLES,0,m.n)}
function drawMesh(m,x,y,z,yaw){if(bound!==m){bind(m);bound=m}const c=Math.cos(yaw),s=Math.sin(yaw);
 M.set([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1]);gl.uniformMatrix4fv(U.m,false,M);gl.uniform3f(U.tint,1,1,1);gl.uniform1f(U.um,-1);gl.drawArrays(gl.TRIANGLES,0,m.n)}
/* box of size s at local offset o, inside a frame at (x,y,z) turned by yaw */
function box(x,y,z,yaw,ox,oy,oz,sx,sy,sz,col,glow){
 if(bound!==cube){bind(cube);bound=cube}
 const c=Math.cos(yaw),s=Math.sin(yaw);
 M[0]=c*sx;M[1]=0;M[2]=-s*sx;M[3]=0;M[4]=0;M[5]=sy;M[6]=0;M[7]=0;M[8]=s*sz;M[9]=0;M[10]=c*sz;M[11]=0;
 M[12]=x+c*ox+s*oz;M[13]=y+oy;M[14]=z-s*ox+c*oz;M[15]=1;
 gl.uniformMatrix4fv(U.m,false,M);gl.uniform3f(U.tint,col[0],col[1],col[2]);gl.uniform1f(U.um,glow?11:-1);gl.drawArrays(gl.TRIANGLES,0,36)}

/* ---------- world ---------- */
const grid=new Map(),CELL=18,PIERS=[3*S,8*S,12*S],PEND=-58,SEA=-320;
function camDist(x,z,dx,dz,max){for(let t=.5;t<max;t+=.5){const px=x+dx*t,pz=z+dz*t;for(const c of near(px,pz))if((c.x1-c.x0>1.2||c.z1-c.z0>1.2)&&px>c.x0&&px<c.x1&&pz>c.z0&&pz<c.z1)return t}return max}
function addCol(x,z,w,d){const c={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2};
 for(let i=Math.floor(c.x0/CELL);i<=Math.floor(c.x1/CELL);i++)for(let j=Math.floor(c.z0/CELL);j<=Math.floor(c.z1/CELL);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c)}}
const near=(x,z)=>grid.get(Math.floor(x/CELL)+','+Math.floor(z/CELL))||[];
/* push circle out of walls; returns true if it touched */
function collide(o,r){let hit=false;
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){for(const c of near(o.x+dx*r,o.z+dz*r)){
  const px=clamp(o.x,c.x0,c.x1),pz=clamp(o.z,c.z0,c.z1),ex=o.x-px,ez=o.z-pz,d=Math.hypot(ex,ez);
  if(d<r){hit=true;if(d>1e-4){o.x=px+ex/d*r;o.z=pz+ez/d*r}else{const a=o.x-c.x0,b=c.x1-o.x,e=o.z-c.z0,f=c.z1-o.z,m=Math.min(a,b,e,f);
    if(m===a)o.x=c.x0-r;else if(m===b)o.x=c.x1+r;else if(m===e)o.z=c.z0-r;else o.z=c.z1+r}}}}
 const lo=-H+r,hi=SIZE+H-r,pier=PIERS.find(z=>Math.abs(o.z-z)<6),lx0=pier===undefined?lo:PEND+r;
 if(o.x<lx0||o.x>hi||o.z<lo||o.z>hi){o.x=clamp(o.x,lx0,hi);o.z=clamp(o.z,lo,hi);hit=true}
 if(pier!==undefined&&o.x<-H){const z=clamp(o.z,pier-6+r,pier+6-r);if(z!==o.z){o.z=z;hit=true}}
 return hit}
function wallDist(x,z,dx,dz,max){for(let t=.5;t<max;t+=.5){const px=x+dx*t,pz=z+dz*t;for(const c of near(px,pz))if(px>c.x0&&px<c.x1&&pz>c.z0&&pz<c.z1)return t}return max}
const los=(a,b)=>{const d=dist(a,b);return d<1||wallDist(a.x,a.z,(b.x-a.x)/d,(b.z-a.z)/d,d)>=d};

const buildings=[],blocks=[],clerks=[];
const TYPES={gun:['AMMO SHACK',[.75,.25,.2]],food:['BURGER BARN',[.95,.65,.15]],hosp:['HOSPITAL',[.92,.92,.95]],bank:['CITY BANK',[.75,.72,.6]],
 job:['JOB OFFICE',[.25,.65,.55]],cop:['POLICE',[.2,.3,.7]],home:['APARTMENTS',null],house:['HOUSE',null],club:['CLUB NEON',[.55,.2,.65]]};
const WALLS=[[.72,.42,.32],[.6,.62,.66],[.8,.7,.52],[.45,.55,.7],[.68,.52,.62],[.5,.62,.48]];
let base,chunks=[];
const AIR={i0:10,i1:14,j0:1,j1:2},PAD={i:2,j:3};
const isAir=(i,j)=>i>=AIR.i0&&i<=AIR.i1&&j>=AIR.j0&&j<=AIR.j1;
function buildWorld(){
 const bg=[],parts=new Map(),part=(x,z)=>{const k=Math.floor(x/108)+','+Math.floor(z/108);if(!parts.has(k))parts.set(k,{x:(Math.floor(x/108)+.5)*108,z:(Math.floor(z/108)+.5)*108,v:[]});return parts.get(k).v};
 const gray=[.24,.24,.27],walk=[.68,.67,.64],yellow=[.95,.8,.2],white=[.92,.92,.92];
 const land=SIZE+100+H;addBox(bg,-H+land/2,-.6,SIZE/2,land,1,SIZE+200,[.3,.52,.3],6);
 addBox(bg,SEA/2-H-20,-.9,SIZE/2,-SEA+40,1.2,SIZE+240,[.16,.42,.62],8);
 addBox(bg,SIZE/2,-.08,SIZE/2,SIZE+W,.1,SIZE+W,gray,4);
 addBox(bg,-H-.6,-.3,SIZE/2,1.4,.8,SIZE+W,[.55,.53,.5],2);
 for(const z of PIERS){addBox(bg,(PEND-H)/2,-.05,z,-H-PEND+1,.16,12,[.6,.44,.28],7);for(let x=PEND+2;x<-H;x+=10)for(const e of [-5.6,5.6])addBox(bg,x,.1,z+e,.6,1.6,.6,[.35,.24,.16],7)}
 for(let i=0;i<=N;i++)for(let t=0;t<SIZE;t+=6){const m=t%S;if(m<H+1||m>S-H-3)continue;
  addBox(part(i*S,t),i*S,0,t+1.5,.25,.02,3,yellow);addBox(part(t,i*S),t+1.5,0,i*S,3,.02,.25,yellow)}
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++)for(let k=-5;k<=5;k+=2){
  if(i<N)addBox(part(i*S,j*S),i*S+H+1.2,0,j*S+k,2,.02,.9,white);if(j<N)addBox(part(i*S,j*S),i*S+k,0,j*S+H+1.2,.9,.02,2,white)}
 const special={'2,2':['gun','food','job','bank'],'3,2':['hosp','cop','food','home'],'0,0':['home','food','gun','home'],'5,5':['bank','club','gun','home'],'1,4':['job','food','hosp','club'],'4,1':['gun','job','cop','food'],
  '7,2':['hosp','food','gun','bank'],'2,7':['cop','job','club','food'],'7,7':['bank','gun','hosp','food'],'4,5':['food','home','job','home'],'8,0':['club','gun','home','food']};
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){
  const x0=i*S+H,z0=j*S+H,w=S-W,cx=x0+w/2,cz=z0+w/2;if(isAir(i,j))continue;
  const g=part(cx,cz);blocks.push({x0,z0,w});
  addBox(g,cx,.02,cz,w,.1,w,walk,5);
  if(i===PAD.i&&j===PAD.j){addBox(g,cx,.09,cz,26,.04,26,[.34,.34,.37],2);addBox(g,cx,.12,cz,2,.02,14,white);addBox(g,cx-5,.12,cz,2,.02,14,white);addBox(g,cx+5,.12,cz,2,.02,14,white);addBox(g,cx,.13,cz,10,.02,2,white);continue}
  if(!special[i+','+j]&&(i+2*j)%6===1)special[i+','+j]=[['gun','food','home','home'],['hosp','home','cop','food'],['club','bank','food','home'],['job','home','gun','home']][i%4];
  if(!special[i+','+j]&&(i*7+j*3)%9===4){addBox(g,cx,.09,cz,w-6,.04,w-6,[.36,.68,.34],6);addBox(g,cx,.13,cz,w-6,.02,3,[.8,.72,.55],5);
   for(let k=0;k<16;k++){const tx=x0+R(5,w-5),tz=z0+R(5,w-5);if(Math.abs(tz-cz)<3)continue;const gr=[.2,R(.45,.62),.22];
    addBox(g,tx,1.3,tz,.55,2.6,.55,[.45,.3,.18],7);addBox(g,tx,3,tz,3,1.4,3,gr,6);addBox(g,tx,3,tz,3.6,.7,1.8,gr,6);addBox(g,tx,4.2,tz,2.1,1.2,2.1,gr,6);addBox(g,tx,5.1,tz,1,.8,1,gr,6);addCol(tx,tz,.7,.7)}
   continue}
  for(let q=0;q<4;q++){
   const bx=x0+(q%2?29.5:10.5),bz=z0+(q>1?29.5:10.5),type=(special[i+','+j]||[])[q]||'home';
   building(g,g,bx,bz,R(13,14.6),R(12,14),q>1?1:-1,type)}
  for(const [a,b] of [[1,1],[w-1,1],[1,w-1],[w-1,w-1]]){const px=x0+a,pz=z0+b;
   addBox(g,px,2.5,pz,.22,5,.22,[.2,.2,.22]);addBox(g,px,5.05,pz,.9,.12,.9,[.15,.15,.17]);addBox(g,px,5.25,pz,.65,.3,.65,[1,.93,.6],11);addCol(px,pz,.3,.3)}
  /* a hydrant, bin and bench on the kerb */
  addBox(g,x0+9,.45,z0+1,.4,.8,.4,[.85,.15,.1]);addBox(g,x0+9,.6,z0+1,.65,.2,.2,[.85,.15,.1]);addBox(g,x0+31,.6,z0+1,.8,1,.8,[.2,.35,.25],2);
  addBox(g,x0+20,.55,z0+w-1,2.4,.14,.7,[.55,.36,.2],7);addBox(g,x0+20,1,z0+w-.7,2.4,.6,.12,[.55,.36,.2],7);
 }
 { /* airport */
  const x0=AIR.i0*S-H,x1=(AIR.i1+1)*S+H,z0=AIR.j0*S-H,z1=(AIR.j1+1)*S+H,cx=(x0+x1)/2,rz=(AIR.j1+.5)*S;
  addBox(bg,cx,.03,(z0+z1)/2,x1-x0,.04,z1-z0,[.46,.46,.48],2);addBox(bg,cx,.06,rz,x1-x0-6,.04,22,[.18,.18,.2],4);
  for(let x=x0+8;x<x1-12;x+=12)addBox(bg,x,.09,rz,6,.02,.7,white);}
 base=mesh(bg);chunks=[...parts.values()].map(c=>({x:c.x,z:c.z,mesh:mesh(c.v)}));
 /* houses for sale: the apartments nearest these spots */
 for(const [i,j,price] of [[3,3,1500],[1,6,4000],[6,9,9000],[12,5,18000],[0,12,40000]]){
  const b=buildings.filter(b=>b.type==='home').sort((a,c)=>Math.hypot(a.x-i*S,a.z-j*S)-Math.hypot(c.x-i*S,c.z-j*S))[0];b.type='house';b.price=price;b.id=price}
 const wedge=[];hex(wedge,-4,4,0,7,3.7,4,2.3,7,[.9,.65,.1],2);for(const x of [-3.4,3.4])hex(wedge,-4,-3.6,0,.3,3.7,4.1,2.5,.3,[.2,.2,.22]);rampMesh=mesh(wedge);
}
function building(g,low,x,z,w,d,face,type){
 const tc=TYPES[type][1],col=tc||pick(WALLS),T=.5,HH=3.2,door=3.4,h=type==='home'?R(7,24):type==='bank'?11:7.5;
 const wm=type==='bank'||type==='hosp'||h>16?2:pick([1,1,3]);
 const front=z+face*(d/2-T/2),back=z-face*(d/2-T/2),side=(w-door)/2;
 const wall=(px,pz,sx,sz,c)=>{addBox(low,px,HH/2,pz,sx,HH,sz,c,wm);addCol(px,pz,sx,sz)};
 addBox(g,x,.1,z,w,.08,d,type==='hosp'?[.78,.88,.88]:type==='club'?[.22,.14,.3]:[.66,.5,.34],type==='hosp'?5:7);
 wall(x,back,w,T,col);wall(x-w/2+T/2,z,T,d-T*2,col);wall(x+w/2-T/2,z,T,d-T*2,col);
 wall(x-door/2-side/2,front,side,T,col);wall(x+door/2+side/2,front,side,T,col);
 const furn=(ox,oz,sx,sy,sz,c,m=0)=>{const px=x+ox,pz=z+oz*face;addBox(low,px,sy/2+.1,pz,sx,sy,sz,c,m);addCol(px,pz,sx,sz)};
 const wood=[.55,.35,.2];
 if(type==='home'){furn(-w/2+1.8,-d/2+2.4,2,.7,3.2,[.35,.4,.8],3);furn(w/2-1.3,-1,1,1,3.4,[.7,.28,.28],3);furn(2,-d/2+1.2,2,1.6,.8,wood,7);
  addBox(low,x,.16,z,4,.04,3,[.75,.55,.35],6)}
 else{
  furn(0,-d/2+3.4,w*.55,1.15,1,wood,7);
  const cz=z+(-d/2+2)*face;clerks.push({x,z:cz,type,face,cx:x,cz:z+(-d/2+5)*face});
  if(type==='gun')for(let k=-2;k<=2;k++)addBox(low,x+k*1.6,2.2,back+face*.4,1.1,.2,.25,[.12,.12,.12]);
  if(type==='food'||type==='club'){furn(-w/2+2,1.5,1.3,.9,1.3,[.85,.2,.2]);furn(w/2-2,1.5,1.3,.9,1.3,[.85,.2,.2])}
  if(type==='hosp'){furn(-w/2+1.6,1,1.6,.8,3,white(),3);furn(w/2-1.6,1,1.6,.8,3,white(),3)}
  if(type==='bank')addBox(low,x,1.8,back+face*.4,2.4,2.4,.3,[.5,.52,.55],12);
  if(type==='cop'){furn(-w/2+2,1,2,.9,1.2,wood,7);furn(w/2-2,1,2,.9,1.2,wood,7)}
 }
 const up=[],dark=[col[0]*.72,col[1]*.72,col[2]*.72];
 addBox(up,x,HH+(h-HH)/2,z,w,h-HH,d,col,wm);addBox(up,x,h+.2,z,w+.4,.4,d+.4,dark,2);addBox(up,x,h+.43,z,w-.6,.08,d-.6,[.42,.4,.4],10);
 addBox(up,x+R(-3,3),h+.9,z+R(-3,3),2.2,1,1.8,[.6,.62,.64],2);if(h>14)addBox(up,x,h+2.4,z,.16,4,.16,[.3,.3,.32]);
 const win=(px,py,pz,sx,sz)=>{const lit=Math.random()<.32;addBox(up,px,py,pz,sx,1.6,sz,lit?[1,.88,.55]:[.3,.48,.68],lit?11:9);addBox(up,px,py-.9,pz,sx+.2,.16,sz+.16,[.82,.8,.76])};
 for(let y=5;y<h-1;y+=3){for(let k=-w/2+2;k<w/2-1;k+=3){win(x+k,y,z+d/2,1.4,.08);win(x+k,y,z-d/2,1.4,.08)}
  for(let k=-d/2+2.5;k<d/2-1.5;k+=3.5){win(x+w/2,y,z+k,.08,1.4);win(x-w/2,y,z+k,.08,1.4)}}
 addBox(up,x,HH+.35,z+face*(d/2+.5),door+2,.3,1.2,dark,2);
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
let houses_=[],garage_=null;
try{const s=JSON.parse(localStorage.getItem('bch'));if(s){player.money=s.money;player.ammo=GUNS.map((g,i)=>i?s.ammo[i-1]||0:Infinity);player.gun=s.gun;story=s.story||0;houses_=s.houses||[];garage_=s.garage||null}}catch(e){}
const save=()=>{try{localStorage.setItem('bch',JSON.stringify({money:player.money,ammo:player.ammo.slice(1),gun:player.gun,story,houses,garage}))}catch(e){}};
let high=true,fpsT=0,fpsN=0,slow=0;try{high=localStorage.getItem('bchq')!=='low'}catch(e){}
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
const MODELS={sedan:{top:28},sports:{top:35},suv:{top:26},pickup:{top:25}};
function makeCar(x,z,a,kind,model){return{x,z,a,v:0,kind,model:model||(kind==='civ'?pick(Object.keys(MODELS)):'sedan'),hp:kind==='bike'?70:100,col:kind==='cop'?[.1,.1,.12]:kind==='taxi'?[.98,.8,.1]:pick(CARCOL),driver:null,wp:[],node:null,dir:null,stuck:0,dead:0,cops:2}}
function laneCar(kind,i,j,d){const r=rightOf(d),t=R(12,S-12),x=i*S+d[0]*t+r[0]*3.5,z=j*S+d[1]*t+r[1]*3.5;
 const c=makeCar(x,z,Math.atan2(d[0],d[1]),kind);c.driver='ai';c.dir=d;c.node=[i+d[0],j+d[1]];c.wp=[entry(c.node,d)];return c}
const entry=(n,d)=>{const r=rightOf(d);return[n[0]*S-d[0]*H+r[0]*3.5,n[1]*S-d[1]*H+r[1]*3.5]};
function spawnTraffic(){for(let k=0;k<80;k++){const d=pick(DIRS),i=clamp(Math.round(player.x/S+R(-3,3)),0,N),j=clamp(Math.round(player.z/S+R(-3,3)),0,N);
 if(i+d[0]<0||i+d[0]>N||j+d[1]<0||j+d[1]>N)continue;const q=Math.random(),c=laneCar(q<.12?'taxi':q<.3?'bike':'civ',i,j,d);
 if(dist(c,player)<25||cars.some(o=>dist(o,c)<9))continue;return c}return null}
function populate(){
 for(let i=0;i<120;i++)peds.push(sidewalkPed());
 for(let i=0;i<36;i++){const c=spawnTraffic();if(c)cars.push(c)}
 for(let i=0;i<60;i++){const b=pick(i<16?nearBlocks(140):blocks);cars.push(makeCar(b.x0+b.w*R(.2,.8),b.z0-1,Math.PI/2,'civ'))}
 cars.push(makeCar(player.x+4,player.z,0,'civ'));cars.push(makeCar(player.x,player.z+7,0,'bike'));
 for(let i=0;i<30;i++){const b=pick(i<8?nearBlocks(140):blocks);cars.push(makeCar(b.x0+b.w*R(.2,.8),b.z0+b.w+1,Math.PI/2,'bike'))}
 for(const z of PIERS)for(const e of [-10,10]){const b=makeCar(PEND+18,z+e,-Math.PI/2,'boat');b.col=pick(CARCOL);cars.push(b)}
 cars.push(makeCar(PAD.i*S+H+20,PAD.j*S+H+20,0,'heli'));
 {const rz=(AIR.j1+.5)*S;for(let k=0;k<3;k++)cars.push(makeCar(AIR.i0*S+14+k*16,rz,Math.PI/2,'plane'));for(let k=0;k<3;k++)cars.push(makeCar(AIR.i0*S+30+k*30,AIR.j0*S+20,0,k?'heli':'plane'))}
 {const p=makePed(sal.x,sal.z,'clerk');p.type='story';p.name='Sal';p.a=-Math.PI/2;p.shirt=[.95,.95,.95];peds.push(p)}
 for(const k of clerks){const p=makePed(k.x,k.z,'clerk');p.a=k.face>0?0:Math.PI;p.type=k.type;p.home=k;if(k.type==='cop')p.shirt=[.12,.18,.45];if(k.type==='hosp')p.shirt=white();peds.push(p)}
}

/* ---------- sound ---------- */
let ac,eng,engG,noiseBuf,siren,rotor,rain;
function initAudio(){try{ac=new AudioContext();noiseBuf=ac.createBuffer(1,ac.sampleRate*.4,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 eng=ac.createOscillator();eng.type='sawtooth';engG=ac.createGain();engG.gain.value=0;const f=ac.createBiquadFilter();f.frequency.value=400;eng.connect(f).connect(engG).connect(ac.destination);eng.start();
 const chan=(type,freq)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=freq;g.gain.value=0;o.connect(g).connect(ac.destination);o.start();return{o,g}};siren=chan('square',600);rotor=chan('triangle',42);
 const n=ac.createBufferSource(),nf=ac.createBiquadFilter();rain=ac.createGain();n.buffer=noiseBuf;n.loop=true;nf.type='highpass';nf.frequency.value=2500;rain.gain.value=0;n.connect(nf).connect(rain).connect(ac.destination);n.start()}catch(e){ac=null}}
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
function autoTarget(src,face,g){let best=null,bs=1e9;
 for(const p of peds){if(p.state==='dead'||p.kind==='clerk')continue;const d=dist(src,p);if(d>g.range)continue;
  const off=Math.abs(angDiff(Math.atan2(p.x-src.x,p.z-src.z),face));if(off>.7||!los(src,p))continue;
  const hostile=p.state==='fight'||p.kind==='gang'||(job&&job.targets&&job.targets.includes(p));const s=d+off*30-(hostile?25:0);if(s<bs){bs=s;best=p}}return best}
function drawSights(){if(!started||player.hp<=0)return;
 const cross=(p,r,col)=>{if(!p)return;lx.save();lx.translate(p[0],p[1]);for(const [w,c] of [[5,'#000a'],[2,col]]){lx.strokeStyle=c;lx.lineWidth=w;lx.beginPath();lx.arc(0,0,r,0,7);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){lx.moveTo(a*r*.45,b*r*.45);lx.lineTo(a*r*1.55,b*r*1.55)}lx.stroke()}lx.fillStyle=col;lx.fillRect(-1.5,-1.5,3,3);lx.restore()};
 const c=player.car;
 if(flies(c)){const t=aimPoint(c),p=project(t.x,t.y,t.z);cross(p,18,t.hot?'#f33':'#7f7');
  if(p){lx.fillStyle=t.hot?'#f66':'#cfc';lx.font='bold 11px sans-serif';lx.fillText(Math.round(Math.hypot(t.x-c.x,t.z-c.z,(c.y||0)-t.y))+'m'+(t.hot?'  LOCK':''),p[0],p[1]+42)}}
 else if(player.gun>0&&!(job&&job.type==='race')){const src=c||player,t=autoTarget(src,c?yaw:player.a,GUNS[player.gun]);if(t)cross(project(t.x,1.5,t.z),11,'#f55')}}
function shoot(){const g=GUNS[player.gun];if(player.cd>0||player.hp<=0)return;
 if(flies(player.car)){const c=player.car;player.cd=.8;bang(.5,900,.3);
  rockets.push(missileFrom(c));return}
 if(player.ammo[player.gun]<=0){msg('Out of ammo');player.cd=.5;return}
 player.cd=g.cd;const src=player.car||player;
 /* auto-aim at the best target near the facing direction */
 const face=player.car?yaw:player.a,best=autoTarget(src,face,g);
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
/* one step of a rocket; true once it should explode (shared with the crosshair, so the sight is exact) */
function stepRocket(r,dt,targets,people){for(let i=0;i<4;i++){const st=45*dt/4,nx=r.x+Math.sin(r.a)*st,nz=r.z+Math.cos(r.a)*st,o={x:nx,z:nz},air=r.vy!==undefined;r.left-=st;if(air)r.y+=r.vy*dt/4;
  if(r.left<=0||(air?r.y<=.2||r.y<roofAt(nx,nz):wallDist(r.x,r.z,Math.sin(r.a),Math.cos(r.a),st+.6)<st+.6))return true;
  if((!air||r.y<2.5)&&(people.some(p=>p.state!=='dead'&&p.kind!=='clerk'&&dist(p,o)<1)||targets.some(c=>c!==r.own&&!c.dead&&dist(c,o)<2&&!((c.y||0)>3))))return true;
  r.x=nx;r.z=nz}return false}
function updateRockets(dt){rockets=rockets.filter(r=>{if(stepRocket(r,dt,cars,peds)){explode(r.x,r.z);return false}return true})}
const missileFrom=c=>{const y=c.y||0;return{x:c.x+Math.sin(c.a)*4,y:y+.8,z:c.z+Math.cos(c.a)*4,a:c.a,vy:-(y+.8)/1.1,left:80,own:c}};
function aimPoint(c){const r=missileFrom(c),close=o=>Math.abs(o.x-c.x)<90&&Math.abs(o.z-c.z)<90,t=cars.filter(close),q=peds.filter(close);
 for(let i=0;i<90&&!stepRocket(r,1/30,t,q);i++);
 const hot=q.some(p=>p.state!=='dead'&&p.kind!=='clerk'&&dist(p,r)<7)||t.some(o=>o!==c&&!o.dead&&dist(o,r)<6);
 return{x:r.x,y:Math.max(.2,r.y),z:r.z,hot}}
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
 if(c.y<4&&c.x>-H){const q={x:c.x,z:c.z};if(collide(q,2)){if(Math.abs(c.v)>20){damageCar(c,999);return}c.x=q.x;c.z=q.z;c.v*=.5}}
 c.x=clamp(c.x,SEA,SIZE+H);c.z=clamp(c.z,-H,SIZE+H);if(c.x<-H&&c.y<.6)c.y=.6;
 if(mine&&(c.x<=SEA||c.x>=SIZE+H||c.z<=-H||c.z>=SIZE+H))c.a+=2*dt;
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
  if(!flies(c)&&(c.y||0)>.5)return;
  if(flies(c)&&c.x<-H){msg('You cannot get out over water');return}
  if(c.kind==='boat'){const pz=PIERS.find(z=>Math.abs(c.z-z)<15&&c.x>PEND-6);
   if(pz===undefined&&c.x<-H-9){msg('Pull up to a pier or the shore first');return}
   c.driver=null;c.v=0;player.car=null;if(pz!==undefined){player.x=clamp(c.x,PEND+2,-H);player.z=pz}else{player.x=-H+1.5;player.z=c.z}return}
  c.driver=null;c.v*=.3;player.car=null;const side=flies(c)?3.4:2.4;player.x=c.x+Math.cos(c.a)*side;player.z=c.z-Math.sin(c.a)*side;collide(player,.5);return}
 let best=null,bd=4.2;for(const c of cars){const d=dist(player,c)-(flies(c)?2:c.kind==='boat'?4:0);if((c.y||0)>1)continue;if(!c.dead&&d<bd){bd=d;best=c}}
 if(!best){msg('No vehicle nearby');return}
 if(best.driver==='ai'){const p=makePed(best.x-Math.cos(best.a)*2.4,best.z+Math.sin(best.a)*2.4,best.kind==='cop'?'cop':'civ');
  p.state=best.kind==='cop'?'fight':'flee';collide(p,.5);peds.push(p);crime(best.kind==='cop'?2:.6);scare(best.x,best.z)}
 best.driver='player';best.wp=[];player.car=best;yaw=best.a;if(flies(best))msg(best.kind==='plane'?'Push up to speed past 25, then hold UP':'Hold UP to lift off. FIRE launches missiles',5)}
const TALK={civ:["Happy New Year! Nearly, anyway.","You lost, pal?","Traffic in this city is a joke.","Best burgers are at the Burger Barn.","I didn't see anything. Ever.","The Job Office pays cash, if you're hungry.","Watch the red shirts. They bite.","Cops lose interest if you stay out of sight."],
 flee:["Get away from me!","Somebody call the cops!","Please, I've got a cat!"],gang:["This is our block.","Keep walking."],cop:["Move along.","I've got my eye on you."]};
function closeShop(){if(shopEl){shopEl.remove();shopEl=null}}
function openMenu(title,rows){closeShop();shopEl=document.createElement('div');shopAt={x:player.x,z:player.z};
 shopEl.style.cssText='position:fixed;left:20%;right:20%;top:8px;bottom:8px;background:#111e;border:2px solid #fc3;border-radius:12px;padding:8px;z-index:8;overflow-y:auto;touch-action:pan-y;text-align:center';
 const row=(text,fn)=>{const d=document.createElement('div');d.textContent=text;d.style.cssText='background:#fff2;border-radius:8px;padding:9px;margin:4px;touch-action:pan-y';d.onclick=fn;shopEl.appendChild(d)};
 row('✕ CLOSE  •  '+title+'  •  you have $'+player.money,closeShop);for(const [t,f] of rows)row(t,f);document.body.appendChild(shopEl)}
function openShop(){openMenu('AMMO SHACK',SHOP.map(([name,cost,gun,n])=>[name+'  —  $'+cost,()=>{if(player.money<cost){say('"Come back with $'+cost+'."');return}
  player.money-=cost;if(gun){player.ammo[gun]+=n;player.gun=gun}else player.armor=100;say('Sold: '+name);save();openShop()}]))}
function use(){const rc=RACES.find(r=>dist(player,r)<14);if(rc&&!(job&&job.type==='race')){startRace(rc);return}
 if(player.car){msg('Get out of the vehicle first');return}
 let t=null,bd=6;for(const p of peds){if(p.state==='dead')continue;const d=dist(player,p);if(d<(p.kind==='clerk'?5:3)&&d<bd){bd=d;t=p}}
 const hb=inside(player);if(!t&&hb&&hb.price){houseMenu(hb);return}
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
STORY.push(
 {title:'SEA LEGS',line:'Chapter two, boss. Take a boat from the pier out to my contact on the water.',pay:2500,make(){return{type:'go',car:'boat',x:-140,z:5*S,text:'Take a boat from a west pier to the marker at sea'}}},
 {title:'EYES IN THE SKY',line:'Fly a chopper over the airport and look around.',pay:3500,make(){return{type:'go',car:'heli',x:(AIR.i0+2.5)*S,z:(AIR.j0+.5)*S,text:'Fly a helicopter to the marker at the airport'}}},
 {title:'SPEED KING',line:'Some kids say they are faster than you. I bet money they are not.',pay:2000,make(){return null}},
 {title:'HOME SWEET HOME',line:'A king needs a roof. Buy yourself a house, any house.',pay:5000,make(){const b=buildings.find(b=>b.price);return{type:'house',x:b.x,z:b.doorz+b.face*1.5,text:'Buy a house (go inside a HOUSE FOR SALE and press USE)'}}});
function passStory(){story++;if(story<STORY.length)say('Go see Sal (★) for the next mission.',5);else say('You are the King of Block City!',8)}
function dropStoryPeds(){peds=peds.filter(p=>!p.job)}
function startStory(){if(job&&!job.story){say('Sal: "Finish your side job first."');return}
 const m=STORY[story];if(!m){say('Sal: "You run this city now, boss."');return}
 dropStoryPeds();if(m.title==='SPEED KING'){startRace(RACES[0],true);job.pay+=m.pay;say('Sal: "'+m.line+'"',6);return}
 job=m.make();Object.assign(job,{story:true,pay:m.pay,left:Infinity,killed:0});job.text=m.title+': '+job.text;msg(m.title,4);say('Sal: "'+m.line+'"',7);save()}
let jobN=0;
function randomSpot(){let p;do{const b=pick(nearBlocks(300));p={x:b.x0+b.w/2,z:b.z0-1.5}}while(dist(p,player)<90);return p}
function startJob(){const k=jobN++%3,p=randomSpot();
 if(k===0){job={type:'go',text:'DELIVERY: drive a car to the yellow marker',x:p.x,z:p.z,car:true,pay:350,left:90}}
 else if(k===1){const t=[];for(let i=0;i<4;i++){const e=makePed(p.x+R(-6,6),p.z+R(-1,1),'gang');e.job=true;t.push(e);peds.push(e)}job={type:'hit',text:'TURF WAR: take out the 4 red shirts',x:p.x,z:p.z,targets:t,killed:0,pay:600,left:180}}
 else job={type:'go',text:'HOT RIDE: get a taxi to the marker',x:p.x,z:p.z,car:'taxi',pay:500,left:150};
 say('"'+job.text+'. Pays $'+job.pay+'."',5)}
function updateJob(dt){if(!job)return;if(job.type==='race')return updateRace(dt);job.left-=dt;
 if(job.left<=0){msg('JOB FAILED: out of time');job=null;return}
 let done=false;
 if(job.type==='hit'){done=job.targets.every(p=>p.state==='dead'||!peds.includes(p))}
 else if(job.type==='house')done=houses.length>0;
 else if(job.type==='heist')done=job.robbed&&!wanted;
 else if(job.car===false)done=!player.car&&dist(player,job)<4;
 else if(player.car&&dist(player.car,job)<(job.car==='boat'||job.car==='heli'?14:5)&&(job.car===true||player.car.kind===job.car))done=true;
 if(done){player.money+=job.pay;msg((job.story?'MISSION PASSED +$':'JOB COMPLETE +$')+job.pay,4);if(job.story)passStory();job=null;save()}}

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
 const ahead=o=>{const rx=o.x-c.x,rz=o.z-c.z,al=rx*fx+rz*fz;return al>0&&al<8&&Math.abs(rx*fz-rz*fx)<1.9};
 if(!direct&&(cars.some(o=>o!==c&&ahead(o))||(!chase&&(peds.some(p=>p.state!=='dead'&&ahead(p))||(!player.car&&ahead(player))))))max=0;
 c.v+=clamp(max-c.v,-30*dt,9*dt);
 /* un-jam */
 c.stuck=Math.abs(c.v)<.5?c.stuck+dt:0;if(c.stuck>6){c.x+=fx*4;c.z+=fz*4;c.stuck=0}}
function updateCar(c,dt){
 if(c.dead){c.dead-=dt;c.y=Math.max(0,(c.y||0)-30*dt);return}
 if(flies(c))return updateAir(c,dt);
 if(c.kind==='boat')return updateBoat(c,dt);
 if(c.driver==='race')updateRacer(c,dt);
 if(c.y>0){c.vy-=22*dt;c.y+=c.vy*dt;c.air+=dt;c.x+=Math.sin(c.a)*c.v*dt;c.z+=Math.cos(c.a)*c.v*dt;
  if(c.y<3){const q={x:c.x,z:c.z};if(collide(q,1.2)){c.x=q.x;c.z=q.z;c.v*=.6}}
  if(c.y<=0){c.y=0;bang(.4,300,.2);if(c.driver==='player'&&c.air>.7){const b=Math.round(c.air*150);player.money+=b;msg('STUNT! '+c.air.toFixed(1)+'s in the air  +$'+b);save()}}return}
 for(const r of RAMPS){const dx=c.x-r.x,dz=c.z-r.z,al=dx*Math.sin(r.a)+dz*Math.cos(r.a),lat=dx*Math.cos(r.a)-dz*Math.sin(r.a);
  if(Math.abs(lat)<3.8&&al>-1&&al<4&&c.v>13&&Math.cos(c.a-r.a)>.75){c.y=1.9;c.vy=c.v*.37;c.air=0;return}}
 if(c.driver==='ai')updateDriver(c,dt);
 else if(c.driver==='player'){const gas=input.y,brake=input.run;
  const bike=c.kind==='bike';
  if(brake)c.v-=clamp(c.v,-34*dt,34*dt);else if(gas>.15)c.v+=(c.v<0?30:bike?22:14)*gas*dt;else if(gas<-.15)c.v+=(c.v>0?30:9)*gas*dt;else c.v*=1-.7*dt;
  c.v=clamp(c.v,-9,bike?37:MODELS[c.model].top);c.a-=input.x*(bike?3:2.3)*dt*clamp(c.v/9,-1,1)}
 else if(c.driver!=='race'){c.v*=1-2*dt}
 c.x+=Math.sin(c.a)*c.v*dt;c.z+=Math.cos(c.a)*c.v*dt;
 let hit=false;
 const thin=c.kind==='bike';
 for(const off of thin?[.7,-.7]:[1.4,0,-1.4]){const q={x:c.x+Math.sin(c.a)*off,z:c.z+Math.cos(c.a)*off},ox=q.x,oz=q.z;if(collide(q,thin?.6:1.15)){hit=true;c.x+=q.x-ox;c.z+=q.z-oz}}
 if(hit){if(Math.abs(c.v)>9){if(c.driver==='player'){damageCar(c,(Math.abs(c.v)-9)*1.1);bang(.3,400,.15)}}c.v*=c.driver==='ai'?.8:.55}
  for(const o of cars){if(o===c||(o.y||0)>2||Math.abs(o.x-c.x)>7||Math.abs(o.z-c.z)>7)continue;
  const ends=k=>k.kind==='bike'?[.6,-.6]:flies(k)||k.kind==='boat'?[0]:[1.25,-1.25],rad=k=>k.kind==='bike'?.65:flies(k)?1.8:1.12;
  let deep=0,ex=0,ez=0;for(const a of ends(c))for(const b of ends(o)){const dx=c.x+Math.sin(c.a)*a-o.x-Math.sin(o.a)*b,dz=c.z+Math.cos(c.a)*a-o.z-Math.cos(o.a)*b,d=Math.hypot(dx,dz),pen=rad(c)+rad(o)-d;if(pen>deep&&d>.01){deep=pen;ex=dx/d;ez=dz/d}}
  if(!deep)continue;const push=deep/2;c.x+=ex*push;c.z+=ez*push;o.x-=ex*push;o.z-=ez*push;
  const imp=Math.abs(c.v),mine=c.driver==='player'||o.driver==='player';if(imp>8){if(mine){damageCar(o,imp*.7);damageCar(c,imp*.35);bang(.4,600,.2)}o.v=c.v*.5;c.v*=.5;if(c.driver==='player'&&o.kind==='cop')crime(.5)}}
 if(Math.abs(c.v)>4){for(const p of peds)if(p.state!=='dead'&&p.kind!=='clerk'&&dist(c,p)<1.8){hurtPed(p,Math.abs(c.v)*6,c.driver==='player');scare(c.x,c.z)}
  if(!player.car&&dist(c,player)<1.8){hurtPlayer(Math.abs(c.v)*1.5);player.x+=Math.sin(c.a)*2;player.z+=Math.cos(c.a)*2;collide(player,.5)}}}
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
  if(collide(p,.45)&&Math.hypot(p.x-ox,p.z-oz)<speed*dt*.4){p.x+=Math.cos(aim)*speed*dt;p.z-=Math.sin(aim)*speed*dt;collide(p,.45)}p.walk+=speed*dt*2;
  p.jam=Math.hypot(p.x-ox,p.z-oz)<speed*dt*.5?(p.jam||0)+dt:0;
  if(p.jam>2&&p.state==='walk'&&p.path){p.jam=0;if(dist(p,player)>45){const q=sidewalkPed();Object.assign(p,{x:q.x,z:q.z,path:q.path,pi:q.pi})}else p.pi=(p.pi+1)%4}}}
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
 if(cars.length>220){const i=cars.findIndex(c=>!c.driver&&!c.keep&&!flies(c)&&c.kind!=='boat'&&dist(c,player)>150);if(i>=0)cars.splice(i,1)}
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
const qb=document.createElement('div');qb.style.cssText='position:fixed;left:10px;top:136px;background:#0007;border:1px solid #fff8;border-radius:8px;padding:5px 8px;font-size:11px';
const qLabel=()=>qb.textContent='GFX: '+(high?'HIGH':'FAST');qLabel();document.body.insertBefore(qb,$('start'));
const setQuality=v=>{high=v;qLabel();try{localStorage.setItem('bchq',v?'high':'low')}catch(e){}};
qb.addEventListener('pointerdown',e=>{e.preventDefault();setQuality(!high)});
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
 updateRockets(dt);if(shopEl&&(player.car||dist(player,shopAt)>6))closeShop();
 updateSky(dt);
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
 if(ac&&siren){const cop=wanted&&cars.some(c=>c.kind==='cop'&&c.driver==='ai'&&dist(c,player)<70);siren.g.gain.value=cop?.018:0;siren.o.frequency.value=(time*2|0)%2?620:820;
  rotor.g.gain.value=player.car&&player.car.kind==='heli'?.09*(.55+.45*Math.sin(time*38)):0;rain.gain.value=weather===1?.05:0}
 if(ac){const c=player.car;engG.gain.value=c?.05:0;eng.frequency.value=c?45+Math.abs(c.v)*6:45}
}
function drawBike(c){const b=(ox,oy,oz,sx,sy,sz,col)=>box(c.x,0,c.z,c.a,ox,oy,oz,sx,sy,sz,col),blk=[.07,.07,.08];
 b(0,.45,.95,.22,.85,.85,blk);b(0,.45,-.95,.22,.85,.85,blk);b(0,.75,0,.5,.45,1.6,c.col);b(0,1.02,-.35,.45,.18,.8,blk);
 b(0,1.05,.75,.16,.8,.16,[.5,.5,.55]);b(0,1.45,.75,1,.12,.12,blk);b(0,1.15,.95,.28,.22,.12,[1,1,.75]);
 if(c.driver){const me=c.driver==='player',shirt=me?[.1,.75,.7]:[.3,.3,.34];
  b(-.3,.95,0,.24,.3,.8,[.16,.18,.28]);b(.3,.95,0,.24,.3,.8,[.16,.18,.28]);b(0,1.55,-.15,.7,.75,.4,shirt);b(0,1.65,.35,.9,.18,.65,shirt);b(0,2.17,0,.5,.48,.5,me?SKIN[1]:[.8,.1,.1])}}
const carMeshes=new Map();
function carMesh(c){const key=c.model+c.kind+c.col;if(carMeshes.has(key))return carMeshes.get(key);
 const a=[],col=c.col,low=col.map(v=>v*.6),glass=[.32,.45,.58],black=[.06,.06,.07],chrome=[.75,.77,.8],m=c.model;
 const S_={sedan:{y:1.08,cab:[-1.35,.95,-.85,.3,1.78],wr:.46},sports:{y:.94,cab:[-1.25,.65,-.6,-.05,1.46],wr:.46},
   suv:{y:1.28,cab:[-2.2,.95,-2.05,.45,2.15],wr:.54},pickup:{y:1.2,cab:[-.3,1.15,-.2,.6,2.05],wr:.54}}[m],y=S_.y,[c0,c1,t0,t1,cy]=S_.cab;
 hex(a,-2.25,2.25,.34,2.12,-2.32,2.34,.62,2.24,low,12);                 /* sill */
 hex(a,-2.32,2.34,.62,2.24,-2.3,2.22,y-.14,2.2,col,12);                 /* flanks */
 hex(a,-2.3,2.22,y-.14,2.2,-2.2,1.95,y,2.02,col,12);                    /* shoulder and sloping nose */
 hex(a,c0,c1,y,1.98,t0,t1,cy,1.66,glass,9);                             /* glasshouse */
 hex(a,t0-.02,t1+.02,cy,1.7,t0+.08,t1-.1,cy+.1,1.52,col,12);            /* roof */
 for(const x of [-1,1]){const pill=(zb,zt)=>{const q=[];hex(q,zb-.07,zb+.07,y,.07,zt-.07,zt+.07,cy,.07,col,12);for(let i=0;i<q.length;i+=10){const f=(q[i+1]-y)/(cy-y);q[i]+=x*(.99-.16*f)}a.push(...q)};
  pill(c0,t0);pill((c0+c1)/2,(t0+t1)/2);pill(c1,t1);
  addBox(a,x*1.18,y+.1,c1-.1,.22,.16,.2,col,12);addBox(a,x*1.121,y-.3,c1*.2,.012,.07,.3,chrome,12);addBox(a,x*1.118,.9,-.1,.008,y-.4,.025,black)}
 if(m==='pickup'){for(const x of [-1.02,1.02])addBox(a,x,y+.18,-1.35,.14,.36,1.9,col,12);addBox(a,0,y+.18,-2.24,2.1,.36,.14,col,12)}
 if(m==='sports'){for(const x of [-.75,.75])addBox(a,x,y+.14,-2,.1,.28,.14,black);addBox(a,0,y+.3,-2.05,2.1,.07,.42,col,12);addBox(a,0,y+.012,1.45,.3,.01,1,[.95,.95,.95],12)}
 if(m==='suv')for(const x of [-.66,.66])addBox(a,x,cy+.18,(t0+t1)/2,.08,.08,t1-t0-.3,black);
 addBox(a,0,.5,2.34,2.16,.26,.16,black);addBox(a,0,.5,-2.33,2.16,.26,.16,black);addBox(a,0,y-.34,2.335,.9,.24,.04,black);
 for(let k=-1;k<=1;k++)addBox(a,0,y-.34+k*.07,2.36,.86,.018,.02,chrome,12);
 for(const x of [-.76,.76]){addBox(a,x,y-.28,2.325,.5,.2,.05,[1,.97,.82],11);addBox(a,x,y-.28,-2.315,.52,.18,.05,[.85,.06,.05],11)}
 addBox(a,0,.66,2.43,.55,.15,.02,[.95,.95,.9]);addBox(a,0,.76,-2.35,.55,.16,.02,[.95,.85,.3]);
 /* round wheels with rims */
 const wr=S_.wr,disc=(x,z,r,wd,cl,mt)=>{const n=16;for(let i=0;i<n;i++){const p=j=>[Math.sin(j/n*6.2832),Math.cos(j/n*6.2832)],A=p(i),B=p(i+1);
   const V=(s,q,nn)=>a.push(x+s*wd/2,wr+q[0]*r,z+q[1]*r,...nn,...cl,mt);
   for(const s of [-1,1]){V(s,[0,0],[s,0,0]);V(s,A,[s,0,0]);V(s,B,[s,0,0])}
   const nA=[0,A[0],A[1]],nB=[0,B[0],B[1]];V(-1,A,nA);V(1,A,nA);V(1,B,nB);V(-1,A,nA);V(1,B,nB);V(-1,B,nB)}};
 for(const x of [-1.06,1.06])for(const z of [-1.5,1.48]){disc(x*1.005,z,wr+.1,.18,black,0);disc(x*1.06,z,wr,.34,[.09,.09,.1],0);disc(x*1.22,z,wr*.6,.04,chrome,12);disc(x*1.235,z,wr*.16,.03,black,0);
  for(const [dy,dz] of [[wr*.36,0],[-wr*.36,0],[0,wr*.36],[0,-wr*.36]])addBox(a,x*1.245,wr+dy,z+dz,.012,.09,.09,black)}
 if(c.kind==='cop'){for(const x of [-1.125,1.125])addBox(a,x,.85,-.2,.012,.42,1.7,[.95,.95,.97],12);addBox(a,0,cy+.16,(t0+t1)/2,1.3,.08,.4,black)}
 if(c.kind==='taxi'){addBox(a,0,cy+.27,(t0+t1)/2,.8,.28,.34,[1,.95,.5],11);for(const x of [-1.125,1.125])for(let k=0;k<10;k++)addBox(a,x,.9,-1+k*.22,.012,.11,.11,k%2?black:[.95,.95,.95])}
 const out=mesh(a);carMeshes.set(key,out);return out}
function drawCar(c){if(flies(c))return drawAir(c);if(c.kind==='bike')return drawBike(c);if(c.kind==='boat')return drawBoat(c);
 const y=c.y||0;drawMesh(carMesh(c),c.x,y,c.z,c.a);
 if(c.kind==='cop'){const f=(time*6|0)%2,h=c.model==='sedan'?2.06:2.4;box(c.x,y,c.z,c.a,-.4,h,-.3,.5,.18,.32,f?[1,0,0]:[.3,0,0],f);box(c.x,y,c.z,c.a,.4,h,-.3,.5,.18,.32,f?[0,0,.3]:[.1,.3,1],!f)}}
let boatMesh;
function drawBoat(c){if(!boatMesh){const a=[],w=[.95,.95,.97],red=[.8,.15,.12];
  hex(a,-2.8,1.4,-.2,1.7,-3,1.6,.7,2.7,w,12);hex(a,1.4,2.4,-.2,1.7,1.6,3.9,.7,.15,w,12);hex(a,1.4,1.6,-.2,1.7,1.4,1.6,.7,2.7,w,12);
  addBox(a,0,.45,-.6,2.73,.16,4.6,red,12);addBox(a,0,.75,-.7,2.3,.08,4.2,[.65,.45,.28],7);hex(a,.3,1.4,.75,2.1,.1,.7,1.45,1.8,[.35,.5,.65],9);
  addBox(a,0,1,-1.4,1.6,.5,.7,red,3);addBox(a,0,.6,-3.1,.7,1,.4,[.15,.15,.17]);boatMesh=mesh(a)}
 const bob=Math.sin(time*2+c.x*.3)*.07;drawMesh(boatMesh,c.x,bob,c.z,c.a);
 if(Math.abs(c.v)>6)for(let k=1;k<6;k++)box(c.x,0,c.z,c.a,Math.sin(k*3+time*9)*.3*k,-.22,-3-k*1.3,.5+k*.35,.04,.7,[.85,.93,1]);
 if(c.driver==='player'){box(c.x,bob,c.z,c.a,0,1.35,-.7,.7,.75,.4,[.1,.75,.7]);box(c.x,bob,c.z,c.a,0,2,-.7,.45,.45,.45,SKIN[1])}}
function updateBoat(c,dt){const mine=c.driver==='player',gas=mine?input.y:0;
 if(mine&&input.run)c.v-=c.v*2*dt;else if(Math.abs(gas)>.15)c.v+=(gas>0?12:8)*gas*dt;else c.v*=1-.6*dt;
 c.v=clamp(c.v,-7,30);if(mine)c.a-=input.x*1.6*dt*clamp(c.v/8,-1,1);
 c.x+=Math.sin(c.a)*c.v*dt;c.z+=Math.cos(c.a)*c.v*dt;
 const x=clamp(c.x,SEA,-H-3),z=clamp(c.z,-H,SIZE+H);if(x!==c.x||z!==c.z){c.x=x;c.z=z;c.v*=.5}
 for(const p of PIERS)if(c.x>PEND-2&&Math.abs(c.z-p)<7.8){c.z=p+(c.z<p?-7.8:7.8);c.v*=.6}}

/* ---------- rounded shapes ---------- */
function makeShape(kind){const a=[],N_=12,v=(x,y,z,nx,ny,nz)=>a.push(x,y,z,nx,ny,nz,1,1,1,0);
 if(kind==='cyl')for(let i=0;i<N_;i++){const A=i/N_*6.2832,B=(i+1)/N_*6.2832,p=(q,y,r)=>v(Math.sin(q)*r,y,Math.cos(q)*r,Math.sin(q),0,Math.cos(q));
  p(A,-.5,.5);p(B,-.5,.5);p(B,.5,.5);p(A,-.5,.5);p(B,.5,.5);p(A,.5,.5);
  for(const y of [-.5,.5]){v(0,y,0,0,y*2,0);v(Math.sin(A)/2,y,Math.cos(A)/2,0,y*2,0);v(Math.sin(B)/2,y,Math.cos(B)/2,0,y*2,0)}}
 else for(let j=0;j<8;j++)for(let i=0;i<N_;i++){const p=(i,j)=>{const t=j/8*Math.PI,q=i/N_*6.2832,x=Math.sin(t)*Math.sin(q),y=Math.cos(t),z=Math.sin(t)*Math.cos(q);v(x/2,y/2,z/2,x,y,z)};p(i,j);p(i+1,j);p(i+1,j+1);p(i,j);p(i+1,j+1);p(i,j+1)}
 return mesh(a)}
let cyl,ball,shadowing=false;
/* shape hung from a pivot (ox,oy,oz) inside the body frame, swung forward by pitch, centred `drop` below the pivot */
function limb(shape,x,y,z,yaw,ox,oy,oz,pitch,drop,sx,sy,sz,col){
 if(bound!==shape){bind(shape);bound=shape}
 const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),lz=oz+drop*sp,ly=oy-drop*cp;
 M[0]=c*sx;M[1]=0;M[2]=-s*sx;M[3]=0;
 M[4]=-s*sp*sy;M[5]=cp*sy;M[6]=-c*sp*sy;M[7]=0;
 M[8]=s*cp*sz;M[9]=sp*sz;M[10]=c*cp*sz;M[11]=0;
 M[12]=x+c*ox+s*lz;M[13]=y+ly;M[14]=z-s*ox+c*lz;M[15]=1;
 gl.uniformMatrix4fv(U.m,false,M);gl.uniform3f(U.tint,col[0],col[1],col[2]);gl.uniform1f(U.um,-1);gl.drawArrays(gl.TRIANGLES,0,shape.n)}
const PANTS=[[.16,.18,.28],[.22,.22,.24],[.45,.36,.25],[.12,.12,.13],[.25,.35,.55]],HAIR=[[.12,.08,.05],[.35,.2,.08],[.75,.6,.3],[.05,.05,.05],[.55,.55,.57]];
function drawPed(p,shirt,skin,gun){
 const look=p.look??(p.look=Math.random()*20|0),pants=p.kind==='cop'?[.08,.1,.22]:PANTS[look%5],hair=HAIR[(look>>2)%5],shoe=[.08,.06,.05];
 const L=(sh,ox,oy,oz,pit,drop,sx,sy,sz,col)=>limb(sh,p.x,p.y||.1,p.z,p.a,ox,oy,oz,pit,drop,sx,sy,sz,col);
 if(p.state==='dead'){L(cube,0,.03,0,0,0,1.5,.02,1.6,[.35,0,0]);L(ball,0,.28,.1,0,0,.75,.45,1.1,shirt);L(ball,0,.3,.95,0,0,.46,.42,.46,skin);
  for(const x of [-.22,.22])L(cyl,x,.2,-.45,1.5708,.45,.27,.9,.27,pants);for(const x of [-.6,.6])L(cyl,x,.2,.5,1.2*-x,.3,.18,.75,.18,skin);return}
 const moving=p===player?player.walk>0:p.state!=='walk'||!!p.path,s=moving?Math.sin(p.walk||0)*.65:0,far=shadowing||Math.abs(p.x-player.x)>28||Math.abs(p.z-player.z)>28;
 for(const [x,d] of [[-.19,1],[.19,-1]]){L(cyl,x,.95,0,s*d,.43,.29,.88,.29,pants);if(!far)L(cube,x,.95,0,s*d,.88,.27,.17,.44,shoe)}
 L(cyl,0,1.28,0,0,0,.78,.74,.46,shirt);
 if(!far){L(ball,0,1.62,0,0,0,.82,.36,.48,shirt);L(cube,0,.93,0,0,0,.66,.13,.4,[.1,.07,.05])}
 for(const [x,d] of [[-.5,-1],[.5,1]]){const aim=gun&&x<0?-1.5:s*d*.9,pitch=-aim;
  L(cyl,x,1.62,0,gun&&x<0?1.5:s*d*.9,.2,.22,.42,.22,shirt);L(cyl,x,1.62,0,gun&&x<0?1.5:s*d*.9,.55,.17,.34,.17,skin);if(!far)L(ball,x,1.62,0,gun&&x<0?1.5:s*d*.9,.76,.19,.19,.19,skin)}
 L(ball,0,1.97,0,0,0,.48,.52,.48,skin);L(ball,0,2.09,-.045,0,0,.54,.38,.54,p.kind==='cop'?[.08,.1,.3]:hair);
 if(p.kind==='cop'){L(cube,0,2.13,.24,0,0,.4,.05,.2,[.05,.05,.08]);if(!far)L(cube,.18,1.45,.24,0,0,.12,.14,.03,[.9,.75,.2])}
 if(!far){for(const x of [-.1,.1])L(cube,x,1.99,.235,0,0,.06,.06,.02,[.05,.04,.03]);L(cube,0,1.84,.225,0,0,.16,.03,.02,[.45,.2,.18])}
 if(gun){L(cube,-.5,1.62,.86,0,0,.12,.17,.5,[.07,.07,.08]);L(cube,-.5,1.52,.72,0,0,.1,.2,.14,[.07,.07,.08])}}
/* ---------- sky ---------- */
const skyProg=gl.createProgram();
gl.attachShader(skyProg,shader(gl.VERTEX_SHADER,`#version 300 es
out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,0.,1.);}`));
gl.attachShader(skyProg,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec2 q;uniform vec3 fwd,rt,up,sky;uniform float asp,night,cloud,time;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(fwd+rt*q.x*asp*.613+up*q.y*.613);float e=max(d.y,0.);
 vec3 c=mix(sky,sky*vec3(.48,.62,.92),pow(e,.55));
 vec3 sd=normalize(vec3(.4,.35,.85));float s=max(dot(d,sd),0.);
 c+=(1.-night)*(1.-cloud)*(vec3(1.,.93,.7)*smoothstep(.9994,.9997,s)+vec3(.3,.22,.1)*pow(s,40.));
 c+=night*vec3(.85,.9,1.)*smoothstep(.9992,.9996,max(dot(d,normalize(vec3(-.5,.4,.7))),0.));
 if(d.y>0.){vec2 p=d.xz/(d.y+.12)*1.6+time*.006;float k=nz(p)*.6+nz(p*2.7)*.3+nz(p*6.1)*.1;
  c=mix(c,mix(vec3(1.),vec3(.16,.18,.25),night)*(1.-cloud*.4),smoothstep(.55-cloud*.25,.85,k)*min(e*6.,1.)*.85);
  c+=night*(1.-cloud)*step(.9975,h(floor(d.xz/(d.y+.3)*260.)))*.8*min(e*5.,1.);}
 o=vec4(c,1.);}`));
gl.linkProgram(skyProg);
const SU={};for(const k of ['fwd','rt','up','sky','asp','night','cloud','time'])SU[k]=gl.getUniformLocation(skyProg,k);
let camBasis=null;
function drawSky(env,aspect){gl.useProgram(skyProg);gl.disable(gl.DEPTH_TEST);const [x,y,z]=camBasis;
 gl.uniform3f(SU.fwd,-z[0],-z[1],-z[2]);gl.uniform3f(SU.rt,...x);gl.uniform3f(SU.up,...y);gl.uniform3f(SU.sky,...env.sky);gl.uniform1f(SU.asp,aspect);
 gl.uniform1f(SU.night,clamp(1-env.sun[0]*3,0,1));gl.uniform1f(SU.cloud,weather?.8:0);gl.uniform1f(SU.time,time);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.useProgram(prog)}
/* ---------- shadow map ---------- */
const SH=1400,depthTex=size=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
gl.activeTexture(gl.TEXTURE1);const shTex=depthTex(SH),dummyTex=depthTex(1),shFbo=gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER,shFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shTex,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
gl.activeTexture(gl.TEXTURE0);gl.uniform1i(U.sh,1);
const lightVP=new Float32Array(16);
function lightMatrix(cx,cz){const n=v=>{const l=Math.hypot(...v);return v.map(a=>a/l)},z=n([.4,1,.25]),x=n([z[2],0,-z[0]]),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 const R_=48,D=160,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],c=[cx,0,cz],step=2*R_/SH;
 const tx_=Math.round(dot(x,c)/step)*step,ty=Math.round(dot(y,c)/step)*step;   /* snap to texels so edges don't shimmer */
 lightVP.set([x[0]/R_,y[0]/R_,-z[0]/D,0, x[1]/R_,y[1]/R_,-z[1]/D,0, x[2]/R_,y[2]/R_,-z[2]/D,0, -tx_/R_,-ty/R_,dot(z,c)/D,1])}

/* ---------- ramps, races, houses, weather ---------- */
let rampMesh,race=null,day=10,weather=0,weatherT=120;
const RAMPS=[{x:2*S+60,z:3*S+3.5,a:Math.PI/2},{x:11*S,z:(AIR.j1+.5)*S,a:Math.PI/2},{x:12*S+30,z:(AIR.j1+.5)*S-7,a:-Math.PI/2},{x:5*S+3.5*-1,z:10*S+25,a:0},{x:9*S+25,z:6*S+3.5,a:Math.PI/2},{x:S*4-3.5,z:S*12+27,a:0}];
const loopRoute=(i0,j0,i1,j1)=>{const c=[[i0,j0],[i1,j0],[i1,j1],[i0,j1],[i0,j0]],out=[];for(let k=0;k<4;k++){const [a,b]=c[k],[d,e]=c[k+1],n=Math.ceil(Math.max(Math.abs(d-a),Math.abs(e-b))/2);for(let t=1;t<=n;t++)out.push({x:(a+(d-a)*t/n)*S,z:(b+(e-b)*t/n)*S})}return out};
const RACES=[{name:'DOWNTOWN SPRINT',pay:1500,box:[2,3,6,7]},{name:'EASTSIDE LOOP',pay:2500,box:[8,8,13,13]},{name:'HARBOUR RUN',pay:3000,box:[0,9,5,14]}]
 .map(r=>({...r,x:r.box[0]*S+14,z:r.box[1]*S+2,route:loopRoute(...r.box)}));
function startRace(r,story){if(job&&!story){msg('Finish your current job first');return}
 let c=player.car;if(!c||flies(c)||c.kind==='boat'){if(!story){msg('You need a car or bike to race');return}if(c)c.driver=null;c=makeCar(r.x,r.z+2,Math.PI/2,'civ','sports');c.driver='player';cars.push(c);player.car=c}
 c.x=r.x;c.z=r.z+2;c.a=yaw=Math.PI/2;c.v=0;c.y=0;
 const rivals=[0,1,2].map(k=>{const o=makeCar(r.x+(k===2?-7:5*(k+1)),r.z+(k===2?2:-1.5-k),Math.PI/2,'civ',pick(['sedan','sports','suv']));o.driver='race';o.cp=0;o.top=20+k*2.2;cars.push(o);return o});
 job={type:'race',story:!!story,r,rivals,cp:0,count:3.5,pay:r.pay,left:150,text:r.name}}
function updateRacer(c,dt){if(!job||job.type!=='race'||!job.rivals.includes(c)){c.driver=null;c.gone=true;return}
 const t=job.r.route[c.cp];if(!t||job.count>0){c.v=0;return}
 const dx=t.x-c.x,dz=t.z-c.z,d=Math.hypot(dx,dz),corner=d<22?11:c.top;
 c.a+=clamp(angDiff(Math.atan2(dx,dz),c.a),-3*dt,3*dt);c.v+=clamp(corner-c.v,-25*dt,11*dt);
 if(d<11&&++c.cp>=job.r.route.length)job.lost=true;
 c.stuck=Math.abs(c.v)<3?c.stuck+dt:0;if(c.stuck>3){c.x+=dx/d*6;c.z+=dz/d*6;c.stuck=0}}
function updateRace(dt){const j=job;
 if(j.count>0){const n=Math.ceil(j.count);j.count-=dt;msg(j.count>0?String(Math.min(3,n)):'GO!',.8);if(player.car)player.car.v=0;return}
 j.left-=dt;const t=j.r.route[j.cp];if(t&&player.car&&dist(player.car,t)<14)j.cp++;
 const place=1+j.rivals.filter(o=>o.cp>j.cp).length;j.text=j.r.name+'  •  checkpoint '+j.cp+'/'+j.r.route.length+'  •  place '+place;
 if(j.cp>=j.r.route.length){if(j.lost)endRace('Finished, but not first. No prize.');else{player.money+=j.pay;msg('YOU WIN THE RACE +$'+j.pay,4);if(j.story)passStory();job=null;save()}}
 else if(j.left<=0||!player.car)endRace('RACE OVER')}
function endRace(t){msg(t,4);job=null}
let shopAt=null,houses=houses_,garage=garage_;
function houseMenu(b){const mine=houses.includes(b.id),door={x:b.x,z:b.doorz+b.face*5};
 openMenu(mine?'YOUR HOUSE':'HOUSE FOR SALE',mine?[
  ['Sleep until morning (heal and save)',()=>{day=7;player.hp=100;clearWanted();save();msg('Good morning');closeShop()}],
  ['Garage: store the nearest vehicle',()=>{const c=cars.filter(c=>!c.dead&&!c.driver&&!flies(c)&&c.kind!=='boat'&&dist(c,door)<25).sort((a,c)=>dist(a,door)-dist(c,door))[0];
    if(!c){say('Park a car or bike near your front door first.');return}garage={kind:c.kind==='bike'?'bike':'civ',model:c.model,col:c.col};cars=cars.filter(o=>o!==c);save();say('Stored in your garage.')}],
  ['Garage: bring out my vehicle',()=>{if(!garage){say('Your garage is empty.');return}const c=makeCar(door.x,door.z,Math.PI/2,garage.kind,garage.model);c.col=garage.col;c.keep=true;cars=cars.filter(o=>!o.keep);cars.push(c);say('It is waiting outside.');closeShop()}]]
 :[['Buy this house for $'+b.price,()=>{if(player.money<b.price){say('You need $'+b.price+'.');return}player.money-=b.price;houses.push(b.id);save();say('Welcome home!');houseMenu(b)}]])}
function updateSky(dt){day=(day+dt/20)%24;if((weatherT-=dt)<=0){weather=pick([0,0,0,1,2]);weatherT=R(60,150);msg(['The sky is clearing','It is starting to rain','Fog is rolling in'][weather])}}
function skyColors(){const s=Math.sin((day-6)/24*6.2832),lit=clamp(s*2+.35,0,1),dusk=clamp(1-Math.abs(s)*3.5,0,1),wet=weather?1:0;
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);let sky=mix([.03,.05,.13],[.56,.75,.95],lit);sky=mix(sky,[.95,.52,.32],dusk*.65);
 sky=mix(sky,[.3+.35*lit,.32+.37*lit,.36+.4*lit],wet*.8);const amb=mix([.47,.52,.76],[.66,.69,.79],lit),sun=mix([0,0,0],[.68,.6,.46],lit*(wet?.25:1));return{sky,amb,sun}}
const vp=new Float32Array(16);let eye=[0,0,0],camD=12,camH=9;
function camera(aspect,tx,tz,ind){
 const car=player.car,al=altitude(),air=flies(car),wd=ind?4.5:air?19+Math.abs(car.v)*.12:car?13+Math.abs(car.v)*.18:10,wh=ind?13:air?17+al*.1:car?8:7.5;camD+=(wd-camD)*.1;camH+=(wh-camH)*.1;
 const fx=Math.sin(yaw),fz=Math.cos(yaw);let d=camD;
 if(!ind&&al<6){const w=camDist(tx,tz,-fx,-fz,camD);if(w<camD){d=Math.max(2.5,w-.5)}}
 eye=[tx-fx*d,al+camH+(camD-d)*.6,tz-fz*d];
 const t=[tx+fx*2,al*.92+1,tz+fz*2];let z=[eye[0]-t[0],eye[1]-t[1],eye[2]-t[2]];const n=v=>{const l=Math.hypot(...v);return v.map(a=>a/l)};
 z=n(z);const x=n([z[2],0,-z[0]]),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 camBasis=[x,y,z];const dot=(a)=>a[0]*eye[0]+a[1]*eye[1]+a[2]*eye[2];
 const V=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x),-dot(y),-dot(z),1];
 const f=1/Math.tan(.55),near=1.2,far=800,P=[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
 for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=P[k*4+r]*V[c*4+k];vp[c*4+r]=s}}
function project(x,y,z){const m=vp,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<=0)return null;return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w+1)/2*lab.width,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)/2*lab.height]}
function render(){
 const dpr=Math.min(devicePixelRatio||1,high?2:1.1),w=innerWidth*dpr|0,h=innerHeight*dpr|0;
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}if(lab.width!==innerWidth){lab.width=innerWidth}if(lab.height!==innerHeight)lab.height=innerHeight;
 const me=player.car||player,al=altitude(),ind=al<3?inside(me):undefined,range=90+al*3,far=Math.min(380,150+al*5);camera(w/h,me.x,me.z,ind);
 const env=skyColors();
 gl.uniform3f(U.eye,eye[0],eye[1],eye[2]);gl.uniform1f(U.fs,(weather===2?32:weather===1?60:80)+Math.min(180,al*4));gl.uniform3f(U.sky,...env.sky);gl.uniform3f(U.amb,...env.amb);gl.uniform3f(U.sunc,...env.sun);gl.uniform1f(U.time,time);
 const vis=o=>Math.abs(o.x-me.x)<range&&Math.abs(o.z-me.z)<range;
 const blocksView=b=>{if(al>3)return false;for(let t=0;t<=1;t+=.1){const px=me.x+(eye[0]-me.x)*t,pz=me.z+(eye[2]-me.z)*t;if(Math.abs(px-b.x)<b.w/2+1&&Math.abs(pz-b.z)<b.d/2+1)return true}return false};
 const scene=(shadow)=>{bound=null;shadowing=shadow;const reach=shadow?60:far,seen=o=>Math.abs(o.x-me.x)<(shadow?52:range)&&Math.abs(o.z-me.z)<(shadow?52:range);
  drawStatic(base);for(const c of chunks)if(Math.hypot(c.x-me.x,c.z-me.z)<reach+(shadow?80:90))drawStatic(c.mesh);
  for(const b of buildings)if(b!==ind&&dist(b,me)<(shadow?75:far)&&(shadow||!blocksView(b)))drawStatic(b.mesh);
  for(const c of cars)if(seen(c))flies(c)?drawAir(c):drawCar(c);
  for(const p of peds)if(seen(p)&&al<45)drawPed(p,p.shirt,p.skin,p.state==='fight'&&p.kind!=='civ');
 if(!player.car)drawPed(player,[.1,.75,.7],SKIN[1],player.gun>0);
 for(const d of drops)box(d.x,0,d.z,time*3,0,.5,0,.5,.3,.15,[.2,1,.3]);
 for(const s of shots)box(s.x,1.3,s.z,s.a,0,0,s.len/2,.05,.05,s.len,[1,.95,.5],true);
 for(const s of sparks)box(s.x,s.y,s.z,0,0,0,0,.22,.22,.22,s.c,s.c[0]>.9);
 if(job&&job.type!=='race'){box(job.x,0,job.z,time*2,0,6+Math.sin(time*3)*.5,0,1.2,1.2,1.2,[1,.9,.1]);box(job.x,0,job.z,0,0,.2,0,4,.08,4,[1,.85,.1])}
 };
 lightMatrix(me.x+Math.sin(yaw)*22,me.z+Math.cos(yaw)*22);
 const shadows=high&&env.sun[0]>.06&&al<40;
 gl.uniformMatrix4fv(U.lvp,false,lightVP);gl.uniform1f(U.shOn,0);
 if(shadows){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dummyTex);gl.bindFramebuffer(gl.FRAMEBUFFER,shFbo);gl.viewport(0,0,SH,SH);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(U.depthOnly,1);gl.uniformMatrix4fv(U.vp,false,lightVP);scene(true);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,shTex);gl.activeTexture(gl.TEXTURE0);gl.uniform1f(U.depthOnly,0);gl.uniform1f(U.shOn,1)}
 else{gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dummyTex);gl.activeTexture(gl.TEXTURE0)}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawSky(env,w/h);
 gl.uniformMatrix4fv(U.vp,false,vp);scene(false);
 lx.clearRect(0,0,lab.width,lab.height);
 if(weather===1&&!ind){lx.strokeStyle='#cde6';lx.lineWidth=1;lx.beginPath();for(let i=0;i<170;i++){const x=(i*97.3+time*60)%lab.width,y=(i*53.7+time*900)%lab.height;lx.moveTo(x,y);lx.lineTo(x-3,y+16)}lx.stroke()}lx.textAlign='center';lx.font='bold 13px sans-serif';
 const text=(t,x,y,z,col)=>{const p=project(x,y,z);if(!p||p[1]<52||(p[0]<190&&p[1]<145)||(p[0]>lab.width-150&&p[1]<130))return;lx.fillStyle='#000a';lx.fillText(t,p[0]+1,p[1]+1);lx.fillStyle=col;lx.fillText(t,p[0],p[1])};
 for(const r of RACES)if(dist(r,me)<50)text('🏁 RACE: drive here + USE',r.x+5,7,r.z,'#fff');
 for(const b of buildings)if(b.type!=='home'&&b!==ind&&al<6&&dist(b,me)<45)text(b.price?(houses.includes(b.id)?'YOUR HOUSE':'FOR SALE $'+b.price):b.name,b.x,4.2,b.doorz,'#ffe27a');
 drawSights();lx.font='bold 13px sans-serif';
 for(const p of peds)if(p.state!=='dead'&&dist(p,me)<(p.kind==='clerk'?9:6)&&los(me,p))text(p.type==='story'?'★ SAL (USE)':p.kind==='clerk'?'USE':p.name,p.x,2.8,p.z,p.kind==='gang'?'#f66':'#fff');
 hud();minimap(me)}
const ICON={gun:['G','#f55'],food:['F','#fa3'],hosp:['+','#fff'],bank:['$','#7f7'],job:['J','#3fd'],cop:['P','#69f'],club:['C','#d7f'],house:['⌂','#ff8']};
let lastBar='';
function hud(){$('money').textContent='$'+player.money+'  '+String(day|0).padStart(2,'0')+':00';const bar=(v,col)=>'<div style="width:130px;height:9px;margin:3px 0 3px auto;background:#0009;border:1px solid #fff8;border-radius:5px;overflow:hidden"><div style="height:100%;width:'+clamp(v,0,100)+'%;background:'+col+'"></div></div>';
 const hud_=bar(player.hp,player.hp<35?'#f33':'#3d6')+(player.armor>0?bar(player.armor,'#49f'):'');if(hud_!==lastBar)$('hp').innerHTML=lastBar=hud_;
 $('gun').textContent=flies(player.car)?'MISSILES  ▲ '+Math.round(player.car.y||0)+'m':GUNS[player.gun].n+(player.gun?' '+player.ammo[player.gun]:'');$('stars').textContent=wanted?'★'.repeat(wanted):'';
 $('job').textContent=job?job.text+(isFinite(job.left)?' ('+Math.ceil(job.left)+'s)':''):''}
const mc=$('map').getContext('2d');
function minimap(me){const k=1.7;mc.setTransform(1,0,0,1,0,0);mc.fillStyle='#455';mc.fillRect(0,0,240,240);
 mc.translate(120,120);mc.rotate(yaw+Math.PI);mc.scale(k,k);mc.translate(-me.x,-me.z);
 mc.fillStyle='#269';mc.fillRect(SEA,-200,-SEA-H,SIZE+400);mc.fillStyle='#a75';for(const z of PIERS)mc.fillRect(PEND,z-6,-PEND-H,12);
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
 for(const r of RACES)mark(r,'R','#fff');
 if(job)mark(job.type==='race'?job.r.route[job.cp]||job.r:job,'!','#ff0',true);
 mc.setTransform(1,0,0,1,120,120);mc.rotate(-angDiff(player.a,yaw));mc.fillStyle='#fff';mc.beginPath();mc.moveTo(0,-10);mc.lineTo(7,8);mc.lineTo(-7,8);mc.fill()}

buildWorld();{const a=[];addBox(a,0,0,0,1,1,1,[1,1,1]);cube=mesh(a)}cyl=makeShape('cyl');ball=makeShape('ball');populate();
let last=performance.now();
setInterval(()=>{if(started)save()},5000);
document.addEventListener('visibilitychange',()=>{input.x=input.y=0;input.fire=input.run=input.up=input.down=false;stickId=lookId=null;knob.style.left=knob.style.top='32px';if(started)save();if(ac)document.hidden?ac.suspend():ac.resume()});
function frame(t){const dt=Math.min(.05,(t-last)/1000);if(started&&high&&!document.hidden){fpsT+=(t-last)/1000;fpsN++;if(fpsT>4){slow=fpsN/fpsT<24?slow+1:0;fpsT=fpsN=0;if(slow>=2){setQuality(false);msg('Switched to FAST graphics',4);slow=0}}}last=t;if(started&&!document.hidden)update(dt);render();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
/* revision tag: bump on every upload */
{const v=document.createElement('div');v.textContent='REV 6 • '+(window.BUILTIN?'built-in copy':'online');v.style.cssText='position:fixed;left:6px;bottom:4px;font-size:11px;opacity:.8;z-index:10;pointer-events:none';document.body.appendChild(v)}
