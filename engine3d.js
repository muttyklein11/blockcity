import * as THREE from './vendor/three.module.min.js';

export function createBlockCityRenderer({canvas,buildings,blocks}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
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
 const city=new THREE.Group();scene.add(city);
 const mat=(color,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const asphalt=mat(0x242a30),sidewalk=mat(0x777b79),grass=mat(0x315b38),line=mat(0xe4d39b),concrete=mat(0x777d80);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(1900,1900),grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;city.add(ground);
 const roadGeo=new THREE.BoxGeometry(14,.12,54),walkGeo=new THREE.BoxGeometry(20,.16,54);
 const roadMat=asphalt,walkMat=sidewalk;
 const N=28,S=54,SIZE=N*S;
 for(let i=0;i<=N;i++){
  const road=new THREE.Mesh(new THREE.BoxGeometry(14,.12,SIZE+54),roadMat);road.position.set(i*S,0,(SIZE-S)/2);road.receiveShadow=true;city.add(road);
  const left=new THREE.Mesh(new THREE.BoxGeometry(5,.17,SIZE+54),walkMat),right=left.clone();left.position.set(i*S-9,.015,(SIZE-S)/2);right.position.set(i*S+9,.015,(SIZE-S)/2);city.add(left,right);
  const cross=new THREE.Mesh(new THREE.BoxGeometry(SIZE+54,.12,14),roadMat);cross.position.set((SIZE-S)/2,0,i*S);cross.receiveShadow=true;city.add(cross);
  const wl=new THREE.Mesh(new THREE.BoxGeometry(SIZE+54,.17,5),walkMat),wr=wl.clone();wl.position.set((SIZE-S)/2,.015,i*S-9);wr.position.set((SIZE-S)/2,.015,i*S+9);city.add(wl,wr);
 }
 const dashGeo=new THREE.BoxGeometry(.22,.025,3.2);
 for(let i=0;i<=N;i++)for(let t=8;t<SIZE;t+=10){
  const a=new THREE.Mesh(dashGeo,line);a.position.set(i*S,.075,t);city.add(a);
  const b=new THREE.Mesh(dashGeo,line);b.rotation.y=Math.PI/2;b.position.set(t,.075,i*S);city.add(b);
 }
 const windowPositions=[];
 const typeColors={gun:0x9a5a43,food:0xb8874c,hosp:0xbacbd0,bank:0x8c887d,job:0x527b78,cop:0x52637d,club:0x54405f,home:0x777d88};
 const glassMat=mat(0x29465d,.24,.32),roofMat=mat(0x41464c),doorMat=mat(0x24272a);
 for(const b of buildings){
  const group=new THREE.Group();group.position.set(b.x,0,b.z);
  const color=typeColors[b.type]||0x777d88,wallMat=mat(color,.88),baseMat=mat(0x625f58);
  const body=new THREE.Mesh(new THREE.BoxGeometry(b.w,b.h,b.d),wallMat);body.position.y=b.h/2;body.castShadow=true;body.receiveShadow=true;group.add(body);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(b.w+.5,.45,b.d+.5),roofMat);roof.position.y=b.h+.22;roof.castShadow=true;group.add(roof);
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(b.w+.12,.35,b.d+.12),baseMat);plinth.position.y=.2;group.add(plinth);
  const floors=Math.max(1,Math.floor((b.h-2.5)/3));
  for(let floor=0;floor<floors;floor++){
   const y=2.1+floor*3.0;
   for(let x=-b.w/2+1.7;x<b.w/2-1;x+=3.05){
    windowPositions.push([b.x+x,y,b.z+b.d/2+.035],[b.x+x,y,b.z-b.d/2-.035]);
   }
   for(let z=-b.d/2+1.7;z<b.d/2-1;z+=3.05){
    windowPositions.push([b.x+b.w/2+.035,y,b.z+z],[b.x-b.w/2-.035,y,b.z+z]);
   }
  }
  const frontZ=(b.face||1)*(b.d/2+.08);
  const door=new THREE.Mesh(new THREE.BoxGeometry(2.5,2.9,.16),doorMat);door.position.set(0,1.5,frontZ);group.add(door);
  const sign=new THREE.Mesh(new THREE.BoxGeometry(Math.min(b.w-1,8),.85,.18),mat(typeColors[b.type]||0x333a42,.5));sign.position.set(0,3.9,frontZ);group.add(sign);
  if(b.h>9){for(let q=-1;q<=1;q++){const unit=new THREE.Mesh(new THREE.BoxGeometry(1.2,.8,1.2),concrete);unit.position.set(q*2,b.h+.75,0);group.add(unit)}}
  city.add(group);
 }
 if(windowPositions.length){
  const geo=new THREE.BoxGeometry(1.22,1.45,.09);
  const inst=new THREE.InstancedMesh(geo,glassMat,windowPositions.length);
  const obj=new THREE.Object3D();windowPositions.forEach((p,i)=>{obj.position.set(...p);obj.updateMatrix();inst.setMatrixAt(i,obj.matrix)});
  inst.instanceMatrix.needsUpdate=true;inst.castShadow=false;inst.receiveShadow=true;city.add(inst);
 }
 const trees=[];
 const trunkMat=mat(0x59402a),leafMats=[mat(0x245b35),mat(0x327044),mat(0x416f3b)];
 for(const b of blocks){
  if(!buildings.some(x=>x.x>=b.x0&&x.x<=b.x0+b.w&&x.z>=b.z0&&x.z<=b.z0+b.w))continue;
 }
 function makeTree(x,z,scale=1){
  const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,2.4,7),trunkMat);trunk.position.y=1.2;trunk.castShadow=true;g.add(trunk);
  const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.7,1),leafMats[(Math.random()*leafMats.length)|0]);crown.position.y=3.1;crown.scale.set(1,1.25,1);crown.castShadow=true;g.add(crown);city.add(g);
 }
 // Street trees placed consistently along the wide sidewalks.
 for(let i=0;i<=N;i++)for(let t=35;t<SIZE;t+=105){makeTree(i*S-10,t,.72);makeTree(i*S+10,t,.72)}
 const dynamic=new Map();
 const wheelGeo=new THREE.CylinderGeometry(.43,.43,.28,12);wheelGeo.rotateZ(Math.PI/2);
 const tire=mat(0x101214,.95),rim=mat(0x9ba4aa,.32,.78);
 function vehicle(o){
  const g=new THREE.Group(),bodyMat=mat(o.col?new THREE.Color(o.col[0],o.col[1],o.col[2]):0x3976a8,.34,.35);
  const shell=new THREE.Mesh(new THREE.BoxGeometry(2.15,.72,4.35),bodyMat);shell.position.y=.75;shell.castShadow=true;g.add(shell);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.82,.72,2.2),glassMat);cabin.position.set(0,1.42,-.22);cabin.castShadow=true;g.add(cabin);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(1.86,.12,2.2),bodyMat);roof.position.set(0,1.82,-.22);g.add(roof);
  for(const x of [-1.08,1.08])for(const z of [-1.45,1.45]){
   const w=new THREE.Mesh(wheelGeo,tire);w.position.set(x,.48,z);g.add(w);
   const r=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.3,10),rim);r.rotation.z=Math.PI/2;r.position.set(x*1.01,.48,z);g.add(r);
  }
  const bumperMat=mat(0x262a2d,.5,.55);
  for(const z of [-2.2,2.2]){const bump=new THREE.Mesh(new THREE.BoxGeometry(2.05,.2,.16),bumperMat);bump.position.set(0,.52,z);g.add(bump)}
  const lamp=mat(0xffe6a2,.2,.1),tail=mat(0xb51f18,.25);
  for(const x of [-.72,.72]){const h=new THREE.Mesh(new THREE.BoxGeometry(.38,.18,.08),lamp);h.position.set(x,.88,2.2);g.add(h);const t=new THREE.Mesh(new THREE.BoxGeometry(.38,.18,.08),tail);t.position.set(x,.88,-2.2);g.add(t)}
  if(o.kind==='cop'){const red=new THREE.Mesh(new THREE.BoxGeometry(.55,.16,.2),mat(0xff2020,.25));red.position.set(-.38,1.93,-.2);g.add(red);const blue=new THREE.Mesh(new THREE.BoxGeometry(.55,.16,.2),mat(0x1b4cff,.25));blue.position.set(.38,1.93,-.2);g.add(blue)}
  if(o.kind==='taxi'){const sign=new THREE.Mesh(new THREE.BoxGeometry(.8,.22,.32),mat(0xffe26a));sign.position.set(0,1.96,-.2);g.add(sign)}
  return g;
 }
 function person(o){
  const g=new THREE.Group(),shirt=mat(o.shirt?new THREE.Color(...o.shirt):0x247d9c),skin=mat(o.skin?new THREE.Color(...o.skin):0xb77b58),pants=mat(0x252b39);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.45,4,7),shirt);torso.position.y=1.28;torso.castShadow=true;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.24,12,9),skin);head.position.y=1.98;head.castShadow=true;g.add(head);
  for(const x of [-.19,.19]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.58,3,6),pants);leg.position.set(x,.48,0);g.add(leg)}
  for(const x of [-.43,.43]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.52,3,6),skin);arm.position.set(x,1.28,0);arm.rotation.z=x<0?-.18:.18;g.add(arm)}
  return g;
 }
 function get(o,type){let g=dynamic.get(o);if(!g){g=type==='car'?vehicle(o):person(o);dynamic.set(o,g);scene.add(g)}return g}
 function clearMissing(active){for(const [o,g] of dynamic)if(!active.has(o)){scene.remove(g);dynamic.delete(o)}}
 const projectileMat=mat(0xffa52b,.35,.1),dropMat=mat(0x43ef74,.4);
 const markerMat=mat(0xffdc39,.4);
 function renderFrame(state){
  const {player,cars,peds,rockets,drops,shots,sparks,job,time,yaw,daylight,altitude}=state;
  const target=player.car||player,air=altitude>3,car=player.car;
  const d=car?13+Math.abs(car.v||0)*.18:10,h=car?8:7.5;
  camera.position.set(target.x-Math.sin(yaw)*d,altitude+h,target.z-Math.cos(yaw)*d);
  camera.lookAt(target.x+Math.sin(yaw)*2,altitude*.92+1,target.z+Math.cos(yaw)*2);
  const day=Math.max(.08,daylight);
  hemi.intensity=.55+day*1.15;sun.intensity=.18+day*2.25;
  const sky=new THREE.Color().setRGB(.018+.60*day,.028+.70*day,.065+.80*day);
  scene.background=sky;scene.fog.color.copy(sky);scene.fog.near=145;scene.fog.far=air?850:560;
  const active=new Set();
  for(const c of cars){if(Math.abs(c.x-target.x)>115||Math.abs(c.z-target.z)>115)continue;active.add(c);const g=get(c,'car');g.position.set(c.x,c.y||0,c.z);g.rotation.y=c.a;g.visible=!c.dead}
  for(const p of peds){if(Math.abs(p.x-target.x)>95||Math.abs(p.z-target.z)>95||p.state==='dead')continue;active.add(p);const g=get(p,'ped');g.position.set(p.x,0,p.z);g.rotation.y=p.a;g.visible=true}
  if(!player.car){active.add(player);const g=get(player,'ped');g.position.set(player.x,0,player.z);g.rotation.y=player.a;g.visible=true}
  clearMissing(active);
  for(const c of cars){const g=dynamic.get(c);if(g&&c.kind==='bike')g.scale.set(.65,.75,.8)}
  const old=scene.getObjectByName('transients');if(old)scene.remove(old);
  const trans=new THREE.Group();trans.name='transients';scene.add(trans);
  for(const r of rockets){const m=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.9,8),projectileMat);m.position.set(r.x,r.y||1.3,r.z);m.rotation.x=Math.PI/2;m.rotation.z=r.a;trans.add(m)}
  for(const d of drops){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.38),dropMat);m.position.set(d.x,.7,d.z);m.rotation.y=time*2;trans.add(m)}
  for(const s of shots){const m=new THREE.Mesh(new THREE.BoxGeometry(.045,.045,Math.max(.1,s.len)),markerMat);m.position.set(s.x,1.3,s.z);m.rotation.y=s.a;trans.add(m)}
  if(job){const m=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,4,12),markerMat);m.position.set(job.x,2,job.z);trans.add(m)}
  const width=canvas.clientWidth||innerWidth,height=canvas.clientHeight||innerHeight;
  if(canvas.width!==Math.floor(width*renderer.getPixelRatio())||canvas.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);
  camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 return {render:renderFrame,renderer,scene};
}
