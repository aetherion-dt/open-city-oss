import { studioTools } from './editions.js'
import { plateShader } from './optics'
import { heightField } from './district'
import { solar } from './architecture'
import * as T from 'three'
import url from '../data/address.jpg'
export const radialUV = { value: new T.Vector2() }
export const plate = { value: null },
  crop = { value: new T.Vector4(1, 1, 0.5, 0.5) },
  reveal = { value: 1 },
  split = { value: -1 }
export async function loadPlate(signal) {
  const loader = new T.TextureLoader()
  if (!signal) return loader.loadAsync(url)
  // The deferred web request must be cancellable even before response headers.
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error('Photo request failed')
  const source = URL.createObjectURL(await response.blob())
  try {
    const texture = await loader.loadAsync(source)
    if (signal.aborted) {
      texture.dispose()
      signal.throwIfAborted()
    }
    return texture
  } finally {
    URL.revokeObjectURL(source)
  }
}
// A regional view never samples the Dubai source. Keep the offline and
// direct flight paths eager, including the frame export entry point.
export const plateReady =
  url.startsWith('data:') ||
  location.hash === '#dubai' ||
  location.pathname === '/export.html'
    ? loadPlate().then((texture) => {
        plate.value = texture
      })
    : Promise.resolve()
export function film(renderer, scene, cam, city) {
  const { terrain, lakeOb, U } = city
  city.heightTarget = heightField(renderer, city.city)
  U.heights.value = city.heightTarget.depthTexture
  city.updateSun = solar(
    renderer,
    city.city,
    city.rooftop,
    U,
    U.cover.value ? city.far : null,
  )
  const rc = new T.PerspectiveCamera()
  const water = new T.WebGLRenderTarget(512, 512, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const hasWater = lakeOb.geometry.index.count > 0
  U.mirror.value = water.texture
  const post = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const main = new T.WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
  })
  const fx = new T.ShaderMaterial({
    uniforms: {
      plate,
      radialUV,
      crop,
      reveal,
      split,
      pic: { value: main.texture },
      sceneDepth: { value: main.depthTexture },
      quality: U.quality,
      study: U.study,
      edition: U.edition,
      tableRadius: U.coreRadius,
      civicLens: U.civicLens,
      eye: { value: cam.position },
      worldFromClip: { value: new T.Matrix4() },
      lightVP: U.lightVP,
      sunDepth: U.sunDepth,
      sun: U.sun,
      day: U.day,
      rise: U.rise,
      s: U.size,
    },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v; uniform sampler2D pic,plate;uniform vec4 crop;uniform float reveal,split;uniform vec2 s;
 ${plateShader}
 uniform sampler2D sceneDepth,sunDepth;
 uniform mat4 worldFromClip,lightVP;
 uniform vec3 sun,eye;
 uniform float day,rise,quality,civicLens,edition;
 ${studioTools}
 // Reconstruct nearby surfaces in metres to darken concave corners.
 // Reject distant samples and silhouettes rather than blurring depth.
 vec3 worldPoint(vec2 uv){
   vec4 p=worldFromClip*vec4(uv*2.-1.,texture2D(sceneDepth,uv).x*2.-1.,1.);
   return p.xyz/p.w-eye;
 }
 float contact(vec3 p){
   vec3 normal=cross(dFdx(p),dFdy(p));
   float range=length(p);
   if(quality<.5||range>1400.+700.*civicLens||dot(normal,normal)<1e-11)return 1.;
   normal=normalize(normal);
   if(dot(normal,p)>0.)normal=-normal;
   float radius=clamp(range*.021,1.35,14.);
   float size=clamp(s.y*radius/max(range,1.),4.,46.);
   float ao=0.;
   vec2 axis=vec2(.87,.49);
   for(int i=0;i<12;i++){
      vec2 offset=axis*(.13+.073*float(i))*size/s;
      vec3 d=worldPoint(clamp(v+offset,vec2(.0001),vec2(.9999)))-p;
      float l=max(.01,length(d));
      ao+=max(0.,dot(normal,d)/l-.105)*(1.-smoothstep(radius*.22,radius*1.5,l));
      axis=mat2(-.7374,.67549,-.67549,-.7374)*axis;
   }
   return 1.-(.116+.031*civicLens)*ao*(1.-smoothstep(710.+350.*civicLens,1400.+700.*civicLens,range));
 }
 // Evaluate sun visibility inside the air along this pixel's view ray.
 vec3 sunlitAir(vec3 dir,float range){
   float lobe=pow(max(0.,dot(dir,sun)),8.);
   float strength=lobe*smoothstep(-.65,.03,day)*(1.-smoothstep(.23,.86,day));
   if(strength<.006 || rise<.98)return vec3(0.);
   float dist=min(range,1570.);
   vec3 a=(lightVP*vec4(eye,1.)).xyz*.5+.5;
   vec3 stepRay=(lightVP*vec4(dir*dist/18.,0.)).xyz*.5;
   float scatter=0.;
   for(int i=0;i<18;i++){
     float t=float(i)+.5;
     vec3 q=a+stepRay*t;
     float visible=1.;
     if(max(abs(q.x-.5),abs(q.y-.5))<.499)
       visible=smoothstep(-.002,.002,textureLod(sunDepth,q.xy,0.).r-q.z);
     scatter+=visible*exp(-max(0.,eye.y+dir.y*dist*t/18.)*.004);
   }
   return vec3(1.,.56,.22)*(dist/1570.)*strength*scatter*.008;
 }
 void main(){
 float depth=texture2D(sceneDepth,v).x;
 vec4 scenePt=worldFromClip*vec4(v*2.-1.,depth*2.-1.,1.);
 vec3 ray=scenePt.xyz/scenePt.w-eye;
 vec3 c=texture2D(pic,v).rgb*max(.55,contact(ray))+sunlitAir(normalize(ray),length(ray));
 vec3 l1=textureLod(pic,v,1.5).rgb;
 vec3 l2=textureLod(pic,v,3.).rgb;
 vec3 l3=textureLod(pic,v,5.).rgb;
 vec3 l4=textureLod(pic,v,6.5).rgb;
 vec3 halo=max(vec3(0.),l1-.51)*.19+max(vec3(0.),l2-.36)*.22+max(vec3(0.),l3-.29)*.21+max(vec3(0.),l4-.26)*.18;
 c+=clamp(c-l1,vec3(-.12),vec3(.12))*.095;
 c+=halo*vec3(.47,.41,.36)*(1.-.84*smoothstep(.24,.68,min(l2.r,l2.b)));
 c=1.055*(c-.25)+.25;
 c+=vec3(.011,.016,.026)*(1.-smoothstep(.10,.46,c.g));
 c+=vec3(.028,.015,.006)*smoothstep(.29,.65,l3.r);
 c=mix(vec3(dot(c,vec3(.3,.57,.13))),c,1.015);
 c+=vec3(.003,.013,.024)*(1.-smoothstep(.02,.54,c.r));
 vec3 high=smoothstep(vec3(.67),vec3(1.08),c);
 c=mix(c,1.-.29*exp(-max(vec3(0.),c-.71)*3.7),high*.88);
 c+=vec3(.022,.017,.01)*clamp(length(l2-l4),.0,1.);
 if(civicLens>.5){
   float lum=dot(c,vec3(.2126,.7152,.0722));
   c+=clamp(c-l2,vec3(-.105),vec3(.105))*.21;
   c=mix(vec3(lum),c,1.08);
   c+=vec3(.032,.013,-.004)*smoothstep(.37,.82,lum)*smoothstep(-.6,.07,day);
   c+=vec3(.003,.012,.015)*(1.-smoothstep(.08,.33,lum));
 }
 c*=1.-.55*dot(v-.5,v-.5);
 if(reveal<1. || split>=0.){
 vec2 photoUV=sourceUV(crop.zw+(v-.5)*crop.xy);
 vec3 real=texture2D(plate,photoUV).rgb;
 if(split>=0.){
 float x=(v.x-split)*s.x;
 c=mix(real,c,smoothstep(-.6,.6,x));
 if(split>0. && split<1.) c=mix(c,vec3(.85,1.,.95),1.-smoothstep(.8,1.8,abs(x)));
 } else {
 // Far skyline first, foreground last. Exchange fine detail more
 // quickly than the local colour so mismatched silhouettes don't double.
 float range=length(ray);
 float layer=.27*(1.-smoothstep(240.,980.,range))+.19*(1.-v.y)+.08*v.x;
 float phase=reveal-layer;
 float low=smoothstep(.135,.325,phase);
 // Preserve lines on well aligned areas. Switch high contrast
 // discontinuities over a shorter interval to avoid doubled edges.
 float boundary=smoothstep(.05,.31,length(fwidth(real))+length(fwidth(c)));
 float width=mix(.056,.018,boundary);
 float sharp=smoothstep(.23-width,.23+width,phase);

 vec3 realSoft=textureLod(plate,photoUV,2.4).rgb;
 vec3 modelSoft=mix(c,l2,.72);
 float focus=smoothstep(.11,.217,phase)*(1.-smoothstep(.243,.35,phase));
 float mismatch=smoothstep(.09,.49,length(realSoft-modelSoft));
 vec3 details=mix(real-realSoft,c-modelSoft,sharp);
 c=mix(realSoft,modelSoft,low)+details*(1.-focus*(.23+.65*mismatch));
 // A diffused wash through the focus change hides edges that cannot
 // register between the historical plate and today's construction.
 c=mix(c,mix(textureLod(plate,photoUV,5.).rgb,l4,low),focus*mismatch*(.46+.19*boundary));
 c+=vec3(.043,.031,.019)*focus;
 }
 }
 if(edition==2.)c=miniature(c,ray);
 if(edition==4.)c=nocturne(c,halo);
 if(edition==1.||edition==3.){
 // Separate depth contours from the halftone screen so distant details stay quiet.
 float dist=length(ray);
 vec2 px=1./vec2(textureSize(sceneDepth,0));
 float edge=0.;
 for(int i=0;i<4;i++){
 vec2 delta=i<2?vec2(px.x,0.):vec2(0.,px.y);
 vec2 q=v+delta*(i%2==0?1.:-1.);
 vec4 p=worldFromClip*vec4(q*2.-1.,texture2D(sceneDepth,q).x*2.-1.,1.);
 float other=length(p.xyz/p.w-eye);
 edge=max(edge,(1.-smoothstep(3100.,6200.,min(dist,other)))*abs(other-dist)/max(2.,dist));
 }
 if(edition==3.)c=wash(c,edge);else{
 vec3 dye=mix(c,l1,.18);
 float key=clamp(dot(dye,vec3(.27,.61,.12)),0.,1.);
 float level=key*7.;
 float f=(floor(level)+smoothstep(.34,.66,fract(level)))/7.;
 vec3 ink=vec3(.034,.079,.16);
 vec3 paper=mix(ink,vec3(.16,.52,.57),smoothstep(.02,.54,f));
 paper=mix(paper,vec3(1.,.895,.703),smoothstep(.38,.96,f));
 paper+=vec3(.42,.08,-.17)*smoothstep(.01,.26,dye.r-dye.b);
 vec2 screen=mat2(.8,.6,-.6,.8)*gl_FragCoord.xy/5.;
 float dotMask=1.-smoothstep(.12,.32,length(fract(screen)-.5));
 c=mix(paper,c,.26)-dotMask*.057*(1.-key);
 c=mix(c,ink,.78*smoothstep(.025,.19,edge));
 }
 }
 gl_FragColor=vec4(c,1.);
 }`,
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), fx))
  const d = new T.Vector3()
  return () => {
    U.contextVisible.value = !!U.cover.value && city.far.visible
    const wh = renderer.getDrawingBufferSize(U.size.value)
    const q = U.quality.value
    const samples = q === 0 ? 0 : 4
    if (main.samples !== samples) {
      main.dispose()
      main.samples = samples
    }
    const resolution = [0.31, 0.47, 0.75][q]
    main.setSize(wh.x, wh.y)
    if (hasWater) {
      water.setSize(
        Math.round(wh.x * resolution),
        Math.round(wh.y * resolution),
      )
      rc.copy(cam)
      rc.position.y = 0.7 - cam.position.y
      cam.getWorldDirection(d)
      d.y *= -1
      rc.lookAt(d.add(rc.position))
      rc.rotateZ(-cam.userData.bank || 0)
      lakeOb.visible = false
      terrain.visible = false
      renderer.setRenderTarget(water)
      renderer.render(scene, rc)
      lakeOb.visible = true
      terrain.visible = true
    }
    U.tableClip.value = U.edition.value === 2
    U.tableWorld.value.multiplyMatrices(
      cam.matrixWorld,
      cam.projectionMatrixInverse,
    )
    renderer.setRenderTarget(main)
    renderer.render(scene, cam)
    U.tableClip.value = false
    fx.uniforms.worldFromClip.value.multiplyMatrices(
      cam.matrixWorld,
      cam.projectionMatrixInverse,
    )
    renderer.setRenderTarget(null)
    renderer.render(post, screen)
  }
}
