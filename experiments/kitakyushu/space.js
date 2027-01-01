import * as T from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import city from "./center.json" with {type:"json"}
import campus from "./campus.json" with {type:"json"}
import {record,limit} from "./model.js"
const dark={sky:0x192935,base:0x1c3040,building:0x385568,roof:0x678591,lane:0x425767,river:0x1b616e,field:0x254943,mark:0x00786a,shape:0x486373,out:0x627886}
const light={sky:0xd5e3eb,base:0xc2d1d6,building:0x8ba4b4,roof:0xe7f1fa,lane:0xe9f1fa,river:0x6bacc5,field:0x96b7a2,mark:0x9dc2ca,shape:0xc6d6da,out:0x94b1b9}
const rad=Math.PI/180
const col=n=>'#'+n.toString(16).padStart(6,'0')
const unit=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
function triangulated(rings){
 let parts=rings.map(r=>{
   const ps=[]
   for(let i=0;i<r.length;i+=2)ps.push(new T.Vector2(r[i],r[i+1]))
   return ps
 })
 const triangles=T.ShapeUtils.triangulateShape(parts[0],parts.slice(1))
 return {parts,points:parts.flat(),triangles}
}
function geo(list,mat,makeWall=false){
 const vs=[],cs=[],ink=new T.Color()
 function pt(p,h){vs.push(p.x,h,p.y);cs.push(ink.r,ink.g,ink.b)}
 for(const [r,h,c,wallColor] of list){
   if(!r.length||r[0].length<6)continue
   const {parts,points,triangles}=triangulated(r)
   ink.setHex(c)
   for(const [a,b,d]of triangles){
     pt(points[a],h);pt(points[d],h);pt(points[b],h)
   }
   if(!makeWall)continue
   ink.setHex(wallColor)
   for(const ps of parts){
    for(let i=0;i<ps.length;i++){
     const p=ps[i],q=ps[(i+1)%ps.length]
     pt(p,h);pt(q,h);pt(p,0);pt(p,0);pt(q,h);pt(q,0)
    }
   }
 }
 const shape=new T.BufferGeometry()
 shape.setAttribute("position",new T.Float32BufferAttribute(vs,3))
 shape.setAttribute("color",new T.Float32BufferAttribute(cs,3))
 if(!mat.isMeshBasicMaterial)shape.computeVertexNormals()
 const obj=new T.Mesh(shape,mat)
 obj.receiveShadow=true;obj.castShadow=makeWall
 return obj
}
function buildModel(urban,area,clr){
 const base=new T.Group()
 const floor=new T.Mesh(new T.PlaneGeometry(4800,4400),new T.MeshLambertMaterial({color:clr.sky}))
 floor.rotation.x=-Math.PI/2;floor.position.y=-.12;floor.receiveShadow=true;base.add(floor)
 const cart=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const [w,h]=area.size
 const layers=[[[[-w,-h,w,-h,w,h,-w,h]],0,clr.base]]
 for(const name of ['park','water','roads']){
  const level=name==='park'?.12:name==='water'?.25:.42
  for(const p of area[name])layers.push([p,level,clr[name==='roads'?'lane':name==='water'?'river':'field']])
 }
 base.add(geo(layers,cart))
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.9})
 const regular=area.masses.filter(b=>!b[2]||urban)
 const masses=regular.map(([z,r,id])=>[r,z,id?clr.mark:clr.roof,id?clr.mark:clr.building])
 base.add(geo(masses,mat,true))
 const accent=[]
 if(!urban)record.links.forEach(([,id],i)=>{
  const [h,rs]=area.masses.find(m=>m[2]===id)
  const view=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.76})
  const box=geo([[rs,h,0xffffff,0xffffff]],view,true)
  box.userData.site=i;accent.push(box);base.add(box)
 })
 return {base,accent}
}
const release=obj=>{
 const seen=new Set()
 obj.traverse(child=>{for(const r of [child.material,child.geometry])if(r&&!seen.has(r)){r.dispose();seen.add(r)}})
}
function worldSites(urban,area){
 if(urban)return record.sites.map(([x,z,bearing],i)=>[x,z,i===0?area.anchors['44-659'].h:0,bearing])
 return record.links.map(([,id])=>{let {x,y,h}=area.anchors[id];return[x,y,h,0]})
}
function tower(){
 const root=new T.Group()
 const material=new T.MeshBasicMaterial({color:0x058875})
 const rod=new T.Mesh(new T.CylinderGeometry(3.7,3.7,1,12),material)
 const disk=new T.Mesh(new T.CylinderGeometry(8,8,.8,18),material)
 const ring=new T.Mesh(new T.RingGeometry(10,12,32),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.72}))
 ring.rotation.x=-Math.PI/2;disk.position.y=.7;ring.position.y=1.3
 root.add(disk,rod,ring)
 return {root,rod,disk,ring,material,value:1,to:1}
}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function planPath(rs){return rs.map(r=>'M'+r.join(' ')+'Z').join('')}
export function space(host,north,choose,onMode){
 let area,urban,clr,renderer=null,mode='3d',scene,cam,controls,origin,base,accent,coords=[],nodes=[],pins=[],metrics=[],selected=0
 let w=1,h=1,fit=100,raf=0,work=0,zoom=1,rotation=0,ready=false,down,flatCenter,pan,flatDrag
 const pick=new T.Raycaster(),testP=new T.Vector3(),canvas=document.createElement('canvas')
 const plan=document.createElementNS('http://www.w3.org/2000/svg','svg')
 plan.setAttribute('aria-hidden','true')
 // Reserve vertical one-finger gestures for page scrolling, even when
 // the map fills most of a phone screen. Two fingers stay with the map.
 function embed(surface){
  surface.style.touchAction='pan-y'
  const starts=new Map()
  surface.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch')starts.set(e.pointerId,[e.clientX,e.clientY])
  },true)
  surface.addEventListener('pointermove',e=>{
   const start=starts.get(e.pointerId)
   if(!start||starts.size!==1)return
   const dx=Math.abs(e.clientX-start[0]),dy=Math.abs(e.clientY-start[1])
   if(dx<5||dx<=dy)e.stopImmediatePropagation()
   else starts.set(e.pointerId,null)
  },true)
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
   surface.addEventListener(type,e=>starts.delete(e.pointerId),true)
  }
  surface.addEventListener('touchmove',e=>{
   if(e.touches.length>1&&e.cancelable)e.preventDefault()
  },{passive:false})
 }
 embed(plan)
 const overlay=plan.cloneNode(false)
 overlay.style.pointerEvents="none"
 overlay.classList.add("liveOverlay")
 const paths=[]
 function stroke(type){
   const path=document.createElementNS(overlay.namespaceURI,"path")
   path.setAttribute("class",type);overlay.append(path)
   return path
 }
 const beams=[stroke("ray back"),stroke("ray teal"),stroke("ray back"),stroke("ray gold")]
 const heads=[stroke("tip teal"),stroke("tip gold")]
 const flow=[stroke("dots"),stroke("dots")]
 const markers=document.getElementById('markers')
 host.replaceChildren(canvas,plan,overlay,markers)
 const get=(m)=>m==='3d'&&!!renderer
 const invalidate=(k=2)=>{work=Math.max(work,k);if(!raf&&ready)raf=requestAnimationFrame(draw)}
 const shine=()=>{
  if(!renderer)return
  renderer.shadowMap.needsUpdate=true
 }
 try{
  const ctx=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false})
  if(ctx){
   renderer=new T.WebGLRenderer({canvas,context:ctx,antialias:true})
   renderer.setPixelRatio(Math.min(2,devicePixelRatio||1))
   renderer.shadowMap.enabled=true
   renderer.shadowMap.type=T.PCFSoftShadowMap
   renderer.shadowMap.autoUpdate=false
   scene=new T.Scene()
   cam=new T.PerspectiveCamera(37,1,4,6800)
   scene.add(new T.HemisphereLight(0xf4f9ff,0xc0cfe4,1.76))
   const sun=new T.DirectionalLight(0xfff6ed,1.94)
   sun.position.set(-420,740,480);sun.castShadow=true
   sun.shadow.mapSize.set(1536,1536)
   Object.assign(sun.shadow.camera,{left:-695,right:695,top:695,bottom:-695,near:10,far:2100})
   sun.shadow.camera.updateProjectionMatrix()
   sun.shadow.bias=-.00034;sun.shadow.normalBias=.38;sun.shadow.radius=2
   scene.add(sun)
   controls=new OrbitControls(cam,host)
   embed(host)
   controls.minPolarAngle=.035;controls.maxPolarAngle=71*rad
   controls.enableDamping=!reduced()
   controls.dampingFactor=.17;controls.rotateSpeed=.72;controls.zoomSpeed=.82
   controls.screenSpacePanning=false;controls.addEventListener('change',()=>invalidate())
   // A drag can start on a label. Keep the original point for a tap,
   // since the orbit controller captures the pointer on the map itself.
   host.addEventListener("pointerdown",e=>{
    const pin=e.target.closest(".pin")
    down=mode==='3d'&&e.isPrimary&&e.button===0?[e.clientX,e.clientY,pin]:null
   })
   host.addEventListener("pointercancel",()=>{down=null})
   host.addEventListener("pointerup",e=>{
    const start=down
    down=null
    if(!start||mode!=='3d'||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return
    if(start[2]){
     const index=pins.indexOf(start[2])
     if(index>=0)choose(index)
     return
    }
    const r=canvas.getBoundingClientRect()
    pick.setFromCamera({x:(e.clientX-r.left)/w*2-1,y:1-(e.clientY-r.top)/h*2},cam)
    const hits=pick.intersectObjects(accent,false)
    if(hits.length)choose(hits[0].object.userData.site)
    down=null
   })
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;mode='plan';view(mode)})
  }
 }catch{renderer=null}
 if(!renderer)mode='plan'
 function createPlan(){
  let markup=''
  function shape(d,color,more=''){return '<path fill-rule="evenodd" d="'+d+'" fill="'+col(color)+'" '+more+'/>'}
  for(const [key,color]of [['park',clr.field],['water',clr.river],['roads',clr.lane]])markup+=shape(area[key].map(planPath).join(''),color)
  const chosen=area.masses.filter(b=>b[2])
  const plain=area.masses.filter(b=>!b[2]).map(b=>planPath(b[1])).join('')
  markup+=shape(plain,clr.shape,'stroke="'+col(clr.out)+'" stroke-width=".7"')
  chosen.forEach(([,p,id])=>{
   const n=record.links.findIndex(([,i])=>id===i)
   markup+=shape(planPath(p),clr.mark,'data-site="'+n+'"')
  })
  plan.innerHTML=markup
  plan.style.background=col(clr.base)
  plan.style.cursor='grab'
 }
 function makePins(){
  coords=worldSites(urban,area)
  paths.forEach(p=>p.remove())
  paths.length=0
  coords.forEach(()=>paths.push(stroke("callout")))
  nodes.forEach(i=>{scene.remove(i.root);release(i.root)})
  nodes=[]
  if(renderer)nodes=coords.map(([x,z,h])=>{
    const q=tower();q.root.position.set(x,h+.8,z);scene.add(q.root);return q
  })
 }
 function planView(){
  const viewW=w/(fit*zoom),viewH=h/(fit*zoom)
  plan.setAttribute('viewBox',[pan[0]-viewW*.5,pan[1]-viewH*.5,viewW,viewH].join(' '))
 }
 const zoomFactor=()=>{
  if(urban)return Math.min(w/790,h/810)
  return Math.min(w/605,h/472)
 }
 function reset(){
  zoom=1;rotation=0;pan=[...flatCenter]
  if(renderer){
   controls.enableDamping=false;controls.reset()
   const half=cam.fov*.5*rad
   const distance=(h/zoomFactor())*.5/Math.tan(half)*.95
   const angle=urban?-.23:-.43
   const slant=urban?.68:.83
   controls.target.set(...origin)
   cam.position.set(Math.sin(angle)*Math.sin(slant),Math.cos(slant),Math.cos(angle)*Math.sin(slant)).multiplyScalar(distance).add(controls.target)
   controls.minDistance=120;controls.maxDistance=distance*2.5
   cam.lookAt(controls.target);controls.update()
   controls.enableDamping=!reduced()
  }
  fit=zoomFactor();planView();invalidate(3)
 }
 function resize(){
  const nw=Math.max(1,host.clientWidth),nh=Math.max(1,host.clientHeight)
  if(nw===w&&nh===h&&ready)return
  w=nw;h=nh
  if(renderer){
   cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setSize(w,h,false)
  }
  if(ready)reset()
 }
 new ResizeObserver(resize).observe(host)
 function view(name,keep=false){
  mode=get(name)?'3d':'plan'
  if(controls)controls.enabled=mode==='3d'
  canvas.style.display=mode==='3d'?'block':'none'
  plan.style.display=mode==='plan'?'block':'none'
  onMode(mode,!!renderer)
  if(!keep)reset()
  invalidate(3)
 }
 function load(kind,darkMode,p,requested=mode){
  ready=false;pins=p
  const same=area&&urban===(kind==='center')
  urban=kind==='center';area=urban?city:campus;clr=darkMode?dark:light
  origin=urban?[0,10,31]:[115,7,-63];flatCenter=urban?[0,26]:[125,-55]
  if(renderer){
   if(base){scene.remove(base);release(base)}
   const model=buildModel(urban,area,clr);base=model.base;accent=model.accent
   scene.add(base);scene.background=new T.Color(clr.sky);shine()
  }
  createPlan();makePins();resize();ready=true;view(requested,!!same)
 }
 function refresh(items,chosen){
  metrics=items;selected=chosen
  items.forEach((d,i)=>{
   const color=d.empty?clr.out:d.warm?0xe36b25:d.main?0x008575:0x208f9e
   const m=nodes[i]
   if(m){
    m.to=d.empty?3:(urban?9+95*d.f:14+42*d.f)
    m.material.color.setHex(color);m.ring.visible=i===chosen
    m.ring.material.color.setHex(d.warm?0xf69241:0x00b6a3)
    if(!urban&&accent[i]){
     accent[i].material.color.setHex(color)
     accent[i].material.emissive.setHex(color).multiplyScalar(i===chosen?.36:.11)
    }
   }
   if(!urban)plan.querySelector('[data-site="'+i+'"]')?.setAttribute('fill',col(color))
  })
  invalidate(reduced()?2:22)
 }
 function project(x,y,z){
  if(mode==='plan')return[(x-pan[0])*fit*zoom+w/2,(z-pan[1])*fit*zoom+h/2,true]
  const p=testP.set(x,y,z).project(cam)
  return [(p.x+1)*w/2,(1-p.y)*h/2,p.z<1&&p.z>=-1]
 }
 function draw(ts){
  raf=0;if(!ready)return
  work--
  if(mode==='3d'){
   const changed=controls.update()
   if(changed)work=Math.max(work,2)
   rotation=controls.getAzimuthalAngle()
   nodes.forEach((m,i)=>{
    m.value+=reduced()?m.to-m.value:(m.to-m.value)*.26
    if(Math.abs(m.to-m.value)<.1)m.value=m.to
    m.rod.scale.y=m.value;m.rod.position.y=m.value/2
    if(i===selected&&!reduced()){const f=(ts%1800)/1800;m.ring.scale.setScalar(1+f*1.6);m.ring.material.opacity=.85*(1-f)}
   })
   renderer.render(scene,cam)
  }else{rotation=0;planView()}
  north.style.transform='rotate('+rotation+'rad)'
  updatePins()
  if(!document.hidden&&work>0)invalidate(0)
 }
 function animateDirections(used){
  const v=metrics[selected]
  if(!v)return
  const [x,z,bearingBase,degree]=coords[selected]
  const [a,b,ok]=project(x,bearingBase+2,z)
  const tb=degree*rad
  const [r,t]=project(x+Math.sin(tb)*35,bearingBase+2,z-Math.cos(tb)*35)
  const phi=Math.atan2(t-b,r-a)
  const cx=Math.cos(phi),cy=Math.sin(phi)
  for(let j=0;j<2;j++){
    const line=[beams[2*j],beams[2*j+1],heads[j],flow[j]]
    const hide=!ok||v.empty||!urban||!v.dirs[j]||a<7||a>w-7||b<6||b>h-6
    for(const path of line)path.style.display=hide?'none':''
    if(hide)continue
    const forward=j?-1:1
    const u=cx*forward,d=cy*forward
    const len=(w<450?34:54)*(v.dirs[j]/Math.max(...v.dirs))**.5+8
    const startX=a+u*6, startY=b+d*6
    const x2=a+u*(len-4),y2=b+d*(len-4)
    for(let k=1;k<=4;k++){
      used.push([a+u*len*k/4,b+d*len*k/4,13,13])
    }
    const path='M'+startX+','+startY+'L'+x2+','+y2
    for(const el of [line[0],line[1],line[3]])el.setAttribute('d',path)
    line[2].setAttribute('d','M'+(x2+u*8)+','+(y2+d*8)+'L'+(x2-d*6-u*2)+','+(y2+u*6-d*2)+'L'+(x2+d*6-u*2)+','+(y2-u*6-d*2)+'Z')
  }
 }
 function updatePins(){
  if(!metrics.length||metrics.length!==pins.length)return
  const used=[]
  animateDirections(used)
  const order=coords.map((_,i)=>i).sort((a,b)=>(b===selected)-(a===selected)||Number(metrics[a].empty)-Number(metrics[b].empty)||metrics[b].f-metrics[a].f)
  if(urban&&!metrics[selected].empty){
    const [x,z,b,d]=coords[selected]
    const [u,v]=project(x,b+2,z)
    used.push([u,v,17,17])
  }
  for(const i of order){
   const [x,z,b]=coords[i],pin=pins[i],self=i===selected
   const [sx,sy,seen]=project(x,b+(mode==='3d'?nodes[i].value:0)+1,z)
   const mw=pin.offsetWidth||25,mh=pin.offsetHeight||24
   const visible=seen&&sx>=-6&&sx<w+6&&sy>=-4&&sy<h+6
   const lead=paths[i]
   lead.style.display='none'
   if(!visible){pin.style.visibility='hidden';continue}
   let best=null
   const lift=urban&&!self?5:mh*.52
   const mx=unit(sx,mw/2+5,w-mw/2-6),my=unit(sy-lift,mh/2+6,h-mh/2-53)
   const step=urban?16:24
   for(let radius=0;radius<=5&&!best;radius++){
    const n=radius===0?1:12
    for(let t=0;t<n;t++){
     const theta=(t/n-.25)*Math.PI*2
     const px=mx+Math.cos(theta)*radius*step
     const py=my+Math.sin(theta)*radius*step
     if(px-mw/2<4||px+mw/2>w-4||py-mh/2<4||py+mh/2>h-48)continue
     if(py-mh/2<52&&(px-mw/2<112||px+mw/2>w-46))continue
     if(used.some(r=>Math.abs(r[0]-px)<(mw+r[2])*.5+3&&Math.abs(r[1]-py)<(mh+r[3])*.5+3))continue
     best=[px,py];break
    }
   }
   if(!best&&!self){pin.style.visibility='hidden';continue}
   const [px,py]=best||[mx,my]
   pin.style.visibility='visible';pin.style.transform='translate('+px.toFixed(1)+'px,'+py.toFixed(1)+'px)'
   pin.style.zIndex=self?14:metrics[i].empty?1:2
   if(Math.hypot(px-sx,py-sy)>10){
    lead.style.display=''
    lead.setAttribute('d','M'+sx+','+sy+'L'+px+','+py)
   }
   used.push([px,py,mw,mh])
  }
 }
 function edit(action){
  if(action==='home'){reset();return}
  if(mode==='plan'){
   zoom=limit(zoom*(action==='plus'?1.3:1/1.3),.58,7)
  }else{
   if(action==='left'||action==='right'){
    const offset=cam.position.clone().sub(controls.target)
    offset.applyAxisAngle(new T.Vector3(0,1,0),(action==='left'?1:-1)*Math.PI/9)
    cam.position.copy(controls.target).add(offset)
   }else cam.position.sub(controls.target).multiplyScalar(action==='plus'?.8:1.25).add(controls.target)
   controls.update()
  }
  invalidate()
 }
 plan.addEventListener('pointerdown',e=>{
  plan.setPointerCapture(e.pointerId);flatDrag=[e.clientX,e.clientY,...pan,Number(e.target.dataset.site??-1)]
 })
 plan.addEventListener('pointermove',e=>{
   if(!flatDrag)return
   pan=[flatDrag[2]-(e.clientX-flatDrag[0])/(fit*zoom),flatDrag[3]-(e.clientY-flatDrag[1])/(fit*zoom)]
   invalidate()
 })
 plan.addEventListener('pointerup',e=>{
   if(flatDrag&&Math.hypot(e.clientX-flatDrag[0],e.clientY-flatDrag[1])<5&&flatDrag[4]>=0)choose(flatDrag[4])
   flatDrag=null
 })
 plan.addEventListener('pointercancel',()=>flatDrag=null)
 plan.addEventListener('wheel',e=>{e.preventDefault();edit(e.deltaY<0?'plus':'minus')},{passive:false})
 return {load,view,refresh,edit,count:()=>area.objects}
}
