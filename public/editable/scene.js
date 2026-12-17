import * as T from 'three'
import {OrbitControls} from './vendor/OrbitControls.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {DRACOLoader} from './vendor/DRACOLoader.js'
import {RoomEnvironment} from './vendor/RoomEnvironment.js'
const view=document.querySelector('#viewport'), scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.05,150)
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
view.append(r.domElement)
r.setPixelRatio(Math.min(devicePixelRatio,2))
r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=.88;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
const env=new T.PMREMGenerator(r),room=new RoomEnvironment()
scene.environment=env.fromScene(room,.035).texture;scene.environmentIntensity=.65;env.dispose();room.dispose()
const sun=new T.DirectionalLight(0xfff8ed,1.7)
sun.position.set(4,9,5);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:34})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.009;sun.shadow.bias=-.00015
scene.add(sun,new T.HemisphereLight(0xffffff,0xbfc9dc,.84))
const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.09,color:0x2a374c}))
floor.rotation.x=-Math.PI/2;floor.position.y=-.024;floor.receiveShadow=true;scene.add(floor)
let paper=document.createElement('canvas');paper.width=512;paper.height=256
let ctx=paper.getContext('2d');ctx.filter='blur(14px)';ctx.fillStyle='#1a263d';ctx.fillRect(50,43,412,170)
let shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(paper),transparent:true,opacity:.41,depthWrite:false}))
shade.rotation.x=-Math.PI/2;shade.position.y=-.015;scene.add(shade)
let controls=new OrbitControls(camera,r.domElement);controls.enablePan=false;controls.maxPolarAngle=Math.PI*.492;controls.minDistance=2.3;controls.zoomSpeed=.8
let target=null,dirty=true,len=6.11,ht=2.59,side='A',catalog,serial=0,current=null
controls.addEventListener('change',()=>dirty=true);controls.addEventListener('start',()=>target=null)
const loader=new GLTFLoader(),draco=new DRACOLoader().setDecoderPath('./vendor/');loader.setDRACOLoader(draco)
r.localClippingEnabled=true
// Each sash already includes its glass. A full-width overlay would cover the opening.
const cargoGeometry=new WeakMap()
const glassSurfaces=new WeakMap()
function paneFor(geo){
 if(!glassSurfaces.has(geo)){
  geo.computeBoundingBox()
  const center=geo.boundingBox.getCenter(new T.Vector3()),size=geo.boundingBox.getSize(new T.Vector3())
  const pane=new T.PlaneGeometry(size.x,size.y).translate(center.x,center.y,center.z)
  glassSurfaces.set(geo,pane)
 }
 return glassSurfaces.get(geo)
}
function hingeCargo(shell,actions,lock){
 const doors=shell.getObjectByName('Wall_Right_CargoDoors')
 if(!doors)return
 shell.updateMatrixWorld(true)
 const meshes=[]
 doors.traverse(n=>{if(n.isMesh)meshes.push(n)})
 const pivots=[1,-1].map(sign=>{
  const hinge=new T.Group()
  hinge.name='Wall_Right_Hinge'
  hinge.position.set(len/2-.02,0,sign*1.076)
  shell.add(hinge)
  return hinge
 })
 for(const mesh of meshes){
  const geo=mesh.geometry
  if(!cargoGeometry.has(geo)){
   const halves=[[],[]],pos=geo.attributes.position,idx=geo.index
   const p=new T.Vector3()
   for(let i=0;i<(idx?idx.count:pos.count);i+=3){
    const tri=[i,i+1,i+2].map(k=>idx?idx.getX(k):k)
    const z=tri.reduce((sum,k)=>sum+p.fromBufferAttribute(pos,k).applyMatrix4(mesh.matrixWorld).z,0)
    halves[z>=0?0:1].push(...tri)
   }
   cargoGeometry.set(geo,halves.map(indices=>{
    const g=geo.clone();g.setIndex(indices);return g
   }))
  }
  pivots.forEach((pivot,i)=>{
   const half=new T.Mesh(cargoGeometry.get(geo)[i],mesh.material)
   half.name='Wall_Right_CargoDoors'
   half.applyMatrix4(mesh.matrixWorld);half.position.sub(pivot.position)
   pivot.add(half)
  })
 }
 doors.removeFromParent()
 const origin=lock?.position.clone()
 actions.push({key:'cargo',apply(t){
  pivots[0].rotation.y=-1.59*t;pivots[1].rotation.y=1.59*t
  if(lock){
   const pivot=pivots[1]
   lock.position.copy(origin).sub(pivot.position).applyQuaternion(pivot.quaternion).add(pivot.position)
   lock.rotation.y=Math.PI/2+pivot.rotation.y
  }
 }})
}
let openAll=false,overrides=new Map()
export function preview(all,individual){
 const changed=openAll!==all
 openAll=all;overrides=new Map(individual);dirty=true
 if(changed&&['A','B'].includes(side))angle(side)
}
function syncOpenings(now,instant=false){
 for(const action of current?.userData.actions||[]){
  const goal=Number(overrides.get(action.key)??openAll)
  if(action.goal!==goal){action.goal=goal;action.start=now;action.from=action.value||0}
  const t=instant||reducedMotion.matches?1:Math.min(1,(now-action.start)/520)
  const next=action.from+(goal-action.from)*t*t*(3-2*t)
  if(next!==action.value){action.value=next;action.apply(next);dirty=true}
 }
}
function animatePart(obj,id,i,actions,y){
 const moves=[]
 function channel(name,property,axis,delta){
  const n=obj.getObjectByName(name)
  if(!n)return
  const start=n[property][axis]
  moves.push(t=>n[property][axis]=start+delta*t)
 }
 if(id===3)channel('door_leaf','rotation','y',-1.48)
 if(id===15||id===29){
  channel('leaf_L','rotation','y',-1.48)
  channel('leaf_R','rotation','y',1.48)
 }
 if(id===19)channel('awning_sash','rotation','x',-.72)
 if(id===4)channel('sliding_sash','position','x',-.545)
 if(id===14)channel('sliding_leaf','position','x',.98)
 if(id===5){
  const stop=new T.Plane(new T.Vector3(0,-1,0),y+1.925)
  obj.getObjectByName('curtain').traverse(n=>{
   if(!n.isMesh)return
   if(!n.userData.own)n.material=n.material.clone()
   n.userData.own=true;n.material.clippingPlanes=[stop];n.material.clipShadows=true
  })
  channel('curtain','position','y',1.86)
 }
 if(moves.length)actions.push({key:i+':'+id,apply:t=>moves.forEach(f=>f(t))})
}

