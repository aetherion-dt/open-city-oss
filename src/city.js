import { towerSkin } from './jamsil.js'
import { hipRoof } from './roofline.js'
import { parkland, coverTexture, groundCover } from './neighbourhood'
import { photoTransfer } from './drape'
import { elevation, articulation } from './elevation'
import { waterSurface } from './water'
import { avenues, onRoad } from './avenue'
import { canopy, crownGeometry } from './streetscape'
import { traffic } from './street'
import { finishes, bounce } from './materials'

import { tiers, districtMap, reflection, spaced } from './district'
import { roofs } from './architecture'
import * as T from 'three'
import { plateShader } from './optics'
import { plate, radialUV } from './film'
import { projector } from './window'
import {
  cover,
  region,
  grade,
  relief,
  map,
  landscape,
  regional,
  ground,
  blocks,
} from './region'
import groundImg from '../data/ground.jpg'
export { map }
let seed = 82746
const rand = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const vec = (a) => {
  let v = []
  for (let i = 0; i < a.length - 1; i += 2)
    v.push(new T.Vector2(a[i], a[i + 1]))
  return v
}
export function createCity(scene, camera, civic = false) {
  const landmark = civic && region.id === 'sel'
  const shellPart = ([id]) =>
    [
      '635073469',
      '635073470',
      '635073462',
      '888605470',
      '879798716',
      '888605471',
      '879798717',
      '888605472',
      '879571752',
      '879571750',
      '888605473',
    ].includes(id)
  const visual = landmark
    ? { ...map, b: map.b.filter((b) => !shellPart(b)) }
    : map
  // Art direction for the bundled districts. Custom regions use a
  // neutral palette so material colours do not imply a measured survey.
  const palette = {
    sf: [1.13, 0.994, 0.88],
    nyc: [1.1, 0.965, 0.918],
    tyo: [0.985, 1.023, 1.056],
    sel: [1.012, 1.034, 1.062],
    sin: [0.923, 1.035, 1.028],
  }[region.id] || [1, 1, 1]
  const U = {
    palette: { value: new T.Vector3(...palette) },
    quality: { value: 1 },
    tableClip: { value: false },
    tableWorld: { value: new T.Matrix4() },
    study: { value: false },
    inspection: { value: new T.Vector3() },
    edition: { value: 0 },
    civicLens: { value: 0 },
    sunDepth: { value: null },
    contextVisible: { value: !!cover },
    coreRadius: { value: region.width * 0.5 },
    cover: { value: cover ? coverTexture(cover) : null },
    district: { value: districtMap(map) },
    heights: { value: null },
    lightVP: { value: new T.Matrix4() },
    plate,
    radialUV,
    projectionPhoto: { value: projector(T) },
    drape: { value: 0 },
    photoDepth: { value: null },
    photoEye: { value: new T.Vector3() },
    hasPlate: { value: 0 },
    clock: { value: 0 },
    day: { value: 0.13 },
    rise: { value: 1 },
    flow: { value: 1 },
    pick: { value: -2 },
    truth: { value: 0 },
    analytics: { value: 0 },
    siteMask: { value: new T.Vector3(0, 0, 0) },
    omitted: { value: -1 },
    cut: { value: 10000 },
    cameraCut: { value: 10000 },
    isolate: { value: -1 },
    heat: {
      value: new T.DataTexture(
        new Uint8Array(map.b.length * 4),
        map.b.length,
        1,
      ),
    },
    sun: { value: new T.Vector3(-0.36, 0.096, -0.93).normalize() },
    mirror: { value: null },
    size: { value: new T.Vector2() },
    base: { value: null },
  }
  U.displayPixels = U.size
  U.modelEdge = U.coreRadius
  U.heat.value.needsUpdate = true
  const base = `
const bool districtScene=${regional ? 'true' : 'false'};
uniform bool study;
uniform float quality,clock,day,rise,flow,pick,truth,civicLens,edition;
uniform vec3 sun,palette;
uniform sampler2D sunDepth;uniform mat4 lightVP;
float lighting(vec3 p){
 vec3 q=(lightVP*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(q.x-.5),abs(q.y-.5))>.499||rise<.98)return 1.;
 if (quality<.5) return smoothstep(-.0005,.00016,texture2D(sunDepth,q.xy).x-q.z+.00033);
 float light=0.;
 for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
  float d=texture2D(sunDepth,q.xy+vec2(float(a),float(b))*.000233).x;
  light+=smoothstep(-.00048,.00012,d-q.z+.00033);
 }
 return light/9.;
}
float rng(vec2 v){vec3 p=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec2 st){vec2 i=floor(st),f=fract(st);f=f*f*(3.-2.*f);return mix(mix(rng(i),rng(i+vec2(1.,0)),f.x),mix(rng(i+vec2(0,1)),rng(i+vec2(1)),f.x),f.y);}
float haze(){return smoothstep(-1.,-.02,day);}
vec3 horizon(vec3 d){
 float s=pow(max(dot(normalize(vec3(d.x,.05,d.z)),sun),0.),4.);
 vec3 sky=mix(vec3(.76,.49,.505),vec3(1.,.66,.365),s);
 if(districtScene)sky=mix(vec3(.455,.57,.746),vec3(1.,.665,.45),pow(s,1.55));
 sky=mix(sky,vec3(.73,.82,.86),max(day,0.));
 if(districtScene)return mix(vec3(.095,.146,.268)+s*vec3(.071,.03,.018),sky,haze());
 return mix(vec3(.155,.206,.355)+s*vec3(.35,.156,.045),sky,haze());
}
vec3 fog(vec3 c,vec3 p){
 vec3 v=p-cameraPosition;float l=length(v);
 vec3 ray=v/max(.01,l);
 float alignment=max(dot(ray,sun),0.);
 // Analytic average of an exponential dust layer along the eye ray.
 float slope=v.y*.0042;
 float density=exp(-max(0.,cameraPosition.y)*.0042)*
   (abs(slope)<.001?1.:(1.-exp(-slope))/slope);
 float depth=max(.0,l-36.)*(.000106+.00032*clamp(density,0.,1.));
 depth*=1.+3.8*smoothstep(1450.,5100.,l);
 float gold=(1.-max(day,0.))*haze();
 float scatter=pow(alignment,9.)*gold;
 vec3 h=mix(vec3(.074,.129,.25),horizon(ray),.34+.48*haze());
 h=mix(h,horizon(ray),smoothstep(1600.,4400.,l)*.95);
 h+=vec3(.32,.18,.074)*scatter;
 if(districtScene){
   h=mix(vec3(.065,.104,.192),mix(vec3(.5,.6,.79),vec3(1.,.67,.46),pow(alignment,7.)),haze());
   depth+=smoothstep(580.,2350.,l)*(.46+.52*haze());
   // The observation camera looks through a thinner vertical column of air.
   float groundRange=length(v.xz);
   depth=mix(depth,depth*(.42+.58*smoothstep(700.,3300.,groundRange)),civicLens);
   h+=civicLens*vec3(.13,.055,.012)*gold*pow(alignment,3.);
   h=mix(h,h*vec3(1.13,.98,.89),civicLens*gold);
   h=mix(h,vec3(.59,.72,.84),.37*max(0.,day));
   h=mix(h,horizon(ray),smoothstep(1450.,4100.,l));
   c*=mix(vec3(1.),vec3(1.06,1.025,.985),civicLens*haze());
 }
 if(study){
   float l=dot(c,vec3(.27,.58,.15));
   vec3 porcelain=mix(vec3(.22,.29,.32),vec3(.99,.917,.77),smoothstep(.0,.87,l))*.89+.11*c;
   vec3 midnight=mix(vec3(.026,.064,.131),vec3(.29,.42,.54),smoothstep(.0,.6,l));
   midnight+=.28*c+vec3(.67,.36,.094)*smoothstep(.34,.93,l);
   return mix(midnight,porcelain,smoothstep(-.35,.32,day));
 }
 if(edition==2.)return mix(c,vec3(.95,.84,.65),.037);
 if(edition==4.)depth*=.52;
 vec3 extinction=exp(-depth*vec3(.89,1.,1.16)*(1.+.31*scatter));
 return mix(h,c,extinction);
}
`
  const projection = `
uniform sampler2D plate;
${plateShader}
uniform mat4 projectionPhoto;
uniform float drape;uniform float hasPlate;
vec3 facade(vec3 p,vec3 c,float k){
 if(drape<.001)return c;
 vec4 q=projectionPhoto*vec4(p,1.);
 vec2 uv=sourceUV(.5+.5*q.xy/max(.01,q.w));
 vec2 border=min(uv,1.-uv);
 float mask=smoothstep(.0,.07,min(border.x,border.y))*step(1.,q.w);
 // Transfer only broad colour while the sharp image is composited once.
 vec3 pcol=textureLod(plate,uv,3.65).rgb;
 return mix(c,pcol,drape*mask*k*(hasPlate>.5?.12:1.));
}
`
  const mat = (v, f, params = {}) =>
    new T.ShaderMaterial({
      uniforms: U,
      vertexShader: base + v,
      fragmentShader: civic
        ? base +
          `
      uniform bool tableClip;
      uniform vec3 inspection;
      uniform mat4 tableWorld;
      uniform vec2 displayPixels;
      uniform float modelEdge;
      #define main drawSurface
      ` +
          f +
          `
      #undef main
      void main(){
        if(tableClip){
          vec4 at=tableWorld*vec4(gl_FragCoord.xy/displayPixels*2.-1.,gl_FragCoord.z*2.-1.,1.);
          if(max(abs(at.x),abs(at.z))>modelEdge*at.w)discard;
          // Clear a sightline through occluding buildings, leaving the ground intact.
          if(study && inspection.z>0.){
            vec3 p=at.xyz/at.w;
            vec3 target=vec3(inspection.x,10.,inspection.y);
            vec3 axis=normalize(cameraPosition-target);
            vec3 offset=p-target;
            float along=dot(offset,axis);
            if(p.y>3. && along> -9. && length(offset-along*axis)<inspection.z)discard;
          }
        }
        drawSurface();
      }`
        : base + f,
      ...params,
    })
  const add = (g, m) => {
    const ob = new T.Mesh(g, m)
    scene.add(ob)
    ob.frustumCulled = false
    return ob
  }
  const geo = (attrs) => {
    const g = new T.BufferGeometry()
    for (let k in attrs)
      g.setAttribute(k, new T.Float32BufferAttribute(...attrs[k]))
    return g
  }
  const sky = add(
    new T.SphereGeometry(24000, 48, 20),
    mat(
      `varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      `varying vec3 dir;
void main(){
 vec3 d=normalize(dir);float y=max(.0,d.y);float s=distance(d,sun);
 vec3 zen=mix(vec3(.016,.041,.109),mix(vec3(.188,.208,.379),vec3(.069,.388,.67),max(.0,day)),haze());
 vec3 c=mix(horizon(d),zen,1.-exp(-y*4.05));
 vec2 q=d.xz/(y+.15)*vec2(2.1,1.6)+clock*.002;
 float cloud=smoothstep(.38,.87,noise(q)*.45+noise(2.3*q)*.32+noise(6.7*q)*.16+noise(13.*q)*.07);
 float cirrus=noise(q*vec2(5.,7.)+noise(q*2.));
 float gold=haze()*(1.-max(day,0.));
 vec2 high=d.xz/(y+.18)*vec2(2.4,1.7)+vec2(clock*.003,0.);
 float layer=noise(high*.46)*.48+noise(high+cloud*.45)*.25+noise(high*2.8)*.18+noise(high*6.)*.09;
 float veil=smoothstep(.38,.71,layer)*smoothstep(.012,.16,y);
 vec3 cloudBody=mix(vec3(.4,.47,.64),vec3(.96,.68,.56),gold*exp(-s*1.6));
 cloudBody+=vec3(.46,.31,.19)*cirrus*(.48+.52*cloud);
 c=mix(c,cloudBody,veil*haze()*.44);
 c+=vec3(.22,.185,.154)*cloud*(.21+.27*cirrus)*smoothstep(.02,.12,y)*haze();
 c+=vec3(.18,.092,.04)*exp(-y*8.)*(1.-haze())*(.41+.59*cloud);
 c+=vec3(.125,.112,.145)*veil*(1.-haze())*.29;
 c+=vec3(1.,.72,.38)*(.21*exp(-s*4.)+.64*exp(-s*19.)+1.25*(1.-smoothstep(.017,.019,s)))*haze()*(1.-.7*max(.0,day));
 vec2 cell=d.xy*410.;
 c+=.58*smoothstep(.995,1.,rng(floor(cell)))*(1.-haze())*(1.-smoothstep(.0,.33,length(fract(cell)-.5)));
 gl_FragColor=vec4(mix(horizon(d),c,smoothstep(-.01,.07,d.y)),1.);
}`,
      { side: T.BackSide, depthWrite: false },
    ),
  )
  const basicV = `varying vec3 pt;
void main(){pt=position;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`
  let ready = new Promise((resolve, reject) =>
    new T.TextureLoader().load(
      regional ? ground() : groundImg,
      (tex) => {
        U.base.value = tex
        tex.anisotropy = 4
        resolve()
      },
      undefined,
      reject,
    ),
  )
  const floor = relief
    ? new T.PlaneGeometry(3072, 3072, 384, 384)
    : new T.PlaneGeometry(32000, 32000)
  floor.rotateX(-Math.PI / 2)
  if (relief) {
    const p = floor.attributes.position
    for (let i = 0; i < p.count; i++) {
      const extend = (x) => (Math.abs(x) > 1535 ? Math.sign(x) * 16000 : x)
      const x = extend(p.getX(i)),
        z = extend(p.getZ(i))
      p.setXYZ(i, x, grade(x, z), z)
    }
  }
  const terrain = add(
    floor,
    mat(
      basicV,
      projection +
        `varying vec3 pt;uniform sampler2D base,district,cover;uniform float coreRadius;uniform bool contextVisible;
void main(){
 vec2 p=pt.xz;float r=max(abs(p.x),abs(p.y));
 vec3 c=texture2D(base,p*vec2(1.,-1.)/2688.+.5).rgb;
 vec2 b=abs(fract(p/82.)-.5);
 vec3 farc=vec3(.14,.175,.22)+rng(floor(p/82.))*.08;
 farc+=vec3(.28,.17,.06)*smoothstep(.483,.50,max(b.x,b.y));
 c=mix(c,farc,smoothstep(1260.,1350.,r));
 c*=mix(vec3(.23,.31,.51),mix(vec3(.75,.81,.94),vec3(1.65,1.55,1.4),max(day,.0)),haze());
 c*=.93+.22*noise(p/66.);
 c*=mix(vec3(1.),mix(vec3(.54,.64,.75),vec3(1.37,1.13,.89),lighting(pt)),haze());
 vec3 pools=texture2D(district,p*vec2(1.,-1.)/2688.+.5,1.55).rgb*(1.-smoothstep(1290.,1344.,r));
 c*=1.-.68*pools.g;
 if(districtScene){
   vec2 tile=mat2(.93,.367,-.367,.93)*p/vec2(1.63,.87);
   tile.x+=.5*mod(floor(tile.y),2.);
   vec2 seam=abs(fract(tile)-.5);
   float detail=1.-smoothstep(.24,1.5,length(fwidth(p)));
   float grass=smoothstep(.031,.085,c.g-c.r)*step(c.b,c.g);
   float slab=detail*(rng(floor(tile))-.5);
   float bed=noise(p*.063);
   c=mix(c,vec3(.53,.507,.466)*(.76+.25*bed)*(.22+.76*haze())*(.59+.54*lighting(pt)),.66*(1.-grass));
   c*=.91+.19*slab;
   c+=vec3(.044,.075,.008)*grass*noise(p*.85)*haze();
   float joint=smoothstep(.473,.5,max(seam.x,seam.y))*(1.-smoothstep(.42,2.1,length(fwidth(p))));
   c*=.80+.19*noise(p*.16)-joint*.12;
   c+=vec3(.038,.032,.026)*noise(p*1.76)*haze();
   c=mix(c,horizon(normalize(pt-cameraPosition))*.67,smoothstep(920.,1920.,r)*.64);
 }
 ${groundCover}
 c+=vec3(1.,.575,.27)*(pools.r*.245+pools.b*.59)*(1.-smoothstep(.02,.81,day))*(.58+.42*noise(p*.17))*rise;
 float g=step(.987,max(fract(p.x*.01),fract(p.y*.01)));
 c+=vec3(.09,.3,.32)*g*(1.-smoothstep(.15,.8,rise));
 gl_FragColor=vec4(mix(facade(pt,fog(c,pt),.85),horizon(normalize(pt-cameraPosition)),smoothstep(4800.,11400.,length(pt-cameraPosition))),1.);
}`,
    ),
  )
  // Keep the base plane behind coplanar water and paving at grazing angles.
  terrain.material.polygonOffset = true
  terrain.material.polygonOffsetUnits = 3
  const vs = [],
    uvs = [],
    profiles = [],
    ns = [],
    info = [],
    indices = [],
    starts = []
  let ind = 0
  function build(p, h, b, id, mode, isBurj, rnd, profile) {
    const vertices = vec(p)
    if (vertices.length < 3) return
    if (T.ShapeUtils.isClockWise(vertices)) vertices.reverse()
    const att = (x, y, z, u, nx, ny, nz) => {
      const foot = map.b[id]?.ground || 0
      const localY = relief && y === 0 ? Math.min(0, grade(x, z) - foot) - 2 : y
      vs.push(x, localY + foot, z)
      uvs.push(u, localY)
      ns.push(nx, ny, nz)
      profiles.push(...profile)
      info.push(h, rnd, id, isBurj ? 3 : mode)
    }
    const roof = regional ? hipRoof(map.b[id]) : null
    const wall = roof?.eaves ?? h
    let u = 0
    for (let j = 0; j < vertices.length; j++) {
      let { x, y: z } = vertices[j],
        { x: X, y: Z } = vertices[(j + 1) % vertices.length]
      let len = Math.hypot(X - x, Z - z)
      if (len < 0.01) continue
      let a = (Z - z) / len,
        c = (x - X) / len,
        i = vs.length / 3
      att(x, b, z, u, a, 0, c)
      att(x, wall, z, u, a, 0, c)
      att(X, b, Z, u + len, a, 0, c)
      att(X, wall, Z, u + len, a, 0, c)
      indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
      u += len
    }
    const i = vs.length / 3
    if (roof) {
      for (const face of roof.faces) {
        const [a, b, c] = face.map((v) => new T.Vector3(...v))
        const normal = b.sub(a).cross(c.sub(a)).normalize()
        if (normal.y < 0) normal.negate()
        const start = vs.length / 3
        for (const [x, y, z] of face)
          att(x, y, z, x, normal.x, normal.y, normal.z)
        indices.push(start, start + 1, start + 2)
      }
      return
    }
    for (let { x, y: z } of vertices) att(x, h, z, x, 0, 1, 0)
    const tris = T.ShapeUtils.triangulateShape(vertices, [])
    for (let [a, b, c] of tris) indices.push(i + a, i + c, i + b)
    if (b > 1 && map.b[id]?.[5] === b) {
      const floor = vs.length / 3
      for (const { x, y: z } of vertices) att(x, b, z, x, 0, -1, 0)
      for (const [a, b, c] of tris)
        indices.push(floor + a, floor + b, floor + c)
    }
  }
  let burjId = map.b.findIndex((b) => b[0] == '446646206')
  for (let i = 0; i < map.b.length; i++) {
    let [id, name, x, z, h, b, mode, p, part] = map.b[i]
    let bk =
      !regional && part && Math.hypot(x + 25, z) < 86 && id.startsWith('137')
    const profile = elevation(map.b[i])
    let rnd = rand()
    if (regional) {
      const use = map.b[i][10] || ''
      if (/office|commercial/.test(use)) rnd = 0.08 + rnd * 0.36
      if (/apartments|residential/.test(use)) rnd = 0.69 + rnd * 0.29
      if (/^(116801004|172307471|172307472)$/.test(id)) rnd = 0.386
      if (id === '116800998') rnd = 0.9999
    }
    if (landmark && shellPart(map.b[i])) {
      if (id === '635073469') {
        const rows = towerSkin(h)
        for (let j = 1; j < rows.length; j++)
          for (let k = 1; k < rows[j].length; k++) {
            const start = vs.length / 3
            for (const [v, u] of [
              [j - 1, k - 1],
              [j, k - 1],
              [j - 1, k],
              [j, k],
            ]) {
              const [x, y, z] = rows[v][u],
                left = rows[v][(u + 95) % 96],
                right = rows[v][(u + 1) % 96]
              const n = new T.Vector3(
                right[2] - left[2],
                0,
                left[0] - right[0],
              ).normalize()
              vs.push(x, y, z)
              ns.push(n.x, 0.056, n.z)
              uvs.push(u * 3.05, y)
              info.push(h, 0.22, i, 0)
              profiles.push(1, 0.4, 4.25)
            }
            indices.push(
              start,
              start + 1,
              start + 2,
              start + 2,
              start + 1,
              start + 3,
            )
          }
      }
      continue
    }
    for (const [top, footprint] of tiers(map.b[i])) {
      build(footprint, top, b, bk ? burjId : i, mode, bk, rnd, profile)
      b = top
    }
  }
  const cityG = geo({
    position: [vs, 3],
    uv: [uvs, 2],
    normal: [ns, 3],
    meta: [info, 4],
    finishMeta: [profiles, 3],
  })
  cityG.setIndex(indices)
  const cityMat = mat(
    `
uniform float cameraCut;
attribute vec4 meta;attribute vec3 finishMeta;varying vec4 m;varying vec3 profile;varying vec3 pt,n;varying vec2 v;
void main(){
 m=meta;profile=finishMeta;n=normal;v=uv;pt=position;
 float delay=min(.63,length(position.xz)*.00033);
 pt.y*=.004+.996*smoothstep(delay,delay+.37,rise);
 pt.y=min(pt.y,cameraCut);
 gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
    projection +
      photoTransfer +
      reflection +
      finishes +
      bounce +
      `uniform vec3 siteMask; uniform float analytics,omitted,cut,isolate;
uniform sampler2D heat;
varying vec4 m;varying vec3 profile;varying vec3 pt,n;varying vec2 v;
void main(){
 if(siteMask.z>0. && distance(pt.xz,siteMask.xy)<siteMask.z)discard;
 if(abs(m.z-omitted)<.25 || (isolate>=0. && (abs(m.z-isolate)>.25||pt.y>cut))) discard;
 vec3 view=normalize(cameraPosition-pt);vec3 refl=reflect(-view,n);
 float h=m.x,r=m.y; bool bk=m.w>2.5;
 float L=lighting(pt+n*.4);
 float noon=max(0.,day),glow=1.-smoothstep(.02,.68,day),dusk=haze()*(1.-noon);
 float y=v.y;
 float sel=1.-step(.2,abs(m.z-pick));
 float a=max(0.,dot(n,sun))*L;
 bool palace=h<43.&&!bk&&!districtScene;
 float scale=bk?3.94:palace?3.25+.67*r:profile.z;
 vec2 uv=v/vec2(bk?1.52:palace?3.4:(2.12+1.86*r),scale);
 vec2 local=fract(uv),id=floor(uv);
 float rnd=rng(id+r);
 float ht=smoothstep(0.,min(h*.83,105.),y);
 vec3 champagne=vec3(1.,.69,.335);
 float rim=pow(1.-clamp(abs(dot(view,n)),0.,1.),3.);
 float spec=exp(-9.*distance(normalize(refl.xz),normalize(sun.xz)))*L;
 float streak=pow(max(0.,dot(normalize(refl.xz),normalize(vec2(-.42,-.91)))),12.);
 float lo=1.-smoothstep(-.56,-.02,refl.y+.09*noise(pt.xz*.12));
 vec3 glass=mix(vec3(.025,.081,.14),vec3(.205,.385,.485),.16+.7*ht)*(.34+.60*haze());
 glass=mix(glass,horizon(refl),(.075+.24*rim+.21*smoothstep(-.3,.29,refl.y))*(1.-.65*lo));
 glass+=champagne*(spec*.8+a*.21+streak*.11)*(.45+.55*ht)*haze();
 glass+=vec3(.12,.15,.21)*(rng(vec2(id.x,r))-.5)*.72;
 glass*=.91+.15*rng(floor(uv/vec2(5.,3.))+r);
 // Trace the neighbourhood in the static map height field. Panel tilt
 // varies slightly across bays and stays fixed in world space during orbit.
 if(quality>.5 && !palace && abs(n.y)<.5 && rise>.98 && truth<.5){
   vec2 bow=sin(local*6.28318)*(.004+.009*rnd);
   vec3 ray=normalize(refl+vec3(n.z,0.,-n.x)*(.018*(rng(vec2(id.x,r))-.5)+bow.x)+vec3(0.,.017*(rnd-.5)+bow.y,0.));
   vec3 env=reflectedCity(pt,ray,n);
   vec3 tint=mix(vec3(.51,.84,.98),vec3(.97,.83,.68),smoothstep(.35,.8,r));
   float fresnel=.045+.955*pow(1.-clamp(abs(dot(n,view)),0.,1.),5.);
   glass=mix(glass,env*tint,clamp((bk?.58:.47)+.48*fresnel+.12*ht,0.,.92));
   glass+=vec3(1.,.78,.43)*pow(max(0.,dot(ray,sun)),360.)*haze()*L*.89;
 }
 vec3 stone=mix(vec3(.44,.36,.33),vec3(.95,.82,.647),.39+.56*r);
 stone*=vec3(.42,.48,.59)*(.33+.71*haze())+vec3(1.,.7,.43)*a*haze();
 if(districtScene){
   vec3 alloy=mix(vec3(.57,.84,1.08),vec3(1.04,.86,.66),smoothstep(.48,.93,r));
   glass*=alloy*vec3(1.02,.99,.94);
   glass=mix(glass,vec3(dot(glass,vec3(.29,.52,.19))),.09*max(day,.0));
   glass+=vec3(.93,.58,.37)*pow(max(0.,dot(refl,sun)),78.)*L*.33*haze();
   stone*=mix(vec3(.72,.87,.96),vec3(1.11,.88,.68),r);
 }
 float weather=plaster(v);
 stone*=weather*(.93+.09*rng(floor(v/vec2(1.8,1.1))+r));
 // Dielectric reflection over a rough substrate. Widen the solar lobe
 // with pixel footprint to keep distant panes stable in motion.
 float incidence=clamp(abs(dot(view,n)),0.,1.);
 float reflectance=.04+.96*pow(1.-incidence,5.);
 float roughness=.13+.14*r+.07*rnd;
 float alpha2=pow(roughness,4.)+min(.05,dot(fwidth(refl),fwidth(refl)));
 float m2=clamp(.5+.5*dot(refl,sun),.0,1.);
 float denom=1.-m2+alpha2*m2;
 float distribution=alpha2/(3.14159*denom*denom+.00001);
 glass=mix(glass,horizon(refl)*vec3(.77,.88,.98),reflectance*.44*(1.-lo));
 glass+=champagne*a*haze()*min(.86,reflectance*distribution*.45);
 stone*=1.-.17*exp(-max(0.,h-y)*.91)-.12*exp(-abs(y-4.)*.74);
 vec3 c=mix(glass,stone,bk?.045:palace?.92:.045+.78*step(.68,r));
 vec2 df=max(fwidth(uv),vec2(.001));
 vec2 aa=clamp(df*.48,.018,.44);
 float fy=abs(local.y-.5);
 float fx=abs(local.x-.5);
 float band=1.-smoothstep(.043-aa.y,.043+aa.y,.5-fy);
 float mull=1.-smoothstep(.032-aa.x,.032+aa.x,.5-fx);
 float gl=1.-smoothstep(.31-aa.y,.31+aa.y,fy);
 float w=gl*(1.-smoothstep(.33-aa.x,.33+aa.x,fx));
 float fine=1.-smoothstep(.31,1.3,max(df.x,df.y));
 vec3 steel=vec3(.44,.55,.66)*(.3+.55*haze())+champagne*(.35*a+.6*spec)*haze();
 if(palace){
   float arch=1.-smoothstep(.23-aa.x,.23+aa.x,length(vec2(fx,max(0.,local.y-.58))));
   w=arch*smoothstep(.21-aa.y,.21+aa.y,local.y);
   c=mix(c,glass*.54,w*fine);
   c*=1.-.24*band*fine;
 } else {
   float pier=smoothstep(.37-aa.x,.37+aa.x,fx);
   float shade=smoothstep(.52,.95,local.y);
   float blind=step(.68,rnd)*smoothstep(.25,.85,local.y);
   vec3 pane=glass*(.94-.5*shade)+stone*.29*blind;
   if(!bk && r>.68){
     c=mix(c,pane,(1.-pier)*gl*fine);
     c*=1.-.32*band*fine;
   }else{
     c=mix(c,pane,.68*fine);
     float ribs=bk?.65:step(r,.34);
     c=mix(c,steel,clamp((band*(.62-.48*ribs)+mull*(.21+.68*ribs))*fine,0.,1.));
   }
   c*=1.-.27*gl*fine*(1.-mull);
 }
 float suite=rng(floor(uv/vec2(3.,1.))+r*101.);
 float zone=rng(vec2(floor(uv.y/4.),r));
 float lit=step(.94-.29*zone,suite+.22*(rnd-.5))*smoothstep(.06,.44,rnd);
 lit*=.46+.54*smoothstep(.12,.71,local.y)*fine;
 vec3 lamp=mix(vec3(1.,.55,.16),vec3(1.,.86,.61),rng(id+3.));
 lamp=mix(lamp,vec3(.42,.74,1.),step(.83,suite)*step(.64,r));
 float pixels=max(df.x,df.y);
 float nearRoom=1.-smoothstep(.095,.39,pixels);
 float occupancy=lit*glow*(.55+.89*rnd)*(1.+.49*(1.-haze()));
 vec3 light=lamp*occupancy*mix(.29,w,fine);
 if(nearRoom>0. && n.y<.5){
   vec3 room=interior(local,id,view,n,rnd,haze(),occupancy,lamp,pixels);
   float opening=palace?w:gl*(1.-smoothstep(.34,.46,fx));
   c*=1.-nearRoom*opening*.25*(1.-rim);
   light=mix(light,room*opening*(1.-.45*rim),nearRoom);
 }
 if(districtScene&&n.y<.5){
   float blade=1.-smoothstep(.015,.06+aa.x*.16,abs(fract(uv.x/3.)-.5));
   float sill=1.-smoothstep(.03,.12+aa.y*.3,abs(local.y-.1));
   c*=1.-fine*(sill*.16+blade*.23);
   c+=fine*blade*(steel*.46+champagne*a*.32);
   light*=.8+.75*step(.55,rng(vec2(id.y,r)));
   // Recessed panels, expressive corner piers and ventilated service floors.
   float seams=abs(fract(uv.x*.25)-.5);
   float column=1.-smoothstep(.025,.025+aa.x*.53,seams);
   float service=1.-smoothstep(.028,.044+aa.y*.11,abs(fract(uv.y/13.+r)-.5));
   float shade=1.-smoothstep(.035,.18+aa.x,.5-fx);
   c*=1.-fine*shade*.22;
   if(r<.34){
      c=mix(c,steel*(.62+.28*L),column*fine*.77);
      c=mix(c,steel*(.33+.22*sin(uv.y*41.)*fine),service*fine*.68);
      light*=1.-service*fine;
   } else if (r>.68) {
      c*=1.-fine*.44*smoothstep(.52,1.,local.y);
      c+=fine*stone*band*.29;
   }
   if(r>.9998 && abs(h-207.)<.1){
     c=mix(vec3(.13,.19,.25),vec3(.59,.60,.57),smoothstep(193.,205.,pt.y))*(.38+.62*haze())+champagne*.24*a;
     light=champagne*glow*(.09+.32*smoothstep(200.,207.,pt.y));
   }
 }
 if(abs(n.y)<.5&&!bk&&h<78.&&!palace){
   float group=rng(vec2(r,19.));
   float ceramic=step(.38,group);
   vec3 ivory=mix(vec3(.76,.7,.59),vec3(.94,.91,.84),r);
   vec3 brick=mix(vec3(.48,.23,.157),vec3(.732,.49,.36),r);
   vec3 wall=mix(brick,ivory,ceramic);
   vec2 bond=v/vec2(.53,.225);
   float resolved=1.-smoothstep(.22,1.,fwidth(bond.y));
   bond.x+=.5*mod(floor(bond.y),2.);
   vec2 joint=abs(fract(bond)-.5);
   float mortar=smoothstep(.44,.50,max(joint.x,joint.y));
   wall*=1.+(1.-ceramic)*resolved*(.18*(rng(floor(bond))-.5)+.17*mortar);
   wall*=weather*(vec3(.46,.54,.65)*(.22+.63*haze())+vec3(.85,.62,.4)*a*haze());
   float recess=1.-smoothstep(.29-aa.x,.33+aa.x,fx);
   float window=recess*gl;
   float soffit=smoothstep(.5,.82,local.y)*recess;
   wall*=1.-fine*(.32*soffit+.18*band);
   vec3 windowTint=glass*(.71+.14*rnd+.15*rim);
   float divider=1.-smoothstep(.011,.022+aa.x,fx);
   windowTint=mix(windowTint,steel*.77,divider*fine*.7);
   float ledge=1.-smoothstep(.012,.035+aa.y,abs(local.y-.165));
   vec3 urban=mix(wall,windowTint,window*fine+.38*(1.-fine))+ledge*recess*steel*.31*fine;
   float coverage=smoothstep(5.,8.,y)*(.59+.37*step(.48,group));
   c=mix(c,urban,coverage);
   light*=mix(1.,.65+window*.44,coverage);
 }
 ${articulation}
 if(study && districtScene && abs(n.y)<.5){
   float office=step(.64,rng(vec2(floor(id.x*.25),r+floor(id.y*.34))));
   float crownLine=1.-smoothstep(.18,1.2+fwidth(y),abs(h-y-1.6));
   vec3 tint=mix(vec3(.35,.7,1.),vec3(1.,.63,.23),step(.42,r));
   c+=tint*glow*(.28*crownLine+.16*office*gl*smoothstep(8.,24.,y));
   light*=mix(vec3(.91,.98,1.08),vec3(1.18,.96,.76),office);
 }
 c+=light;
 if(n.y<.5 && rise>.98 && truth<.5)c+=indirect(pt,n,y);
 // Double height lobby and illuminated shopfronts near the pavement.
 float lobby=(1.-smoothstep(5.2,6.,y))*smoothstep(.35,1.2,y);
 float shop=1.-smoothstep(.34,.48,fx);
 c=mix(c,glass*.58+lamp*glow*shop*(.19+.72*rng(vec2(id.x,r))),lobby*.8);
 c+=champagne*glow*(1.-smoothstep(.16,1.05,abs(y-6.1)))*.48;
 float cornice=smoothstep(.83,.99,fract(y/(scale*7.)));
 float fin=1.-smoothstep(.012,.075+aa.x*.14,abs(fract(uv.x/(bk?7.:5.))-.5));
 c+=steel*(.11*fin+.09*cornice)*fine;
 if(!bk&&h>75.){
 c+=champagne*fin*glow*step(.78,r)*.39*fine;
 c+=champagne*(1.-smoothstep(.5,1.2,abs(h-y-4.)))*glow*.34;
 }
 float edge=1.-smoothstep(.09,.87+fwidth(y),h-y);
 c+=champagne*edge*(.12+.35*glow);
 if(bk){
 float vertical=pow(max(0.,dot(normalize(n.xz+vec2(.00001)),normalize(vec2(-.27,.96)))),16.);
 c=mix(c,c*vec3(.62,.55,.56)+.44*horizon(refl)*(rim+.58*vertical)*vec3(1.4,1.,.77),dusk);
 c+=vec3(1.,.63,.22)*dusk*vertical*(.17+.28*fin);
 float ring=min(abs(mod(y+4.,53.)-4.),abs(mod(y+5.,111.)-5.));
 c+=vec3(.105,.18,.26)*(.24+rim*.68)+champagne*spec*.38*haze();
 c+=mix(vec3(.78,.91,1.),champagne,.18+.72*step(480.,y))*glow*(1.-smoothstep(.29,1.36,ring))*.67;
 c+=glow*vec3(.34,.23,.11)*step(700.,h);
 c+=vec3(.48,.61,.79)*fin*glow*.42;
 c+=vec3(.23,.35,.48)*glow*(1.-haze())*(.27+.55*vertical);
 c+=champagne*glow*(1.-haze())*smoothstep(450.,790.,y)*.26;
 float pulse=exp(-pow(abs((y-164.*(clock-14.8))/116.),2.));
 c+=glow*(1.-haze())*champagne*pulse*(.49+.62*w);
 }
 // Glass units and recessed frames disappear below pixel resolution.
 if(abs(n.y)<.4 && h>36. && !bk && !palace){
   vec2 bay=vec2(v.x/(1.42+.56*r),v.y/3.75);
   vec2 footprint=max(fwidth(bay),vec2(.002));
   float visible=1.-smoothstep(.12,.62,max(footprint.x,footprint.y));
   vec2 panel=fract(bay);
   float inset=smoothstep(.015,.095+footprint.x,min(panel.x,1.-panel.x))*smoothstep(.08,.21+footprint.y,panel.y);
   float shade=smoothstep(.67,.99,panel.y);
   float variance=rng(floor(bay)+vec2(41.*r,0.));
   vec3 reflected=horizon(normalize(refl+vec3(.0,.026*(variance-.5),.0)));
   c=mix(c,reflected*vec3(.72,.88,.96),inset*(.055+.19*rim)*haze());
   c*=1.+visible*(inset*(variance-.5)*.12-.16*shade-.12*(1.-inset));
   float trim=1.-smoothstep(.005,.023+footprint.y,abs(panel.y-.11));
   c+=visible*trim*L*vec3(.13,.12,.10)*haze();
 }
 if(civicLens>.5 && abs(n.y)<.4){
   // Glazing cassettes, spandrel panels and horizontal sun shades on taller slabs.
   vec2 bay=v/vec2(2.42+1.1*r,scale);
   vec2 span=max(fwidth(bay),vec2(.001));
   float vis=1.-smoothstep(.25,1.05,max(span.x,span.y));
   float u=fract(bay.x),fy=fract(bay.y);
   float seam=1.-smoothstep(.032,.032+span.x*.54,min(u,1.-u));
   float spandrel=1.-smoothstep(.12,.12+span.y*.45,fy);
   float finLight=1.-smoothstep(.012,.045+span.y*.26,abs(fy-.88));
   float office=smoothstep(26.,85.,h);
   float sunRim=pow(max(0.,dot(normalize(vec3(refl.x,.15,refl.z)),normalize(vec3(sun.x,.15,sun.z)))),18.);
   vec3 glazing=glass*vec3(.78,.97,1.09)+vec3(.13,.071,.022)*sunRim*L;
   c=mix(c,glazing,.31*office*haze());
   c*=1.-vis*(.24*spandrel+.16*seam);
   c+=vec3(.19,.154,.105)*finLight*vis*L*haze();
   float occupied=step(.66,rng(floor(bay/vec2(4.,1.))+r));
   c+=vec3(1.,.57,.24)*occupied*(1.-haze())*vis*(1.-spandrel)*(1.-seam)*.44;
   if(edition==4.){
     float floorLit=step(.64,rng(vec2(floor(bay.y),r)));
     c+=vec3(.96,.52,.185)*(.035+.34*floorLit)*(.18+occupied)*(.27+.73*vis)*(1.-seam);
     c+=vec3(.09,.47,.62)*finLight*step(.68,r)*.37;
   }
   c*=.81+.19*smoothstep(0.,38.,y);
   // Offset the backing plane behind the mullions to reveal deep jambs in motion.
   float detail=vis*(1.-smoothstep(65.,225.,distance(pt,cameraPosition)));
   if(detail>.001){
     float angle=dot(view,vec3(n.z,0.,-n.x));
     vec2 pane=vec2(u,fy);
     vec2 rear=pane-.15*vec2(angle,view.y)/max(.21,incidence);
     float jamb=smoothstep(.42,.5,max(abs(rear.x-.5),abs(rear.y-.5)));
     float variety=rng(floor(bay)+r*23.);
     float drape=step(.63,variety)*smoothstep(.22,.32,abs(rear.x-.5));
     float slat=.5+.5*cos(rear.y*87.);
     vec3 fabric=mix(vec3(.38,.295,.21),vec3(.67,.69,.62),variety)*(.68+.32*slat);
     vec3 room=mix(vec3(.052,.076,.1),fabric,drape)*(.24+.71*haze());
     room+=vec3(1.,.58,.27)*occupied*(.12+.51*glow)*(1.-jamb);
     float lobby=1.-smoothstep(4.1,5.3,y);
     float transom=1.-smoothstep(.034,.091,abs(y-3.43));
     float jambLight=1.-smoothstep(.014,.037,abs(u-.054));
     vec3 facing=mix(c,room,.36*(1.-rim));
     facing*=1.-.27*jamb;
     facing+=champagne*(.19+.34*glow)*lobby*(transom+.59*jambLight);
     facing=mix(facing,steel*.55,seam*.82);
     facing+=steel*.34*finLight;
     c=mix(c,facing,detail);
   }
 }
 if(n.y>.8){
 vec2 cell=pt.xz/7.;
 c=mix(vec3(.101,.128,.167),vec3(.54,.52,.52),haze())*(.81+.17*noise(cell));
 c*=mix(vec3(.65,.72,.78),vec3(1.39,1.16,.89),L);
 vec2 tiles=abs(fract(cell*.55)-.5);
 float joint=smoothstep(.43,.50,max(tiles.x,tiles.y));
 c*=plaster(pt.xz)*(.93+.1*noise(cell*.51));
 c*=.98-.18*joint*(1.-smoothstep(.05,.24,fwidth(cell.x)));
 if(civicLens>.5){
   float roofPatch=noise(pt.xz*.041);
   vec3 membrane=mix(vec3(.69,.74,.78),vec3(.94,.88,.75),smoothstep(.12,.9,r));
   c*=membrane*(.87+.21*roofPatch);
   float vent=step(.78,rng(floor(cell*.54)+r))*smoothstep(.2,.4,min(tiles.x,tiles.y));
   c*=1.-vent*.18*(1.-smoothstep(.15,.6,fwidth(cell.x)));
 }
 c+=glow*champagne*.065;
 vec3 spill=texture2D(district,.5+pt.xz*vec2(1.,-1.)/2688.,2.).rgb;
 c+=glow*champagne*(.37*spill.r+.42*spill.b)*exp(-y*.035);
 }
 c*=(.76+.24*ht)*(.95+.05*noon);
 c+=vec3(.062,.042,.027)*haze()*(.75+.25*rim);
 c+=vec3(1.,.54,.19)*exp(-y*.1)*glow*(.04+.17*pow(rng(vec2(id.x,r)),3.));
 if(districtScene&&abs(n.y)<.5){
   float warm=pow(max(0.,dot(normalize(refl.xz+.0001),normalize(sun.xz))),6.);
   c+=vec3(.32,.176,.067)*warm*(.15+.85*L)*dusk*(.36+ht*.67);
   // Filmic shoulder on grazing reflections and softer floor-to-floor variation.
   float matte=1.-step(1.5,profile.x)+step(2.5,profile.x)*(1.-step(4.5,profile.x));
   c*=mix(vec3(1.),palette,haze()*(.36+.64*matte));
   vec3 excess=max(vec3(0.),c-.61);
   c=c-excess+excess/(1.+excess*2.42);
   c+=vec3(.034,.053,.075)*ht*(1.-haze());
 }
 if(civicLens>.5 && ${landmark ? 'true' : 'false'} && h>550.){
    float side=abs(dot(pt.xz-vec2(14.,51.),vec2(.92,.392)));
    float flute=abs(fract(v.x/3.05)-.5);
    float rib=1.-smoothstep(.045,.11+min(.24,fwidth(v.x)*.05),flute);
    float band=1.-smoothstep(.025,.09+min(.18,fwidth(y)*.025),abs(fract(y/4.25)-.5));
    float crown=smoothstep(485.,529.,y);
    vec3 metal=mix(vec3(.17,.22,.31),vec3(.87,.86,.81),haze())*(.51+.46*a);
    c=mix(glass*vec3(.96,1.,.96),metal,.22+.14*band+(.23+.39*crown)*rib);
    c+=vec3(.91,.66,.39)*glow*(.12+.87*crown)*rib;
    c+=glow*light*.64;
    c*=.72+.28*smoothstep(.1,2.1,side);
    c+=champagne*(1.-smoothstep(.4,2.4,side))*glow*.42;
 }
 c*=mix(vec3(1.),mix(vec3(.74,.84,.96),vec3(1.18,1.08,.94),L),haze());
 vec3 key=bk||m.w<.5?vec3(.19,.91,.9):(m.w<1.5?vec3(.96,.72,.27):vec3(.44,.51,.63));
 c=mix(c,c*.28+key*(.38+.44*a+.25*n.y),truth*.9);
 if(analytics>0.){
   vec4 sampleColor=texelFetch(heat,ivec2(int(m.z+.5),0),0);
   c=mix(c*.37,sampleColor.rgb*(.69+.24*abs(n.x)+.28*n.y)+c*.24,sampleColor.a);
 }
 if(districtScene&&n.y>.8){
    float matID=rng(vec2(r,.87));
    // Weathered zinc, light membrane and red tile roofs. Orient the seams
    // per building so continuous blocks do not share the same texture.
    float t=profile.y*3.14159;
    vec2 seamUV=mat2(cos(t),sin(t),-sin(t),cos(t))*pt.xz;
    vec3 metal=mix(vec3(.30,.45,.57),vec3(.69,.83,.96),matID);
    vec3 membrane=mix(vec3(.71,.79,.88),vec3(1.05,1.12,1.17),profile.y);
    vec3 finish=profile.y<.39?metal:membrane;
    if(profile.x==4.&&matID>.66&&h<24.)finish=vec3(.75,.55,.47);
    c*=finish;
    // Sky visibility on low roofs from the four neighbouring roof heights.
    vec2 roofUV=mapUV(pt.xz);
    vec2 delta=vec2(17./2688.,0.);
    vec4 hood=1024.*(1.-vec4(textureLod(heights,roofUV+delta,0.).x,
      textureLod(heights,roofUV-delta,0.).x,textureLod(heights,roofUV+delta.yx,0.).x,
      textureLod(heights,roofUV-delta.yx,0.).x));
    float block=dot(vec4(.25),smoothstep(vec4(1.),vec4(27.),hood-pt.y));
    c*=1.-block*.34;
    c+=vec3(.037,.046,.059)*haze()*(1.-block);
    float rib=1.-smoothstep(.035,.1+fwidth(seamUV.x)*.13,abs(fract(seamUV.x*.88)-.5));
    c*=1.+.22*rib*(1.-smoothstep(.14,.81,fwidth(seamUV.x)));
    c+=vec3(.044,.067,.091)*haze()*(1.-matID);
    float gravel=noise(pt.xz*4.)-.5;
    c*=1.+gravel*.16;
    vec2 line=abs(fract(pt.xz*vec2(.22,.43))-.5);
    float drainage=1.-smoothstep(.007,.042+fwidth(pt.x)*.12,min(line.x,line.y));
    c*=1.-.16*drainage;
    c*=.74+.26*noise(pt.xz*.32);
    c+=vec3(.03,.055,.10)*rim;
 }
 if(districtScene&&n.y>.5&&n.y<.99999){
    float slope=length(n.xz);
    vec2 axis=n.xz/max(slope,.0001);
    vec2 strip=vec2(dot(pt.xz,axis),dot(pt.xz,vec2(axis.y,-axis.x)));
    vec2 tiles=abs(fract(strip/vec2(.38,.24))-.5);
    float fineTile=1.-smoothstep(.09,.46,length(fwidth(strip)));
    float seam=smoothstep(.34,.5,max(tiles.x,tiles.y))*fineTile;
    vec3 clay=mix(vec3(.37,.136,.073),vec3(.72,.381,.186),profile.y);
    vec3 zinc=mix(vec3(.113,.17,.204),vec3(.39,.45,.47),profile.y);
    vec3 material=mix(zinc,clay,step(.72,r));
    float wet=pow(max(.0,dot(refl,sun)),22.);
    c=material*(.17+.44*haze()+vec3(1.,.79,.56)*a*haze())*(.92+.17*noise(pt.xz*.7)-.24*seam);
    c+=horizon(refl)*(.06+.11*rim)*haze()+champagne*wet*.45*L*haze();
 }
 if(n.y>.8&&r>.9998&&abs(h-207.)<.1){
   float u=pt.z+71.;
   float line=pt.x-(288.-u*.44-u*u*.00114);
   float pool=(1.-smoothstep(6.,6.5,abs(line)))*(1.-smoothstep(74.,75.,abs(u)));
   c=mix(vec3(.24,.23,.18)*(.36+.48*haze()),vec3(.03,.67,.73)*(.84+.15*noise(pt.xz*2.+clock*.41)),pool);
 }
 if(y<0.&&abs(n.y)<.5)c=mix(vec3(.14,.17,.20),vec3(.42,.42,.41),haze())*weather*(.7+.3*L);
 if(n.y<-.5)c=vec3(.18,.21,.25)+champagne*(.07+.31*glow);
 c=mix(c,c*.76+vec3(.02,.42,.48)+edge*vec3(.3,.7,.69),sel*(districtScene?.45:.77));
 gl_FragColor=vec4(wallPhoto(pt,n,fog(c,pt)),1.);
}`,
    { side: T.DoubleSide },
  )
  const city = add(cityG, cityMat)
  // The far skyline is deliberately separate from the selectable OSM meshes.
  // Three unequal storey groups with a roof plant enclosure.
  const backdrop = new T.BoxGeometry(1, 1, 1, 1, 5, 1)
  const pos = backdrop.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const level = Math.round((pos.getY(i) + 0.5) * 5)
    const scale = [1, 1, 0.78, 0.78, 0.44, 0.44][level]
    pos.setXYZ(
      i,
      pos.getX(i) * scale,
      [0, 0.84, 0.84, 0.96, 0.96, 1][level] - 0.5,
      pos.getZ(i) * scale,
    )
  }
  const far = new T.InstancedMesh(
    backdrop,
    mat(
      `varying vec3 pt;varying vec3 N;varying vec3 local;varying float seed;
void main(){
 seed=rng(instanceMatrix[3].xz);
 local=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 N=normalize(mat3(instanceMatrix)*normal);
 vec3 v=position;
 float tower=rng(instanceMatrix[3].xz);
 float height=length(instanceMatrix[1].xyz);
 if(districtScene){
   // Distinct shoulders for slab blocks, offset penthouses and small houses.
   float high=step(.33,v.y);
   float top=step(.46,v.y);
   float variant=rng(instanceMatrix[3].zx*.31);
   if(height<22.){
     v.y+=.026*high*(1.-step(.499,v.y));
     v.xz*=1.+high*.20;
     if(variant>.55&&high>.5){
       v.xz*=mix(vec2(1.),vec2(.23,1.74),top);
     }
   }else{
     if(variant<.28){v.xz*=1.+high*.19;v.x+=top*.105;}
     else if(variant<.67){v.xz*=mix(vec2(1.),vec2(.77,1.12),high);v.z+=top*.085;}
     else {v.xz*=mix(vec2(1.),vec2(.71),top);v.x+=high*.052;}
   }
 }
 if(tower>.61&&v.y>.33)v.xz*=mix(1.,1.21,smoothstep(.34,.44,v.y));
 if(tower<.32&&v.y>.46)v.xz*=.64;
 pt=(instanceMatrix*vec4(v,1.)).xyz;pt.y*=smoothstep(.3,1.,rise);gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      `varying vec3 pt;varying vec3 N;varying vec3 local;varying float seed;
void main(){
 vec2 uv=vec2((local.x+local.z)/(2.1+2.*seed),pt.y*.279);
 float density=rng(floor(uv/vec2(4.,2.))+seed*61.);
 float w=step(.89-.28*density,rng(floor(uv)+seed*83.))*step(.4,fract(uv.y));
 w=mix(w,density*.27,smoothstep(.45,1.45,max(fwidth(uv.x),fwidth(uv.y))));
 vec3 c=vec3(.06,.115,.19)+vec3(.38,.28,.17)*haze()*max(dot(N,sun),0.);
 c+=w*vec3(.8,.53,.26)*(1.-max(day,0.));
 c+=vec3(.13,.084,.046)*(1.-haze())*exp(-pt.y*.024);
 if(districtScene){
   float light=max(0.,dot(N,sun));
   float band=step(.4,fract(pt.y*.27));
   c=vec3(.046,.082,.148)+vec3(.095,.125,.17)*haze();
   c+=vec3(.35,.225,.13)*light*haze();
   c+=w*vec3(.88,.61,.36)*(.67-.58*max(day,0.))*(.25+.75*band)*(.27+.73*density);
   c+=max(0.,N.y)*vec3(.15,.134,.116)*haze();
   c*=.72+.28*smoothstep(0.,18.,pt.y);
   vec3 reflected=reflect(normalize(pt-cameraPosition),N);
   float rim=pow(max(dot(reflected,sun),0.),14.);
   vec3 surface=mix(vec3(.13,.23,.31),vec3(.63,.53,.42),smoothstep(.29,.8,seed));
   float aa=1.-smoothstep(.29,1.13,max(fwidth(uv.x),fwidth(uv.y)));
   vec2 grid=abs(fract(uv)-.5);
   float pane=(1.-smoothstep(.32,.49,grid.x))*(1.-smoothstep(.24,.43,grid.y));
   c=mix(c,surface*(.53+light*.72)*(.29+.72*haze()),.43);
   c*=1.-.22*aa*pane;
   c+=vec3(.86,.51,.25)*rim*haze()*(.29+.48*seed);
   vec3 skyGlass=mix(vec3(.12,.25,.37),horizon(reflected),.32+.23*reflected.y);
   float column=rng(vec2(floor(uv.x),seed));
   float mullion=smoothstep(.41,.49,grid.x);
   float row=smoothstep(.28,.46,grid.y);
   float height=smoothstep(2.,145.,pt.y);
   float sheen=(.13+.51*height)*(.74+.26*column);
   c=mix(c,skyGlass*haze()*(.54+.55*light),sheen*(1.-smoothstep(.48,.85,seed))*.74);
   c+=vec3(.16,.165,.16)*(mullion*.74+row*.36)*aa*haze()*(.5+light);
   c*=.89+.2*column;
   c*=.76+.24*smoothstep(2.,52.,pt.y);
   float lamps=1.-smoothstep(-.56,.26,day);
   c+=w*vec3(1.,.74,.5)*lamps*(.12+.34*seed);
   float rank=rng(vec2(floor(uv.y),seed*431.));
   vec3 heat=mix(vec3(1.,.628,.283),vec3(.41,.728,1.),smoothstep(.38,.74,seed));
   float offices=smoothstep(.54,.8,rank)*(.47+.53*density);
   float crown=smoothstep(.93,.986,local.y/max(.01,pt.y-local.y));
   c+=heat*lamps*(.28*mix(.13,offices,aa)*(.6+.4*band)+.36*crown*(.5+.5*seed));
   float outdoor=lighting(pt+N*.65);
   c*=mix(vec3(.72,.81,.95),vec3(1.085,1.05,1.),outdoor)*(.93+.07*haze());
   c*=mix(vec3(1.),palette,.62*haze());
   float rooftop=smoothstep(.5,.96,N.y);
   vec3 stone=mix(vec3(.34,.38,.412),vec3(.71,.626,.52),seed)*(.21+.72*haze());
   c=mix(c,stone*(.73+.36*outdoor),rooftop*.71);
   c=mix(c,horizon(normalize(pt-cameraPosition)),.038+smoothstep(1300.,2300.,length(pt.xz))*.46);
 }
 gl_FragColor=vec4(fog(c,pt),1.);
}`,
    ),
    regional ? blocks.length : 2900,
  )
  let ii = 0
  if (regional) {
    for (const [x, z, w, d, h, t] of blocks) {
      far.setMatrixAt(
        ii++,
        new T.Matrix4()
          .makeRotationY(t / 100)
          .scale(new T.Vector3(w, h, d))
          .setPosition(x, grade(x, z) + h * 0.5, z),
      )
    }
  } else
    for (let a = -34; a <= 34; a++)
      for (let b = -34; b <= 34; b++) {
        const x = a * 84 + rand() * 25,
          z = b * 84 + rand() * 25
        if (
          Math.max(Math.abs(x), Math.abs(z)) < 1360 ||
          ii >= 2900 ||
          rand() < 0.18
        )
          continue
        const h =
          12 + rand() ** 3 * (Math.abs(x + z * 0.5 + 700) < 550 ? 337 : 142)
        far.setMatrixAt(
          ii++,
          new T.Matrix4()
            .makeRotationY(0.42 * Math.sin(x * 0.017 + z * 0.012))
            .scale(new T.Vector3(22 + rand() * 47, h, 22 + rand() * 47))
            .setPosition(x, grade(x, z) + h * 0.5, z),
        )
      }
  far.count = ii
  far.frustumCulled = false
  parkland(far, cover, grade, mat)
  scene.add(far)
  const lake = [],
    li = []
  for (let [index, p] of map.w.entries()) {
    const vs = vec(p),
      i = lake.length / 3
    const holes = (map.holes?.[index] || []).map((ring) => vec(ring))
    const triangles = T.ShapeUtils.triangulateShape(vs, holes)
    for (let v of [...vs, ...holes.flat()]) lake.push(v.x, 0.35, v.y)
    for (let t of triangles) li.push(...t.map((k) => k + i))
  }
  let lakeG = geo({ position: [lake, 3] })
  lakeG.setIndex(li)
  const lakeOb = add(
    lakeG,
    mat(basicV, projection + waterSurface, { side: T.DoubleSide }),
  )
  let rp = [],
    ru = [],
    ri = []
  function ribbon(arr, w, typ) {
    let p = vec(arr)
    let u = 0,
      r = rand()
    for (let j = 0; j < p.length; j++) {
      let b = p[j],
        a = p[Math.max(j - 1, 0)],
        c = p[Math.min(j + 1, p.length - 1)],
        d = c.clone().sub(a).normalize()
      if (j) u += a.distanceTo(b)
      let k = rp.length / 3
      for (let l of [-1, 1]) {
        rp.push(
          b.x + l * w * d.y * 0.5,
          typ == 2 ? 0.77 : 0.48,
          b.y - l * w * d.x * 0.5,
        )
        ru.push(u, l, r, typ)
      }
      if (j) ri.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  // Preserve the random stream used by existing tree placements.
  for (let i = 0; i < map.t.length; i++) rand()
  for (let p of map.s) ribbon(p, 4, 2)
  for (let p of map.j) ribbon(p, 1.6, 3)
  let roadG = geo({ position: [rp, 3], info: [ru, 4] })
  roadG.setIndex(ri)
  add(
    roadG,
    mat(
      `attribute vec4 info;varying vec3 pt;varying vec4 s;void main(){s=info;pt=position;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      `varying vec3 pt;varying vec4 s;
void main(){
 float u=s.x,b=abs(s.y);
 float f=1.-smoothstep(.0,.94,day);
 vec3 c=mix(vec3(.32,.30,.27),vec3(1.,.72,.36),f*(.14+.59*smoothstep(.75,.98,b)+.23*step(.83,fract(u/12.))));
 if(s.w>2.5)c=mix(vec3(.142,.393,.413),vec3(.72,.88,.806),f*f*(.6+.28*flow));
 gl_FragColor=vec4(fog(c,pt),1.);
}`,
      { side: T.DoubleSide },
    ),
  )
  // Fountain jets from seven mapped outlines
  let jp = [],
    jm = []
  for (let [i, a] of map.j.entries()) {
    const l = new T.CatmullRomCurve3(
      vec(a)
        .slice(0, -1)
        .map((v) => new T.Vector3(v.x, 1, v.y)),
      true,
    )
    let pts = l.getSpacedPoints(36)
    for (let [j, p] of pts.entries()) {
      let d = p
        .clone()
        .sub(l.getPointAt((j / 36 + 0.5) % 1))
        .normalize()
      for (let k = 0; k < 68; k++) {
        jp.push(p.x + rand() * 0.52, rand(), p.z + rand() * 0.52)
        jm.push(d.x, d.z, i + j * 0.027, k / 68)
      }
    }
  }
  const jets = new T.Points(
    geo({ position: [jp, 3], jet: [jm, 4] }),
    mat(
      `attribute vec4 jet;varying float f;
void main(){
 float t=fract(clock*.54+jet.w),riseH=4.*t*(1.-t);
 float H=7.+31.*pow(.5+.5*sin(2.35*jet.z-clock*2.2),3.)+31.*pow(.5+.5*sin(clock*1.2),8.);
 vec3 p=position;p.xz+=jet.xy*t*(6.+position.y*4.);p.y+=H*riseH*rise*flow*(.77+.28*position.y);
 vec4 v=viewMatrix*vec4(p,1.);f=(1.-t*.65)*rise*flow;
 gl_PointSize=clamp(2070./(-v.z),1.,10.);
 gl_Position=projectionMatrix*v;
}`,
      `varying float f;void main(){gl_FragColor=vec4(1.,.91,.76,(1.-smoothstep(.0,.5,distance(gl_PointCoord,vec2(.5))))*f*.056);}`,
      { transparent: true, blending: T.AdditiveBlending, depthWrite: false },
    ),
  )
  jets.frustumCulled = false
  scene.add(jets)
  // Procedural scale cues, hidden together with the non-mapped background.
  const grove = new T.Group()
  scene.add(grove)
  const occupied = onRoad(map.t)
  traffic(
    grove,
    map.t,
    mat,
    relief,
    occupied,
    ['tyo', 'sin'].includes(region.id),
  )
  const leaves = new T.InstancedMesh(
    crownGeometry(),
    mat(
      `varying vec3 N,pt;
void main(){N=normal;vec4 root=instanceMatrix[3];float crown=.86+.29*rng(position.xz+position.y+root.xz);pt=(instanceMatrix*vec4(position*crown,1.)).xyz;pt.xz+=vec2(.12,.06)*max(.0,position.y+.45)*sin(clock*1.7+root.x*.35+root.z*.21);pt.y*=smoothstep(.1,.75,rise);gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      `varying vec3 N,pt;
void main(){
 vec2 uv=pt.xz+pt.y*vec2(.5,.87);
 float buds=noise(uv*2.3)*.64+noise(uv*7.9)*.36;
 float edge=abs(dot(normalize(N),normalize(cameraPosition-pt)));
 float nearLeaf=1.-smoothstep(42.,155.,length(cameraPosition-pt));
 if(nearLeaf>.01){
   vec2 grain=pt.xy*vec2(6.,9.)+pt.z*vec2(7.1,-4.8);
   float twig=noise(grain*.32)*.43+noise(grain)*.39+noise(grain*2.9)*.18;
   buds=mix(buds,twig,nearLeaf*.87);
 }
 if(buds<.37-edge*.29+nearLeaf*(.15+.11*edge))discard;
 float trans=pow(max(0.,dot(normalize(pt-cameraPosition),sun)),5.);
 float L=lighting(pt);
 float key=clamp(.5+.6*dot(N,sun),0.,1.);
 vec3 green=mix(vec3(.057,.163,.135),vec3(.37,.48,.16),noise(uv*.29)*.53+key*.43);
 vec3 c=green*(.39+.81*L*key+.22*N.y)*(.26+.74*haze())*(.54+buds);
 c+=vec3(.123,.104,.043)*(1.-haze())*buds*max(0.,.34-N.y)*(.28+.72*noise(pt.xz*.22));
 c+=vec3(.72,.42,.083)*key*L*haze()*(trans*.72+.2)*buds;
 c*=1.+nearLeaf*(buds-.56)*1.43;
 c+=vec3(.17,.20,.05)*nearLeaf*smoothstep(.58,.83,buds)*haze();
 gl_FragColor=vec4(fog(c,pt),1.);
}`,
    ),
    18000 + landscape.trees.length / 2,
  )
  let count = 0
  for (let [w, ps] of map.t) {
    if (w < 6 || rand() < 0.32) continue
    const v = vec(ps)
    for (let j = 1; j < v.length; j++) {
      let d = v[j - 1].clone().sub(v[j]),
        L = d.length()
      for (let i = 7; i < L; i += 11) {
        let q = v[j].clone().lerp(v[j - 1], i / L)
        for (let side of [-1, 1]) {
          if (rand() < 0.19 || count >= 18000) continue
          let len = (w * 0.5 + 3.7) * side,
            r = 2.0 + rand() * 2
          if (occupied(q.x + (len * d.y) / L, q.y - (len * d.x) / L, 0.92))
            continue
          leaves.setMatrixAt(
            count++,
            new T.Matrix4()
              .makeScale(r, 1.27 * r, r)
              .setPosition(
                q.x + (len * d.y) / L,
                1.25 * r,
                q.y - (len * d.x) / L,
              ),
          )
        }
      }
    }
  }
  for (const v of vec(landscape.trees)) {
    const r = 1.45 + rand() * 1.53
    if (occupied(v.x, v.y, 0.35)) continue
    leaves.setMatrixAt(
      count++,
      new T.Matrix4().makeScale(r, 1.44 * r, r).setPosition(v.x, 1.42 * r, v.y),
    )
  }
  if (map.b.some((b) => b[0] === '116800998')) {
    for (let u = -125; u < 125; u += 7.7) {
      const x = 303 - u * 0.44 - u * u * 0.00114 + rand() * 5
      const r = 1.4 + rand() * 1.35
      leaves.setMatrixAt(
        count++,
        new T.Matrix4()
          .makeScale(r, 1.36 * r, r)
          .setPosition(x, 208 + r, u - 71),
      )
    }
  }
  if (civic && map.w.length) {
    const matrix = new T.Matrix4()
    const contains = (ring, x, z) => {
      let inside = false
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
        if (
          ring[i + 1] > z !== ring[j + 1] > z &&
          x <
            ((ring[j] - ring[i]) * (z - ring[i + 1])) /
              (ring[j + 1] - ring[i + 1]) +
              ring[i]
        )
          inside = !inside
      return inside
    }
    // Populate park interiors without placing crowns on streets, roofs or open water.
    const trunks = new T.Matrix4()
    const buildings = map.b.map((b) => ({
      p: b[7],
      x: b[2],
      z: b[3],
      r: Math.max(...b[7].map((q, i) => Math.abs(q - b[2 + (i % 2)]))) + 3,
    }))
    for (const garden of map.parks || []) {
      const xs = garden.filter((_, i) => i % 2 === 0),
        zs = garden.filter((_, i) => i % 2 === 1)
      const xmax = Math.min(620, Math.max(...xs)),
        zmax = Math.min(620, Math.max(...zs))
      for (let i = Math.max(-620, Math.min(...xs)); i < xmax; i += 8)
        for (let j = Math.max(-620, Math.min(...zs)); j < zmax; j += 8) {
          const x = i + 7 * rand(),
            z = j + 7 * rand(),
            r = 2.1 + rand() * 3.5
          if (
            count >= 18000 ||
            rand() < 0.42 ||
            !contains(garden, x, z) ||
            occupied(x, z, 1.8)
          )
            continue
          if (
            buildings.some(
              (b) =>
                Math.abs(x - b.x) < b.r &&
                Math.abs(z - b.z) < b.r &&
                contains(b.p, x, z),
            )
          )
            continue
          leaves.setMatrixAt(
            count++,
            trunks.makeScale(r, r * 1.23, r).setPosition(x, 1.23 * r, z),
          )
        }
    }
    let kept = 0
    for (let i = 0; i < count; i++) {
      leaves.getMatrixAt(i, matrix)
      const x = matrix.elements[12],
        z = matrix.elements[14]
      if (
        map.w.some(
          (p, j) =>
            contains(p, x, z) &&
            !map.holes?.[j]?.some((h) => contains(h, x, z)),
        )
      )
        continue
      leaves.setMatrixAt(kept++, matrix)
    }
    count = kept
  }
  leaves.count = count
  leaves.frustumCulled = false
  canopy(leaves, grove, mat, grade)
  grove.add(leaves)
  const dotPos = [],
    dotInfo = []
  function point(x, y, z, s, w) {
    dotPos.push(x, y + grade(x, z), z)
    dotInfo.push(s, w)
  }
  if (!regional) point(-24.6, 828, -2, 1, 2)
  for (let b of visual.b) {
    const [, , x, z, h] = b
    const p = tiers(b).at(-1)[1]
    if (h > 125 && Math.hypot(x + 25, z) > 87)
      point(p[0], h + 1, p[1], rand(), 2)
    if (h > 40 && Math.hypot(x + 25, z) > 87)
      for (let i = 0; i < p.length; i += 4)
        point(p[i], h + 0.6, p[i + 1], rand(), 1)
  }
  avenues(scene, map.t, mat, point, occupied, relief ? grade : null)
  for (const p of map.s) spaced(p, 12, (x, z) => point(x, 4.9, z, rand(), 3))
  for (const [w, p] of landscape.paths)
    spaced(p, w > 3 ? 18 : 24, (x, z, nx, nz) =>
      point(x + nx * w * 0.58, 2.6, z + nz * w * 0.58, rand(), 4),
    )
  const lights = new T.Points(
    geo({ position: [dotPos, 3], di: [dotInfo, 2] }),
    mat(
      `attribute vec2 di;varying vec3 tint;
void main(){
 vec3 p=position;p.y*=.004+.996*smoothstep(0.,.8,rise);
 vec4 v=viewMatrix*vec4(p,1.);
 float power=di.y<1.?.92:di.y==3.?1.22:di.y==4.?.65:1.25;
 if(di.y==2.)power=.1+pow(max(0.,sin(clock*3.9+di.x*6.)),4.)*2.;
 gl_PointSize=clamp(5800./(-v.z),2.,23.)*(.75+di.x*.5);
 tint=power*(di.y==2.?vec3(1.,.08,.02):(di.y==1.&&di.x>.48?vec3(.57,.84,1.):vec3(1.,.62,.29)))*(.018+.982*(1.-smoothstep(-.05,.65,day)))*rise;
 gl_Position=projectionMatrix*v;
}`,
      `varying vec3 tint;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,(exp(-r*9.)*.47+1.-smoothstep(.0,.15,r))*(1.-smoothstep(.35,.5,r)));}`,
      { transparent: true, blending: T.AdditiveBlending, depthWrite: false },
    ),
  )
  lights.frustumCulled = false
  scene.add(lights)
  // The map contains thin rings of the museum, not a continuous envelope.
  // Loft radial shells over the mapped base. Only the rings are selectable.
  if (map.b.some((b) => b[0] === '827855922')) {
    const points = [],
      faces = []
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5,
        radius = 41 + 6 * Math.sin(k * 2.1)
      for (let i = 0; i <= 16; i++)
        for (let j = 0; j <= 10; j++) {
          const u = i / 16,
            s = j / 5 - 1
          const r = 7 + radius * (1 - (1 - u) ** 1.72) - s * s * 4 * u
          const theta = a + s * (0.33 - 0.12 * u)
          const y =
            5 + (29 + 10 * Math.sin(a + 0.65)) * u ** 1.5 - 5 * u * s * s
          const n = points.length / 3
          points.push(141 + r * Math.cos(theta), y, -337 + r * Math.sin(theta))
          if (i && j) faces.push(n - 12, n - 11, n, n - 12, n, n - 1)
        }
    }
    const shell = geo({ position: [points, 3] })
    shell.setIndex(faces)
    shell.computeVertexNormals()
    grove.add(
      new T.Mesh(
        shell,
        mat(
          `varying vec3 N,pt;void main(){N=normal;pt=position;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
          `varying vec3 N,pt;void main(){
          vec3 c=vec3(.81,.84,.92)*(.4+.38*haze()+.31*max(dot(N,sun),0.));
          c+=vec3(.22,.25,.52)*(1.-haze());gl_FragColor=vec4(fog(c,pt),1.);
        }`,
          { side: T.DoubleSide },
        ),
      ),
    )
  }
  const rooftop = roofs(visual, grove, mat, projection)
  return { U, city, rooftop, ready, far, burjId, terrain, lakeOb, grove }
}
