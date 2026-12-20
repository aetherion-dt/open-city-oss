import * as T from 'three'
import { land, size, span, unpack } from './context.js'

// The four masks interpolate separately so mipmapping a river beside
// a road cannot produce a strip of unrelated land cover.
export function coverTexture(data) {
  const cells = unpack(data)
  const pixels = new Uint8Array(cells.length * 4)
  for (let i = 0; i < cells.length; i++) {
    const k = i * 4,
      v = cells[i]
    if (v === land.roof) pixels[k] = 255
    if (v === land.lawn || v === land.trees)
      pixels[k + 1] = v === land.trees ? 255 : 178
    if (v === land.water) pixels[k + 2] = 255
    if (v === land.street || v === land.bridge) pixels[k + 3] = 255
  }
  const tex = new T.DataTexture(pixels, size, size)
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

// Plant only on the mapped cover. Reservoir sampling keeps the entire
// district represented even when a single park exceeds the crown budget.
export function parkland(parent, data, grade, mat) {
  if (!data) return
  const grid = unpack(data)
  const transforms = []
  let seed = 3581,
    n = 0
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < grid.length; i++) {
    const kind = grid[i]
    if (kind !== land.trees && kind !== land.lawn) continue
    const x = (((i % size) + 0.15 + 0.7 * random()) * span) / size - span / 2
    const z =
      ((Math.floor(i / size) + 0.15 + 0.7 * random()) * span) / size - span / 2
    const woodland = kind === land.trees
    if (
      Math.max(Math.abs(x), Math.abs(z)) < 395 ||
      (!woodland && random() > 0.22)
    )
      continue
    const r = woodland ? 4.3 + random() * 3.6 : 2.5 + random() * 2.5
    const k = n < 7500 ? n : Math.floor(random() * (n + 1))
    n++
    if (k < 7500) transforms[k] = [x, grade(x, z) + r * 0.79, z, r]
  }
  if (!transforms.length) return
  const crowns = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    mat(
      `varying vec3 pt,N; varying float seed;
 void main(){
  seed=rng(instanceMatrix[3].xz);
  N=normal;
  pt=(instanceMatrix*vec4(position*(.88+.24*rng(position.xz+seed)),1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
 }`,
      `varying vec3 pt,N;varying float seed;
 void main(){
   vec3 tint=mix(vec3(.046,.157,.126),vec3(.331,.401,.155),seed);
   float sunlit=max(.0,dot(normalize(N),sun));
   float leaf=noise(pt.xz*.72+pt.y);
   vec3 c=tint*(.12+haze()*(.53+.74*sunlit))*(.78+.37*leaf)*(.64+.4*N.y);
   gl_FragColor=vec4(fog(c,pt),1.);
 }`,
    ),
    transforms.length,
  )
  const m = new T.Matrix4()
  transforms.forEach(([x, y, z, r], i) =>
    crowns.setMatrixAt(i, m.makeScale(r, r * 1.23, r).setPosition(x, y, z)),
  )
  crowns.frustumCulled = false
  parent.add(crowns)
}

export const groundCover = `
 if(contextVisible){
    vec2 cell=p/4096.+.5;
    vec4 districtMask=texture2D(cover,cell);
    float edgeFade=1.-smoothstep(1850.,2060.,r);
    float remote=smoothstep(coreRadius-42.,coreRadius+72.,r);
    float sunlight=lighting(pt);
    float skyLight=.15+.85*haze();
    float warm=(1.-smoothstep(-.45,.48,day));
    float grain=noise(p*.09);
    vec3 neutral=mix(vec3(.184,.223,.252),vec3(.419,.397,.354),noise(p*.013));
    vec3 blocks=neutral*(.71+.44*grain)*(.58+.44*sunlight)*skyLight;
    vec3 parks=mix(vec3(.07,.154,.114),vec3(.31,.367,.157),grain)*(.65+.31*sunlight)*skyLight;
    blocks=mix(blocks,parks,clamp(districtMask.g*1.36,0.,1.));
    blocks=mix(blocks,vec3(.14,.165,.207)*skyLight,districtMask.r*.84);
    blocks=mix(blocks,vec3(.136,.16,.193)*skyLight,districtMask.a);
    blocks+=vec3(.91,.505,.209)*districtMask.a*warm*(.15+.36*noise(floor(p/17.)));
    vec3 lake=mix(vec3(.035,.085,.13),vec3(.139,.323,.383),haze());
    lake=mix(lake,horizon(normalize(pt-cameraPosition)),.22+.23*grain);
    blocks=mix(blocks,lake,smoothstep(.12,.88,districtMask.b));
    c=mix(c,blocks,remote*edgeFade*(.84+.16*smoothstep(880.,1260.,r)));
    c=mix(c,parks,edgeFade*min(1.,districtMask.g*1.58)*.87);
    c*=1.-.26*remote*edgeFade*textureLod(cover,cell,1.35).r;
    c=mix(c,horizon(normalize(pt-cameraPosition))*.89,smoothstep(1740.,2670.,r));
 }
`