const cache={}
function model(id){return cache[id]??=loader.loadAsync('./glb/'+catalog[id][0]+'.glb').then(g=>g.scene)}
function fit(){
 let x=Math.max(len*1.10+1.1,5.7,openAll?len+3.35:0),y=ht+2.2+(camera.aspect>1.65?1.2:0)+(len>10?1.7:0)
 return Math.max(x/camera.aspect,y)/(2*Math.tan(camera.fov*Math.PI/360))*1.08
}
export function angle(s,instant=false){
 side=s
 // Allow a level line of sight to the center seam of the cargo doors.
 const cargo=s==='Cargo'
 controls.maxPolarAngle=cargo?Math.PI/2:Math.PI*.492
 controls.target.set(0,ht*(cargo ? .5 : .48),0)
 let v=new T.Vector3(...({Interior:[0,.31,1],Ceiling:[0,.31,1],Iso:[.48,.31,1],A:[0,0,1],B:[0,0,-1],E:[-1,0,0],Roof:[0,1,.001],Cargo:[1,0,0]})[s]).normalize()
 let d=side==='Roof'?ht*.52+1+Math.max((len+1)/camera.aspect,5)/(2*Math.tan(camera.fov*Math.PI/360)):(side==='E'||cargo)?len/2+Math.max(ht+1.8,3.7/camera.aspect)/.55:fit()
 controls.maxDistance=Math.max(25,d*2)
 target=new T.Spherical().setFromVector3(v.multiplyScalar(d))
 if(instant){camera.position.copy(controls.target).add(v);controls.update();target=null}
 dirty=true
}
export function zoom(k){target=null;let v=camera.position.clone().sub(controls.target);camera.position.copy(controls.target).add(v.multiplyScalar(k));controls.update()}
new ResizeObserver(()=>{let {clientWidth:w,clientHeight:h}=view;if(w&&h){camera.aspect=w/h;camera.updateProjectionMatrix();r.setSize(w,h);angle(side,true)}}).observe(view)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let lastSpin=0
function loop(now=0){
 syncOpenings(now)
 if(current?.userData.rotors.length&&now-lastSpin>=40&&!reducedMotion.matches&&!document.hidden&&document.body.classList.contains('studio')&&view.style.visibility!=='hidden'&&camera.position.y>ht){
  for(const {part,rotor,speed} of current.userData.rotors){
   if(part.visible){rotor.rotation.y=(now*speed)%(2*Math.PI);dirty=true}
  }
  lastSpin=now
 }
 if(target){
 let v=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),d=target.theta-v.theta;d=Math.atan2(Math.sin(d),Math.cos(d))
 v.theta+=d*.155;v.phi+=(target.phi-v.phi)*.155;v.radius+=(target.radius-v.radius)*.155
 if(Math.abs(d)+Math.abs(v.radius-target.radius)+Math.abs(v.phi-target.phi)<.002){v.copy(target);target=null}
 camera.position.setFromSpherical(v).add(controls.target);controls.update();dirty=true
 }
 if(dirty){r.render(scene,camera);project();dirty=false}
 requestAnimationFrame(loop)
}
import {elevation} from './placement.js'
let observer;angle('A',true);loop()
// Width, height and sill in metres, relative to the model's lower bound.
// The sliding door travels along a wider track than the actual opening.
const apertures={19:[.94,1,.05],3:[.89,2.04,.018],29:[1.55,2.04,.018],5:[2.29,1.89,.012],
 15:[2.19,2.14,.04],4:[1.15,.85,.056],20:[.88,1.04,.06],
 6:[.335,.34,.028],24:[.35,.35,.035]}
