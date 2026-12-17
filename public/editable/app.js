import {bottom,elevation} from './placement.js'
import {dimensions,partFace} from './dimensions.js'
let angle,zoom,draw,picking
const cat=await fetch('./catalog.json').then(r=>r.json()),$=s=>document.querySelector(s)
const icons={undo:'M9 5L3 11l6 6M4 11h10a6 6 0 0 1 6 6v2',redo:'M15 5l6 6-6 6M20 11H10a6 6 0 0 0-6 6v2',save:'M5 3h12l4 4v14H3V3h2M8 3v6h8V3M7 21v-8h10v8',cube:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',plan:'M3 3h18v18H3zM3 13h6M14 13h7M14 3v5M9 13v8',plus:'M5 12h14M12 5v14',minus:'M5 12h14',right:'M9 5l7 7-7 7',arrow:'M4 12h16M14 6l6 6-6 6',back:'M20 12H4M10 6l-6 6 6 6',reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',fit:'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',check:'M4 12l5 5L20 6',close:'M5 5l14 14M19 5L5 19',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7',copy:'M9 9h12v12H9zM5 15H3V3h12v2',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',download:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5'}
const ic=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
const btn=(act,t,cls='',off=false,title='')=>'<button data-act="'+act+'" class="'+cls+'" '+(off?'disabled':'')+(title?' title="'+title+'" aria-label="'+title+'"':'')+'>'+t+'</button>'
const icon=(id,t,off=false,key=id)=>btn(id,ic(key),'icon',off,t)
const names={8:'Cargo door lockbox',12:'100 A breaker panel',13:'4 ft LED ceiling strip',19:'Awning window',22:'Mini-split indoor unit',26:'Window security grille',30:'Duplex GFCI outlet',31:'Wall light switch',7:'12-inch roof turbine vent',17:'Roof skylight panel',23:'Rooftop HVAC unit',3:'Personnel door',4:'Sliding window',5:'Roll-up door',6:'Louver vent',14:'Sliding steel door',15:'Double cargo doors',16:'Wall HVAC unit',20:'Fixed window',21:'Mini-split outdoor unit',24:'Exhaust fan',25:'Exterior LED light',27:'Motion alarm',28:'Power inlet',29:'Double personnel door',2:'Commercial AC'}
const sizes={1:'20 ft',9:'10 ft',10:'40 ft',11:'40 ft High Cube'}
const colors={'#e4e6e5':'Polar white','#b3bcc3':'Silver gray','#4b555e':'Charcoal','#203d61':'Navy blue','#556e59':'Forest green','#9b4231':'Oxide red','#d9c8a8':'Sand','#ff810f':'Orange'}
const defaults={paint:'#e4e6e5',insidePaint:'#e4e6e5',floor:'Plywood'}
const interiorColors={'#e4e6e5':'White','#b3bcc3':'Gray','#d9c8a8':'Sand','#203d61':'Navy'}
const floors={Plywood:'#b99e79',Vinyl:'#c6b295',Epoxy:'#858e96',Aluminum:'#c3c8cd'}
const validFinish=d=>Object.hasOwn(interiorColors,d.insidePaint)&&Object.hasOwn(floors,d.floor)&&Object.hasOwn(colors,d.paint)
const countMods=d=>d.items.reduce((n,o)=>n+(o.grille?2:1),0)+Object.keys(defaults).filter(k=>d[k]!==defaults[k]).length
const finishes=()=>line('Exterior paint',colors[data.paint])+line('Interior paint',interiorColors[data.insidePaint])+line('Flooring',data.floor)
function swatches(title,field,map){
 const active=data[field==='exterior'?'paint':field]
 return '<div class="finishTitle"><b>'+title+'</b><span>'+(field==='floor'?active:map[active])+'</span></div><div class="finishGrid">'+Object.entries(map).map(([key,value])=>{
 const color=field==='floor'?value:key,label=field==='floor'?key:value
 return '<button type="button" data-act="'+field+':'+key+'" aria-pressed="'+(active===key)+'"><i style="background:'+color+'"></i>'+label+'</button>'
 }).join('')+'</div>'
}
const groups={Roof:[7,17,23],'Doors':[3,29,5,14,15],'Windows':[20,4,19],'Climate':[24,6,21,22,16,2],Electrical:[25,28,12,13,30,31],Security:[27,8,26]}
const presets={'Studio example':[[3,-1.8288],[20,0],[24,1.8288]],'Mobile Office':[[3,-1.8288],[4,0],[4,1.8288],[21,0,'B']],'Workshop':[[5,.6],[24,-1.8],[25,1,'B']],'Secure Storage':[[3,0],[27,1.8],[6,-1.8]],'Start from scratch':[]}
// Ten-foot layouts use the same placement grid and clearances as manual edits.
const compactPresets={'Mobile Office':[[3,-.6096],[20,.6096],[20,-.6096,'B'],[21,.6096,'B']],'Workshop':[[5,0],[24,-.6096,'B'],[25,.6096,'B']],'Secure Storage':[[3,0],[27,.9144],[6,-.9144]],'Start from scratch':[]}
const compactDescriptions={'Mobile Office':'Door, two fixed windows and a mini-split','Workshop':'Roll-up door with rear exhaust fan and light','Secure Storage':'Personnel door, alarm and louver vent'}
const baseState=(k,base=1)=>({base,...defaults,qty:1,items:(base===9?compactPresets:presets)[k].map(([id,x,wall='A'])=>({id,x,wall}))})
let data=baseState('Start from scratch'),mode='product',side='A',plan=false,edit=-1,draft,filter='Doors',past=[],future=[],timer,request=null
const key='ca-studio-v1',snap=()=>structuredClone(data),length=()=>cat[data.base][1],ft=x=>(x/.3048).toFixed(1)+' ft',span=(w,L=length())=>w==='E'||w==='Cargo'?2.44:L,fromEnd=(x,w)=>ft(x+span(w)/2),originLabel=w=>w==='Cargo'?'door edge':w==='E'?'back edge':'closed end',width=id=>cat[id][1]
let selected='Overview',gallery={},custom=false,savedDesign=null,origin='product',engine
const options=[['Mobile Office','office','Door, two sliding windows and an AC unit'],['Workshop','workshop','Roll-up door, exhaust fan and lighting'],['Secure Storage','storage','Personnel door, alarm and louver vent']]
function preset(k,base=data.base){
 let d=baseState(k,base);if(k==='Mobile Office')d.floor='Vinyl';if(k==='Workshop')d.floor='Epoxy';d.qty=data.qty;d.condition=data.condition||'One-trip'
 d.items.forEach(o=>o.x=Math.round(o.x/.3048)*.3048)
 return d
}
const available=d=>d.items.every((o,i)=>fits(o,i,d.items,cat[d.base][1],cat[d.base][3]))
// Preset card details: what the layout adds and which container lengths it fits.
function presetContents(d){
 const count={};d.items.forEach(o=>count[names[o.id]]=(count[names[o.id]]||0)+1)
 const list=Object.entries(count).map(([n,k])=>n+(k>1?' × '+k:''))
 if(d.floor&&d.floor!==defaults.floor)list.push(d.floor+' floor')
 return list
}
function presetFits(k){
 const lengths=[9,1,10,11].filter(b=>available(preset(k,b))).map(b=>sizes[b].replace(' High Cube',''))
 return lengths.length?'Fits '+[...new Set(lengths)].join(' · '):'No compatible length'
}
const presetDetails=(list,fit)=>'<ul class="presetList">'+list.map(t=>'<li>'+t+'</li>').join('')+'</ul><span class="presetFits">'+ic('ruler')+fit+'</span>'
const productTitle=()=>sizes[data.base]+' Shipping Container'
Object.assign(icons,{
 history:'M3 11a9 9 0 1 1 2.5 7.2 M3 4v7h6 M12 7v5l3 2',
 pin:'M12 22C0 9 5 3 12 3s12 6 0 19Z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 door:'M3 21h18M6 21V3h12v18M14 13h1',window:'M3 4h18v16H3zM12 4v16M3 10h18',
 air:'M3 8h12a3 3 0 1 0-3-3M3 12h16a2 2 0 1 0-2-2M3 16h10a3 3 0 1 1-3 3',
 bolt:'M13 2L4 14h7l-1 8 10-13h-8z',shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM9 12l2 2 4-5',
 paint:'M3 4h14v6H3zM17 7h4v6h-9v3M10 16h4v6h-4z',
 ruler:'M2 8l6-6 14 14-6 6zM6 12l3-3M10 16l2-2M14 20l3-3',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 truck:'M2 6h12v11H8m-5 0H2V6m12 4h5l3 4v3h-2m-5 0h-1M8 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m12 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 left:'M15 5l-7 7 7 7',info:'M12 11v6m0-10v.5M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0'
})
let opened=false,poses=new Map()
const movable=id=>[3,4,5,14,15,19,29].includes(id)
const poseKey=()=> edit+':'+draft.id
function openingButton(){
 if(!draft||!movable(draft.id))return ''
 const isOpen=poses.get(poseKey())??opened
 return btn('oneOpen',ic('door')+(isOpen?'Close ':'Open ')+(groups.Windows.includes(draft.id)?'window':'door'),'wide outline previewButton')
}
function poseControls(){
 engine.preview(opened,poses)
 const b=$('[data-act="openAll"]')
 if(b){
  const all=opened&&![...poses.values()].includes(false)
  b.innerHTML=ic('door')+(all?'Close all':'Open all')
  b.title=all?'Close all doors and windows':'Open all doors and operable windows';b.classList.toggle('active',all)
  b.setAttribute('aria-pressed',String(all))
 }
 const one=$('[data-act="oneOpen"]')
 if(one)one.outerHTML=openingButton()
}
let buildName='Custom build',measure=false,reviewPhoto='Overview',conflict='',inside=false
const groupInfo={
 Doors:['door','Doors & openings','Personnel, sliding and roll-up doors'],
 Windows:['window','Windows','Fixed, sliding and awning windows'],
 Climate:['air','Climate & air','Mini-splits, air conditioning and vents'],
 Roof:['plan','Roof','Turbine vents, skylights and rooftop HVAC'],
 Electrical:['bolt','Electrical & lighting','Lighting, outlets, switches and panels'],
 Paint:['paint','Paint & finishes','Exterior and interior paint, flooring'],
 Security:['shield','Security','Alarm, cargo lockbox and window grille']
}
const partName=o=>names[o.id]+(o.grille?' + security grille':'')
const mount=id=>[12,22,30,31].includes(id)?'Interior':id===13?'Ceiling':id===8?'Cargo':groups.Roof.includes(id)?'Roof':null
const internal=w=>w==='Interior'||w==='Ceiling'
const surface=w=>w==='Interior'?'B':w==='Ceiling'?'Roof':w
const footprint=o=>o.grille?width(26):width(o.id)
const wallName=w=>w==='Cargo'?'Cargo doors':w==='Interior'?'Back wall · interior':w==='Ceiling'?'Ceiling':w==='Roof'?'Roof':w==='A'?'Front wall':w==='E'?'Closed end':'Back wall'
const partIcon=id=>groupInfo[Object.keys(groups).find(k=>groups[k].includes(id))]?.[0]||'cube'
const steps=n=>'<div class="steps">'+['Container','Design','Review','Quote'].map((t,i)=>'<span class="'+(i<n?'passed':i===n?'now':'')+'"><i>'+(i<n?ic('check'):i+1)+'</i>'+t+'</span>').join('<em></em>')+'</div>'
const seg=(a,items,value)=>'<div class="seg">'+items.map(([id,t,off])=>btn(a+':'+id,t,id===value?'on':'',off)).join('')+'</div>'
const badge=(ico,t)=>'<span class="badge">'+ic(ico)+t+'</span>'
const sizeLabel=()=>sizes[data.base].split(' High')[0]
const heightLabel=()=>data.base===11?'9′6″':'8′6″'
const features=()=>'<div class="features">'+[['ruler','Dimensions',sizeLabel()+' × 8 ft × '+heightLabel()],['cube','3D preview','Rotate and inspect each wall'],['truck','Delivery','Quoted for your location'],['shield','No payment required','Request a personalized quote']].map(([i,t,d])=>'<div>'+ic(i)+'<span><b>'+t+'</b><small>'+d+'</small></span></div>').join('')+'</div>'
function galleryView(name,base=data.base){
 const suffix=base===1?'':'-'+base
 return './gallery/'+name+suffix+'.webp'
}
function purchaseActions(){
 const saved=savedDesign ? btn('resume',ic('history')+'<span>Resume saved design<small>'+sizes[savedDesign.base]+' · '+countMods(savedDesign)+' modification'+(countMods(savedDesign)===1?'':'s')+'</small></span>'+ic('right'),'savedBuild') : ''
 const layouts=options.map(([name,image])=>{
  const ok=available(preset(name))
  const label=name.replace('Mobile ','').replace('Secure ','')
  return btn('quick:'+name,'<img alt="" src="'+galleryView(image)+'"><span>'+label+'</span>','layoutChoice',!ok,ok?'Start with '+name:name+' does not fit this container')
 }).join('')
 return '<section class="buildActions" aria-label="Design and quote">'+steps(0)+
  btn('custom',ic('cube')+'Customize in 3D','primary wide')+
  btn('quote','Get a standard quote','standardQuote wide')+saved+
  '<div class="layoutChoices"><h3>Start with a preset</h3><div>'+layouts+'</div>'+
  '</div></section>'
}
function product(){
 request=null;
 mode='product';document.body.className='shopping';$('#checkout').innerHTML=''
 if(!custom)gallery={Overview:'./gallery/'+data.base+'.webp','Side view':galleryView('side'),'Cargo doors':galleryView('cargo')}
 if(!gallery[selected])selected='Overview'
 const action=custom?'editdesign':'custom'
 let nav='<nav><img src="./logo.svg" alt="Container Alliance"><b>Containers</b>'+btn(action,'Modifications','plain')+btn('how','How quoting works','plain')+'<div class="space"></div>'+badge('pin','93101 · Santa Barbara, CA')+btn('quote','Review quote','outline')+'</nav>'
 let photos='<div class="photos"><div class="hero"><button data-act="expand" aria-label="Expand product image"><img src="'+gallery[selected]+'" alt="'+productTitle()+' · '+selected+'"></button><i>'+sizeLabel()+' · '+(data.condition||'One-trip')+' · '+heightLabel()+'</i>'+btn(action,ic('reset')+(custom?'Edit in 3D':'Rotate & customize in 3D'),'float')+'<small>'+sizeLabel()+' L × 8 ft W × '+heightLabel()+' H</small></div><div class="thumbs">'+Object.entries(gallery).map(([title,url])=>btn('photo:'+title,'<img src="'+url+'" alt="'+title+'">',title===selected?'selected':'',false,title)).join('')+btn(action,ic('cube')+(custom?'Edit in 3D':'Customize in 3D'),'thumbAction')+'</div></div>'
 let info='<div class="purchase"><small>Sold by &nbsp;<b>Container Alliance National</b></small><h1>'+productTitle()+'</h1><div class="price"><b>Price by quote</b><p>Based on your ZIP code and modifications. No payment required.</p></div>'
 info+=row('Length')+seg('sizepick',[[9,'10 ft'],[1,'20 ft'],[10,'40 ft']].map(([i,t])=>[i,t,!available({...data,base:i})]),data.base===11?10:data.base)
 info+=row('Condition')+seg('condition',[['One-trip','One-trip (new)'],['Cargo-worthy','Cargo-worthy'],['Wind & watertight','Wind & watertight']],data.condition||'One-trip')
 info+=row('Height')+seg('sizepick',[[data.base===11?10:data.base,'Standard 8′6″',!available({...data,base:data.base===11?10:data.base})],[11,'High cube 9′6″',![10,11].includes(data.base)]],data.base)
 if(![10,11].includes(data.base))info+='<p class="micro">High cube is available in 40 ft.</p>'
 info+='<div class="row section"><h3>Quantity</h3>'+qty()+'</div><div class="separator"></div>'
 if(custom)info+='<div class="row"><h2>Your build</h2>'+btn('editdesign',ic('edit')+'Edit in 3D','text')+'</div>'+finishes()+data.items.map(o=>line(partName(o),wallName(o.wall)+' · '+fromEnd(o.x,o.wall)+crossLabel(o))).join('')+'<br>'+btn('quote','Review build'+ic('arrow'),'primary wide')+btn('standard','Return to standard container','text return')
 else info+=purchaseActions()
 $('#shop').innerHTML=nav+'<div class="inner"><div class="breadcrumb">Shipping containers '+ic('right')+'<b>'+sizes[data.base]+(custom?' · Your build':data.base===11?'':' Standard')+'</b></div><div class="product">'+photos+info+'</div></div>'+features()+'</div>'
 for(const button of document.querySelectorAll('.purchase .seg button')){
  button.setAttribute('aria-pressed',String(button.classList.contains('on')))
 }
}

async function enter(next){
 document.body.className='studio';$('#checkout').innerHTML='';$('#shop').innerHTML='';window.scrollTo(0,0)
 if(!engine){
  $('#loading').hidden=false
  try{engine=await import('./scene.js');({angle,zoom,draw,picking}=engine);picking(startEdit,dragPart,w=>{
   side=w
   document.querySelectorAll('#top [data-act^="cam:"]').forEach(b=>b.classList.toggle('on',b.dataset.act==='cam:'+w))
   if(mode==='catalog'||mode==='design')panel()
  },deselect,saveMovement);engine.onFrame(overlay)}
  catch(e){console.error(e);product();toast('3D unavailable. Enable WebGL and try again.');return}
 }
 opened=false;poses.clear();engine.preview(false,poses);plan=false;inside=false;measure=false;side='Iso';angle(side,true);go(next,true)
}
async function returnProduct(){
 if(!engine||mode==='start'){product();window.scrollTo(0,0);return}
 custom=countMods(data)>0
 if(custom){
  await draw(data,cat,-1,true);engine.cut(false);gallery=engine.photos();sync()
 }
 selected='Overview';product();window.scrollTo(0,0)
}
const toast=t=>{clearTimeout(timer);$('#notice').textContent=t;$('#notice').className='show';timer=setTimeout(()=>$('#notice').className='',2700)}
const depth=id=>cat[id][2]
const roofRows=[0,-1,1,-2,2].map(i=>i*.3048)
const adjustable=o=>!groups.Doors.includes(o.id)&&o.wall!=='Cargo'&&surface(o.wall)!=='Roof'
const extent=o=>cat[o.grille?26:o.id][3]
const lower=o=>elevation(o)+(cat[o.id][3]-extent(o))/2
function separateRows(a,b){
 if(surface(a.wall)==='Roof')return Math.abs((a.z??0)-(b.z??0))>=(depth(a.id)+depth(b.id))/2+.12
 return lower(a)>=lower(b)+extent(b)+.12||lower(b)>=lower(a)+extent(a)+.12
}
// Snap vertically in one-inch increments relative to the original mounting height.
function raised(o,steps){
 const y=+(bottom(o.id)+steps*.0254).toFixed(6)
 return {...o,y:steps?y:undefined}
}
const level=o=>Math.round((elevation(o)-bottom(o.id))/.0254)
function wallSpot(o,x,y){
 const target=Math.round((y-bottom(o.id))/.0254)
 const min=Math.ceil((.135-lower(raised(o,0)))/.0254)
 const max=Math.floor((cat[data.base][3]-.135-extent(o)-lower(raised(o,0)))/.0254)
 let best,score=Infinity
 const steps=Array.from({length:max-min+1},(_,i)=>min+i)
 steps.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))
 for(const step of steps){
  const dy=(step-target)*.0254
  if(dy*dy>score)break
  const candidate=raised(o,step)
  const cx=nearest(candidate,x)
  if(cx===undefined)continue
  const distance=(cx-x)**2+dy*dy
  if(distance<score){score=distance;best={...candidate,x:cx}}
 }
 return best
}
function heightControl(o){
 if(!adjustable(o))return '<p>Doors move horizontally along the floor.</p>'
 return row('Bottom edge above floor')+'<div class="row">'+icon('lift:-1','Lower by 1 inch',!fits(raised(o,level(o)-1)),'minus')+'<b>'+inchesLabel(elevation(o))+'</b>'+icon('lift:1','Raise by 1 inch',!fits(raised(o,level(o)+1)),'plus')+'</div><p>Drag in any direction on the wall or adjust the height in 1-inch steps.</p>'
}
const crossLabel=o=>surface(o.wall)==='Roof'?' · '+ft(1.22+(o.z??0))+' from back edge':adjustable(o)?' · '+inchesLabel(elevation(o))+' above floor':''
function roofSpot(o,x,z){
 let best,distance=Infinity
 for(const row of roofRows){
  const xx=nearest({...o,z:row},x)
  if(xx===undefined)continue
  const d=(xx-x)**2+(row-z)**2
  if(d<distance){best={x:xx,z:row};distance=d}
 }
 return best
}
function fits(o,ignore=edit,arr=data.items,L=length(),H=cat[data.base][3]){
 const fixed=mount(o.id)
 if(o.id===26||(o.grille&&o.id!==20))return false
 if(fixed?fixed!==o.wall:!['A','B','E'].includes(o.wall))return false
 if(o.wall==='Cargo'&&o.x!==0)return false
 if(o.y!==undefined&&(!adjustable(o)||!Number.isFinite(o.y)))return false
 if(surface(o.wall)==='Roof'){
  const z=o.wall==='Ceiling'?(o.z??0):o.z
  if(!roofRows.includes(z)||Math.abs(z)+depth(o.id)/2>1.01)return false
 }else if(lower(o)<.135-1e-6||lower(o)+extent(o)>H-.135+1e-6)return false
 return Math.abs(o.x)+footprint(o)/2<=span(o.wall,L)/2-.21&&arr.every((v,i)=>i===ignore||surface(v.wall)!==surface(o.wall)||separateRows(o,v)||Math.abs(o.x-v.x)>=(footprint(v)+footprint(o))/2+.12)
}
function slots(o,idx=edit){
 let out=[],n=Math.floor(span(o.wall)/.6096)
 for(let i=-n;i<=n;i++){let x=i*.3048;if(fits({...o,x},idx))out.push(x)}
 return out
}
function nearest(o,x=0){return slots(o).sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0]}
try{let saved=JSON.parse(localStorage.getItem(key));if(saved?.items){saved={...defaults,...saved};saved.items=saved.items.filter(o=>Object.hasOwn(names,o.id))}if(saved?.items&&validFinish(saved)&&sizes[saved.base]&&(!saved.condition||['One-trip','Cargo-worthy','Wind & watertight'].includes(saved.condition))){saved.items.forEach(o=>o.x=Math.round(o.x/.3048)*.3048);if(available(saved))savedDesign=saved}}catch{}
function commit(next){past.push(snap());future=[];data=next;request=null;sync()}
function sync(){if(!custom&&['review','delivery','done','product'].includes(mode))return;savedDesign=snap();try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('Browser storage unavailable. Download a copy instead.')}}
function display(){let v=snap();if(mode==='edit'&&draft)v.items[edit]={...draft};return v}
function planDimensions(v,y,h,scale){
 const label=(x,y,text)=>'<g transform="translate('+x+' '+y+')"><rect x="-32" y="-13" width="64" height="26" rx="5" fill="#163558"/><text fill="white" font-size="16" y="5">'+text+'</text></g>'
 let markup='<path fill="none" stroke="#163558" stroke-width="1.5" d="M120 '+y+'V66 M880 '+y+'V66 M120 72H880 M120 '+y+'H36 M120 '+(y+h)+'H36 M42 '+y+'v'+h+'"/>'
 markup+=label(500,72,({1:20,9:10,10:40,11:40})[v.base]+'′')+label(42,270,'8′')
 for(const o of v.items){
  if(o.wall==='Cargo')continue
  const pos=inchesLabel(o.x+span(o.wall)/2)
  if(o.wall==='E'){
   const cy=270+o.x*h/2.44
   markup+='<path d="M120 '+cy+'h38" stroke="#174984"/>'+label(182,cy,pos)
  }else if(surface(o.wall)==='Roof'){
   const x=500+o.x*scale,cy=270+(o.z||0)*h/2.44
   const yLabel=cy+(cy>270?-1:1)*(depth(o.id)*h/4.88+21)
   markup+='<path d="M'+x+' '+cy+'V'+yLabel+'" stroke="#174984"/>'+label(x,yLabel,pos)
  }else{
   const x=500+o.x*scale,sign=o.wall==='A'?1:-1,edge=270+sign*h/2
   markup+='<path d="M'+x+' '+edge+'v'+(-sign*29)+'" stroke="#174984"/>'+label(x,edge-sign*32,pos)
  }
 }
 return '<g pointer-events="none">'+markup+'</g>'
}
// Numbered marker shared by the 2D plan and the build list.
const pin=(cx,cy,n)=>'<circle cx="'+cx+'" cy="'+cy+'" r="12" fill="#095ed9"/><text x="'+cx+'" y="'+(cy+4.5)+'" fill="white" font-size="12" font-weight="600">'+n+'</text>'
function showPlan(v){
 let L=length(),scale=760/L,h=Math.min(290,2.44*scale),y=270-h/2
 $('#plan').innerHTML='<svg viewBox="0 0 1000 550" role="img" aria-label="Top view, Side B above and Side A below"><g text-anchor="middle" font-size="19" fill="currentColor"><rect x="120" y="'+y+'" width="760" height="'+h+'" fill="white" stroke="currentColor" stroke-width="6"/><path d="M865 '+y+'v'+h+'" stroke="currentColor" stroke-width="4"/><text x="500" y="40">BACK WALL</text><text x="500" y="517">FRONT WALL</text>'+(measure?planDimensions(v,y,h,scale):'')+'<text transform="translate(918 270) rotate(90)">Cargo doors</text>'+v.items.map((o,i)=>{
 if(o.wall==='Cargo')return '<g data-act="edit:'+i+'"><rect x="862" y="256" width="26" height="28" rx="4" fill="#174984"/><text x="875" y="276" fill="white" font-size="15">'+(i+1)+'</text></g>'
 if(o.wall==='Roof'||o.wall==='Ceiling'){
  const cx=500+o.x*scale,cy=270+(o.z||0)*h/2.44,rw=width(o.id)*scale,rh=Math.max(20,depth(o.id)*h/2.44)
  return '<g data-act="edit:'+i+'"><rect x="'+(cx-rw/2)+'" y="'+(cy-rh/2)+'" width="'+rw+'" height="'+rh+'" rx="4" fill="#174984"/><text x="'+cx+'" y="'+(cy+5)+'" fill="white" font-size="14">'+(i+1)+'</text></g>'
 }
 if(o.wall==='E'){
  const cy=270+o.x*h/2.44,size=width(o.id)*h/2.44
  return '<g data-act="edit:'+i+'"><rect x="111" y="'+(cy-size/2)+'" width="18" height="'+size+'" rx="3" fill="#095ed9"/>'+pin(96,cy,i+1)+'</g>'
 }
 let x=500+o.x*scale,t=o.wall==='A'?1:-1,yy=270+t*h/2,w=width(o.id)*scale;return '<g data-act="edit:'+i+'"><rect x="'+(x-w/2)+'" y="'+(yy-9)+'" width="'+w+'" height="18" rx="3" fill="#095ed9"/>'+pin(x,yy+24*t,i+1)+'</g>'}).join('')+'</g></svg>'
}
const card=(act,id,title,desc)=>btn(act,'<img src="./thumb/'+id+'.webp" alt=""><span><b>'+title+'</b><small>'+desc+'</small></span>'+ic('right'),'card')
const row=(title,action='')=>'<div class="row section"><h3>'+title+'</h3>'+action+'</div>'
const line=(a,b)=>'<div class="row data"><span>'+a+'</span><span>'+b+'</span></div>'
const back=(t='Your design',a='design')=>btn(a,ic('back')+t,'text back')
const choices=(arr,sel,act)=>'<div class="wrap">'+arr.map(k=>btn(act+':'+k,k,'choice '+(sel===k?'chosen':''))).join('')+'</div>'
const qty=()=>'<div class="stepper">'+icon('less','Decrease quantity',data.qty<=1,'minus')+'<b>'+data.qty+'</b>'+icon('more','Increase quantity',data.qty>=99,'plus')+'</div>'
const summary=()=>line('Container',sizes[data.base]+' × '+data.qty)+finishes()+data.items.map((o,i)=>line((i+1)+'. '+partName(o),wallName(o.wall)+' · '+fromEnd(o.x,o.wall)+crossLabel(o))).join('')
function header(step){
 const editing=step===1
 $('header').innerHTML=btn('product',ic('back')+sizeLabel()+' container','plain')+'<div class="identity"><b>'+buildName+'</b><small>'+sizes[data.base]+' · '+(data.condition||'One-trip')+' · Qty '+data.qty+'</small></div>'+steps(step)+'<div class="space"></div><div id="history">'+(editing?icon('undo','Undo',!past.length)+icon('redo','Redo',!future.length):'')+'</div>'+btn('save','Save design','outline')
}
function update(reset=false){
 if(mode==='product')return product()
 if(['review','delivery','done'].includes(mode))return checkout()
 document.body.className='studio';$('#checkout').innerHTML=''
 let v=display()
 header(1)
 $('#plan').hidden=!plan;$('#viewport').style.visibility=plan?'hidden':'visible'
 if(plan)showPlan(v)
 $('#top').innerHTML=(plan?'<span></span>':seg('cam',[['Iso','3/4'],['A','Front'],['B','Back'],['E','End'],['Cargo','Cargo'],['Roof','Roof']],side))+seg('view',[['3d','3D'],['2d','2D plan']],plan?'2d':'3d')
 $('#bottom').innerHTML=plan?'<div class="group">'+btn('measure',ic('ruler')+'Measure',measure?'active':'')+'</div>':'<span class="hint">'+ic('mouse')+'Drag a part to move · Drag empty space to rotate</span><div class="group">'+btn('inside',ic('eye')+(inside?'Exterior':'See inside'),inside?'active':'')+btn('openAll',ic('door')+'Open all')+btn('measure',ic('ruler')+'Measure',measure?'active':'')+icon('minus','Zoom out')+icon('plus','Zoom in')+icon('reset','Reset camera')+icon('fit','Toggle fullscreen')+'</div>'+badge('check','No overlaps')
 panel()
 poseControls()
 $('#bottom [data-act=measure]')?.setAttribute('aria-pressed',String(measure))
 if(plan){$('#dims').innerHTML='';$('#tools').hidden=$('#selectbox').hidden=true}
 draw(v,cat,edit,reset).then(()=>{$('#loading').hidden=true;engine.cut(inside)}).catch(e=>{console.error(e);$('#loading').hidden=false;$('#loading').textContent='Model unavailable. Reload to retry.'})
}
const titleFor=k=>groupInfo[k][1]
const mark=key=>'<i class="symbol">'+ic(key)+'</i>'
const sectionTitle=t=>'<div class="label">'+t+'</div>'
function grouped(interactive=true){
 return ['A','B','E','Roof','Interior','Ceiling','Cargo'].map(w=>{
 const parts=data.items.map((o,i)=>({...o,i})).filter(o=>o.wall===w).sort((a,b)=>a.x-b.x)
 if(!parts.length)return ''
 return sectionTitle(wallName(w))+parts.map(o=>btn('edit:'+o.i,(plan?'<i class="planNum" aria-label="Plan number '+(o.i+1)+'">'+(o.i+1)+'</i><img class="planThumb" src="./thumb/'+o.id+'.webp" alt="">':ic(partIcon(o.id)))+'<span>'+partName(o)+'<small>'+fromEnd(o.x,o.wall)+' from '+originLabel(o.wall)+crossLabel(o)+'</small></span>'+ic('right'),'part')).join('')
 }).join('')
}
const buildCount=d=>d.items.length+' part'+(d.items.length===1?'':'s')+' · 3 finishes'
// Read-only parts list for Quote and Confirmation, from the same data as Review's "Your build".
// compact: repeated parts on a wall merge into one row ("Sliding window ×2"); after 5 rows the rest fold under "+N more".
function summaryParts(compact){
 const rows=[]
 for(const w of ['A','B','E','Roof','Interior','Ceiling','Cargo']){
  const parts=data.items.filter(o=>o.wall===w).sort((a,b)=>a.x-b.x)
  const sets=compact?Object.values(parts.reduce((m,o)=>{(m[partName(o)]??=[]).push(o);return m},{})):parts.map(o=>[o])
  sets.forEach((set,i)=>{
   const o=set[0],cross=set.every(p=>crossLabel(p)===crossLabel(o))?crossLabel(o):''
   rows.push((i?'':sectionTitle(wallName(w)))+'<div class="part static">'+ic(partIcon(o.id))+'<span>'+partName(o)+(set.length>1?' ×'+set.length:'')+'<small>'+set.map(p=>fromEnd(p.x,w)).join(', ')+' from '+originLabel(w)+cross+'</small></span></div>')
  })
 }
 if(!compact||rows.length<=5)return rows.join('')
 return rows.slice(0,5).join('')+'<details class="moreParts"><summary>+'+(rows.length-5)+' more</summary>'+rows.slice(5).join('')+'</details>'
}
function startingPanel(){
 return '<div class="label">Design &nbsp; / &nbsp; '+sizes[data.base]+'</div><h1>How will you use your container?</h1><p>Choose a layout to customize or start with an empty container.</p><div class="presetGrid">'+options.map(([name,image,desc])=>{
 let ok=available(preset(name))
 return btn('begin:'+name,'<img src="'+galleryView(image)+'" alt=""><b>'+name+'</b>'+(ok?presetDetails(presetContents(preset(name)),presetFits(name)):'<small>Not available for this size</small>'),'preset',!ok)
 }).join('')+btn('begin:Start from scratch','<img src="./gallery/'+data.base+'.webp" alt=""><b>Start from scratch</b>'+presetDetails(['Empty container','Add parts one by one'],'Any length'),'preset')+'</div><div class="row">'+back('Back to product','product')+(savedDesign?btn('resume','Resume saved design','text'):'')+'</div>'
}
function panel(){
 let items=data.items,n=countMods(data),editing=mode==='edit',out='',foot=''
 document.body.classList.toggle('starting',mode==='start')
 $('#selectbox').hidden=true;$('#tools').hidden=true;$('#dims').innerHTML=''
 if(mode==='start'){out=startingPanel()}
 else {
 out=seg('tab',[['intro','Add parts'],['design','Your build ('+n+')']],mode==='design'||editing?'design':'intro')
 foot='<div class="row"><b>'+n+' modification'+(n===1?'':'s')+'</b><small>Price by quote</small></div>'+btn('review','Review build'+ic('arrow'),'primary wide')
 if(mode==='intro'){
 out+='<div class="summaryline">'+ic('cube')+'<b>'+buildName+'</b>'+btn('presets','Change','text')+'</div>'+sectionTitle('What do you want to add?')
 for(let [k,[ico,t,d]] of Object.entries(groupInfo)){
 let count=k==='Paint'?0:items.filter(o=>groups[k].includes(o.id)).length+(k==='Security'?items.filter(o=>o.grille).length:0)
 out+=btn(k==='Paint'?'paint':'browse:'+k,mark(ico)+'<span>'+t+'<small>'+d+'</small></span>'+(count?'<em>'+count+' added</em>':'')+ic('right'),'part category')
 }
 out+='<p>'+ic('info')+' Select a part on the container to move or edit it.</p>'
 }else if(mode==='design'){
 out+='<div class="row section"><h2>Your build</h2>'+btn('presets','Presets','text')+'</div>'+grouped()+(n?'':'<p>Start by adding a door, window or accessory.</p>')+(side==='Roof'?btn('browse:Roof',ic('plus')+'Add roof parts','wide add')+btn('intro','All parts','wide text'):btn('intro',ic('plus')+'Add parts','wide add'))+sectionTitle('Paint & finishes')+finishes()+btn('paint',ic('paint')+'<span>Edit finishes</span>'+ic('right'),'part')+row('Container',btn('size',sizes[data.base]+ic('right'),'text'))+row('Quantity',qty())+btn('product','Save and return to product','wide outline returnbuild')
 }else if(mode==='paint'){
 out+=back('Your build')+'<h2>Paint & finishes</h2><p>Use See inside to check the interior paint and flooring. Floor colors are approximate.</p>'+swatches('Exterior paint','exterior',colors)+swatches('Interior paint','insidePaint',interiorColors)+swatches('Flooring','floor',floors)+btn('resetFinishes','Reset finishes','wide outline')+btn('design','Done','wide primary returnbuild')
 }else if(mode==='catalog'){
 out+=back('Add parts','intro')+'<h2>'+titleFor(filter)+'</h2><p>Select a part to add it to your build.</p><br>'+groups[filter].map(id=>card('part:'+id,id,names[id],id===26?'Fits a fixed window':mount(id)&&filter!=='Roof'?wallName(mount(id)):filter==='Roof'?ft(width(id))+' × '+ft(depth(id)):ft(width(id))+' wide'+(side==='E'&&!slots({id,wall:'E'},-1).length?' · No room on end':''))).join('')
 }else if(editing){
 let o=draft,roof=surface(o.wall)==='Roof',free=slots(o),idx=free.findIndex(x=>Math.abs(x-o.x)<.01)
 out+=back('Your build','design')+'<div class="inspector"><img src="./thumb/'+o.id+'.webp" alt=""><span><h3>'+partName(o)+'</h3><small>'+wallName(o.wall)+' · '+ft(width(o.id))+' wide</small>'+btn('detail','View details','text')+'</span></div>'+(conflict?'<div class="warning">'+conflict+'</div>':'')+(mount(o.id)?'':row('Wall')+seg('wall',[['Side A','Front'],['Side B','Back'],['Side E','End',!slots({...o,wall:'E'}).length]],'Side '+o.wall))+(o.id===8?'<p>Mounted at the center of the cargo doors.</p>':row('Position from '+originLabel(o.wall))+'<div class="row">'+icon('prev','Move toward '+originLabel(o.wall),idx<=0,'minus')+'<b>'+fromEnd(o.x,o.wall)+'</b>'+icon('next',o.wall==='E'?'Move toward front edge':'Move toward cargo doors',idx>=free.length-1,'plus')+'</div><input aria-label="Position from '+originLabel(o.wall)+'"  type="range" min="0" max="'+(free.length-1)+'" value="'+Math.max(idx,0)+'" '+(free.length===1?'disabled':'')+'><div class="row"><small>Min '+fromEnd(free[0],o.wall)+'</small><small>Max '+fromEnd(free[free.length-1],o.wall)+'</small></div>'+(roof?row('Position from back edge')+'<div class="row">'+icon('across:-1','Move toward back wall',!fits({...o,z:(o.z??0)-.3048}),'minus')+'<b>'+ft(1.22+(o.z??0))+'</b>'+icon('across:1','Move toward front wall',!fits({...o,z:(o.z??0)+.3048}),'plus')+'</div><p>Drag the part to adjust both distances. Distances are measured to the center of the part.</p>':heightControl(o)))+(o.id===20?btn('grille',ic(o.grille?'trash':'plus')+(o.grille?'Remove security grille':'Add security grille'),'wide outline'):'')+('<div class="separator"></div><div class="row">'+(o.id===8?'':btn('duplicate',ic('copy')+'Duplicate','text'))+btn('remove',ic('trash')+'Remove','text danger')+'</div>')
 out+=openingButton()
 if(o.id===20)out+='<p>Fixed windows do not open.</p>'
 out+='<p>Changes are saved automatically. Click empty space or press Esc to deselect.</p>'
 const partActions=(o.id===8?'':icon('duplicate','Duplicate part',false,'copy'))+icon('remove','Remove part',false,'trash')
 const kind=({Roof:'Roof part',Doors:'Door',Windows:'Window',Climate:'Unit',Security:'Security',Electrical:'Fixture'})[Object.keys(groups).find(k=>groups[k].includes(o.id))]
 const group=Object.values(groups).find(ids=>ids.includes(o.id))
 const number=1+items.slice(0,edit).filter(item=>group.includes(item.id)).length
 const reverse=o.wall==='B'
 const walls=mount(o.id)?'':'<div class="wallPicker">'+btn('wall:Side A','Front',o.wall==='A'?'on':'')+btn('wall:Side B','Back',reverse?'on':'')+btn('wall:Side E','End',o.wall==='E'?'on':'',!slots({...o,wall:'E'}).length)+'</div>'
 const arrows=o.id===8?'':icon(reverse?'next':'prev','Move left',reverse?idx>=free.length-1:idx<=0,'left')+icon(reverse?'prev':'next','Move right',reverse?idx<=0:idx>=free.length-1,'right')
 $('#tools').innerHTML='<b>'+kind+' #'+number+'</b>'+walls+arrows+partActions
 }
 }
 $('#panel').innerHTML=out;$('footer').innerHTML=foot;$('footer').className=''
}
function inchesLabel(m){
 const value=Math.max(0,Math.round(m/.0254))
 return Math.floor(value/12)+'′ '+value%12+'″'
}
function overlay(boxes,project,eye){
 if(plan||!document.body.classList.contains('studio'))return
 let i=edit,b=mode==='edit'&&boxes[i],w=$('#stage').clientWidth
 for(let id of ['#selectbox','#tools'])$(id).hidden=!b
 if(b){
 const sh=$('#stage').clientHeight,o=display().items[i]
 const quad=o&&partFace({...o,bottom:elevation(o)},data.base,cat)?.map(project)
 if(quad&&quad.every(Boolean)){
  const xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1])
  b={x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}
 }else quad&&(quad.length=0)
 const pts=quad&&quad.length?quad:[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]]
 const f=p=>p.map(n=>n.toFixed(1)).join(',')
 const svg='<svg viewBox="0 0 '+w+' '+sh+'"><polygon points="'+pts.map(f).join(' ')+'"/>'+pts.map(p=>'<rect x="'+(p[0]-4.5).toFixed(1)+'" y="'+(p[1]-4.5).toFixed(1)+'" width="9" height="9"/>').join('')+'</svg>'
 if($('#selectbox').innerHTML!==svg)$('#selectbox').innerHTML=svg
 let tw=$('#tools').offsetWidth
 Object.assign($('#tools').style,{left:Math.max(6,Math.min(w-tw-6,b.x+b.w/2-tw/2))+'px',top:Math.max($('#top').offsetTop+$('#top').offsetHeight+5,b.y-$('#tools').offsetHeight-10)+'px'})
 }
 if(!measure){$('#dims').replaceChildren();return}
 const stage=$('#stage').getBoundingClientRect()
 const blocked=[...document.querySelectorAll('#top > *, #bottom > *, #tools:not([hidden])')].map(el=>el.getBoundingClientRect()).filter(r=>r.width).map(r=>({x:r.left-stage.left+r.width/2,y:r.top-stage.top+r.height/2,w:r.width,h:r.height}))
 const items=display().items.map(o=>({...o,bottom:elevation(o)}))
 const markup=dimensions({items,base:data.base,cat,project,eye,focus:i,boxes,w,h:stage.height,blocked,format:inchesLabel})
 if($('#dims').innerHTML!==markup)$('#dims').innerHTML=markup
}

