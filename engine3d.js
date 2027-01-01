import * as THREE from './vendor/three.module.min.js';

// Renderer-local math helper; ES modules do not share game.js top-level bindings.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function createBlockCityRenderer({canvas,buildings,blocks,cityWays,helipad,liberty}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.0));
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.12;
 const scene=new THREE.Scene();
 scene.background=new THREE.Color(0x8daac8);
 scene.fog=new THREE.Fog(0x8daac8,170,650);
 const camera=new THREE.PerspectiveCamera(64,1,.1,1000);
 const hemi=new THREE.HemisphereLight(0xc5dcff,0x343126,1.35);scene.add(hemi);
 const sun=new THREE.DirectionalLight(0xffedcf,2.2);sun.position.set(620,190,850);sun.target.position.set(756,0,756);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-180;sun.shadow.camera.right=180;sun.shadow.camera.top=180;sun.shadow.camera.bottom=-180;
 sun.shadow.camera.near=1;sun.shadow.camera.far=500;sun.shadow.bias=-.00025;sun.shadow.normalBias=.025;scene.add(sun);scene.add(sun.target);
 // Adaptive quality: scale GPU workload up or down from sustained frame timings.
 const qualityProfiles=[
  {name:'ECO',pixelRatio:.78,shadows:false,shadowSize:512},
  {name:'BALANCED',pixelRatio:1.0,shadows:true,shadowSize:1024},
  {name:'HIGH',pixelRatio:1.3,shadows:true,shadowSize:1536}
 ];
 let qualityIndex=1,lastFrameAt=performance.now(),qualityWindowAt=lastFrameAt,qualityEma=16.7;
 function applyQuality(){
  const q=qualityProfiles[qualityIndex];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,q.pixelRatio));
  renderer.shadowMap.enabled=q.shadows;
  sun.castShadow=q.shadows;
  sun.shadow.mapSize.set(q.shadowSize,q.shadowSize);
  sun.shadow.needsUpdate=true;
  const width=canvas.clientWidth||innerWidth,height=canvas.clientHeight||innerHeight;
  renderer.setSize(width,height,false);
 }
 function adaptQuality(){
  const now=performance.now(),frameMs=now-lastFrameAt;lastFrameAt=now;
  if(frameMs>0&&frameMs<120)qualityEma=qualityEma*.9+frameMs*.1;
  if(now-qualityWindowAt<2800)return;
  let next=qualityIndex;
  if(qualityEma>23&&qualityIndex>0)next--;
  else if(qualityEma<16.5&&qualityIndex<2)next++;
  if(next!==qualityIndex){qualityIndex=next;applyQuality()}
  qualityWindowAt=now;
 }
 applyQuality();
 const city=new THREE.Group();scene.add(city);
 function surfaceTexture(base,fleck,count=900){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const x=c.getContext('2d');x.fillStyle='#'+base.toString(16).padStart(6,'0');x.fillRect(0,0,128,128);
  for(let i=0;i<count;i++){const shade=Math.random()<.5?fleck:0xffffff;const a=.025+Math.random()*.12;x.globalAlpha=a;x.fillStyle='#'+shade.toString(16).padStart(6,'0');const w=1+Math.random()*3;x.fillRect(Math.random()*128,Math.random()*128,w,w)}
  x.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.anisotropy=4;return t;
 }
 const mat=(color,roughness=.82,metalness=0,map=null)=>new THREE.MeshStandardMaterial({color,roughness,metalness,map});
 const asphalt=mat(0xffffff,.96,0,surfaceTexture(0x242a30,0x8a9296,1500)),sidewalk=mat(0xffffff,.94,0,surfaceTexture(0x777b79,0xc1c2bb,1100)),grass=mat(0xffffff,1,0,surfaceTexture(0x315b38,0x71914d,1200)),line=mat(0xe4d39b),concrete=mat(0xffffff,.9,0,surfaceTexture(0x777d80,0xb8b9b5,700));
 const N=28,S=54,SIZE=N*S,H=7;
 // Split surface rectangles around waterways and the excavated tunnel approaches.
 function subtract(r,c){
  const x0=Math.max(r[0],c[0]),x1=Math.min(r[1],c[1]),z0=Math.max(r[2],c[2]),z1=Math.min(r[3],c[3]);
  if(x0>=x1||z0>=z1)return [r];
  return [[r[0],x0,r[2],r[3]],[x1,r[1],r[2],r[3]],[x0,x1,r[2],z0],[x0,x1,z1,r[3]]].filter(p=>p[1]-p[0]>.001&&p[3]-p[2]>.001);
 }
 const surfaceBatches=new Map();
 const northRoads=Array.from({length:N+1},(_,i)=>[i*S-7,i*S+7,-27,SIZE+27]);
 const eastRoads=Array.from({length:N+1},(_,i)=>[-27,SIZE+27,i*S-7,i*S+7]);
 function surface(r,y,thickness,material,streetCuts=[]){
  let pieces=[r];for(const cut of [...cityWays.cuts,...streetCuts])pieces=pieces.flatMap(p=>subtract(p,cut));
  for(const p of pieces){
   if(!surfaceBatches.has(material))surfaceBatches.set(material,[]);
   surfaceBatches.get(material).push([(p[0]+p[1])/2,y-thickness/2,(p[2]+p[3])/2,p[1]-p[0],thickness,p[3]-p[2]]);
  }
 }
 surface([-200,SIZE+200,-200,SIZE+200],-.12,.2,grass);
 const roadMat=asphalt,walkMat=sidewalk;
 for(let i=0;i<=N;i++){
  const p=i*S;
  surface([p-7,p+7,-27,SIZE+27],.06,.12,roadMat);
  surface([p-11.5,p-6.5,-27,SIZE+27],.1,.17,walkMat,eastRoads);
  surface([p+6.5,p+11.5,-27,SIZE+27],.1,.17,walkMat,eastRoads);
  surface([-27,SIZE+27,p-7,p+7],.06,.12,roadMat,northRoads);
  surface([-27,SIZE+27,p-11.5,p-6.5],.1,.17,walkMat,northRoads);
  surface([-27,SIZE+27,p+6.5,p+11.5],.1,.17,walkMat,northRoads);
 }
 for(const [material,items] of surfaceBatches){
  const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,items.length),obj=new THREE.Object3D();
  items.forEach(([x,y,z,w,h,d],i)=>{obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.updateMatrix();inst.setMatrixAt(i,obj.matrix)});
  inst.instanceMatrix.needsUpdate=true;inst.receiveShadow=true;city.add(inst);
 }
 const dashGeo=new THREE.BoxGeometry(.22,.025,3.2);
 const dashCount=(N+1)*Math.ceil(SIZE/10)*2;
 const dashes=new THREE.InstancedMesh(dashGeo,line,dashCount),dashObj=new THREE.Object3D();let di=0;
 const cutPoint=(x,z)=>cityWays.cuts.some(r=>x>=r[0]-2&&x<=r[1]+2&&z>=r[2]-2&&z<=r[3]+2);
 for(let i=0;i<=N;i++)for(let t=8;t<SIZE;t+=10){
  if(Math.abs(t-Math.round(t/S)*S)>13&&!cutPoint(i*S,t)){
   dashObj.position.set(i*S,.075,t);dashObj.rotation.set(0,0,0);dashObj.updateMatrix();dashes.setMatrixAt(di++,dashObj.matrix);
  }
  if(Math.abs(t-Math.round(t/S)*S)>13&&!cutPoint(t,i*S)){
   dashObj.position.set(t,.075,i*S);dashObj.rotation.set(0,Math.PI/2,0);dashObj.updateMatrix();dashes.setMatrixAt(di++,dashObj.matrix);
  }
 }
 dashes.count=di;dashes.instanceMatrix.needsUpdate=true;city.add(dashes);
 // Zebra crossings sit on the roadway outside each intersection.
 const stripes=[];
 const overlapsCut=(x,z,w,d)=>cityWays.cuts.some(r=>x+w/2>r[0]&&x-w/2<r[1]&&z+d/2>r[2]&&z-d/2<r[3]);
 for(let i=1;i<N;i++)for(let j=1;j<N;j++){
  const x=i*S,z=j*S;
  for(const side of [-1,1])for(let k=0;k<8;k++){
   const offset=(k-3.5)*1.55;
   const a=[x+offset,z+side*9.5,.72,3.4],b=[x+side*9.5,z+offset,3.4,.72];
   for(const q of [a,b])if(!overlapsCut(...q))stripes.push(q);
  }
 }
 if(stripes.length){
  const paint=new THREE.MeshStandardMaterial({color:0xe4e4dc,roughness:.92});
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),paint,stripes.length),obj=new THREE.Object3D();
  stripes.forEach(([x,z,w,d],i)=>{obj.position.set(x,.078,z);obj.scale.set(w,.018,d);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)});
  mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;city.add(mesh);
 }
 // Waterways and traversable crossings.
 const waterMap=surfaceTexture(0x286579,0x71a4a8,1600);waterMap.repeat.set(12,12);
 const waterMat=mat(0xffffff,.27,.22,waterMap),quay=mat(0x626968,.92),steelWay=mat(0x586872,.65,.55);
 const stoneWay=mat(0x928472,.86),tunnelMat=mat(0x696d70,.82),lampWay=new THREE.MeshStandardMaterial({color:0xffe4aa,emissive:0xffc976,emissiveIntensity:1.3});
 function wayPoint(axis,u,v,y){return axis==='x'?new THREE.Vector3(u,y,v):new THREE.Vector3(v,y,u)}
 function wayBox(axis,u,v,y,du,dv,dy,material){
  const size=axis==='x'?[du,dy,dv]:[dv,dy,du];
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  mesh.position.copy(wayPoint(axis,u,v,y));mesh.castShadow=true;mesh.receiveShadow=true;city.add(mesh);return mesh;
 }
 function beam(p,q,r,material){
  const d=new THREE.Vector3().subVectors(q,p),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),6),material);
  mesh.position.copy(p).addScaledVector(d,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  mesh.castShadow=true;city.add(mesh);
 }
 function sign(axis,u,v,y,label){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#185746';ctx.fillRect(0,0,512,96);
  ctx.strokeStyle='#e6eee5';ctx.lineWidth=4;ctx.strokeRect(5,5,502,86);
  ctx.fillStyle='#fff';ctx.font='bold 31px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,48,480);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(8,1.5),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
  mesh.position.copy(wayPoint(axis,u,v,y));mesh.rotation.y=axis==='x'?Math.PI/2:0;city.add(mesh);
 }
 function slopeStrip(t,v0,v1,top0,top1,material,wall=false){
  const vertices=[];
  const us=[t.a-38,t.a,t.b,t.b+38];
  for(let k=0;k<3;k++){
   const u0=us[k],u1=us[k+1],h0=cityWays.elevation(...(t.axis==='x'?[u0,t.v]:[t.v,u0]))+.06;
   const h1=cityWays.elevation(...(t.axis==='x'?[u1,t.v]:[t.v,u1]))+.06;
   const p=(u,v,y)=>wayPoint(t.axis,u,v,y);
   const tops=[.1,-.8,-.8,.1];
   const A=p(u0,v0,h0),B=p(u1,v0,h1),C=wall?p(u1,v0,tops[k+1]):p(u1,v1,h1),D=wall?p(u0,v0,tops[k]):p(u0,v1,h0);
   for(const q of [A,B,C,A,C,D])vertices.push(q.x,q.y,q.z);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  const uv=[];for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i]/8,vertices[i+2]/8);
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const m=material.clone();m.side=THREE.DoubleSide;const mesh=new THREE.Mesh(geo,m);mesh.receiveShadow=true;city.add(mesh);
 }
 for(const c of cityWays.channels){
  const mid=(c.a+c.b)/2;
  wayBox(c.axis,mid,(c.lo+c.hi)/2,-.55,c.b-c.a,c.hi-c.lo,.4,waterMat);
  // Quay walls stop at the crossing entrances.
  let edge=c.lo;
  for(const t of [...c.links].sort((a,b)=>a.v-b.v)){
   if(t.v-H>edge)for(const u of [c.a,c.b])wayBox(c.axis,u,(edge+t.v-H)/2,-.85,.65,t.v-H-edge,2,quay);
   edge=t.v+H;
  }
  if(edge<c.hi)for(const u of [c.a,c.b])wayBox(c.axis,u,(edge+c.hi)/2,-.85,.65,c.hi-edge,2,quay);
 }
 for(const t of cityWays.crossings){
  const mid=(t.a+t.b)/2,len=t.b-t.a;
  const p=(u,v,y)=>wayPoint(t.axis,u,v,y);
  if(t.style==='tunnel'){
   slopeStrip(t,t.v-H,t.v+H,0,0,roadMat);
   for(const side of [-1,1]){
    const v=t.v+side*H;
    slopeStrip(t,v,v,.10,.10,tunnelMat,true);
   }
   wayBox(t.axis,mid,t.v,-.95,len+28,2*H,.3,tunnelMat);
   for(let u=t.a-12;u<t.b+13;u+=6){
    wayBox(t.axis,u,t.v-H+.22,-1.18,2,.2,.1,lampWay);
    wayBox(t.axis,u,t.v+H-.22,-1.18,2,.2,.1,lampWay);
   }
   sign(t.axis,t.a-14,t.v,.8,t.name);sign(t.axis,t.b+14,t.v,.8,t.name);
  }else{
   wayBox(t.axis,mid,t.v,0,len,2*H,.12,roadMat);
   for(const side of [-1,1]){
    const v=t.v+side*(H-.16);
    wayBox(t.axis,mid,v,.45,len,.22,.8,steelWay);
    if(t.style==='truss'){
     beam(p(t.a,v,6),p(t.b,v,6),.24,steelWay);
     for(let k=0;k<=8;k++){
      const u=t.a+len*k/8;beam(p(u,v,.8),p(u,v,6),.17,steelWay);
      if(k<8)beam(p(u,v,k%2?6:.8),p(u+len/8,v,k%2?.8:6),.17,steelWay);
     }
    }else{
     const towerMat=t.style==='stone'?stoneWay:steelWay;
     for(const f of [.22,.78]){
      const u=t.a+len*f;
      wayBox(t.axis,u,v,3.8,1.2,1.05,11.6,towerMat);
     }
     const points=[p(t.a,v,2.2),p(t.a+len*.22,v,10),p(mid,v,5.8),p(t.a+len*.78,v,10),p(t.b,v,2.2)];
     const curve=new THREE.CatmullRomCurve3(points),cable=new THREE.Mesh(new THREE.TubeGeometry(curve,32,.17,6,false),steelWay);city.add(cable);
     for(let k=1;k<16;k++){const q=curve.getPoint(k/16);beam(new THREE.Vector3(q.x,.8,q.z),q,.07,steelWay)}
    }
   }
   if(t.style!=='truss')for(const f of [.22,.78])wayBox(t.axis,t.a+len*f,t.v,9.3,1.2,2*H,.9,t.style==='stone'?stoneWay:steelWay);
   for(let u=t.a+2;u<t.b-1;u+=5)wayBox(t.axis,u,t.v,.077,2,.22,.025,line);
   sign(t.axis,t.a,t.v,7.2,t.name);
  }
 }
 if(helipad){
  const pad=new THREE.Mesh(new THREE.BoxGeometry(26,.12,26),mat(0x454b50,.94));
  pad.position.set(helipad.x,.12,helipad.z);pad.receiveShadow=true;city.add(pad);
  const paint=mat(0xe6dfb9,.9);
  for(const dx of [-4.5,4.5]){
   const bar=new THREE.Mesh(new THREE.BoxGeometry(1.2,.025,12),paint);
   bar.position.set(helipad.x+dx,.195,helipad.z);city.add(bar);
  }
  const bar=new THREE.Mesh(new THREE.BoxGeometry(9,.025,1.2),paint);
  bar.position.set(helipad.x,.196,helipad.z);city.add(bar);
 }
 // Liberty Island and the Statue of Liberty in New York Harbor.
 if(liberty){
  const granite=mat(0x927f69,.94),lawn=mat(0x567d46,1),copper=mat(0x62a88e,.72,.2);
  const gold=new THREE.MeshStandardMaterial({color:0xffbd48,emissive:0xf48b22,emissiveIntensity:1.2});
  const piece=(geo,material,x,y,z)=>{
   const m=new THREE.Mesh(geo,material);m.position.set(liberty.x+x,y,liberty.z+z);
   m.castShadow=true;m.receiveShadow=true;city.add(m);return m;
  };
  const island=piece(new THREE.CylinderGeometry(1,1,.65,24),granite,0,-.12,0);island.scale.set(13,1,14);
  const turf=piece(new THREE.CylinderGeometry(1,1,.12,24),lawn,0,.25,0);turf.scale.set(11.8,1,12.8);
  piece(new THREE.BoxGeometry(8,.55,8),granite,0,.55,0);
  piece(new THREE.BoxGeometry(6,3.8,6),granite,0,2.65,0);
  piece(new THREE.BoxGeometry(6.6,.45,6.6),granite,0,4.65,0);
  piece(new THREE.CylinderGeometry(.95,2,5.8,12),copper,0,7.75,0);
  piece(new THREE.SphereGeometry(1,12,8),copper,0,10.7,0).scale.set(1.4,.8,.85);
  piece(new THREE.CylinderGeometry(.6,.72,1.45,12),copper,0,11.95,.05);
  piece(new THREE.CylinderGeometry(.88,.75,.35,12),copper,0,12.65,.05);
  for(let k=0;k<7;k++){
   const a=k*Math.PI*2/7;
   const spike=piece(new THREE.ConeGeometry(.16,1.25,6),copper,Math.sin(a)*.84,13.02,Math.cos(a)*.84+.05);
   spike.rotation.z=-Math.sin(a)*.75;spike.rotation.x=Math.cos(a)*.75;
  }
  const arm=piece(new THREE.CylinderGeometry(.26,.36,3.6,10),copper,-1.34,12.1,0);arm.rotation.z=.35;
  piece(new THREE.CylinderGeometry(.2,.36,.9,10),copper,-1.95,14.05,0);
  piece(new THREE.SphereGeometry(.42,10,8),gold,-1.95,14.7,0);
  const left=piece(new THREE.CylinderGeometry(.28,.38,2.2,10),copper,1.17,10,0);left.rotation.z=-.25;
 }
 // LGA-inspired terminal, apron and intersecting runways.
 if(airport){
  const a=airport,apron=mat(0x777c80,.96),runway=mat(0x30363d,.95),mark=mat(0xe0ded0,.88),taxi=mat(0xd7b64b,.9);
  const terminalGlass=mat(0x426575,.24,.4),terminalStone=mat(0xa5a7a0,.84),roof=mat(0x555f68,.72,.25);
  function airportBox(x,y,z,w,h,d,m){
   const obj=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);obj.position.set(x,y,z);
   obj.receiveShadow=true;obj.castShadow=h>1;city.add(obj);return obj;
  }
  airportBox((a.x0+a.x1)/2,.14,(a.z0+a.z1)/2,a.x1-a.x0,.12,a.z1-a.z0,apron);
  const rz=a.z1-34,rx=(a.x0+a.x1)/2;
  airportBox(rx,.23,rz,a.x1-a.x0-8,.08,16,runway);
  for(let x=a.x0+20;x<a.x1-14;x+=12)airportBox(x,.28,rz,5,.02,.35,mark);
  for(const x of [a.x0+11,a.x1-11])for(let k=-3;k<=3;k++)airportBox(x,.28,rz+k*1.8,5,.02,.65,mark);
  const diagonal=airportBox(a.x1-53,.225,rz-16,13,.07,83,runway);diagonal.rotation.y=.72;
  for(let k=-3;k<=3;k++){
   const x=a.x1-53+Math.sin(.72)*k*10,z=rz-16+Math.cos(.72)*k*10;
   const dash=airportBox(x,.27,z,.3,.02,4,mark);dash.rotation.y=.72;
  }
  airportBox(rx,.22,rz-22,a.x1-a.x0-20,.025,.28,taxi);
  airportBox(a.x,a.h/2+.18,a.z,a.w,a.h,a.d,terminalStone);
  airportBox(a.x,a.h+.38,a.z,a.w+2,.5,a.d+2,roof);
  for(let x=a.x-a.w/2+2;x<a.x+a.w/2-1;x+=3){
   airportBox(x,5.1,a.z+a.d/2+.08,2.65,4.9,.12,terminalGlass);
   airportBox(x,5.1,a.z-a.d/2-.08,2.65,4.9,.12,terminalGlass);
  }
  for(const dx of [-36,-12,12,36]){
   airportBox(a.x+dx,2.8,a.z+a.d/2+2,3.1,3,4,terminalGlass);
   airportBox(a.x+dx,4.4,a.z+a.d/2+2,3.5,.25,4.3,roof);
  }
  const cv=document.createElement('canvas');cv.width=512;cv.height=96;
  const cx=cv.getContext('2d');cx.fillStyle='#193b4d';cx.fillRect(0,0,512,96);
  cx.fillStyle='#fff';cx.font='bold 42px sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText('LAGUARDIA  •  LGA',256,48,485);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(22,4.1),new THREE.MeshBasicMaterial({map:tex}));
  sign.position.set(a.x,7.5,a.z+a.d/2+.18);city.add(sign);
 }
 const bodyGeo=new THREE.BoxGeometry(1,1,1),roofGeo=new THREE.BoxGeometry(1,1,1);
 const bodyGroups=new Map(),roofItems=[],doorItems=[],signItems=[],utilityItems=[],awningItems=[],balconyItems=[],landmarkItems=[];
 const windowPositions=[];
 const typeColors={gun:0x9a5a43,food:0xb8874c,hosp:0xbacbd0,bank:0x8c887d,job:0x527b78,cop:0x52637d,club:0x54405f,home:0x777d88};
 const glassMat=mat(0x29465d,.24,.32),windowMat=mat(0xffffff,.27,.3),roofMat=mat(0x41464c),doorMat=mat(0x24272a);
 for(const b of buildings){
  if(b.footprint)continue;
  const style=b.h>=30?'glass':b.type==='home'?'brick':'stone',key=b.type+'|'+style;
  if(!bodyGroups.has(key))bodyGroups.set(key,[]);
  bodyGroups.get(key).push(b);
  if(b.landmark)landmarkItems.push(b);
  roofItems.push({x:b.x,y:b.h+.22,z:b.z,sx:b.w+.5,sy:.45,sz:b.d+.5});
  doorItems.push({x:b.x,y:1.5,z:b.z+(b.face||1)*(b.d/2+.08),sx:2.5,sy:2.9,sz:.16});
  signItems.push({x:b.x,y:3.9,z:b.z+(b.face||1)*(b.d/2+.08),sx:Math.min(b.w-1,8),sy:.85,sz:.18});
  if(b.h>9)for(let q=-1;q<=1;q++)utilityItems.push({x:b.x+q*2,y:b.h+.75,z:b.z,sx:1.2,sy:.8,sz:1.2});
  if(['food','club','gun','job','bank'].includes(b.type)){
   const face=b.face||1,front=b.z+face*(b.d/2+.48);
   awningItems.push({x:b.x,y:3.25,z:front,sx:Math.min(b.w-1,8),sy:.22,sz:1.05,face,type:b.type});
  }
  if(b.type==='home'&&b.h>10)for(let y=5.1;y<b.h-2;y+=6)balconyItems.push({x:b.x,y,z:b.z+(b.face||1)*(b.d/2+.42),sx:b.w*.72,sy:.12,sz:.8});
  const floors=Math.max(1,Math.floor((b.h-2.5)/3));
  for(let floor=0;floor<floors;floor++){
   const y=2.1+floor*3.0;
   for(let x=-b.w/2+1.7;x<b.w/2-1;x+=3.05)windowPositions.push([b.x+x,y,b.z+b.d/2+.035,0],[b.x+x,y,b.z-b.d/2-.035,0]);
   for(let z=-b.d/2+1.7;z<b.d/2-1;z+=3.05)windowPositions.push([b.x+b.w/2+.035,y,b.z+z,Math.PI/2],[b.x-b.w/2-.035,y,b.z+z,Math.PI/2]);
  }
 }
 const dummy=new THREE.Object3D();
 function addInstances(items,geometry,material,scaleFromItem=true){
  if(!items.length)return;
  const inst=new THREE.InstancedMesh(geometry,material,items.length);
  items.forEach((it,i)=>{dummy.position.set(it.x,it.y,it.z);dummy.rotation.set(0,0,0);dummy.scale.set(it.sx,it.sy,it.sz);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix)});
  inst.instanceMatrix.needsUpdate=true;inst.castShadow=true;inst.receiveShadow=true;city.add(inst);
 }
 function facadeTexture(style,base){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='#'+base.toString(16).padStart(6,'0');x.fillRect(0,0,256,256);
  if(style==='brick'){
   for(let row=0;row<24;row++)for(let col=-1;col<9;col++){
    const px=col*32+(row%2)*16,py=row*11;
    x.fillStyle=((row*13+col*7)%3===0)?'#876553':'#795846';x.fillRect(px+1,py+1,30,9);
    x.fillStyle='#a18b79';x.fillRect(px,py,32,1);
   }
  }else if(style==='glass'){
   for(let i=0;i<16;i++){
    x.fillStyle=i%3?'#476071':'#536d7b';x.fillRect(i*16,0,14,256);
    x.fillStyle='#78878e';x.fillRect(i*16,0,2,256);
   }
   for(let y=0;y<256;y+=22){x.fillStyle='#667784';x.fillRect(0,y,256,2)}
  }else{
   for(let y=0;y<256;y+=24){x.fillStyle='#77746e';x.fillRect(0,y,256,2)}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.repeat.set(style==='brick'?2:1,style==='brick'?3:1);t.anisotropy=4;return t;
 }
 for(const [key,items] of bodyGroups){
  const [type,style]=key.split('|'),base=style==='brick'?0x795846:style==='glass'?0x476071:(typeColors[type]||0x777d88);
  const facade=mat(0xffffff,style==='glass'?.34:.88,style==='glass'?.28:0,facadeTexture(style,base));
  addInstances(items.map(b=>({x:b.x,y:b.h/2,z:b.z,sx:b.w,sy:b.h,sz:b.d})),bodyGeo,facade);
 }
 const cornices=[],stoops=[],waterTowers=[];
 for(const b of buildings){
  if(b.footprint||b.landmark)continue;
  cornices.push({x:b.x,y:b.h-.2,z:b.z,sx:b.w+.5,sy:.28,sz:b.d+.5});
  if(b.type==='home'&&b.h<18){
   const f=b.face||1;
   for(let k=0;k<3;k++)stoops.push({x:b.x,y:.1+k*.13,z:b.z+f*(b.d/2+1.05-k*.3),sx:2.7,sy:.18,sz:1.8-k*.4});
  }
  if(b.type==='home'&&b.h>16&&Math.abs(Math.floor(b.x*3+b.z))%11===0)waterTowers.push(b);
 }
 addInstances(cornices,bodyGeo,mat(0x8e8275,.84));
 addInstances(stoops,bodyGeo,mat(0x87796c,.94));
 const towerGeo=new THREE.CylinderGeometry(1,1,1,10),towerMat=mat(0x71523c,.92);
 if(waterTowers.length){
  addInstances(waterTowers.map(b=>({x:b.x,y:b.h+2,z:b.z,sx:1.4,sy:2.8,sz:1.4})),towerGeo,towerMat);
  addInstances(waterTowers.map(b=>({x:b.x,y:b.h+.6,z:b.z,sx:2.3,sy:1,sz:2.3})),bodyGeo,roofMat);
 }
 addInstances(roofItems,roofGeo,roofMat);addInstances(doorItems,bodyGeo,doorMat);
 // Extrude the sampled NYC outlines. Wall UVs are measured in world units.
 const facadeCanvas=document.createElement('canvas');facadeCanvas.width=128;facadeCanvas.height=128;
 const fx=facadeCanvas.getContext('2d');fx.fillStyle='#78695e';fx.fillRect(0,0,128,128);
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  fx.fillStyle='#a19486';fx.fillRect(x*32+5,y*32+4,23,25);
  fx.fillStyle=(x*7+y*3)%5===0?'#a49168':'#344b5b';fx.fillRect(x*32+7,y*32+6,19,20);
  fx.fillStyle='#73808a';fx.fillRect(x*32+16,y*32+6,1,20);
 }
 const wallTexture=new THREE.CanvasTexture(facadeCanvas);wallTexture.colorSpace=THREE.SRGBColorSpace;
 wallTexture.wrapS=wallTexture.wrapT=THREE.RepeatWrapping;wallTexture.repeat.set(1/10,1/12);wallTexture.anisotropy=4;
 const pilotWall=mat(0xffffff,.78,.08,wallTexture);
 for(const b of buildings){
  if(!b.footprint)continue;
  const shape=new THREE.Shape();
  b.footprint.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:b.h,bevelEnabled:false});
  geometry.rotateX(-Math.PI/2);
  const mesh=new THREE.Mesh(geometry,[roofMat,pilotWall]);mesh.position.y=.1;
  mesh.castShadow=true;mesh.receiveShadow=true;city.add(mesh);
 }
 // Original, hand-built skyline silhouettes for the NYC-inspired landmark blocks.
 const stone=mat(0xaaa69b,.72,.18),steel=mat(0x8e9ba6,.34,.72),spire=mat(0x6d7881,.3,.8);
 for(const b of landmarkItems){
  const tower=new THREE.Group();tower.position.set(b.x,0,b.z);
  const section=(w,h,d,y,m)=>{const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);part.position.y=y;part.castShadow=true;part.receiveShadow=true;tower.add(part)};
  if(b.landmark==='Empire State Building'){
   section(13,15,13,8,stone);section(10.5,13,10.5,22,stone);section(8,12,8,34.5,stone);section(5.8,9,5.8,45,stone);
   const mast=new THREE.Mesh(new THREE.CylinderGeometry(.12,.5,13,8),spire);mast.position.y=56;mast.castShadow=true;tower.add(mast);
  }else if(b.landmark==='Chrysler Building'){
   section(13,27,13,14,steel);section(10.5,8,10.5,31.5,steel);section(8,5,8,38,steel);
   for(let k=0;k<4;k++){const cap=new THREE.Mesh(new THREE.ConeGeometry(5.5-k*1.15,2.4,8),steel);cap.position.y=42+k*2.2;tower.add(cap)}
   const needle=new THREE.Mesh(new THREE.CylinderGeometry(.04,.22,12,8),spire);needle.position.y=57;tower.add(needle);
  }else{
   const core=new THREE.Mesh(new THREE.CylinderGeometry(5.8,10.5,49,8),steel);core.position.y=27;core.castShadow=true;tower.add(core);
   section(12,2,12,2,stone);
   const mast=new THREE.Mesh(new THREE.CylinderGeometry(.08,.2,13,8),spire);mast.position.y=58;tower.add(mast);
  }
  city.add(tower);
 }
 addInstances(signItems,bodyGeo,mat(0x343b43,.5));addInstances(utilityItems,bodyGeo,concrete);
 const awningColors={food:0xb52f26,club:0x673d9b,gun:0x8b5a36,job:0x287d75,bank:0x9c873d};
 const awningGeo=new THREE.BoxGeometry(1,1,1),awningMats=new Map();
 for(const [type,color] of Object.entries(awningColors)){const items=awningItems.filter(a=>a.type===type);if(items.length)addInstances(items.map(a=>({x:a.x,y:a.y,z:a.z,sx:a.sx,sy:a.sy,sz:a.sz})),awningGeo,mat(color,.72));}
 if(balconyItems.length){
  const railItems=[];for(const b of balconyItems){railItems.push({x:b.x,y:b.y,z:b.z,sx:b.sx,sy:b.sy,sz:.1},{x:b.x,y:b.y+.48,z:b.z+b.sz/2,sx:b.sx,sy:.85,sz:.1},{x:b.x,y:b.y+.48,z:b.z-b.sz/2,sx:b.sx,sy:.85,sz:.1});}
  addInstances(railItems,awningGeo,mat(0x555d63,.55,.55));
 }
 // Spatial batches let the renderer cull windows outside the camera view.
 if(windowPositions.length){
  const geo=new THREE.BoxGeometry(1.22,1.45,.09),cells=new Map(),obj=new THREE.Object3D();
  for(const p of windowPositions){
   const key=Math.floor(p[0]/108)+','+Math.floor(p[2]/108);
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(p);
  }
  const tints=[0x29465d,0x36546a,0x496576,0x536c78].map(c=>new THREE.Color(c));
  for(const positions of cells.values()){
   const inst=new THREE.InstancedMesh(geo,windowMat,positions.length);
   positions.forEach(([x,y,z,rotation],i)=>{
    obj.position.set(x,y,z);obj.rotation.set(0,rotation,0);obj.updateMatrix();
    inst.setMatrixAt(i,obj.matrix);
    const shade=Math.abs(Math.floor(x*17+y*31+z*13))%tints.length;
    inst.setColorAt(i,tints[shade]);
   });
   inst.instanceMatrix.needsUpdate=true;inst.instanceColor.needsUpdate=true;
   inst.castShadow=false;inst.receiveShadow=true;inst.computeBoundingSphere();city.add(inst);
  }
 }
 const trunkMat=mat(0x59402a),leafMats=[mat(0x245b35),mat(0x327044),mat(0x416f3b)];
 const treePositions=[];
 for(let i=0;i<=N;i++)for(let t=35;t<SIZE;t+=105){treePositions.push([i*S-10,t],[i*S+10,t])}
 const trunkInst=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.28,2.4,7),trunkMat,treePositions.length);
 const crownInst=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7,1),leafMats[1],treePositions.length);
 treePositions.forEach(([x,z],i)=>{
  dummy.position.set(x,1.2,z);dummy.scale.set(1,1,1);dummy.updateMatrix();trunkInst.setMatrixAt(i,dummy.matrix);
  dummy.position.set(x,3.1,z);dummy.scale.set(1,1.25,1);dummy.updateMatrix();crownInst.setMatrixAt(i,dummy.matrix);
 });
 trunkInst.instanceMatrix.needsUpdate=true;crownInst.instanceMatrix.needsUpdate=true;trunkInst.castShadow=true;crownInst.castShadow=true;city.add(trunkInst,crownInst);

 // Street furniture and signalized intersections.
 const lampPoleGeo=new THREE.CylinderGeometry(.09,.13,7.2,7),lampArmGeo=new THREE.BoxGeometry(1.45,.12,.14),lampHeadGeo=new THREE.BoxGeometry(.62,.16,.34);
 const lampPoleMat=mat(0x343b42,.72,.55),lampHeadMat=new THREE.MeshStandardMaterial({color:0xffe4a3,emissive:0xffc65a,emissiveIntensity:.65,roughness:.35});
 const lampPositions=[];
 for(let i=0;i<=N;i+=2)for(let t=30;t<SIZE;t+=108)lampPositions.push([i*S-12,3.6,t],[i*S+12,3.6,t],[t,3.6,i*S-12],[t,3.6,i*S+12]);
 function placeInstances(geo,material,positions){
  const inst=new THREE.InstancedMesh(geo,material,positions.length),o=new THREE.Object3D();
  positions.forEach((p,i)=>{o.position.set(...p);o.updateMatrix();inst.setMatrixAt(i,o.matrix)});
  inst.instanceMatrix.needsUpdate=true;inst.castShadow=true;city.add(inst);return inst;
 }
 placeInstances(lampPoleGeo,lampPoleMat,lampPositions);
 const lampArms=lampPositions.map(p=>[p[0]+(p[0]%54<27?-.58:.58),7.05,p[2]]);
 placeInstances(lampArmGeo,lampPoleMat,lampArms);placeInstances(lampHeadGeo,lampHeadMat,lampArms);
 const signalGroups=[],signalPoleMat=mat(0x30363d,.7,.5),signalCaseMat=mat(0x171c22,.5,.2);
 const signalLamps=[0xff3030,0xffc52f,0x39df6d].map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.2,roughness:.35}));
 for(let i=3;i<N;i+=4)for(let j=3;j<N;j+=4)for(const side of [-1,1]){
  const group=new THREE.Group();group.position.set(i*S+side*8,0,j*S+8);city.add(group);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.11,.15,5.6,7),signalPoleMat);pole.position.y=2.8;group.add(pole);
  const housing=new THREE.Mesh(new THREE.BoxGeometry(.58,1.65,.48),signalCaseMat);housing.position.set(0,5.05,0);group.add(housing);
  for(let k=0;k<3;k++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.17,8,6),signalLamps[k]);bulb.position.set(0,5.58-k*.52,.26);group.add(bulb)}
  signalGroups.push({bulbs:group.children.slice(2),offset:(i*7+j*11+side*3)*.17});
 }
 const dynamic=new Map();
 const wheelGeo=new THREE.CylinderGeometry(.43,.43,.28,12);wheelGeo.rotateZ(Math.PI/2);
 const tire=mat(0x101214,.95),rim=mat(0x9ba4aa,.32,.78);
 // Civilian helicopter with a glazed cabin, skids and animated rotors.
 function jumboJet(o){
  const g=new THREE.Group(),white=mat(0xe5e8e8,.42,.2),blue=mat(0x245982,.48,.24),glass=mat(0x264354,.22,.4),dark=mat(0x30383b,.75);
  const part=(geo,m,x,y,z)=>{const p=new THREE.Mesh(geo,m);p.position.set(x,y,z);p.castShadow=true;g.add(p);return p};
  const hull=part(new THREE.SphereGeometry(1,24,14),white,0,2.55,0);hull.scale.set(1.25,1.25,9);
  const hump=part(new THREE.SphereGeometry(1,16,10),white,0,3.3,4.15);hump.scale.set(1, .8,3.4);
  const cockpit=part(new THREE.SphereGeometry(1,12,8),glass,0,3.53,6.7);cockpit.scale.set(.86,.42,1.1);
  for(const side of [-1,1]){
   for(let z=-6.8;z<6.1;z+=.62){
    const win=part(new THREE.BoxGeometry(.045,.34,.34),glass,side*1.17,2.94,z);
   }
   const shape=new THREE.Shape(),pts=[[.35,2.1],[3,1.6],[9.5,-2.9],[9.5,-4.1],[3,-1.6],[.35,-2]];
   pts.forEach(([x,z],i)=>i?shape.lineTo(side*x,-z):shape.moveTo(side*x,-z));shape.closePath();
   const wing=new THREE.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:false});wing.rotateX(-Math.PI/2);
   part(wing,white,0,2.15,0);
   for(const x of [3.6,6.6]){
    const pod=part(new THREE.CylinderGeometry(.55,.43,2.1,12),white,side*x,1.45,-.5-x*.14);pod.rotation.x=Math.PI/2;
    const inlet=part(new THREE.CircleGeometry(.43,12),dark,side*x,1.45,.56-x*.14);
   }
   const tailWing=part(new THREE.BoxGeometry(3.5,.16,1.05),white,side*1.55,3.05,-6.75);tailWing.rotation.y=side*.25;
  }
  const fin=part(new THREE.BoxGeometry(.22,2.9,1.9),blue,0,4.05,-7.05);fin.rotation.x=-.3;
  for(const [x,z] of [[0,5.3],[-.8,-1],[.8,-1]]){
   const leg=part(new THREE.CylinderGeometry(.1,.1,1.2,8),dark,x,.85,z);
   const wheel=part(new THREE.CylinderGeometry(.34,.34,.3,10),dark,x,.34,z);wheel.rotation.z=Math.PI/2;
  }
  return g;
 }
 function helicopter(o){
  const g=new THREE.Group(),body=mat(0xd6b34a,.48,.22),trim=mat(0x29343b,.6,.35);
  const glass=mat(0x31566a,.2,.38);
  const part=(geometry,material,x,y,z)=>{
   const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;
  };
  const hull=part(new THREE.SphereGeometry(1,20,12),body,0,1.6,.15);hull.scale.set(1.12,1.04,2.05);
  const canopy=part(new THREE.SphereGeometry(1,20,12),glass,0,1.85,1.05);canopy.scale.set(1.04,.83,1.25);
  const boom=part(new THREE.CylinderGeometry(.18,.48,3.5,10),body,0,1.85,-2.65);boom.rotation.x=Math.PI/2;
  part(new THREE.BoxGeometry(.15,1.3,.65),body,0,2.18,-4.32);
  part(new THREE.BoxGeometry(1.65,.12,.55),body,0,1.93,-3.75);
  part(new THREE.CylinderGeometry(.13,.18,.55,8),trim,0,2.73,.05);
  for(const x of [-.95,.95]){
   const skid=part(new THREE.CylinderGeometry(.09,.09,3.55,8),trim,x,.18,.1);skid.rotation.x=Math.PI/2;
   for(const z of [-.95,1.05])part(new THREE.CylinderGeometry(.07,.07,.7,8),trim,x,.52,z);
  }
  const rotor=new THREE.Group();rotor.position.set(0,3.02,.05);g.add(rotor);
  for(let i=0;i<2;i++){
   const blade=new THREE.Mesh(new THREE.BoxGeometry(8.8,.055,.27),trim);
   blade.rotation.y=i*Math.PI/2;blade.castShadow=true;rotor.add(blade);
  }
  const tail=new THREE.Group();tail.position.set(.22,2.14,-4.27);g.add(tail);
  for(let i=0;i<2;i++){
   const blade=new THREE.Mesh(new THREE.BoxGeometry(.07,1.5,.16),trim);
   blade.rotation.x=i*Math.PI/2;tail.add(blade);
  }
  g.userData.mainRotor=rotor;g.userData.tailRotor=tail;return g;
 }
 function vehicle(o){
  if(o.kind==='heli')return helicopter(o);
  if(o.kind==='plane')return jumboJet(o);
  const g=new THREE.Group(),wheels=[],bodyParts=[],damageParts=[],bodyMat=mat(o.col?new THREE.Color(o.col[0],o.col[1],o.col[2]):0x3976a8,.34,.35);
  const shell=new THREE.Mesh(new THREE.BoxGeometry(2.15,.72,4.35),bodyMat);shell.position.y=.75;shell.castShadow=true;g.add(shell);bodyParts.push(shell);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.82,.72,2.2),glassMat);cabin.position.set(0,1.42,-.22);cabin.castShadow=true;g.add(cabin);bodyParts.push(cabin);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.86,.12,2.2),bodyMat);roof.position.set(0,1.82,-.22);g.add(roof);bodyParts.push(roof);
  for(const x of [-1.08,1.08])for(const z of [-1.45,1.45]){
   const w=new THREE.Mesh(wheelGeo,tire);w.position.set(x,.48,z);g.add(w);wheels.push(w);
   const r=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.3,10),rim);r.rotation.z=Math.PI/2;r.position.set(x*1.01,.48,z);g.add(r);wheels.push(r);
  }
  const bumperMat=mat(0x262a2d,.5,.55);
  for(const z of [-2.2,2.2]){const bump=new THREE.Mesh(new THREE.BoxGeometry(2.05,.2,.16),bumperMat);bump.position.set(0,.52,z);g.add(bump)}
  const lamp=mat(0xffe6a2,.2,.1),tail=mat(0xb51f18,.25);
  for(const x of [-.72,.72]){const h=new THREE.Mesh(new THREE.BoxGeometry(.38,.18,.08),lamp);h.position.set(x,.88,2.2);g.add(h);const t=new THREE.Mesh(new THREE.BoxGeometry(.38,.18,.08),tail);t.position.set(x,.88,-2.2);g.add(t)}
  if(o.kind==='cop'){const red=new THREE.Mesh(new THREE.BoxGeometry(.55,.16,.2),mat(0xff2020,.25));red.position.set(-.38,1.93,-.2);g.add(red);const blue=new THREE.Mesh(new THREE.BoxGeometry(.55,.16,.2),mat(0x1b4cff,.25));blue.position.set(.38,1.93,-.2);g.add(blue)}
  if(o.kind==='taxi'){const sign=new THREE.Mesh(new THREE.BoxGeometry(.8,.22,.32),mat(0xffe26a));sign.position.set(0,1.96,-.2);g.add(sign)}
  const dentMat=mat(0x17191b,.94),crackMat=mat(0x3a2523,.9);
  for(const side of [-1,1]){
   const dent=new THREE.Mesh(new THREE.BoxGeometry(.08,.34,.95),dentMat);dent.position.set(side*1.09,.78,-.25);dent.visible=false;g.add(dent);damageParts.push(dent);
   const crack=new THREE.Mesh(new THREE.BoxGeometry(.72,.025,.025),crackMat);crack.position.set(side*.48,1.79,-.22);crack.rotation.z=side*.35;crack.visible=false;g.add(crack);damageParts.push(crack);
  }
  g.userData.wheels=wheels;g.userData.bodyParts=bodyParts;g.userData.damageParts=damageParts;return g;
 }
 function person(o){
  const g=new THREE.Group(),shirt=mat(o.shirt?new THREE.Color(...o.shirt):0x247d9c),skin=mat(o.skin?new THREE.Color(...o.skin):0xb77b58),pants=mat(0x252b39);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.45,4,7),shirt);torso.position.y=1.28;torso.castShadow=true;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.24,12,9),skin);head.position.y=1.98;head.castShadow=true;g.add(head);
  const legs=[],arms=[];for(const x of [-.19,.19]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.58,3,6),pants);leg.position.set(x,.48,0);g.add(leg);legs.push(leg)}
  for(const x of [-.43,.43]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.52,3,6),skin);arm.position.set(x,1.28,0);arm.rotation.z=x<0?-.18:.18;g.add(arm);arms.push(arm)}
  g.userData.legs=legs;g.userData.arms=arms;return g;
 }
 function get(o,type){let g=dynamic.get(o);if(!g){g=type==='car'?vehicle(o):person(o);dynamic.set(o,g);scene.add(g)}return g}
 function clearMissing(active){for(const [o,g] of dynamic)if(!active.has(o)){scene.remove(g);dynamic.delete(o)}}
 const projectileMat=mat(0xffa52b,.35,.1),dropMat=mat(0x43ef74,.4);
 const markerMat=mat(0xffdc39,.4);
 const rocketGeo=new THREE.CylinderGeometry(.12,.12,.9,8),dropGeo=new THREE.OctahedronGeometry(.38),shotGeo=new THREE.BoxGeometry(.045,.045,1),jobGeo=new THREE.CylinderGeometry(.45,.45,4,12);
 const trans=new THREE.Group();trans.name='transients';scene.add(trans);
 const rainCount=950,rainPositions=new Float32Array(rainCount*3),rainGeo=new THREE.BufferGeometry();
 for(let i=0;i<rainCount;i++){rainPositions[i*3]=(Math.random()-.5)*150;rainPositions[i*3+1]=Math.random()*38;rainPositions[i*3+2]=(Math.random()-.5)*150}
 rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
 const rainMat=new THREE.PointsMaterial({color:0xa9c8df,size:.12,transparent:true,opacity:.7,depthWrite:false});
 const rain=new THREE.Points(rainGeo,rainMat);rain.visible=false;scene.add(rain);
 const puddleGeo=new THREE.CircleGeometry(1,12),puddleMat=new THREE.MeshStandardMaterial({color:0x263b48,roughness:.16,metalness:.32,transparent:true,opacity:.38});
 const puddles=new THREE.InstancedMesh(puddleGeo,puddleMat,170),puddleDummy=new THREE.Object3D();
 for(let k=0;k<170;k++){puddleDummy.position.set((Math.random()-.5)*150,.085,(Math.random()-.5)*150);puddleDummy.rotation.x=-Math.PI/2;puddleDummy.scale.set(.7+Math.random()*1.7, .25+Math.random()*.65,1);puddleDummy.updateMatrix();puddles.setMatrixAt(k,puddleDummy.matrix)}
 puddles.instanceMatrix.needsUpdate=true;puddles.visible=false;scene.add(puddles);
 // Car interior remains aligned with the vehicle as the driver looks around.
 const cabin=new THREE.Group();scene.add(cabin);cabin.visible=false;
 const cabinDark=mat(0x20272c,.8),cabinTrim=mat(0x555b5c,.62,.22),dialMat=new THREE.MeshStandardMaterial({color:0x65b9ba,emissive:0x267f83,emissiveIntensity:.8});
 function cabinPart(geo,m,x,y,z){
  const p=new THREE.Mesh(geo,m);p.position.set(x,y,z);cabin.add(p);return p;
 }
 cabinPart(new THREE.BoxGeometry(1.9,.28,.56),cabinDark,0,1.18,1.52);
 cabinPart(new THREE.BoxGeometry(.46,.18,.035),dialMat,0,1.31,1.22);
 const wheel=cabinPart(new THREE.TorusGeometry(.23,.035,8,20),cabinDark,-.49,1.24,1.02);wheel.rotation.x=-.38;
 cabinPart(new THREE.BoxGeometry(.34,.035,.05),cabinTrim,-.49,1.24,1.02);
 for(const x of [-.9,.9]){
  const pillar=cabinPart(new THREE.BoxGeometry(.075,1,.09),cabinTrim,x,1.65,1.58);pillar.rotation.x=-.25;
  cabinPart(new THREE.BoxGeometry(.11,.3,1.7),cabinDark,x,1.03,0);
 }
 cabinPart(new THREE.BoxGeometry(1.82,.07,.1),cabinTrim,0,2.13,1.45);
 cabinPart(new THREE.BoxGeometry(.32,.12,.06),cabinDark,0,1.98,1.42);
 function renderFrame(state){
  const {player,cars,peds,rockets,drops,shots,sparks,job,time,yaw,pitch=0,cameraMode=0,daylight,altitude}=state;
  adaptQuality();
  const target=player.car||player,air=altitude>3,car=player.car;
  const inCabin=cameraMode===4&&car&&!['bike','heli','plane'].includes(car.kind);
  const groundY=altitude>0?0:cityWays.elevation(target.x,target.z);
  const tunnel=cityWays.tunnelAt(target.x,target.z);
  cabin.visible=!!inCabin;
  if(inCabin){
   cabin.position.set(car.x,groundY,car.z);cabin.rotation.y=car.a;
   camera.position.set(car.x-Math.sin(car.a)*.45,groundY+1.48,car.z-Math.cos(car.a)*.45);
   camera.lookAt(camera.position.x+Math.sin(yaw)*Math.cos(pitch),camera.position.y+Math.sin(pitch),camera.position.z+Math.cos(yaw)*Math.cos(pitch));
  }else{
   const d=cameraMode===1?5:cameraMode===2?23:car?13+Math.abs(car.v||0)*.18:10;
   const h=cameraMode===1?3.7:cameraMode===2?13:car?8:7.5;
   let camX=target.x-Math.sin(yaw)*d,camZ=target.z-Math.cos(yaw)*d,camY=altitude+h;
   if(cameraMode===3){camX=target.x+Math.cos(yaw)*d*.8-Math.sin(yaw)*d*.45;camZ=target.z-Math.sin(yaw)*d*.8-Math.cos(yaw)*d*.45}
   camY=Math.max(groundY+.8,camY-Math.sin(pitch)*d*.5);
   if(tunnel&&altitude<=0){
    if(tunnel.axis==='x')camZ=clamp(camZ,tunnel.v-4.5,tunnel.v+4.5);
    else camX=clamp(camX,tunnel.v-4.5,tunnel.v+4.5);
    camY=cityWays.elevation(camX,camZ)+2.25;
    const u=tunnel.axis==='x'?camX:camZ;
    if(u>=tunnel.a-14&&u<=tunnel.b+14)camY=Math.min(camY,-1.25);
   }
   camera.position.set(camX,camY,camZ);
   camera.lookAt(target.x+Math.sin(yaw)*2,altitude*.92+groundY+1.3+Math.tan(pitch)*d,target.z+Math.cos(yaw)*2);
  }
  const day=Math.max(.08,daylight);
  const weatherPhase=(time%210),raining=weatherPhase>132&&weatherPhase<178;
  asphalt.roughness=raining?.34:.96;asphalt.metalness=raining?.16:0;
  rain.visible=raining;puddles.visible=raining;
  if(raining){const pos=rainGeo.attributes.position;for(let i=0;i<rainCount;i++){let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);y-=38/60;if(y<.15){x=target.x+(Math.random()-.5)*150;y=25+Math.random()*15;z=target.z+(Math.random()-.5)*150}pos.setXYZ(i,x,y,z)}pos.needsUpdate=true;rain.position.set(0,0,0)}
  hemi.intensity=.55+day*1.15;sun.intensity=.18+day*2.25;
  const sky=new THREE.Color().setRGB(.018+.60*day,.028+.70*day,.065+.80*day);
  scene.background=sky;scene.fog.color.copy(sky);scene.fog.near=145;scene.fog.far=air?850:560;
  const active=new Set();
  for(const c of cars){if(Math.abs(c.x-target.x)>115||Math.abs(c.z-target.z)>115)continue;active.add(c);const g=get(c,'car');if(c===car&&inCabin){g.visible=false;continue}g.position.set(c.x,(c.y||0)+((c.y||0)<=0?cityWays.elevation(c.x,c.z):0),c.z);g.rotation.y=c.a;g.rotation.z=clamp((c.steer||0)*Math.abs(c.v||0)*.0018,-.12,.12);g.visible=!c.dead;
   if(c.kind==='plane')g.rotation.x=-(c.pitch||0);
   if(g.userData.mainRotor){const spin=c.spin||time*.6;g.userData.mainRotor.rotation.y=spin;g.userData.tailRotor.rotation.x=spin*3.5}
   if(g.userData.damageParts){const damaged=c.hp<72,severe=c.hp<38;g.userData.damageParts.forEach((part,i)=>part.visible=i%2===0?damaged:severe)}
   if(g.userData.wheels)for(const w of g.userData.wheels)w.rotation.x-=((c.v||0)*.018);if(g.userData.bodyParts){const bounce=Math.sin(time*18+c.x+c.z)*Math.min(1,Math.abs(c.v||0)/35)*.025;for(const part of g.userData.bodyParts){if(part.userData.baseY===undefined)part.userData.baseY=part.position.y;part.position.y=part.userData.baseY+bounce}}}
  for(const p of peds){if(Math.abs(p.x-target.x)>95||Math.abs(p.z-target.z)>95||p.state==='dead')continue;active.add(p);const g=get(p,'ped');g.position.set(p.x,cityWays.elevation(p.x,p.z),p.z);g.rotation.y=p.a;g.visible=true;const phase=(p.walk||0)*1.8,swing=Math.sin(phase)*.42;if(g.userData.legs)g.userData.legs.forEach((limb,i)=>limb.rotation.x=Math.sin(phase+i*Math.PI)*swing);if(g.userData.arms)g.userData.arms.forEach((limb,i)=>limb.rotation.x=-Math.sin(phase+i*Math.PI)*swing*.75)}
  if(!player.car){active.add(player);const g=get(player,'ped');g.position.set(player.x,cityWays.elevation(player.x,player.z),player.z);g.rotation.y=player.a;g.visible=true}
  if(!player.car){const g=dynamic.get(player),phase=(player.walk||0)*1.8;if(g&&g.userData.legs)g.userData.legs.forEach((limb,i)=>limb.rotation.x=Math.sin(phase+i*Math.PI)*.22);if(g&&g.userData.arms)g.userData.arms.forEach((limb,i)=>limb.rotation.x=-Math.sin(phase+i*Math.PI)*.16)}
  clearMissing(active);
  for(const c of cars){const g=dynamic.get(c);if(g&&c.kind==='bike')g.scale.set(.65,.75,.8)}
  const cycle=(time%12)/12;for(const signal of signalGroups){const phase=(cycle+signal.offset/12)%1,activeLamp=phase<.46?2:phase<.53?1:0;signal.bulbs.forEach((bulb,i)=>bulb.material.emissiveIntensity=i===activeLamp?1.8:.12)}
  trans.clear();
  for(const r of rockets){const m=new THREE.Mesh(rocketGeo,projectileMat);m.position.set(r.x,r.y||1.3,r.z);m.rotation.x=Math.PI/2;m.rotation.z=r.a;trans.add(m)}
  for(const d of drops){const m=new THREE.Mesh(dropGeo,dropMat);m.position.set(d.x,.7,d.z);m.rotation.y=time*2;trans.add(m)}
  for(const s of shots){const m=new THREE.Mesh(shotGeo,markerMat);m.position.set(s.x,1.3,s.z);m.rotation.y=s.a;trans.add(m)}
  if(job){const m=new THREE.Mesh(jobGeo,markerMat);m.position.set(job.x,2,job.z);trans.add(m)}
  const width=canvas.clientWidth||innerWidth,height=canvas.clientHeight||innerHeight;
  if(canvas.width!==Math.floor(width*renderer.getPixelRatio())||canvas.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);
  camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 return {render:renderFrame,renderer,scene};
}