function aperture(item,obj,mid,y,sign){
 if(item.id===14){
  const leaf=obj.getObjectByName('SlidingDoor_Leaf')
  const bounds=new T.Box3().setFromObject(leaf)
  const offset=bounds.getCenter(new T.Vector3()).x-mid.x
  return [item.x+sign*offset,y+1.07,1.22,2.00]
 }
 const shape=apertures[item.id]
 if(shape)return [item.x,y+shape[2]+shape[1]/2,shape[0],shape[1]]
}
function punch(mat,holes,wall){
 if(!holes.length)return
 // Positions are uniforms so moving a part does not compile a new shader per step.
 mat.customProgramCacheKey=()=>'openings-'+wall+holes.length
 mat.onBeforeCompile=shader=>{
 shader.uniforms.openings={value:holes.map(([x,y,w,h])=>new T.Vector4(x,y,w/2,h/2))}
 shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;')
 shader.fragmentShader='varying vec3 wp; uniform vec4 openings['+holes.length+'];\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 for(int j=0;j<${holes.length};j++){
  vec4 hole=openings[j];
  if(all(lessThan(abs(wp.${wall==='Roof'?'xz':wall==='E'?'zy':'xy'}-hole.xy),hole.zw))) discard;
 }`)
 }
}
const panelNormals={
 Wall_Front:[0,0,1],Wall_Back:[0,0,-1],Wall_Left:[-1,0,0],
 Wall_Right:[1,0,0],Roof_Panel:[0,1,0]
}
function bindPanelPaint(mesh,key,state){
 const normal=new T.Vector3(...panelNormals[key])
 const center=new T.Box3().setFromObject(mesh).getCenter(new T.Vector3())
 const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,center)
 const outer=new T.Color(state.paint),inner=new T.Color(state.insidePaint)
 const eye=new T.Vector3()
 mesh.onBeforeRender=(_renderer,_scene,cam)=>{
  cam.getWorldPosition(eye)
  mesh.material.color.copy(plane.distanceToPoint(eye)<0?inner:outer)
 }
}
export async function draw(state,cat,focus,reset=false){
 catalog=cat;let ticket=++serial
 const grille=state.items.some(o=>o.grille)?await model(26):null
 const [base,...parts]=await Promise.all([state.base,...state.items.map(o=>o.id)].map(model))
 if(ticket!==serial)return
 let group=new T.Group(),shell=base.clone(),holes={A:[],B:[],E:[],Roof:[]};group.add(shell);group.userData.rotors=[];group.userData.actions=[]
 len=cat[state.base][1];ht=cat[state.base][3];shade.scale.set(len*1.26,3.75,1)
 parts.forEach((g,i)=>{
 let item=state.items[i],obj=g.clone(),sign=item.wall==='B'?-1:1,id=item.id
 if(id===19)obj.getObjectByName('awning_sash').rotation.x=0
 let box=new T.Box3().setFromObject(obj),mid=box.getCenter(new T.Vector3())
 let y=elevation(item)
 obj.userData.sill=y
 const opening=aperture(item,obj,mid,y,sign);if(opening)holes[item.wall].push(opening)
 obj.userData.wallSign=sign;obj.userData.wall=item.wall
 obj.rotation.y=sign===1?0:Math.PI
 obj.position.set(item.x-sign*mid.x,y-box.min.y,sign*([2,16,21,25,27,28].includes(id)?1.205-box.min.z:id===4?1.244:1.199))
 if(item.wall==='Interior'){
  obj.position.set(item.x-mid.x,y-box.min.y,-1.155-box.min.z)
 }
 if(item.wall==='Ceiling')obj.userData.z=item.z??0
 if(item.wall==='Ceiling')obj.position.set(item.x-mid.x,ht-.065-box.max.y,(item.z??0)-mid.z)
 if(item.wall==='Cargo'){
  obj.rotation.y=Math.PI/2
  obj.position.set(len/2-.014-box.min.z,y-box.min.y,mid.x)
 }
 if(item.grille){
  const bars=grille.clone(),b=new T.Box3().setFromObject(bars),center=b.getCenter(new T.Vector3())
  bars.position.set(mid.x-center.x,mid.y-center.y,box.max.z-b.min.z-.01)
  obj.add(bars)
 }
 if(item.wall==='Roof'){
  obj.position.set(item.x-mid.x,ht-.023-box.min.y,item.z-mid.z)
  if(id===7)obj.position.set(item.x,ht-.023,item.z)
  const rotor=id===7?obj.getObjectByName('turbine_head'):id===23?obj.getObjectByName('rotor'):null
  if(rotor)group.userData.rotors.push({part:obj,rotor,speed:id===7?.0012:.003})
  obj.userData.bounds=new T.Box3().setFromCenterAndSize(
   new T.Vector3(item.x,ht+cat[id][3]/2,item.z),new T.Vector3(cat[id][1],cat[id][3],cat[id][2]))
  obj.userData.z=item.z
  if(id===17)holes.Roof.push([item.x,item.z,1.12,.87])
 }
 if(item.wall==='E'){
  const depth=obj.position.z-1.178
  obj.rotation.y=-Math.PI/2
  obj.position.set(-len/2+.067-depth,obj.position.y,item.x-mid.x)
 }
 obj.traverse(n=>{if(n.isMesh){n.userData.part=i;n.castShadow=true;n.receiveShadow=true
 if(n.material.name.includes('Glass')||i===focus){n.material=n.material.clone();n.userData.own=true
 if([4,19].includes(id)&&n.material.name.includes('Glass')){
  n.geometry=paneFor(n.geometry)
  n.material.dispose()
  n.material=new T.MeshStandardMaterial({color:0x668399,metalness:.32,roughness:.28,side:T.DoubleSide,transparent:true,opacity:.79,name:'Glass'})
 }else if(n.material.name.includes('Glass')){n.material.color.set('#668399');n.material.transparent=false;n.material.opacity=1;n.material.transmission=0;n.material.metalness=.36;n.material.roughness=.22}
 if(i===focus)n.material.emissive.setHex(0x092448)}}})
 obj.userData.closedBox=new T.Box3().setFromObject(obj)
 animatePart(obj,id,i,group.userData.actions,y)
 group.add(obj)
 })
 hingeCargo(shell,group.userData.actions,group.children.slice(1).find(o=>o.userData.wall==='Cargo'))
 shell.traverse(n=>{if(!n.isMesh)return;n.castShadow=true;n.receiveShadow=true;n.material=n.material.clone();n.userData.own=true
 if(n.material.name.includes('ExteriorPaint')){n.material.color.set(state.paint);n.material.metalness=.18;n.material.roughness=.63}
 let key=n.parent.name+' '+n.name; n.material.side=T.DoubleSide
 if(n.material.name.includes('MarineFloor')&&state.floor!=='Plywood'){
 n.material.color.set({Vinyl:'#c6b295',Epoxy:'#858e96',Aluminum:'#c3c8cd'}[state.floor])
 n.material.metalness=state.floor==='Aluminum'?.55:0;n.material.roughness=.58
 }
 let wall=key.includes('Wall_Front')?'A':key.includes('Wall_Back')?'B':key.includes('Wall_Left')?'E':key.includes('Roof_Panel')?'Roof':null
 if(wall){punch(n.material,holes[wall],wall);if(holes[wall].length){n.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});punch(n.customDepthMaterial,holes[wall],wall)}}
 if(n.material.name.includes('ExteriorPaint')&&/Wall_|Roof_Panel/.test(key)){
 // Corrugated faces point in different directions. Choose the visible side
 // of the panel as a whole, including when rendering the quote cameras.
 const panelKey=key.match(/Wall_Front|Wall_Back|Wall_Left|Wall_Right|Roof_Panel/)?.[0]
 if(panelKey)bindPanelPaint(n,panelKey,state)
 }
 })
 if(current){scene.remove(current);current.traverse(n=>{if(n.userData.own)n.material.dispose();n.customDepthMaterial?.dispose()})}
 scene.add(group);const oldActions=current?.userData.actions
 current=group
 for(const a of group.userData.actions){
  const old=oldActions?.find(b=>b.key===a.key)
  if(old){Object.assign(a,{value:old.value,goal:old.goal,start:old.start,from:old.from});a.apply(a.value)}
 }
 syncOpenings(performance.now(),!oldActions)
 dirty=true;if(reset)angle(side,true)
}
function facingPart(obj){
 if(obj.userData.wall==='Cargo')return camera.position.x>len/2
 if(['Interior','Ceiling'].includes(obj.userData.wall))return !!current.userData.inside&&camera.position.z>0
 return obj.userData.wall==='Roof'?camera.position.y>ht:obj.userData.wall==='E'?camera.position.x < -len/2:camera.position.z*obj.userData.wallSign>1.22
}
export function picking(select,slide,onTurn,deselect,saveMovement){
 controls.addEventListener('end',()=>{
  const {x,y,z}=camera.position.clone().sub(controls.target)
  const next=y>2*Math.hypot(x,z)?'Roof':Math.abs(x)>2*Math.abs(z)?(x<0?'E':'Cargo'):Math.abs(z)>2*Math.abs(x)?(z>0?'A':'B'):'Iso'
  if(next!==side){side=next;onTurn(side)}
 })
 const can=r.domElement,ray=new T.Raycaster(),point=new T.Vector3()
 let drag=null,emptyPress=null
 function aim(e){
  const box=can.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera)
 }
 function pick(){
  if(!current)return
  // Raycasting the shell would hit even the pixels discarded by the cutout shader.
  const parts=current.children.slice(1).filter(o=>o.visible&&facingPart(o))
  const hit=ray.intersectObjects(parts,true)[0]
  if(hit)return hit.object.userData.part
 }
 function finish(e){
  if(emptyPress?.id===e.pointerId){
   const press=emptyPress;emptyPress=null
   if(e.type==='pointerup'&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<5)deselect()
  }
  if(!drag||e.pointerId!==drag.id)return
  const old=drag;drag=null
  controls.enabled=true;can.style.cursor='grab'
  if(can.hasPointerCapture(old.id))can.releasePointerCapture(old.id)
  if(e.type==='pointercancel')slide(old.x,old.origin)
  else saveMovement()
 }
 can.addEventListener('pointerdown',e=>{
  emptyPress=null
  if(!e.isPrimary||e.button!==0||drag)return
  aim(e)
  const i=pick()
  if(i==null){emptyPress={id:e.pointerId,x:e.clientX,y:e.clientY};return}
  const face=current.children[i+1].userData,axis=face.wall==='E'?'z':'x'
  const plane=face.wall==='Cargo'?new T.Plane(new T.Vector3(1,0,0),-len/2):face.wall==='Interior'?new T.Plane(new T.Vector3(0,0,1),1.15):face.wall==='Ceiling'?new T.Plane(new T.Vector3(0,1,0),.065-ht):face.wall==='Roof'?new T.Plane(new T.Vector3(0,1,0),-ht):axis==='z'?new T.Plane(new T.Vector3(1,0,0),len/2-.05):new T.Plane(new T.Vector3(0,0,1),-1.20*face.wallSign)
  if(!ray.ray.intersectPlane(plane,point))return
  const x=select(i,true)
  if(!Number.isFinite(x))return
  e.stopImmediatePropagation();e.preventDefault()
  target=null;controls.enabled=false
  const second=face.wall==='Roof'||face.wall==='Ceiling'?'z':'y'
  const origin=second==='z'?(face.z??0):face.sill
  drag={id:e.pointerId,plane,x,axis,second,origin,delta:origin-point[second],sy:e.clientY,offset:x-point[axis],start:e.clientX}
  can.setPointerCapture(e.pointerId);can.style.cursor='grabbing'
 },true)
 can.addEventListener('pointermove',e=>{
  if(emptyPress?.id===e.pointerId&&Math.hypot(e.clientX-emptyPress.x,e.clientY-emptyPress.y)>=5)emptyPress=null
  if(!drag){if(!e.buttons){aim(e);can.style.cursor=pick()==null?'grab':'pointer'}return}
  if(e.pointerId!==drag.id)return
  aim(e)
  if(Math.abs(e.clientX-drag.start)>3||Math.abs(e.clientY-drag.sy)>3)drag.moved=true
  if(drag.moved&&ray.ray.intersectPlane(drag.plane,point))slide(point[drag.axis]+drag.offset,point[drag.second]+drag.delta)
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])can.addEventListener(type,finish,true)
}

// Render product photos from the accepted design, independent of the orbit position.
export function photos(){
 // Preview poses never change the saved configuration or its quote photos.
 for(const a of current.userData.actions)a.apply(0)
 const out={}
 const cam=new T.PerspectiveCamera(32,1.54,.05,150)
 const prev=r.getSize(new T.Vector2()),ratio=r.getPixelRatio()
 r.setPixelRatio(1);r.setSize(1440,935,false)
 for(const [key,dir] of Object.entries({Overview:[.52,.32,1],'Side A':[0,0,1],'Side B':[0,0,-1],...(current.children.some(o=>o.userData.wall==='E')?{'Closed end':[-1,0,0]}:{}),...(current.children.some(o=>o.userData.wall==='Roof')?{Roof:[0,1,.001]}:{}),'Cargo doors':[1,.07,0]})){
  let distance=key==='Roof'?ht*.51+1+Math.max((len+1.3)/1.54,3.8)*1.85:key==='Cargo doors'||key==='Closed end'?len/2+ht*2.45:Math.max((len+1.4)/1.54,ht+2.0)*2.04
  let center=new T.Vector3(0,ht*.49,0)
  // Keep the sun on the camera's side and turn the room light with it,
  // so every photographed side is lit like the front and shows its real paint.
  const turn=key==='Overview'||key==='Roof'?0:Math.atan2(dir[0],dir[2])
  sun.position.set(4*Math.cos(turn)+5*Math.sin(turn),9,5*Math.cos(turn)-4*Math.sin(turn))
  scene.environmentRotation.y=turn
  cam.position.set(...dir).normalize().multiplyScalar(distance).add(center);cam.lookAt(center);r.render(scene,cam)
  out[key]=r.domElement.toDataURL('image/webp',.91)
 }
 if(current.children.some(o=>['Interior','Ceiling'].includes(o.userData.wall))){
  cut(true);const dist=Math.max((len+1.4)/1.54,ht+2.3)*2.04;cam.position.set(0,ht*.49+dist*.31,dist);cam.lookAt(0,ht*.49,0);r.render(scene,cam)
  out.Interior=r.domElement.toDataURL('image/webp',.91);cut(false)
 }
 sun.position.set(4,9,5);scene.environmentRotation.y=0
 for(const a of current.userData.actions)a.apply(a.value);r.setPixelRatio(ratio);r.setSize(prev.x,prev.y,false);dirty=true;return out
}

export function onFrame(fn){observer=fn}
export function cut(active){
 if(!current)return
 current.userData.inside=active
 current.children[0].traverse(n=>{if(/^(Wall_Front|Roof_Panel)/.test(n.name))n.visible=!active})
 current.children.slice(1).forEach(n=>n.visible=!active||!['A','Roof'].includes(n.userData.wall))
 dirty=true
}
function project(){
 if(!current||!observer)return
 let w=view.clientWidth,h=view.clientHeight
 observer(current.children.slice(1).map(obj=>{
  if(!obj.visible||!facingPart(obj))return null
  const b=obj.userData.wall==='Roof'?obj.userData.bounds:obj.userData.wall==='Cargo'?new T.Box3().setFromObject(obj):obj.userData.closedBox,points=[]
  for(let x of [b.min.x,b.max.x])for(let y of [b.min.y,b.max.y])for(let z of [b.min.z,b.max.z])points.push(new T.Vector3(x,y,z).project(camera))
  let xs=points.map(p=>(1+p.x)*w/2),ys=points.map(p=>(1-p.y)*h/2)
  let x=Math.min(...xs),y=Math.min(...ys)
  return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}
 }), ([x,y,z])=>{
  const p=new T.Vector3(x,y,z).project(camera)
  if(!Number.isFinite(p.x+p.y)||p.z< -1||p.z>1)return null
  return [(1+p.x)*w/2,(1-p.y)*h/2]
 },camera.position)
}
export function refreshDimensions(){project()}
// Inventory demo mode: orbit the camera by an angle (radians) without user input.
export function orbit(dTheta,dPhi){
 target=null
 const v=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
 v.theta+=dTheta;v.phi=Math.max(.08,Math.min(controls.maxPolarAngle,v.phi+dPhi))
 camera.position.setFromSpherical(v).add(controls.target);controls.update();dirty=true
}
