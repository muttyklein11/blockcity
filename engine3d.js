import * as THREE from './vendor/three.module.min.js';

// Renderer-local math helper; ES modules do not share game.js top-level bindings.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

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
 function surfaceTexture(base,fleck,count=900){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const x=c.getContext('2d');x.fillStyle='#'+base.toString(16).padStart(6,'0');x.fillRect(0,0,128,128);
  for(let i=0;i<count;i++){const shade=Math.random()<.5?fleck:0xffffff;const a=.025+Math.random()*.12;x.globalAlpha=a;x.fillStyle='#'+shade.toString(16).padStart(6,'0');const w=1+Math.random()*3;x.fillRect(Math.random()*128,Math.random()*128,w,w)}
  x.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.anisotropy=4;return t;
 }
 const mat=(color,roughness=.82,metalness=0,map=null)=>new THREE.MeshStandardMaterial({color,roughness,metalness,map});
 const asphalt=mat(0xffffff,.96,0,surfaceTexture(0x242a30,0x8a9296,1500)),sidewalk=mat(0xffffff,.94,0,surfaceTexture(0x777b79,0xc1c2bb,1100)),grass=mat(0xffffff,1,0,surfaceTexture(0x315b38,0x71914d,1200)),line=mat(0xe4d39b),concrete=mat(0xffffff,.9,0,surfaceTexture(0x777d80,0xb8b9b5,700));
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(1900,2700),grass);ground.rotation.x=-Math.PI/2;ground.position.set(756,-.12,1050);ground.receiveShadow=true;city.add(ground);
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
 const dashCount=(N+1)*Math.ceil(SIZE/10)*2;
 const dashes=new THREE.InstancedMesh(dashGeo,line,dashCount),dashObj=new THREE.Object3D();let di=0;
 for(let i=0;i<=N;i++)for(let t=8;t<SIZE;t+=10){
  dashObj.position.set(i*S,.075,t);dashObj.rotation.set(0,0,0);dashObj.updateMatrix();dashes.setMatrixAt(di++,dashObj.matrix);
  dashObj.position.set(t,.075,i*S);dashObj.rotation.y=Math.PI/2;dashObj.updateMatrix();dashes.setMatrixAt(di++,dashObj.matrix);
 }
 dashes.count=di;dashes.instanceMatrix.needsUpdate=true;city.add(dashes);
 const bodyGeo=new THREE.BoxGeometry(1,1,1),roofGeo=new THREE.BoxGeometry(1,1,1);
 const bodyGroups=new Map(),landmarkBuildings=[],roofItems=[],doorItems=[],signItems=[],utilityItems=[],awningItems=[],balconyItems=[];
 const windowPositions=[];
 const typeColors={gun:0x9a5a43,food:0xb8874c,hosp:0xbacbd0,bank:0x8c887d,job:0x527b78,cop:0x52637d,club:0x54405f,home:0x777d88};
 const glassMat=mat(0x29465d,.24,.32),roofMat=mat(0x41464c),doorMat=mat(0x24272a);
 for(const b of buildings){
  if(b.landmark){landmarkBuildings.push(b);continue;}
  const groupKey=b.type+':'+(b.district||'outer');
  if(!bodyGroups.has(groupKey))bodyGroups.set(groupKey,[]);
  bodyGroups.get(groupKey).push(b);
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
   for(let x=-b.w/2+1.7;x<b.w/2-1;x+=3.05)windowPositions.push([b.x+x,y,b.z+b.d/2+.035],[b.x+x,y,b.z-b.d/2-.035]);
   for(let z=-b.d/2+1.7;z<b.d/2-1;z+=3.05)windowPositions.push([b.x+b.w/2+.035,y,b.z+z],[b.x-b.w/2-.035,y,b.z+z]);
  }
 }

 // Recognizable NYC skyline landmarks, placed on reserved building footprints.
 const landmarkStone=mat(0x9a9b98,.78,.12),landmarkDark=mat(0x333b43,.55,.42),landmarkGlass=mat(0x47718a,.22,.42),libertyGreen=mat(0x4d8877,.62,.18),gold=mat(0xb89b61,.48,.65);
 function landmarkBox(parent,x,y,z,sx,sy,sz,material){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 for(const b of landmarkBuildings){
  const group=new THREE.Group();group.position.set(b.x,0,b.z);city.add(group);
  if(b.landmark==='empire'){
   landmarkBox(group,0,9,0,b.w,b.h*.32,b.d,landmarkStone);
   landmarkBox(group,0,b.h*.48,0,b.w*.72,b.h*.25,b.d*.72,landmarkStone);
   landmarkBox(group,0,b.h*.72,0,b.w*.48,b.h*.2,b.d*.48,landmarkStone);
   landmarkBox(group,0,b.h*.86,0,b.w*.25,b.h*.12,b.d*.25,landmarkStone);
   const spire=new THREE.Mesh(new THREE.ConeGeometry(.85,24,8),gold);spire.position.y=b.h+12;group.add(spire);
   for(let y=5;y<b.h*.78;y+=5){const band=landmarkBox(group,0,y,0,b.w*.9,.16,b.d*.9,landmarkDark);band.material=landmarkStone;}
  }else if(b.landmark==='one-world'){
   const base=landmarkBox(group,0,b.h*.43,0,b.w*.9,b.h*.86,b.d*.9,landmarkGlass);
   base.scale.x=.82;base.scale.z=.82;
   const taper=new THREE.Mesh(new THREE.CylinderGeometry(b.w*.43,b.w*.46,b.h*.24,8),landmarkGlass);taper.position.y=b.h*.86;group.add(taper);
   const spire=new THREE.Mesh(new THREE.CylinderGeometry(.18,.8,34,8),landmarkDark);spire.position.y=b.h+18;group.add(spire);
   for(let y=8;y<b.h*.78;y+=6)landmarkBox(group,0,y,0,b.w*.88,.12,b.d*.88,landmarkDark);
  }else if(b.landmark==='liberty'){
   const pedestal=landmarkBox(group,0,7,0,b.w*.9,14,b.d*.9,landmarkStone);
   const body=new THREE.Mesh(new THREE.CylinderGeometry(2.8,4.2,19,10),libertyGreen);body.position.y=24;group.add(body);
   const head=new THREE.Mesh(new THREE.SphereGeometry(3.1,12,10),libertyGreen);head.position.set(0,36,0);group.add(head);
   const crown=new THREE.Mesh(new THREE.ConeGeometry(2.6,5,7),libertyGreen);crown.position.set(0,40,0);group.add(crown);
   const arm=new THREE.Mesh(new THREE.CylinderGeometry(.65,.9,18,8),libertyGreen);arm.position.set(5,34,0);arm.rotation.z=-.35;group.add(arm);
   const torch=new THREE.Mesh(new THREE.SphereGeometry(1.5,10,8),gold);torch.position.set(8,43,0);group.add(torch);
  }else if(b.landmark==='unisphere'){
   const ringMat=mat(0xaeb9bd,.32,.82);
   for(let k=0;k<3;k++){const ring=new THREE.Mesh(new THREE.TorusGeometry(10+k*1.2,.18,8,64),ringMat);ring.rotation.x=Math.PI/2;ring.rotation.y=k*.65;ring.position.y=15;group.add(ring)}
   const globe=new THREE.Mesh(new THREE.SphereGeometry(8,20,14),landmarkDark);globe.position.y=15;group.add(globe);
   const axis=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,29,8),ringMat);axis.position.y=15;group.add(axis);
  }
 }
 const dummy=new THREE.Object3D();
 function addInstances(items,geometry,material,scaleFromItem=true){
  if(!items.length)return;
  const inst=new THREE.InstancedMesh(geometry,material,items.length);
  items.forEach((it,i)=>{dummy.position.set(it.x,it.y,it.z);dummy.rotation.set(0,0,0);dummy.scale.set(it.sx,it.sy,it.sz);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix)});
  inst.instanceMatrix.needsUpdate=true;inst.castShadow=true;inst.receiveShadow=true;city.add(inst);
 }
 // Central Park: continuous green blocks, walking paths, pond and park trees.
 const parkBlocks=blocks.filter(b=>b.park);
 if(parkBlocks.length){
  const parkMat=mat(0xffffff,1,0,surfaceTexture(0x315f38,0x83a85b,1800));
  const pathMat=mat(0xffffff,.96,0,surfaceTexture(0xb8ad91,0xd8cfb5,700));
  addInstances(parkBlocks.map(b=>({x:b.x0+b.w/2,y:.12,z:b.z0+b.w/2,sx:b.w-3,sy:.16,sz:b.w-3})),bodyGeo,parkMat);
  const paths=[];
  for(const b of parkBlocks){const cx=b.x0+b.w/2,cz=b.z0+b.w/2;paths.push({x:cx,y:.22,z:cz,sx:3.2,sy:.08,sz:b.w-8},{x:cx,y:.23,z:cz,sx:b.w-8,sy:.08,sz:3.2});}
  addInstances(paths,bodyGeo,pathMat);
  const pondMat=new THREE.MeshStandardMaterial({color:0x397f9c,roughness:.2,metalness:.18});
  const pond=new THREE.Mesh(new THREE.CircleGeometry(1,40),pondMat);pond.rotation.x=-Math.PI/2;pond.position.set(13.5*S,.27,13.5*S);pond.scale.set(17,10,1);city.add(pond);
 }
 // NYC-style suspension bridge landmark on the Brooklyn waterfront.
 const bridge=new THREE.Group();city.add(bridge);
 const bridgeDeck=mat(0x343b43,.78,.45),bridgeSteel=mat(0x76513b,.58,.65),bridgeCable=mat(0x252b31,.48,.72);
 const deck=new THREE.Mesh(new THREE.BoxGeometry(330,1.2,19),bridgeDeck);deck.position.set(19.5*S,5,24*S);deck.castShadow=true;deck.receiveShadow=true;bridge.add(deck);
 const towerXs=[17*S,22*S];
 for(const tx of towerXs){
  for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(2.2,38,2.2),bridgeSteel);leg.position.set(tx,23,24*S+side*8);bridge.add(leg);}
  const cross=new THREE.Mesh(new THREE.BoxGeometry(13,2.5,2.5),bridgeSteel);cross.position.set(tx,37,24*S);bridge.add(cross);
  const upper=new THREE.Mesh(new THREE.BoxGeometry(13,1.8,2),bridgeSteel);upper.position.set(tx,42,24*S);bridge.add(upper);
 }
 function cable(points){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,48,.34,7,false),bridgeCable);bridge.add(mesh);}
 for(const side of [-1,1]){
  cable([[16.5*S,43,24*S+side*8],[17*S,43,24*S+side*8],[19.5*S,22,24*S+side*8],[22*S,43,24*S+side*8],[22.5*S,43,24*S+side*8]]);
  for(let x=17*S;x<=22*S;x+=18){const hanger=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,18,6),bridgeCable);hanger.position.set(x,15,24*S+side*8);bridge.add(hanger);}
 }

 // REV19 harbor expansion: open water, Liberty Island, Statue of Liberty and working boat traffic.
 const harbor=new THREE.Group();city.add(harbor);
 const waterMat=new THREE.MeshStandardMaterial({color:0x176b91,roughness:.24,metalness:.24,transparent:false});
 const waterGeo=new THREE.PlaneGeometry(2050,560,64,28);
 const waterPos=waterGeo.attributes.position;
 for(let i=0;i<waterPos.count;i++){const x=waterPos.getX(i),z=waterPos.getY(i);waterPos.setZ(i,Math.sin(x*.035)*.55+Math.cos(z*.045)*.38);}
 waterGeo.computeVertexNormals();
 const sea=new THREE.Mesh(waterGeo,waterMat);sea.rotation.x=-Math.PI/2;sea.position.set(756,-.28,1775);sea.receiveShadow=true;harbor.add(sea);
 // Continuous waterfront promenade connects the southern city edge to the ferry terminal.
 const quayMat=mat(0x777d80,.9,0,surfaceTexture(0x777d80,0xc2c0b8,700));
 const quay=new THREE.Mesh(new THREE.BoxGeometry(420,2.4,42),quayMat);quay.position.set(1190,1,1505);quay.castShadow=true;quay.receiveShadow=true;harbor.add(quay);
 const pierMat=mat(0x765b43,.88);
 for(const x of [1080,1190,1300]){
  const pier=new THREE.Mesh(new THREE.BoxGeometry(9,1.2,92),pierMat);pier.position.set(x,.25,1572);pier.castShadow=true;harbor.add(pier);
  for(let z=1535;z<1618;z+=20)for(const side of [-1,1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,5,7),pierMat);post.position.set(x+side*3.5,1.5,z);harbor.add(post);}
 }
 const terminal=new THREE.Mesh(new THREE.BoxGeometry(42,8,20),mat(0xb9b7aa,.85));terminal.position.set(1190,5,1480);terminal.castShadow=true;harbor.add(terminal);
 const terminalRoof=new THREE.Mesh(new THREE.BoxGeometry(48,1,24),mat(0x333d46,.65,.35));terminalRoof.position.set(1190,9.5,1480);harbor.add(terminalRoof);
 // Layered rocky island and landscaped promenade.
 const islandMat=mat(0x77766c,.95),islandGrass=mat(0x315d3d,.98),islandPath=mat(0xb8ae91,.92);
 const islandBase=new THREE.Mesh(new THREE.CylinderGeometry(45,52,5,48),islandMat);islandBase.position.set(1190,.5,1588);islandBase.scale.z=.78;islandBase.receiveShadow=true;islandBase.castShadow=true;harbor.add(islandBase);
 const islandTop=new THREE.Mesh(new THREE.CylinderGeometry(41,45,1.2,48),islandGrass);islandTop.position.set(1190,3.2,1588);islandTop.scale.z=.78;harbor.add(islandTop);
 const promenade=new THREE.Mesh(new THREE.TorusGeometry(35,1.2,8,64),islandPath);promenade.rotation.x=Math.PI/2;promenade.position.set(1190,3.9,1588);promenade.scale.z=.78;harbor.add(promenade);
 // Statue of Liberty: pedestal, robe, tablet, raised arm, torch and seven crown rays.
 const liberty=new THREE.Group();liberty.position.set(1190,3.8,1588);harbor.add(liberty);
 const copper=mat(0x4f8b7a,.58,.22),copperLight=mat(0x72a18d,.5,.2),stone=mat(0x9b9b91,.82,.08),torchGold=mat(0xc49b48,.4,.62);
 const pedestal=new THREE.Mesh(new THREE.BoxGeometry(19,17,19),stone);pedestal.position.y=8.5;pedestal.castShadow=true;liberty.add(pedestal);
 const plinth=new THREE.Mesh(new THREE.BoxGeometry(15,5,15),stone);plinth.position.y=19;liberty.add(plinth);
 const robe=new THREE.Mesh(new THREE.CylinderGeometry(5.2,7.2,22,12),copper);robe.position.y=32;robe.castShadow=true;liberty.add(robe);
 const shoulder=new THREE.Mesh(new THREE.SphereGeometry(5.2,14,12),copperLight);shoulder.position.set(0,44,0);liberty.add(shoulder);
 const head=new THREE.Mesh(new THREE.SphereGeometry(3.6,16,12),copper);head.position.set(0,50,0);liberty.add(head);
 const neck=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.5,3.2,10),copper);neck.position.y=46.5;liberty.add(neck);
 const crownBase=new THREE.Mesh(new THREE.CylinderGeometry(4.2,3.6,2.2,12),copper);crownBase.position.y=53;liberty.add(crownBase);
 for(let k=0;k<7;k++){const a=k*Math.PI*2/7;const ray=new THREE.Mesh(new THREE.ConeGeometry(.55,5.8,6),copperLight);ray.position.set(Math.cos(a)*3.5,56,Math.sin(a)*3.5);ray.rotation.z=Math.cos(a)*-.55;ray.rotation.x=Math.sin(a)*.55;liberty.add(ray);}
 const tablet=new THREE.Mesh(new THREE.BoxGeometry(3.4,5.2,.9),copperLight);tablet.position.set(-5,37,1.2);tablet.rotation.z=-.12;liberty.add(tablet);
 const arm=new THREE.Mesh(new THREE.CylinderGeometry(1.65,2,17,10),copper);arm.position.set(7,48,0);arm.rotation.z=-.68;liberty.add(arm);
 const forearm=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.55,10,10),copperLight);forearm.position.set(12,55,0);forearm.rotation.z=-.15;liberty.add(forearm);
 const torchStem=new THREE.Mesh(new THREE.CylinderGeometry(.65,.85,7,8),copper);torchStem.position.set(13,63,0);liberty.add(torchStem);
 const flame=new THREE.Mesh(new THREE.SphereGeometry(2.1,12,10),torchGold);flame.scale.set(.7,1.6,.7);flame.position.set(13,68,0);liberty.add(flame);
 const torchPlate=new THREE.Mesh(new THREE.CylinderGeometry(2.6,1.5,1.2,10),torchGold);torchPlate.position.set(13,65,0);liberty.add(torchPlate);
 // Ferries and harbor boats with recognizable hulls, decks, cabins and wakes.
 const boatMat=mat(0xf1eee3,.38,.16),ferryRed=mat(0xb64032,.48,.18),ferryGlass=mat(0x31566a,.22,.35),wakeMat=new THREE.MeshBasicMaterial({color:0xb7dce6,transparent:true,opacity:.34});
 const boats=[];
 function makeBoat(x,z,scale,kind,phase){
  const boat=new THREE.Group();boat.position.set(x,0,z);boat.scale.setScalar(scale);harbor.add(boat);
  const hullShape=new THREE.Shape();hullShape.moveTo(-5,-2);hullShape.lineTo(5,-2);hullShape.lineTo(3.8,1.6);hullShape.lineTo(-3.8,1.6);hullShape.closePath();
  const hull=new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape,{depth:1.5,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.18,bevelThickness:.18}),kind==='ferry'?ferryRed:boatMat);
  hull.rotation.x=-Math.PI/2;hull.position.y=.8;hull.castShadow=true;boat.add(hull);
  const deck=new THREE.Mesh(new THREE.BoxGeometry(6.7,.35,3.8),boatMat);deck.position.set(0,2,0);boat.add(deck);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(4.1,2.2,2.8),kind==='ferry'?boatMat:mat(0x6c777c,.55));cabin.position.set(-.3,3.1,0);boat.add(cabin);
  for(let wx=-1.65;wx<=1.66;wx+=1.1){const win=new THREE.Mesh(new THREE.BoxGeometry(.75,.7,.08),ferryGlass);win.position.set(wx,3.25,1.43);boat.add(win);}
  const roof=new THREE.Mesh(new THREE.BoxGeometry(4.5,.22,3.1),boatMat);roof.position.set(-.3,4.25,0);boat.add(roof);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,2.5,6),mat(0x555b5c));mast.position.set(2,5.2,0);boat.add(mast);
  const wake=new THREE.Mesh(new THREE.ConeGeometry(2.2,11,16),wakeMat);wake.rotation.x=Math.PI/2;wake.position.set(-7,.18,0);wake.scale.set(1,.12,.65);boat.add(wake);
  boats.push({group:boat,baseX:x,baseZ:z,phase,speed:kind==='ferry'?.00075:.00048,range:kind==='ferry'?75:48});
 }
 makeBoat(970,1695,2.2,'ferry',0);makeBoat(1390,1720,1.55,'ferry',2.2);makeBoat(1080,1810,1.05,'work',4.1);makeBoat(1510,1635,.9,'work',1.3);
 const buoyMat=mat(0xd84a36,.5,.12);
 for(let k=0;k<12;k++){const buoy=new THREE.Mesh(new THREE.SphereGeometry(.7,8,6),buoyMat);buoy.position.set(1020+k*27,1.1,1650+Math.sin(k*.7)*17);buoy.scale.y=1.5;harbor.add(buoy);}
 for(const [groupKey,items] of bodyGroups){
  const [type,district]=groupKey.split(':');
  const districtColor=district==='midtown'?0x526b7d:district==='financial'?0x77766f:district==='brooklyn'?0x9a5944:district==='queens'?0x8b7662:null;
  const base=districtColor||typeColors[type]||0x777d88;
  const facade=mat(0xffffff,.9,district==='midtown'?.12:0,surfaceTexture(base,0xe8e2d8,650));
  addInstances(items.map(b=>({x:b.x,y:b.h/2,z:b.z,sx:b.w,sy:b.h,sz:b.d})),bodyGeo,facade);
 }
 addInstances(roofItems,roofGeo,roofMat);addInstances(doorItems,bodyGeo,doorMat);
 addInstances(signItems,bodyGeo,mat(0x343b43,.5));addInstances(utilityItems,bodyGeo,concrete);
 const awningColors={food:0xb52f26,club:0x673d9b,gun:0x8b5a36,job:0x287d75,bank:0x9c873d};
 const awningGeo=new THREE.BoxGeometry(1,1,1),awningMats=new Map();
 for(const [type,color] of Object.entries(awningColors)){const items=awningItems.filter(a=>a.type===type);if(items.length)addInstances(items.map(a=>({x:a.x,y:a.y,z:a.z,sx:a.sx,sy:a.sy,sz:a.sz})),awningGeo,mat(color,.72));}
 if(balconyItems.length){
  const railItems=[];for(const b of balconyItems){railItems.push({x:b.x,y:b.y,z:b.z,sx:b.sx,sy:b.sy,sz:.1},{x:b.x,y:b.y+.48,z:b.z+b.sz/2,sx:b.sx,sy:.85,sz:.1},{x:b.x,y:b.y+.48,z:b.z-b.sz/2,sx:b.sx,sy:.85,sz:.1});}
  addInstances(railItems,awningGeo,mat(0x555d63,.55,.55));
 }
 if(windowPositions.length){
  const geo=new THREE.BoxGeometry(1.22,1.45,.09);
  const inst=new THREE.InstancedMesh(geo,glassMat,windowPositions.length);
  const obj=new THREE.Object3D();windowPositions.forEach((p,i)=>{obj.position.set(...p);obj.updateMatrix();inst.setMatrixAt(i,obj.matrix)});
  inst.instanceMatrix.needsUpdate=true;inst.castShadow=false;inst.receiveShadow=true;city.add(inst);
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
 const parkTrees=[];for(let x=12*S+12;x<16*S-10;x+=24)for(let z=11*S+12;z<17*S-10;z+=28){if(Math.hypot(x-13.5*S,(z-13.5*S)*1.1)>27)parkTrees.push([x,z]);}
 const pt=new THREE.InstancedMesh(new THREE.CylinderGeometry(.2,.28,2.8,7),trunkMat,parkTrees.length);
 const pc=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2,1),leafMats[1],parkTrees.length);
 parkTrees.forEach(([x,z],i)=>{dummy.position.set(x,1.4,z);dummy.updateMatrix();pt.setMatrixAt(i,dummy.matrix);dummy.position.set(x,3.7,z);dummy.scale.set(1,1.15,1);dummy.updateMatrix();pc.setMatrixAt(i,dummy.matrix);});
 pt.instanceMatrix.needsUpdate=true;pc.instanceMatrix.needsUpdate=true;city.add(pt,pc);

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

 // REV19 city-detail pass: crosswalks, lane arrows, hydrants, street-name blades and subway viaduct.
 const crosswalkMat=mat(0xe5e2d7,.92),hydrantMat=mat(0xc52b24,.55,.12),signGreen=mat(0x174d3d,.7),signWhite=mat(0xe9eee8,.7);
 const crosswalks=[],hydrants=[],signPosts=[],signBoards=[],subwayPiers=[],subwayBeams=[],subwayWindows=[];
 for(let i=1;i<N;i++)for(let j=1;j<N;j++){
  // Zebra crossings on all four approaches to each major intersection.
  for(const side of [-1,1])for(let k=0;k<6;k++){
   crosswalks.push({x:i*S+side*(10+k*1.25),y:.09,z:j*S-8,sx:.72,sy:.025,sz:12});
   crosswalks.push({x:i*S-8,y:.09,z:j*S+side*(10+k*1.25),sx:12,sy:.025,sz:.72});
  }
  if(i%3===0&&j%3===0){
   signPosts.push([i*S-10,2.1,j*S-10],[i*S+10,2.1,j*S+10]);
   signBoards.push({x:i*S-10,y:4.1,z:j*S-10,sx:4.8,sy:.72,sz:.14},{x:i*S+10,y:4.1,z:j*S+10,sx:4.8,sy:.72,sz:.14});
  }
 }
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){
  if((i+j)%2===0){hydrants.push([i*S+11,.72,j*S+11],[i*S-11,.72,j*S-11]);}
 }
 addInstances(crosswalks,bodyGeo,crosswalkMat);
 placeInstances(new THREE.CylinderGeometry(.14,.2,1.05,8),hydrantMat,hydrants);
 placeInstances(new THREE.CylinderGeometry(.07,.09,4.2,7),lampPoleMat,signPosts);
 addInstances(signBoards,bodyGeo,signGreen);
 const signTextCanvas=document.createElement('canvas');signTextCanvas.width=256;signTextCanvas.height=64;
 const stx=signTextCanvas.getContext('2d');stx.fillStyle='#174d3d';stx.fillRect(0,0,256,64);stx.strokeStyle='#dce8df';stx.lineWidth=4;stx.strokeRect(3,3,250,58);
 stx.fillStyle='#fff';stx.font='bold 23px Arial';stx.textAlign='center';stx.fillText('CITY STREET',128,40);
 const streetSignTexture=new THREE.CanvasTexture(signTextCanvas);streetSignTexture.colorSpace=THREE.SRGBColorSpace;
 const streetSignFace=new THREE.Mesh(new THREE.PlaneGeometry(4.4,.58),new THREE.MeshBasicMaterial({map:streetSignTexture,transparent:true,side:THREE.DoubleSide}));
 for(const p of signPosts){const face=streetSignFace.clone();face.position.set(p[0],4.1,p[2]+.09);city.add(face)}
 // Elevated subway-style steel viaduct running through Brooklyn, with repeated piers and track deck.
 const subwayZ=20.5*S,subwayX0=17*S,subwayX1=26*S;
 const subwayDeck=new THREE.Mesh(new THREE.BoxGeometry(subwayX1-subwayX0,1.8,10),mat(0x3d454d,.72,.58));
 subwayDeck.position.set((subwayX0+subwayX1)/2,12,subwayZ);subwayDeck.castShadow=true;subwayDeck.receiveShadow=true;city.add(subwayDeck);
 for(let x=subwayX0;x<=subwayX1;x+=54){
  const pier=new THREE.Mesh(new THREE.BoxGeometry(1.7,12,1.7),mat(0x62696d,.88,.28));pier.position.set(x,6,subwayZ);pier.castShadow=true;city.add(pier);
  const crossBeam=new THREE.Mesh(new THREE.BoxGeometry(12.5,.65,.8),mat(0x343c43,.65,.6));crossBeam.position.set(x,11.3,subwayZ);city.add(crossBeam);
 }
 const railMat=mat(0x252b30,.45,.8);
 for(const z of [subwayZ-3.2,subwayZ+3.2]){
  const rail=new THREE.Mesh(new THREE.BoxGeometry(subwayX1-subwayX0, .28,.32),railMat);rail.position.set((subwayX0+subwayX1)/2,13,z);city.add(rail);
 }
 const dynamic=new Map();
 const wheelGeo=new THREE.CylinderGeometry(.43,.43,.28,12);wheelGeo.rotateZ(Math.PI/2);
 const tire=mat(0x101214,.95),rim=mat(0x9ba4aa,.32,.78);
 function vehicle(o){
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
 function renderFrame(state){
  const {player,cars,peds,rockets,drops,shots,sparks,job,time,yaw,daylight,altitude}=state;
  const target=player.car||player,air=altitude>3,car=player.car;
  const d=car?13+Math.abs(car.v||0)*.18:10,h=car?8:7.5;
  camera.position.set(target.x-Math.sin(yaw)*d,altitude+h,target.z-Math.cos(yaw)*d);
  camera.lookAt(target.x+Math.sin(yaw)*2,altitude*.92+1,target.z+Math.cos(yaw)*2);
  for(const boat of boats){const drift=time*boat.speed+boat.phase;boat.group.position.x=boat.baseX+Math.sin(drift)*boat.range;boat.group.position.z=boat.baseZ+Math.cos(drift*.72)*12;boat.group.position.y=.35+Math.sin(time*.035+boat.phase)*.22;boat.group.rotation.y=Math.atan2(Math.cos(drift)*boat.range*boat.speed,-Math.sin(drift*.72)*8*boat.speed);}
  const day=Math.max(.08,daylight);
  const weatherPhase=(time%210),raining=weatherPhase>132&&weatherPhase<178;
  asphalt.roughness=raining?.34:.96;asphalt.metalness=raining?.16:0;
  rain.visible=raining;puddles.visible=raining;
  if(raining){const pos=rainGeo.attributes.position;for(let i=0;i<rainCount;i++){let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);y-=38/60;if(y<.15){x=target.x+(Math.random()-.5)*150;y=25+Math.random()*15;z=target.z+(Math.random()-.5)*150}pos.setXYZ(i,x,y,z)}pos.needsUpdate=true;rain.position.set(0,0,0)}
  hemi.intensity=.55+day*1.15;sun.intensity=.18+day*2.25;
  const sky=new THREE.Color().setRGB(.018+.60*day,.028+.70*day,.065+.80*day);
  scene.background=sky;scene.fog.color.copy(sky);scene.fog.near=145;scene.fog.far=air?850:560;
  const active=new Set();
  for(const c of cars){if(Math.abs(c.x-target.x)>115||Math.abs(c.z-target.z)>115)continue;active.add(c);const g=get(c,'car');g.position.set(c.x,c.y||0,c.z);g.rotation.y=c.a;g.rotation.z=clamp((c.steer||0)*Math.abs(c.v||0)*.0018,-.12,.12);g.visible=!c.dead;
   if(g.userData.damageParts){const damaged=c.hp<72,severe=c.hp<38;g.userData.damageParts.forEach((part,i)=>part.visible=i%2===0?damaged:severe)}
   if(g.userData.wheels)for(const w of g.userData.wheels)w.rotation.x-=((c.v||0)*.018);if(g.userData.bodyParts){const bounce=Math.sin(time*18+c.x+c.z)*Math.min(1,Math.abs(c.v||0)/35)*.025;for(const part of g.userData.bodyParts){if(part.userData.baseY===undefined)part.userData.baseY=part.position.y;part.position.y=part.userData.baseY+bounce}}}
  for(const p of peds){if(Math.abs(p.x-target.x)>95||Math.abs(p.z-target.z)>95||p.state==='dead')continue;active.add(p);const g=get(p,'ped');g.position.set(p.x,0,p.z);g.rotation.y=p.a;g.visible=true;const phase=(p.walk||0)*1.8,swing=Math.sin(phase)*.42;if(g.userData.legs)g.userData.legs.forEach((limb,i)=>limb.rotation.x=Math.sin(phase+i*Math.PI)*swing);if(g.userData.arms)g.userData.arms.forEach((limb,i)=>limb.rotation.x=-Math.sin(phase+i*Math.PI)*swing*.75)}
  if(!player.car){active.add(player);const g=get(player,'ped');g.position.set(player.x,0,player.z);g.rotation.y=player.a;g.visible=true}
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
