import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Arc-length samples along the original centreline. Both the car and its
// beams read the same texels. Limit the display budget on very dense maps.
export function routeTable(roads) {
  const track = [],
    starts = [],
    spans = [],
    edges = []
  for (const [width, path] of roads) {
    if (width < 6 || starts.length >= 14400) continue
    let length = 0
    const segments = []
    for (let i = 2; i < path.length; i += 2) {
      const x = path[i - 2],
        z = path[i - 1],
        dx = path[i] - x,
        dz = path[i + 1] - z
      const d = Math.hypot(dx, dz)
      if (d < 0.04) continue
      segments.push({ x, z, nx: dx / d, nz: dz / d, start: length })
      length += d
    }
    if (length < 24) continue
    const steps = Math.ceil(length / 2.2)
    const first = track.length / 4
    if (first + steps >= 262144) continue
    let index = 0
    for (let k = 0; k <= steps; k++) {
      const u = (k * length) / steps
      while (index < segments.length - 1 && segments[index + 1].start <= u)
        index++
      const { x, z, nx, nz, start } = segments[index]
      track.push(x + nx * (u - start), z + nz * (u - start), nx, nz)
    }
    const phase = Math.sin(path[0] * 0.31 + path[1] * 0.7)
    const n = Math.ceil(length / (width >= 10 ? 49 : 69))
    const offset = width >= 10.8 ? width * 0.125 : width * 0.25
    for (const side of [1, -1]) {
      for (let j = 0; j < n && starts.length < 14400; j++) {
        starts.push(
          first,
          steps,
          offset * (width >= 10.8 && j % 2 ? 3 : 1),
          Math.min(0.22, 5 / length),
        )
        edges.push(width * 0.5 + 1.22)
        spans.push(
          side,
          (j + 0.5) / n + phase + 0.19 * side,
          (8 + 1.3 * side + phase * 2) / length,
          Math.abs(Math.cos(path[0] + j * 3.6 + side)),
        )
      }
    }
  }
  return { track, starts, spans, edges }
}
const pathShader = `
uniform sampler2D routeMap;
attribute vec4 segment,trip;
vec4 waypoint(int k){
  return texelFetch(routeMap,ivec2(k%512,k/512),0);
}
void vehicle(out vec2 mid,out vec2 forward,out vec2 side,out float fade){
  float t=fract(clock*trip.z+trip.y);
  fade=smoothstep(.0,segment.w,min(t,1.-t));
  float index=min((trip.x>0.?t:1.-t)*segment.y,segment.y-.001);
  int k=int(segment.x)+int(index);
  vec4 a=waypoint(k),b=waypoint(k+1);
  vec4 samplePt=mix(a,b,fract(index));
  forward=normalize(dot(samplePt.zw,samplePt.zw)<.01?a.zw:samplePt.zw)*trip.x;
  side=vec2(forward.y,-forward.x);
  mid=samplePt.xy+side*segment.z;
}`
export function traffic(group, roads, mat, relief, occupied, left) {
  const { track, starts, spans, edges } = routeTable(roads)
  if (!starts.length) return
  if (!left) for (let i = 2; i < starts.length; i += 4) starts[i] *= -1
  const height = Math.ceil(track.length / 2048),
    pixels = new Float32Array(2048 * height)
  pixels.set(track)
  const routes = new T.DataTexture(
    pixels,
    512,
    height,
    T.RGBAFormat,
    T.FloatType,
  )
  routes.needsUpdate = true
  // Bilinear lookup in the same metre grid as the road vertices. Use
  // explicit texel fetches so this works without float filtering extensions.
  const grade = relief
    ? `
 uniform sampler2D topography;
 float sampleHeight(vec2 p){
   vec2 uv=clamp(p/32.+32.,0.,64.);
   ivec2 k=min(ivec2(uv),ivec2(63));
   vec2 f=uv-vec2(k);
   float a=mix(texelFetch(topography,k,0).r,texelFetch(topography,k+ivec2(1,0),0).r,f.x);
   float b=mix(texelFetch(topography,k+ivec2(0,1),0).r,texelFetch(topography,k+ivec2(1),0).r,f.x);
   return mix(a,b,f.y)*clamp((1536.-max(abs(p.x),abs(p.y)))/512.,0.,1.);
 }`
    : 'float sampleHeight(vec2 p){return 0.;}'
  // In normalized vehicle space, loft the sills, beltline and greenhouse.
  const body = new T.BoxGeometry(1, 1, 1, 1, 5, 1)
  const rings = [
    [-0.39, 0.91, -0.48, 0.47],
    [-0.3, 1, -0.5, 0.5],
    [0.018, 1, -0.49, 0.48],
    [0.083, 0.96, -0.405, 0.302],
    [0.432, 0.82, -0.28, 0.14],
    [0.474, 0.75, -0.235, 0.105],
  ]
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [y, w, back, front] = rings[Math.round((p.getY(i) + 0.5) * 5)]
    p.setXYZ(i, w * p.getX(i), y, p.getZ(i) < 0 ? back : front)
  }
  body.computeVertexNormals()
  const pieces = [body]
  for (const x of [-0.458, 0.458])
    for (const z of [-0.32, 0.32]) {
      pieces.push(
        new T.CylinderGeometry(1, 1, 1, 12)
          .rotateZ(Math.PI / 2)
          .scale(0.118, 0.205, 0.069)
          .translate(x, -0.295, z),
      )
    }
  for (const [i, g] of pieces.entries())
    g.setAttribute(
      'tyre',
      new T.Float32BufferAttribute(
        new Float32Array(g.attributes.position.count).fill(+!!i),
        1,
      ),
    )
  const geometry = mergeGeometries(pieces)
  for (const [key, data] of [
    ['segment', starts],
    ['trip', spans],
  ])
    geometry.setAttribute(
      key,
      new T.InstancedBufferAttribute(new Float32Array(data), 4),
    )
  const cars = new T.InstancedMesh(
    geometry,
    mat(
      grade +
        pathShader +
        `attribute float tyre;varying vec3 pt,N,local;varying float tone,rubber;
    void main(){
      float fade;vec2 mid,forward,side;
      vehicle(mid,forward,side,fade);
      local=position; tone=trip.w;rubber=tyre;
      vec3 shape=position;
      if(tyre<.5&&trip.w>.77&&position.y>.1)shape.z-=.104;

      pt.xz=mid+fade*(side*shape.x*1.87+forward*shape.z*(4.18+.89*trip.w));
      pt.y=sampleHeight(pt.xz)+.52+fade*(position.y+.5)*(1.46+.21*step(.77,trip.w));
      N=vec3(side.x*normal.x+forward.x*normal.z,normal.y,side.y*normal.x+forward.y*normal.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
    }`,
      `varying vec3 pt,N,local;varying float tone,rubber;
    void main(){
      vec3 tint=mix(vec3(.07,.105,.145),vec3(.61,.66,.69),step(.52,tone));
      if(tone<.17)tint=vec3(.56,.07,.035);
      if(tone>.82&&tone<.93)tint=vec3(.19,.27,.34);
      vec3 n=normalize(N),V=normalize(pt-cameraPosition),R=reflect(V,n);
      float sky=.5+.5*R.y;
      float sunKey=lighting(pt);
      vec3 c=tint*(.16+haze()*(.29+.51*sunKey*max(0.,dot(n,sun))));
      c+=vec3(.11,.155,.19)*sky*sky*haze();
      float x=abs(local.x),z=abs(local.z);
      if(local.y>.087&&local.y<.422 && !(x>.39 && abs(local.z+.03)<.019))
        c=vec3(.021,.048,.084)+horizon(R)*(.1+.39*sky)*haze();
      if(local.y<-.235)c*=.27;
      if(z>.47){
        if(x<.21 && local.y<-.045)c*=.16;
        if(x<.107&&abs(local.y+.16)<.04)c=vec3(.68)*(.4+.6*haze());
        float lamp=smoothstep(.18,.26,x)*(1.-smoothstep(.036,.08,abs(local.y+.071)));
        c+=lamp*(local.z>0.?vec3(1.,.92,.68):vec3(1.,.036,.003))*(1.12-.73*day);
      }
      c+=pow(max(0.,dot(R,sun)),68.)*haze()*sunKey*vec3(1.,.79,.56);
      if(rubber>.5){
        vec2 wheel=vec2((z-.32)/.069,(local.y+.295)/.205);
        c=vec3(.021,.025,.03);
        if(length(wheel)<.64&&x>.5)c+=vec3(.29,.32,.34)*(.39+.48*haze())*(.7+.3*cos(atan(wheel.y,wheel.x)*6.+clock*48.));
      }
      gl_FragColor=vec4(fog(c,pt),1.);
    }`,
    ),
    starts.length / 4,
  )
  cars.material.uniforms.routeMap = { value: routes }
  if (relief) {
    const tex = new T.DataTexture(
      Float32Array.from(relief.samples, (h) => h * 0.1),
      65,
      65,
      T.RedFormat,
      T.FloatType,
    )
    tex.needsUpdate = true
    cars.material.uniforms.topography = { value: tex }
  }
  cars.frustumCulled = false
  group.add(cars)
  // Illustrative walkers along road edges. Use a subset of the same
  // arc-length paths with independent walking speeds and gait phases.
  const walkers = [],
    paths = []
  const seen = new Set()
  for (let i = 0; i < starts.length && walkers.length < 9600; i += 4) {
    const sign = spans[i],
      first = starts[i],
      d = sign * edges[i / 4],
      key = first + ':' + sign
    if (seen.has(key)) continue
    seen.add(key)
    let begin = 0
    for (let j = 0; j <= starts[i + 1] + 1; j++) {
      const a = 4 * (first + j)
      if (
        j <= starts[i + 1] &&
        !occupied(
          track[a] + track[a + 3] * d,
          track[a + 1] - track[a + 2] * d,
          0.32,
        )
      )
        continue
      const steps = j - begin - 1
      if (steps >= 6) {
        const n = Math.ceil(steps / 14)
        for (let l = 0; l < n && walkers.length < 9600; l++) {
          const seed = Math.abs(Math.sin(first + sign + l * 51.12 + begin))
          paths.push(
            first + begin,
            steps,
            Math.abs(d),
            Math.min(0.2, 1.5 / steps),
          )
          walkers.push(
            sign,
            (l + 0.5) / n + spans[i + 1],
            (1.12 + 0.36 * seed) / (2.2 * steps),
            seed,
          )
        }
      }
      begin = j + 1
    }
  }
  if (walkers.length) {
    const figure = new T.SphereGeometry(1, 5, 4)
    const parts = 10
    for (const [name, values] of [
      ['segment', paths],
      ['trip', walkers],
    ])
      figure.setAttribute(
        name,
        new T.InstancedBufferAttribute(
          new Float32Array(values),
          4,
          false,
          parts,
        ),
      )
    const people = new T.InstancedMesh(
      figure,
      mat(
        grade +
          pathShader +
          `
    varying vec3 pt,color;
    void main(){
      float fade;vec2 mid,forward,side;
      vehicle(mid,forward,side,fade);
      int part=gl_InstanceID%10;
      float stepCycle=sin(clock*6.4+trip.y*23.);
      vec3 q=position;
      color=mix(vec3(.11,.24,.33),vec3(.93,.76,.52),step(.47,trip.w));
      float foot=part%2==0?1.:-1.;
      float swing=foot*stepCycle;
      float bob=.036*abs(cos(clock*6.4+trip.y*23.));
      if(trip.w>.8)color=vec3(.73,.24,.12);
      if(part==0||part==9){
        q=q*vec3(.112,.143,.12)+vec3(0.,1.585+bob,.026);
        color=mix(vec3(.39,.21,.14),vec3(.89,.65,.44),trip.w);
        if(part==9){q.y=1.68+bob+position.y*.088;q.x*=1.06;q.z-=.03;color=vec3(.065,.04,.03);}
      }else if(part==1){
        q=q*vec3(.212,.357,.146)+vec3(0.,1.15+bob,0.);
      }else if(part<4){
        q=q*vec3(.087,.438,.102)+vec3(.094*foot,.468+bob*.5,0.);
        q.z+=swing*(.91-q.y)*.38;
        color=vec3(.085,.107,.15);
      }else if(part<6){
        q=q*vec3(.065,.304,.073)+vec3(.211*foot,1.105+bob,0.);
        q.z-=swing*(1.395+bob-q.y)*.47;
      }else if(part<8){
        q=q*vec3(.086,.061,.155)+vec3(.094*foot,.065+bob*.5,.055+swing*.32);
        color=vec3(.19,.17,.15);
      }else{
        q=q*vec3(.16,.205,.094)+vec3(0.,1.21+bob,-.131);
        color=vec3(.12,.135,.19);
      }
      q*=.91+.15*trip.w;
      color*=.78+.22*normal.y;
      pt.xz=mid+fade*(side*q.x+forward*q.z);
      pt.y=sampleHeight(mid)+.446+fade*q.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
    }`,
        `varying vec3 pt,color;
    void main(){gl_FragColor=vec4(fog(color*(.26+.74*haze()),pt),1.);}`,
      ),
      (walkers.length / 4) * parts,
    )
    people.frustumCulled = false
    group.add(people)
  }
  // Project twin headlight beams and rear marker spill onto the road. Use
  // the same path, travel phase and intersection fade as the vehicle.
  const pools = new T.PlaneGeometry(1, 1)
  for (const key of ['segment', 'trip'])
    pools.setAttribute(key, geometry.getAttribute(key))
  const shadow = new T.InstancedMesh(
    pools,
    mat(
      grade +
        pathShader +
        `
    varying vec2 footprint;
    void main(){
      float fade;vec2 mid,forward,side;
      vehicle(mid,forward,side,fade);
      footprint=position.xy*2.;
      vec2 q=mid+fade*(side*footprint.x*1.43+forward*footprint.y*2.96);
      gl_Position=projectionMatrix*viewMatrix*vec4(q.x,sampleHeight(q)+.506,q.y,1.);
    }`,
      `varying vec2 footprint;
    void main(){gl_FragColor=vec4(.018,.023,.04,.84*(1.-smoothstep(.48,1.,max(abs(footprint.x),abs(footprint.y)))));}`,
      { transparent: true, depthWrite: false, side: T.DoubleSide },
    ),
    starts.length / 4,
  )
  shadow.frustumCulled = false
  shadow.material.uniforms.routeMap = { value: routes }
  if (relief)
    shadow.material.uniforms.topography = cars.material.uniforms.topography
  group.add(shadow)
  const beams = new T.InstancedMesh(
    pools,
    mat(
      grade +
        pathShader +
        `varying vec2 uvRoad;varying float power;
    void main(){
      float fade;vec2 mid,forward,side;
      vehicle(mid,forward,side,fade);
      uvRoad=vec2(position.x*5.8,position.y*18.+4.);
      vec2 q=mid+fade*(side*uvRoad.x+forward*uvRoad.y);
      vec3 pt=vec3(q.x,sampleHeight(q)+.512,q.y);
      power=fade*(1.-smoothstep(-.07,.53,day))*(1.-smoothstep(650.,1650.,distance(pt,cameraPosition)));
      gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
    }`,
      `varying vec2 uvRoad;varying float power;
    void main(){
      float dist=abs(uvRoad.y)-2.;
      float off=abs(uvRoad.x)-.61;
      float width=.19+.15*max(.0,dist);
      float beam=exp(-off*off/(width*width))*smoothstep(-.15,.24,dist);
      vec3 c=uvRoad.y>0.?vec3(1.,.93,.79)*(1.-smoothstep(.0,10.9,dist)):vec3(1.,.045,.014)*(1.-smoothstep(.0,2.9,dist));
      gl_FragColor=vec4(c,power*beam*.9);
    }`,
      {
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      },
    ),
    starts.length / 4,
  )
  if (relief)
    beams.material.uniforms.topography = cars.material.uniforms.topography
  beams.frustumCulled = false
  group.add(beams)
}
