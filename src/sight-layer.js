import { StreetActors,streetDecks,streetPlan,crosswalkModel,terminal,drape } from './sight-engine.js'
import * as T from 'three'
import { paintGrid } from './sight-state.js'

function lines(group,n,color,opacity=1){
  const geo=new T.BufferGeometry()
  const coords=new T.BufferAttribute(new Float32Array(n*6),3)
  geo.setAttribute('position',coords)
  const mesh=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:false}))
  mesh.frustumCulled=false
  mesh.renderOrder=6
  group.add(mesh)
  return coords
}
function shape(group,geo,color,x,y,z){
  const obj=new T.Mesh(geo,new T.MeshBasicMaterial({color}))
  obj.position.set(x,y,z)
  group.add(obj)
  return obj
}
function camera(group,i,bounds,first){
  const c=i?0x3689ff:0x11d3a6
  const edges=lines(group,60,c,.95)
  const base=new T.Group()
  group.add(base)
  if(i||first.lens==='fixed'){
    shape(base,new T.CylinderGeometry(.64,1.08,1.02,12),0xe4eeff,0,.4,0)
    shape(base,new T.SphereGeometry(.8,16,10),c,0,-.25,0)
    shape(base,new T.SphereGeometry(.3,10,8),0x152a47,0,-.27,-.69)
  }else{
    shape(base,new T.BoxGeometry(1.74,.7,2.5),0xe8f5f0,0,0,0)
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const arm=shape(base,new T.BoxGeometry(.38,.32,2.5),c,sx*.97,0,sz*1.17)
      arm.rotation.y=sx*sz*.78
      shape(base,new T.CylinderGeometry(1.14,1.14,.17,18),0x152634,sx*1.8,.32,sz*2.16)
    }
    shape(base,new T.SphereGeometry(.76,12,8),c,0,-.48,-.42)
  }
  const mask=edges.array
  return function place(lens,enabled){
    base.visible=enabled
    if(!enabled){mask.fill(0);edges.needsUpdate=true;return}
    const [x,z,h]=lens.position
    base.position.set(x,h,z);base.rotation.y=-lens.yaw*Math.PI/180
    const [l,t,r,b]=bounds
    const path=lens.outline.map(([a,c,y])=>{
      if(x<l||x>r||z<t||z>b)return [a,c,y]
      const f=Math.min(1,
        a<l?(l-x)/(a-x):a>r?(r-x)/(a-x):1,
        c<t?(t-z)/(c-z):c>b?(b-z)/(c-z):1)
      return [x+(a-x)*f,z+(c-z)*f,h+(y-h)*f]
    })
    let j=0
    function segment(a,b) {
      edges.setXYZ(j++,a[0],Math.max(.94,a[2]),a[1])
      edges.setXYZ(j++,b[0],Math.max(.94,b[2]),b[1])
    }
    for(let k=0;k<path.length;k++){
      segment(path[k],path[(k+1)%path.length])
      if(k%4===0)segment(lens.position,path[k])
    }
    edges.needsUpdate=true
  }
}
function subject(group,kind,dense){
  const obj=new T.Group()
  group.add(obj)
  if(!StreetActors){
  if(kind==='person'){
    shape(obj,new T.SphereGeometry(.22,10,8),0xffdfac,0,1.52,0)
    shape(obj,new T.CapsuleGeometry(.24,.54,3,10),0xff8d36,0,.96,0)
    for(const x of [-.13,.13])shape(obj,new T.BoxGeometry(.15,.56,.21),0x1a3547,x,.28,0)
  }else if(kind==='robot'){
    shape(obj,new T.BoxGeometry(.62,.5,.7),0xf3faff,0,.38,0)
    shape(obj,new T.BoxGeometry(.49,.22,.38),0x2e77bc,0,.5,-.23)
    shape(obj,new T.CylinderGeometry(.14,.14,.1,10),0x193344,0,.7,0)
    for(const x of [-.28,.28])for(const z of [-.2,.2])
      shape(obj,new T.SphereGeometry(.13,8,6),0x172a34,x,.17,z)
  }else{
    const length=kind==='car'?4.52:8
    shape(obj,new T.BoxGeometry(1.87,.85,length),0xeef3f7,0,.63,0)
    shape(obj,new T.BoxGeometry(1.59,.51,length*.6),0x31516a,0,1.22,.02)
    shape(obj,new T.BoxGeometry(1.44,.08,length*.44),0xf2f6f9,0,1.48,0)
  }
  }
  const halo=shape(obj,new T.RingGeometry(2.72,2.95,60),0xffffff,0,.075,0)
  const shade=shape(obj,new T.CircleGeometry(1,24),0x0c1823,0,.045,0)
  shade.rotation.x=-Math.PI/2
  shade.material.transparent=true;shade.material.opacity=.53
  shade.material.depthWrite=false;shade.renderOrder=5
  const size=kind==='robot'?[.41,.5]:kind==='person'?[.38,.47]:[1.31,2.57]
  shade.scale.set(size[0],size[1],1)
  halo.rotation.x=-Math.PI/2
  halo.material.depthWrite=false
  halo.material.transparent=true
  halo.renderOrder=7
  // The halo and camera markers are map symbols at this scale.
  return function update(a,dual,selected,near){
    obj.visible=!!a
    if(!a)return
    const small=kind==='person'||kind==='robot'||kind==='bike'
    const footprint=small?(selected?.49:.215):kind==='bus'?1.16:.75
    halo.scale.setScalar(near?size[1]*.58:dense?footprint:selected?1.44:1)
    halo.material.opacity=near?.82:selected?1:dense?.79:.83
    const [x,z,h]=a.position
    obj.position.set(x,h+(a.elevated?.09:.503),z)
    obj.rotation.y=-a.yaw*Math.PI/180
    halo.material.color.setHex(selected?0xffbe5b:a.visibility[0]==='in-view'?0x3fffd4:
      dual&&a.visibility[1]==='in-view'?0x87ccff:0xff883e)
  }
}
function roadMarkers(group,road){
  streetDecks(road.decks,group,true)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(road.points.flatMap(p=>[p.x,p.floor+.35,p.z]),3))
  const values=new T.BufferAttribute(new Float32Array(road.points.length*3),3)
  geometry.setAttribute('color',values)
  const ink=new T.Color()
  const mat=new T.PointsMaterial({vertexColors:true,size:3.4,sizeAttenuation:false,transparent:true,depthWrite:false})
  const mesh=new T.Points(geometry,mat)
  mesh.renderOrder=7
  group.add(mesh)
  return (data,dual,near)=>{
    mat.opacity=near?.3:.95
    data.labels.forEach((code,i)=>{
      const a=code%3,b=dual?Math.floor(code/3):0
      ink.setHex(a===1?b===1?0x9fffff:0x28dbb6:b===1?0x578dff:a===2||b===2?0xff8546:0x263649)
      values.setXYZ(i,ink.r,ink.g,ink.b)
    })
    values.needsUpdate=true
  }
}
export function sightLayer(scene,first,study){
  const root=new T.Group()
  scene.add(root)
  const [x,z,X,Z]=first.bounds
  const junction=study?.streetPlan
  const crossing=!!study?.crossing
  const depot=!!study?.depot||crossing
  let exterior,section
  if(depot){
    root.position.y=.51
    exterior=new T.Group()
    section=new T.Group()
    const render=crossing?crosswalkModel:terminal
    render(study,exterior,true)
    const buildings=study.buildings.filter(row=>row[3]<3.08)
      .map(([h,p,k,y,id])=>[Math.min(h,3.08),p,k,y,id])
    render({...study,buildings,section:3.08},section,true)
    section.visible=false
    root.add(exterior,section)
  }
  if(junction&&streetPlan)streetPlan(root,study,true,.445)
  const road=first.road&&roadMarkers(root,first.road)
  const {w,h}=first.surface||{w:1,h:1}
  const texture=new T.DataTexture(new Uint8Array(w*h*4),w,h)
  texture.colorSpace=T.SRGBColorSpace
  texture.minFilter=texture.magFilter=T.NearestFilter
  const surface=depot?drape(new T.PlaneGeometry(X-x,Z-z,w,h),study,first.bounds):new T.PlaneGeometry(X-x,Z-z)
  const screen=new T.Mesh(surface,new T.MeshBasicMaterial({
    map:texture,depthWrite:false,transparent:true,
  }))
  screen.rotation.x=-Math.PI/2
  screen.position.set((x+X)/2,depot?.082:.515,(z+Z)/2)
  screen.renderOrder=4
  root.add(screen)
  screen.visible=!road
  const box=lines(root,4,0xf4faf9)
  const p=[[x,z],[x,Z],[X,Z],[X,z]]
  p.forEach(([a,b],i)=>{
    const [c,d]=p[(i+1)%4]
    box.setXYZ(2*i,a,1,b);box.setXYZ(2*i+1,c,1,d)
  })
  const place=first.cameras.map((_,i)=>camera(root,i,first.bounds,first.cameras[i]))
  const actors=new Map()
  const models=StreetActors?new StreetActors(root,first.scene):null
  if(models){
    const sun=new T.DirectionalLight(0xfffaf0,2.04)
    sun.position.set(.52,1,.7)
    root.add(new T.HemisphereLight(0xf0faff,0x92abc1,1.92),sun)
  }
  const modelsById=new Map((study?.tracks||[]).map(p=>[p.id,p]))
  return {
    section(cut){
      if(exterior){exterior.visible=!cut;section.visible=cut}
    },
    update(frame,dual,selected,near,speed){
      screen.material.opacity=near?.26:junction||depot?.56:.94
      if(models){
        const all=frame.tracks.map(({id,kind,position:[x,z,h],yaw})=>({
          id,kind,x,z,yaw,floor:h+(depot?0:road?.04:.481),velocity:speed.get(id)||0
        }))
        models.update({all},selected,()=>true,modelsById,frame.localTime,1,!frame.reference)
      }
      if(road)road(frame.road,dual,near)
      else{
        paintGrid(frame,dual,texture.image.data)
        texture.needsUpdate=true
      }
      frame.cameras.forEach((lens,i)=>place[i](lens,!i||dual))
      for(const draw of actors.values())draw(null)
      for(const a of frame.tracks){
        if(!actors.has(a.id))actors.set(a.id,subject(root,a.kind,first.scene==='tokyo'||junction||depot))
        actors.get(a.id)(road||depot?{...a,elevated:true}:a,dual,a.id===selected,near)
      }
    },
    dispose(){
      root.removeFromParent()
      texture.dispose()
      root.traverse(obj=>{obj.geometry?.dispose();if(obj.material?.map!==texture)obj.material?.map?.dispose();obj.material?.dispose();if(obj.isInstancedMesh)obj.dispose()})
    }
  }
}