function sheet(){
 return ['A','B','E','Roof','Interior','Ceiling','Cargo'].map(w=>{
 const parts=data.items.filter(o=>o.wall===w).sort((a,b)=>a.x-b.x)
 if(!parts.length)return ''
 return '<div class="sheet"><h3>'+ic('ruler')+' Placement plan · '+wallName(w)+'</h3><div><svg viewBox="0 0 360 165"><rect x="10" y="10" width="340" height="130" fill="#fafafa" stroke="#717182"/>'+parts.map((o,i)=>{
 let ww=340*width(o.id)/span(w),x=180+340*o.x/span(w),h=cat[o.id][3]*130/cat[data.base][3],y=140-(elevation(o)*130/cat[data.base][3])-h
 if(surface(w)==='Roof'){h=depth(o.id)*130/2.44;y=75+(o.z??0)*130/2.44-h/2}
 return '<rect x="'+(x-ww/2)+'" y="'+y+'" width="'+ww+'" height="'+h+'" fill="#eaf0ff" stroke="#174984"/><text x="'+x+'" y="157" font-size="11" text-anchor="middle">'+(i+1)+'</text>'
 }).join('')+'</svg><div><small>Center from '+originLabel(w)+'</small>'+parts.map((o,i)=>line((i+1)+'. '+partName(o),fromEnd(o.x,o.wall)+crossLabel(o))).join('')+'</div></div></div>'
 }).join('')
}
async function checkout(){
 let root=$('#checkout')
 header(mode==='review'?2:mode==='delivery'?3:4)
 if(mode==='review'){
 await draw(data,cat,-1,true)
 if(mode!=='review')return
 engine.cut(false);gallery=engine.photos();reviewPhoto='Overview'
 if(countMods(data)){custom=true;sync()}
 }
 document.body.className='checkout'
 let thumb='<img class="summaryphoto" src="'+gallery.Overview+'" alt="Your container"><div class="row"><h2>'+buildName+'</h2>'+btn('editdesign','Edit in 3D','text')+'</div><p>'+sizes[data.base]+' · Qty '+data.qty+' · '+buildCount(data)+'</p>'
 if(mode==='review'){
 root.innerHTML='<div class="review"><div class="row"><h1>Review your build</h1>'+btn('editdesign','Edit in 3D','outline')+'</div><p>Check each view before requesting a quote.</p><img class="largeview" src="'+gallery.Overview+'" alt="Overview"><div class="thumbs">'+Object.entries(gallery).map(([t,url])=>btn('reviewphoto:'+t,'<img src="'+url+'" alt="">'+({'Side A':'Front','Side B':'Back'}[t]||t),t==='Overview'?'selected':'')).join('')+'</div>'+sheet()+'</div><div class="paper"><h2>Your build</h2>'+line('Container',sizes[data.base]+' · '+(data.condition||'One-trip'))+line('Quantity',qty())+grouped()+sectionTitle('Paint & finishes')+finishes()+'<div class="benefits">'+badge('check','Placement checked')+'<p>Pricing and delivery are confirmed separately.</p></div>'+btn('delivery','Continue to quote'+ic('arrow'),'primary wide')+btn('product','Save and return to product','text wide')+btn('download',ic('download')+'Download summary','text wide')+'</div>'
 }else if(mode==='delivery'){
 root.innerHTML='<div class="paper">'+back('Review build','review')+'<h1>Where should we send your quote?</h1><p>Demo only. Use sample details. No information will be sent.</p><form id="delivery"><label>Buy or rent<select name="intent"><option>Buy container</option><option>Rent container</option></select></label><label>When do you need it?<select name="timing"><option>1–2 months</option><option>ASAP</option><option>3+ months</option><option>Just exploring</option></select></label><label>Delivery ZIP<input name="zip" required pattern="[0-9]{5}" inputmode="numeric" value="93101"></label><label>Delivery site (optional)<input name="site" placeholder="Access or site details"></label><label>Full name<input required name="name" value="Alex Morgan"></label><label>Company (optional)<input name="company"></label><label>Email<input type="email" required name="email" value="alex@example.com"></label><label>Phone<input name="phone" type="tel" value="(805) 555-0149"></label><label>Best way to reach you<select name="method"><option>Email</option><option>Phone</option><option>Text message</option></select></label><label class="notes">Anything else? (optional)<textarea name="notes" placeholder="Special requests or questions"></textarea></label><button type="submit" class="primary">Simulate quote request '+ic('arrow')+'</button></form></div><div class="paper">'+thumb+summaryParts(true)+sectionTitle('Paint & finishes')+finishes()+btn('download',ic('download')+'Download summary','wide outline returnbuild')+'</div>'
 let f=$('#delivery')
 if(request)for(let [k,v] of Object.entries(request))f.elements.namedItem(k).value=v
 const keep=()=>request=Object.fromEntries(new FormData(f))
 f.oninput=keep;f.onchange=()=>{f.elements.phone.required=f.elements.method.value!=='Email';keep()}
 f.onsubmit=e=>{e.preventDefault();keep();go('done')}
 }else{
 root.innerHTML='<div class="paper complete"><div class="success">'+ic('check')+'</div><h1>Your quote preview is ready</h1><p>Simulation complete. No request was sent or payment taken.</p>'+thumb+summaryParts(false)+sectionTitle('Paint & finishes')+finishes()+sectionTitle('Contact & delivery')+line('Delivery ZIP',request.zip)+line('Timing',request.timing)+line('Contact method',request.method)+line('Request',request.intent)+btn('download',ic('download')+'Download summary','wide outline returnbuild')+btn('delivery','Edit contact details','text wide')+btn('product','Return to product','primary wide')+'</div>'
 }
 window.scrollTo(0,0)
}


