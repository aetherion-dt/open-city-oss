import * as T from 'three'
import { spaced } from './district'

// Input width is a rendering estimate from the OSM class. Count incident
// segments at shared vertices so isolated endpoints never get zebra stripes.
export function avenueLayout(roads, grade = null) {
  const degree = new Map(),
    position = [],
    station = [],
    crossings = [],
    indices = [],
    lamps = []
  const key = (p, i) => Math.round(p[i] * 10) + ',' + Math.round(p[i + 1] * 10)
  const paths = roads.map(([width, raw]) => {
    const p = []
    for (let i = 0; i < raw.length; i += 2)
      if (
        !p.length ||
        Math.hypot(raw[i] - p.at(-2), raw[i + 1] - p.at(-1)) > 0.04
      )
        p.push(raw[i], raw[i + 1])
    for (let i = 0; i < p.length; i += 2) {
      const k = key(p, i)
      degree.set(k, (degree.get(k) || 0) + (i > 0) + (i < p.length - 2))
    }
    return [width, p]
  })
  for (const [width, raw] of paths) {
    const p = grade ? raw.slice(0, 2) : raw
    if (grade)
      for (let j = 2; j < raw.length; j += 2) {
        const x = raw[j - 2],
          z = raw[j - 1],
          dx = raw[j] - x,
          dz = raw[j + 1] - z
        const steps = Math.ceil(Math.hypot(dx, dz) / 5)
        for (let k = 1; k <= steps; k++)
          p.push(x + (dx * k) / steps, z + (dz * k) / steps)
      }
    if (p.length < 4) continue
    let u = 0
    const normal = (i) => {
      const dx = p[i + 2] - p[i],
        dz = p[i + 3] - p[i + 1],
        d = Math.hypot(dx, dz)
      return [dz / d, -dx / d]
    }
    const end = p.length - 2
    const startCross = degree.get(key(p, 0)) >= 3
    const endCross = degree.get(key(p, end)) >= 3
    let length = 0
    for (let i = 2; i <= end; i += 2)
      length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])
    const half = width / 2
    for (let i = 0; i <= end; i += 2) {
      const a = normal(Math.max(0, i - 2)),
        b = normal(Math.min(end - 2, i))
      const dot = a[0] * b[0] + a[1] * b[1]
      const n =
        dot < -0.72 ? b : [(a[0] + b[0]) / (1 + dot), (a[1] + b[1]) / (1 + dot)]
      if (i) u += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])
      const k = position.length / 3
      for (const extra of [0, width < 6 ? 1.15 : 2.35]) {
        for (const side of [-1, 1]) {
          const x = (half + extra) * side
          position.push(
            p[i] + x * n[0],
            (extra ? 0.41 : 0.48) +
              (grade?.(p[i] + x * n[0], p[i + 1] + x * n[1]) || 0),
            p[i + 1] + x * n[1],
          )
          station.push(u, x, half, extra)
          crossings.push(startCross ? u : 10000, endCross ? length - u : 10000)
        }
      }
      if (i)
        for (const j of [k, k + 2])
          indices.push(j - 4, j - 3, j, j, j - 3, j + 1)
    }
    if (width >= 6)
      spaced(p, 24, (x, z, nx, nz) => {
        if (lamps.length < 4200)
          lamps.push([x + nx * (half + 0.58), z + nz * (half + 0.58), nx, nz])
      })
  }
  return { position, station, crossings, indices, lamps }
}

