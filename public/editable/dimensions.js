// Only label placement uses screen coordinates. Every measured segment, including
// its extension lines, is defined in model space before camera projection.
const add=(a,b)=>a.map((v,i)=>v+b[i])
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2)
const pixel=p=>p.map(n=>n.toFixed(2)).join(',')
export function dimensions({items,base,cat,project,eye,focus,boxes,w,h,blocked,format}){
 const L=cat[base][1]/2,H=cat[base][3],D=1.22
 const sx=eye.x>=0?1:-1,sz=eye.z>=0?1:-1
 const dist=Math.hypot(eye.x,eye.y-H/2,eye.z)
 const high=(eye.y-H)/dist>.12
 const segments=[]
 function dimension(a,b,offset,label,kind,priority=1){
  const c=add(a,offset),d=add(b,offset)
  const pts=[a,b,c,d,mid(c,d)].map(project)
  if(pts.some(p=>!p))return
  const [p,q,u,v,m]=pts
  const dx=v[0]-u[0],dy=v[1]-u[1],len=Math.hypot(dx,dy)
  if(len<5||Math.max(u[0],v[0])<0||Math.min(u[0],v[0])>w||Math.max(u[1],v[1])<0||Math.min(u[1],v[1])>h)return
  segments.push({p,q,u,v,m,label,kind,priority,len,nx:-dy/len,ny:dx/len})
 }
 // Dimension the silhouette using the visible edges of the shell.
 const x=sx*L,z=sz*D
 const pad=Math.max(.21,L*.058)
 const longFace=(Math.abs(eye.z)-D)/dist>.065
 const endFace=(Math.abs(eye.x)-L)/dist>.065
 const nominal=({1:20,9:10,10:40,11:40})[base]+'′'
 if(longFace||high){
  const edge=high?-z:z
  dimension([-L,H,edge],[L,H,edge],high?[0,pad*.55,-sz*pad]:[0,pad,0],nominal,'outer',5)
 }
 if(endFace||high){
  const edge=high&&!endFace?-x:x
  dimension([edge,H,-D],[edge,H,D],high?[Math.sign(edge)*pad,pad*.55,0]:[0,pad,0],'8′','outer',5)
 }
 if(longFace||endFace){
  const corner=longFace?[-x,0,z]:[x,0,-z]
  dimension(corner,add(corner,[0,H,0]),longFace?[-sx*pad,0,0]:[0,0,-sz*pad],base===11?'9′ 6″':'8′ 6″','outer',5)
 }
 const faces={
  A:(u,v)=>[u,v,D], B:(u,v)=>[u,v,-D], E:(u,v)=>[-L,v,u],
  Cargo:(u,v)=>[L,v,-u], Interior:(u,v)=>[u,v,-D+.08],
  Roof:(u,v)=>[u,H,v], Ceiling:(u,v)=>[u,H-.08,v]
 }
 const visible=items.flatMap((o,i)=>{
  if(!boxes[i])return []
  const roof=o.wall==='Roof',ceiling=o.wall==='Ceiling',end=o.wall==='Cargo'||o.wall==='E'
  if(roof&&!high||end&&!endFace||!roof&&!end&&!longFace&&!ceiling)return []
  const width=cat[o.grille?26:o.id][1],height=cat[o.grille?26:o.id][3],depth=cat[o.id][2]
  const left=o.x-width/2,right=o.x+width/2
  const y=roof||ceiling?(o.z||0)-depth/2:o.bottom+(cat[o.id][3]-height)/2
  const top=y+(roof||ceiling?depth:height)
  return [{...o,i,left,right,y,top,roof,ceiling,edge:end?D:L,at:faces[o.wall]}]
 })
 const groups=new Map()
 for(const o of visible){
  const {left,right,y,top,at,roof,ceiling,i}=o
  const priority=i===focus?6:3
  const delta=(u,v)=>at(u,v).map((n,j)=>n-at(0,0)[j])
  const baseline=roof||ceiling?top:y
  dimension(at(left,baseline),at(right,baseline),delta(0,(roof||ceiling) ? .09 : -.09),format(right-left),'part',priority)
  if(!ceiling)dimension(at(right,y),at(right,top),delta(.09,0),format(top-y),'part',priority)
  if(!roof&&!ceiling&&i===focus&&y>.15){
   dimension(at(left,0),at(left,y),delta(-.11,0),format(y),'gap',5)
  }
  if(roof&&i===focus){
   const offset=o.x>0?-.17:.17
   const edge=offset<0?left:right
   for(const [a,b] of [[-D,y],[top,D]])dimension(at(edge,a),at(edge,b),[offset,.025,0],format(b-a),'gap',4)
  }
  if(!groups.has(o.wall))groups.set(o.wall,[])
  groups.get(o.wall).push(o)
 }
 for(const row of groups.values()){
  const {edge,at,roof,ceiling}=row[0]
  const level=roof||ceiling?D+pad:-pad
  const delta=at(0,level).map((n,j)=>n-at(0,roof||ceiling?D:0)[j])
  const pairs=new Set()
  for(const o of row){
   let left=-edge,right=edge
   for(const v of row){
    if(v===o||(v.y>=o.top||v.top<=o.y))continue
    if(v.right<=o.left)left=Math.max(left,v.right)
    if(v.left>=o.right)right=Math.min(right,v.left)
   }
   for(const [a,b] of [[left,o.left],[o.right,right]]){
    const key=a+'_'+b
    if(pairs.has(key)||b-a<.001)continue
    pairs.add(key)
    const baseY=roof||ceiling?D:0
    dimension(at(a,baseY),at(b,baseY),delta,format(b-a),'gap',o.i===focus?4:2)
   }
  }
 }
 const compact=w<540,lh=compact?18:22,used=[...blocked]
 let lines='',labels=''
 for(const s of segments.sort((a,b)=>b.priority-a.priority||b.len-a.len)){
  const {p,q,u,v,m,label,kind,nx,ny}=s
  const lw=Math.ceil(label.length*(compact?5.8:6.8))+14
  const steps=s.len<lw+10?[1,-1,2,-2,0,3,-3,4,-4]:[0,1,-1,2,-2,3,-3,4,-4]
  let pos
  for(const step of steps){
   const shift=step*(Math.abs(nx)*(lw-lh)+lh+5)
   const x=m[0]+nx*shift,y=m[1]+ny*shift
   if(x<lw/2+3||x>w-lw/2-3||y<lh/2+3||y>h-lh/2-3)continue
   if(used.some(r=>Math.abs(r.x-x)<(r.w+lw)/2+4&&Math.abs(r.y-y)<(r.h+lh)/2+3))continue
   pos={x,y,w:lw,h:lh};used.push(pos);break
  }
  if(!pos)continue
  const tick=a=>'M'+pixel([a[0]-nx*4,a[1]-ny*4])+'L'+pixel([a[0]+nx*4,a[1]+ny*4])
  const {x:cx,y:cy}=pos
  lines+='<g class="'+kind+'"><path class="extension" d="M'+pixel(p)+'L'+pixel(u)+'M'+pixel(q)+'L'+pixel(v)+'M'+pixel(m)+'L'+pixel([cx,cy])+'"/><path d="M'+pixel(u)+'L'+pixel(v)+tick(u)+tick(v)+'"/></g>'
  labels+='<g class="'+kind+'" transform="translate('+pixel([cx,cy])+')"><rect x="'+(-lw/2)+'" y="'+(-lh/2)+'" width="'+lw+'" height="'+lh+'" rx="5"/><text text-anchor="middle" dy=".35em">'+label+'</text></g>'
 }
 return '<svg role="img" aria-label="Dimensions in feet and inches" viewBox="0 0 '+w+' '+h+'">'+lines+labels+'</svg>'
}
// Outline of a part on its wall plane, in model space, so the selection
// follows the camera's perspective instead of a screen-aligned box.
export function partFace(o,base,cat){
 const L=cat[base][1]/2,H=cat[base][3],D=1.22,lift=.012
 const at={
  A:(u,v)=>[u,v,D+lift], B:(u,v)=>[u,v,-D-lift], E:(u,v)=>[-L-lift,v,u],
  Cargo:(u,v)=>[L+lift,v,-u], Interior:(u,v)=>[u,v,-D+.08],
  Roof:(u,v)=>[u,H+lift,v], Ceiling:(u,v)=>[u,H-.08,v]
 }[o.wall]
 if(!at)return null
 const flat=o.wall==='Roof'||o.wall==='Ceiling'
 const width=cat[o.grille?26:o.id][1],height=cat[o.grille?26:o.id][3],depth=cat[o.id][2]
 const left=o.x-width/2,right=o.x+width/2
 const y=flat?(o.z||0)-depth/2:o.bottom+(cat[o.id][3]-height)/2
 const top=y+(flat?depth:height)
 return [at(left,y),at(right,y),at(right,top),at(left,top)]
}