function go(next,reset=false){
 if(next==='start'){poses.clear();opened=false}
 mode=next;if(next!=='edit'){edit=-1;draft=null}update(reset);$('#panel').scrollTop=0}
function place(o,i){
 let previous=edit;edit=i;conflict='';let x=nearest(o,o.x)
 if(x===undefined&&adjustable(o)){
  const spot=wallSpot(o,o.x,elevation(o))
  if(spot){o=spot;x=o.x}
 }
 if(mount(o.id)&&x===undefined&&surface(o.wall)!=='Roof'){edit=previous;return toast(o.id===8?'The cargo doors already have a lockbox.':'No clear space here. Move or remove a part first.')}
 if(surface(o.wall)==='Roof'){
  const spot=roofSpot(o,o.x,o.z??0)
  if(!spot){edit=previous;return toast('No clear space on the roof. Move or remove a roof part first.')}
  x=spot.x;o.z=spot.z
 }
 if(x===undefined&&o.wall==='E'){edit=previous;return toast('No room on the closed end. Choose Front or Back, or select a smaller part.')}
 if(x===undefined){conflict='The selected wall was full. This part was added to the opposite wall.';o.wall=o.wall==='A'?'B':'A';x=nearest(o,o.x)}
 if(x===undefined){edit=previous;popup('No room on either wall','<div class="warning">This part needs '+ft(width(o.id))+' of clear wall plus spacing. Remove a part or choose a longer container.</div>'+btn('design','Review your build','wide primary'));return}
 draft={...o,x}
 if(i<0){
  const next=snap()
  edit=next.items.push({...draft})-1
  commit(next)
 }else if(draft.grille!==data.items[i].grille){
  const next=snap();next.items[i]={...draft};commit(next)
 }
 inside=internal(o.wall);side=draft.wall;angle(side);go('edit')
}
function startEdit(i,direct=false){
 if(!['intro','catalog','paint','design','review','edit'].includes(mode))return
 if(mode==='edit'&&i===edit)return draft.x
 if(!data.items[i])return
 saveMovement()
 if(mode==='review'){document.body.className='studio';$('#checkout').innerHTML=''}
 if(!direct)return place({...data.items[i]},i)
 // Keep the camera still so the initial mouse offset stays valid.
 edit=i;draft={...data.items[i]};conflict='';go('edit')
 return draft.x
}
// Keep one undo step for a complete drag, regardless of how many grid points it crossed.
function saveMovement(){
 if(mode!=='edit'||!draft||edit<0)return
 const old=data.items[edit]
 if(!old||!fits(draft)||['x','y','z','wall','grille'].every(k=>draft[k]===old[k]))return
 commit(display())
 header(1)
}
function deselect(){
 if(mode!=='edit')return
 saveMovement()
 go('design')
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!dialog.open&&!document.fullscreenElement)deselect()
})
$('#plan').addEventListener('click',e=>{if(!e.target.closest('[data-act]'))deselect()})
document.addEventListener('change',e=>{if(e.target.type==='range')saveMovement()})
function dragPart(x,second){
 if(mode!=='edit'||!draft)return
 if(draft.wall==='Cargo')return
 if(adjustable(draft)){
  const spot=wallSpot(draft,x,second)
  if(spot&&(spot.x!==draft.x||spot.y!==draft.y)){draft=spot;update()}
  return
 }
 if(surface(draft.wall)==='Roof'){
  const spot=roofSpot(draft,x,second)
  if(spot&&(spot.x!==draft.x||spot.z!==draft.z)){Object.assign(draft,spot);update()}
  return
 }
 const next=nearest(draft,x)
 if(next!==undefined&&next!==draft.x)move(next)
}
const dialog=$('#modal')
function popup(title,content){dialog.innerHTML='<div class="row"><h2>'+title+'</h2>'+icon('close','Close')+'</div>'+content;if(!dialog.open)dialog.showModal()}
function download(name,text){let url=URL.createObjectURL(new Blob([text],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function move(x){if(!Number.isFinite(x)||draft.id===8)return;let input=$('[type=range]');draft.x=x;input.value=slots(draft).indexOf(x);input.previousElementSibling.querySelector('b').textContent=fromEnd(x,draft.wall);$('#panel [data-act=prev]').disabled=input.value===input.min;$('#panel [data-act=next]').disabled=input.value===input.max;for(const sign of [-1,1]){
 const lift=$('[data-act="lift:'+sign+'"]'),across=$('[data-act="across:'+sign+'"]')
 if(lift)lift.disabled=!fits(raised(draft,level(draft)+sign))
 if(across)across.disabled=!fits({...draft,z:(draft.z??0)+sign*.3048})
}
let v=display();draw(v,cat,edit).then(()=>engine.cut(inside));if(plan)showPlan(v);for(let a of ['prev','next'])$('#tools [data-act='+a+']').disabled=$('#panel [data-act='+a+']').disabled}
document.addEventListener('input',e=>{if(e.target.type==='range')move(slots(draft)[+e.target.value])})
document.addEventListener('click',async e=>{
 let el=e.target.closest('[data-act]');if(!el||el.disabled)return
 saveMovement()
 let [op,k]=el.dataset.act.split(':'),v=snap()
 if(dialog.open)dialog.close();dialog.className=''
 if(['design','paint','review','delivery'].includes(op))return go(op)
 switch(op){
 case 'how':return popup('How quoting works','<p>Select your container, add optional modifications, then review the build and complete your contact details.</p><div class="info">This prototype simulates a quote. No order is placed.</div>'+btn('close','Got it','primary wide'))
 case 'quick':await enter('start');if(engine)$('#panel [data-act="begin:'+k+'"]').click();return
 case 'condition':data.condition=k;request=null;if(custom)sync();return product()
 case 'tab':return go(k)
 case 'view':plan=k==='2d';inside=internal(draft?.wall||side);break
 case 'openAll':{
  opened=!opened||[...poses.values()].includes(false);poses.clear()
  const parts=display().items.filter(o=>movable(o.id)),hasParts=parts.length>0
  if(opened&&side!=='Cargo'&&(!hasParts||inside||!parts.some(o=>o.wall===side||side==='Iso'&&o.wall==='A'))){
   inside=false;side=hasParts?parts[0].wall:'Cargo';angle(side);update()
  }else poseControls()
  return
 }
 case 'oneOpen':{
  const key=poseKey(),next=!(poses.get(key)??opened)
  if(next===opened)poses.delete(key);else poses.set(key,next)
  poseControls();return
 }
 case 'measure':{
  measure=!measure
  el.classList.toggle('active',measure)
  el.setAttribute('aria-pressed',String(measure))
  if(plan)showPlan(display())
  else engine.refreshDimensions()
  return
 }
 case 'inside':inside=!inside;side=inside?'Interior':'Iso';angle(side);break
 case 'detail':return popup(names[draft.id],'<img class="big" src="./thumb/'+draft.id+'.webp" alt="">'+line('Width',ft(width(draft.id)))+line('Height',ft(cat[draft.id][3]))+line('Depth',ft(cat[draft.id][2])))
 case 'reviewphoto':reviewPhoto=k;$('.largeview').src=gallery[k];$('.largeview').alt=k;document.querySelectorAll('#checkout .thumbs button').forEach(n=>n.classList.toggle('selected',n===el));return

 case 'photo':selected=k;return product()
 case 'expand':dialog.className='gallery-dialog';dialog.innerHTML='<img src="'+gallery[selected]+'" alt="Expanded container">'+icon('close','Close');dialog.showModal();return
 case 'sizepick':if(data.base===+k||!available({...v,base:+k}))return;v.base=+k;data=v;request=null;selected='Overview';if(custom){await enter('design');return returnProduct()}return product()
 case 'custom':buildName='Custom build';past=[];future=[];return enter('start')
 case 'start':return go('start')
 case 'intro':return go('intro')
 case 'begin':case 'preset':{poses.clear();opened=false;
 let next=preset(k);buildName=k==='Start from scratch'?'Custom build':k;if(!available(next))return toast('This preset needs more space.')
 if(mode==='start'){data=next;past=[];future=[];request=null}else commit(next)
 side='A';angle('A');inside=false;plan=false;filter='Doors';origin='design';return go(k==='Start from scratch'?'intro':'design',true)}
 case 'browse':if(inside){inside=false;angle(side='A')}if(k==='Roof'){inside=false;plan=false;angle(side='Roof')}else if(side==='Roof')angle(side='A');origin='intro';filter=k;return go('catalog')
 case 'standard':buildName='Standard container';custom=false;data={...baseState('Start from scratch'),base:v.base,qty:v.qty,condition:v.condition};past=[];future=[];request=null;selected='Overview';return product()
 case 'resume':buildName='Saved build';data=structuredClone(savedDesign);past=[];future=[];request=null;custom=true;return enter('design')
 case 'editdesign':return enter('design')
 case 'product':if(mode==='edit'){mode='design';draft=null;edit=-1}return returnProduct()
 case 'quote':if(!custom)buildName='Standard container';return enter('review')
 case '3d':plan=false;break
 case '2d':plan=true;break
 case 'cam':inside=false;side=k;angle(k);if(k==='Roof'&&['intro','catalog'].includes(mode)){filter='Roof';return go('catalog')}break
 case 'reset':angle(side);return
 case 'plus':zoom(.84);return
 case 'minus':zoom(1.18);return
 case 'fit':if(document.fullscreenElement)document.exitFullscreen();else if($('#stage').requestFullscreen)$('#stage').requestFullscreen().catch(()=>toast('Fullscreen unavailable'));else toast('Fullscreen unavailable on this device');return
 case 'undo':poses.clear();opened=false;future.push(snap());data=past.pop();sync();return go('design',true)
 case 'redo':poses.clear();opened=false;past.push(snap());data=future.pop();sync();return go('design',true)
 case 'exterior':case 'insidePaint':case 'floor':{
 const field=op==='exterior'?'paint':op
 if(v[field]!==k){v[field]=k;commit(v)}
 inside=op!=='exterior';plan=false;side=inside?'Iso':'A';angle(side);break}
 case 'resetFinishes':commit(Object.assign(v,defaults));break
 case 'more':case 'less':v.qty+=op==='more'?1:-1;if(mode==='product'){data=v;if(custom)sync();return product()}commit(v);break
 case 'presets':return popup('Choose a starting point','<p>Replace this design. You can undo to restore it.</p>'+Object.keys(data.base===9?compactPresets:presets).filter(n=>available(preset(n))).map(n=>card('preset:'+n,preset(n).items[0]?.id||data.base,n,sizes[data.base]+' · '+countMods(preset(n))+' modifications')).join(''))
 
 case 'size':return popup('Container size','<p>Positions stay centered. Sizes that would clip a part are disabled.</p><br>'+[9,1,10,11].map(id=>btn('base:'+id,sizes[id]+(id===data.base?' ✓':''),'wide outline',!v.items.every((o,i)=>fits(o,i,v.items,cat[id][1],cat[id][3])))).join('<br><br>'))
 case 'base':v.base=+k;commit(v);return go('design',true)
 case 'filter':filter=k;break
 case 'edit':return startEdit(+k)
 case 'grille':{
 const o={...draft,grille:!draft.grille}
 if(!fits(o))return toast('Move the window to make room for the grille.')
 draft=o;break}
 case 'protect':filter='Windows';return place({...data.items[+k],grille:true},+k)
 case 'part':if(+k===26){
 const windows=data.items.map((o,i)=>({...o,i})).filter(o=>o.id===20&&!o.grille)
 return popup('Window security grille','<p>Select a fixed window. The grille moves with the window.</p>'+windows.map(o=>btn('protect:'+o.i,wallName(o.wall)+' · '+fromEnd(o.x,o.wall),'wide outline',!fits({...o,grille:true},o.i))).join('')+btn('browse:Windows','Browse windows','primary wide'))}
 if(mount(+k)&&mount(+k)!=='Roof')return place({id:+k,wall:mount(+k),x:0},-1)
 if(groups.Roof.includes(+k))return place({id:+k,wall:'Roof',x:0,z:0},-1);return place({id:+k,x:side!=='E'&&+k===3&&!data.items.length&&length()>5?4*.3048-length()/2:0,wall:['B','E'].includes(side)?side:'A'},-1)
 case 'wall':{let o={...draft,wall:k.slice(-1)},x=nearest(o,draft.x);if(x===undefined)return toast('No clear space on that wall. Your part stayed in place.');conflict='';draft={...o,x};angle(side=o.wall);break}
 case 'lift':{if(!draft||!adjustable(draft))return;const o=raised(draft,level(draft)+Number(k));if(fits(o))draft=o;break}
 case 'across':{const o={...draft,z:(draft.z??0)+Number(k)*.3048};if(fits(o))draft=o;break}
 case 'prev':case 'next':{let arr=slots(draft);move(arr[arr.indexOf(draft.x)+(op==='next'?1:-1)]);return saveMovement()}
 case 'remove':if(edit<0)return;poses.clear();v.items.splice(edit,1);commit(v);toast('Removed. Use Undo to restore.');return go('design')
 case 'duplicate':return place({...draft},-1)
 case 'save':if(mode!=='start')sync();return popup('Save design','<p>Changes are stored in this browser. Download the design to reopen it on another device.</p><br>'+btn('export',ic('download')+'Download design','wide primary')+'<br><br>'+btn('import','Open saved design','wide outline'))
 case 'export':return download('CA-design.json',JSON.stringify(v,null,2))
 case 'import':{let input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{let obj=JSON.parse(await input.files[0].text());obj={...defaults,...obj};if(!validFinish(obj)||(obj.condition&&!['One-trip','Cargo-worthy','Wind & watertight'].includes(obj.condition))||![1,9,10,11].includes(obj.base)||!Object.keys(colors).includes(obj.paint)||!Number.isInteger(obj.qty)||obj.qty<1||obj.qty>99||!Array.isArray(obj.items)||obj.items.length>80||!obj.items.every((o,i)=>Number.isInteger(o.id)&&partName(o)&&['A','B','E','Roof','Interior','Ceiling','Cargo'].includes(o.wall)&&Number.isFinite(o.x)&&Math.abs(o.x/.3048-Math.round(o.x/.3048))<.005&&fits(o,i,obj.items,cat[obj.base][1],cat[obj.base][3])))throw Error();obj.items.forEach(o=>o.x=Math.round(o.x/.3048)*.3048);commit(obj);enter('design')}catch{toast('Invalid design or overlapping parts.')}};input.click();return}
 case 'simulate':return $('#delivery').requestSubmit()
 case 'download':return download('CA-summary.txt',['Container Alliance | Quote preview','Simulation only · No request sent',sizes[v.base]+' Shipping Container × '+v.qty,'Condition: '+(v.condition||'One-trip'),'Exterior: '+colors[v.paint],'Interior paint: '+interiorColors[v.insidePaint],'Flooring: '+v.floor,'','Parts per container ('+buildCount(v)+'):',...['A','B','E','Roof','Interior','Ceiling','Cargo'].flatMap(w=>{const ps=v.items.filter(o=>o.wall===w).sort((a,b)=>a.x-b.x);return ps.length?[wallName(w)+':',...ps.map(o=>'  - '+partName(o)+' | '+fromEnd(o.x,o.wall)+' from '+originLabel(o.wall)+crossLabel(o))]:[]}),'',...(request?['ZIP: '+request.zip,request.timing,request.method]:[])].join('\n'))
 default:return
 }
 saveMovement()
 update()
})
product()