export function avenues(scene, roads, mat, point, occupied, grade) {
  const { position, station, crossings, indices, lamps } = avenueLayout(
    roads,
    grade,
  )
  if (!indices.length) return
  const geometry = new T.BufferGeometry()
  for (const [key, array, size] of [
    ['position', position, 3],
    ['pathInfo', station, 4],
    ['junction', crossings, 2],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(array, size))
  geometry.setIndex(indices)
  const surface = new T.Mesh(
    geometry,
    mat(
      `attribute vec4 pathInfo;attribute vec2 junction;varying vec4 way;varying vec2 ends;varying vec3 pt;
    void main(){way=pathInfo;ends=junction;pt=position;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      `varying vec4 way;varying vec2 ends;varying vec3 pt;
    float stripe(float x,float halfWidth,float px){
      return (1.-smoothstep(halfWidth-px,halfWidth+px,abs(x)))*min(1.,halfWidth/max(.001,px)*1.8);
    }
    void main(){
      float u=way.x,v=way.y,r=way.z,edge=r-abs(v);
      float across=max(.018,.53*fwidth(v)),along=max(.018,.53*fwidth(u));
      float sunlit=lighting(pt);
      float dusk=1.-smoothstep(-.3,.49,day);
      float detail=1.-smoothstep(.22,1.3,max(across,along));
      float grain=(noise(pt.xz*4.6)-.5)*detail;
      float aggregate=noise(pt.xz*.31);
      float lamp=abs(fract(u/24.)-.5)*24.;
      float spill=exp(-.023*lamp*lamp-.026*pow(abs(v-r+.9),2.));
      vec3 light=mix(vec3(.105,.16,.29),mix(vec3(.60,.73,.95),vec3(1.17,1.09,.98),sunlit),haze());
      vec3 c;
      if(way.w>.0){
        vec2 st=vec2(u*.72,edge*1.7);
        st.x+=.5*mod(floor(st.y),2.);
        vec2 grid=abs(fract(st)-.5);
        float joint=smoothstep(.444,.496,max(grid.x,grid.y))*detail;
        c=vec3(.47,.45,.425)*(.87+.15*rng(floor(st))*detail+.14*aggregate+.09*grain-.27*joint);
        c+=vec3(.17)*stripe(edge+.12,.11,across);
        float ramp=abs(min(ends.x,ends.y)-r-3.);
        float tactile=(1.-smoothstep(1.1,1.3+along,ramp))*stripe(edge+.59,.32,across);
        float studs=1.-smoothstep(.13,.27,length(fract(vec2(u,v)*9.)-.5));
        c=mix(c,vec3(.89,.58,.16)*(.94+studs*.18),tactile*detail);
        c*=1.-.43*smoothstep(way.w-.34,way.w,-edge);
      }else{
        float lanes=r>=5.4?2.:1.;
        float lanePos=abs(v)*lanes/r;
        float tracks=1.-smoothstep(.055,.17+across*.24,abs(abs(fract(lanePos)-.5)-.235));
        c=vec3(.195,.211,.231)*(.87+.19*aggregate+grain*.16-.16*tracks*detail);
        c*=.70+.30*smoothstep(.13,.47,edge);
        float dash=(1.-smoothstep(.17,.22+along*.11,abs(fract(u/8.)-.5)))*stripe(abs(v)-r*.5,.076,across)*step(1.5,lanes);
        float divider=stripe(abs(v)-.105,.054,across)*step(3.,r);
        float shoulder=stripe(edge-.28,.078,across);
        float junction=min(ends.x,ends.y);
        float zone=1.-smoothstep(1.43,1.55+along,abs(junction-r-3.));
        float zebra=zone*stripe(fract(v/1.03)-.5,.26,across)*step(.52,edge)*detail;
        float mark=smoothstep(r+4.5,r+5.,junction);
        float stop=stripe(junction-r-5.,.18,along)*step(.2,v);
        c+=vec3(.62,.59,.51)*((dash+shoulder)*mark+max(zebra,stop));
        c+=vec3(.75,.585,.24)*divider*mark;
        // Cast iron inspection covers and slotted drainage near the kerb.
        vec2 lid=vec2(mod(u+7.,29.)-14.5,v-r*.35);
        float metal=1.-smoothstep(.32,.36+across,length(lid));
        float slots=step(.46,fract(u*16.));
        float drain=(1.-smoothstep(.31,.35+along,abs(mod(u,18.)-9.)))*stripe(edge-.23,.178,across);
        c=mix(c,vec3(.063,.074,.086)*(.66+.46*slots),detail*max(metal,drain));
        vec3 D=normalize(pt-cameraPosition);
        float spec=pow(max(.0,dot(reflect(D,vec3(0.,1.,0.)),sun)),52.);
        c+=vec3(.63,.42,.27)*spec*sunlit*haze()*(.42+.58*aggregate);
      }
      c*=light;
      if(edition==4.){
        float distant=smoothstep(40.,380.,distance(pt,cameraPosition));
        float glint=exp(-.26*pow(abs(v-r+1.),2.))*(.5+.5*noise(vec2(u*.8,v*4.)));
        c+=vec3(.45,.28,.125)*(.035+.32*glint+.10*exp(-.78*abs(edge))+.52*distant*spill);
      }
      c+=vec3(1.,.626,.29)*dusk*(.056+.41*spill)*(.74+.26*aggregate);
      gl_FragColor=vec4(fog(c,pt),1.);
    }`,
      { side: T.DoubleSide },
    ),
  )
  scene.add(surface)
  if (!lamps.length) return
  const posts = new T.InstancedMesh(
    new T.BoxGeometry(),
    mat(
      `varying vec3 pt;varying float bulb,wood;
    void main(){pt=(instanceMatrix*vec4(position,1.)).xyz;pt.y*=smoothstep(.32,1.,rise);bulb=instanceColor.r;wood=instanceColor.g;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      `varying vec3 pt;varying float bulb,wood;
    void main(){vec3 c=vec3(.105,.135,.154)*(.5+.66*haze())+bulb*vec3(1.,.78,.47)*(1.24-day);c+=wood*vec3(.52,.245,.056)*(.27+.74*haze())*(.45+.61*lighting(pt));gl_FragColor=vec4(fog(c,pt),1.);}`,
    ),
    lamps.length * 10,
  )
  const m = new T.Matrix4()
  let k = 0
  for (const [x, z, nx, nz] of lamps) {
    if (occupied(x, z)) continue
    const pad = grade?.(x, z) || 0
    const put = (dist, y, w, h, d, bulb, along = 0, wood = 0) => {
      m.makeRotationY(-Math.atan2(nz, nx))
        .scale(new T.Vector3(w, h, d))
        .setPosition(
          x - dist * nx - along * nz,
          y + pad,
          z - dist * nz + along * nx,
        )
      posts.setMatrixAt(k, m)
      posts.setColorAt(k++, new T.Color(bulb, wood, 0))
    }
    put(0, 3.54, 0.139, 6.28, 0.139, 0)
    put(0.85, 6.6, 1.79, 0.15, 0.16, 0)
    put(1.64, 6.53, 0.62, 0.16, 0.37, 1)
    // Timber seats, steel supports and two kerb bollards beside selected lamps.
    if (
      Math.sin(0.31 * x + 0.13 * z) > 0.29 &&
      [1.15, 2, 2.85].every(
        (t) => !occupied(x + 0.61 * nx - t * nz, z + 0.61 * nz + t * nx, 0.53),
      )
    ) {
      for (const t of [1.34, 2.66]) put(-0.61, 0.62, 0.49, 0.44, 0.09, 0, t)
      put(-0.61, 0.87, 0.55, 0.09, 1.85, 0, 2, 1)
      for (const y of [1.11, 1.32]) put(-0.86, y, 0.08, 0.15, 1.85, 0, 2, 1)
      for (const t of [1, 3]) put(0.12, 0.83, 0.14, 0.86, 0.14, 0, t)
    }
    point(x - 1.64 * nx, 6.47, z - 1.64 * nz, 0.5, 0)
  }
  posts.count = k
  if (k) scene.add(posts)
}

// Index short pieces rather than entire diagonal bounding boxes. This is
// used only to reject street furniture on the carriageway.
export function onRoad(roads) {
  const bins = new Map()
  const cell = (x) => Math.floor(x / 22)
  const key = (x, z) => x * 10000 + z
  for (const [w, p] of roads) {
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        z = p[i - 1],
        dx = p[i] - x,
        dz = p[i + 1] - z
      const d2 = dx * dx + dz * dz
      if (!d2) continue
      const n = Math.ceil(Math.sqrt(d2) / 19),
        pad = w / 2 + 1
      const line = { x, z, dx, dz, d2, r: w / 2 }
      for (let j = 0; j < n; j++) {
        const a = x + (dx * j) / n,
          b = z + (dz * j) / n
        for (
          let u = cell(a + Math.min(0, dx / n) - pad);
          u <= cell(a + Math.max(0, dx / n) + pad);
          u++
        )
          for (
            let v = cell(b + Math.min(0, dz / n) - pad);
            v <= cell(b + Math.max(0, dz / n) + pad);
            v++
          ) {
            const id = key(u, v)
            if (!bins.has(id)) bins.set(id, new Set())
            bins.get(id).add(line)
          }
      }
    }
  }
  return (x, z, margin = 0) => {
    const lines = bins.get(key(cell(x), cell(z)))
    if (!lines) return false
    for (const s of lines) {
      const u = x - s.x,
        v = z - s.z,
        t = Math.max(0, Math.min(1, (u * s.dx + v * s.dz) / s.d2))
      if ((u - t * s.dx) ** 2 + (v - t * s.dz) ** 2 < (s.r + margin) ** 2)
        return true
    }
    return false
  }
}
