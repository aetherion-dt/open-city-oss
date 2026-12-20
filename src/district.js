import { landscape, regional } from './region'
import * as T from 'three'

// Keep the recorded height and the street footprint. Only inset the upper
// storeys if the centre sees every edge, so the terraces stay on the roof.
export function tiers([id, name, x, z, h, min, , p, , , , area]) {
  const whole = [[h, p]]
  // Preserve the continuous silhouette under the shared deck.
  if (/^(116801004|172307471|172307472)$/.test(id)) return whole
  id = id.replace('tile-', '')
  if (
    h < (regional ? 27 : 88) ||
    min > 18 ||
    area < 350 ||
    area > 4800 ||
    Math.hypot(x + 25, z) < 90 ||
    !Number.isFinite(+id)
  )
    return whole
  let sign = 0
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length
    const cross = (p[i] - x) * (p[j + 1] - z) - (p[i + 1] - z) * (p[j] - x)
    if (cross * sign < 0) return whole
    if (cross) sign = Math.sign(cross)
  }
  const inset = (k) => p.map((v, i) => v * k + (i % 2 ? z : x) * (1 - k))
  const style = +id % 5
  // Keep street walls full-width up to the setback. Vary the penthouse
  // position toward a vertex, staying inside the original convex polygon.
  if (h < 88) {
    if (style === 0 || area < 470 || min !== 0) return whole
    const pivot = (+id % (p.length / 2)) * 2
    const step = (s) =>
      p.map(
        (v, i) =>
          v * s +
          (1 - s) * (0.51 * (i % 2 ? z : x) + 0.49 * p[pivot + (i % 2)]),
      )
    const cap = Math.min(11, h * 0.17)
    if (style === 2 && h >= 48)
      return [
        [h - cap, p],
        [h - cap * 0.38, step(0.85)],
        [h, step(0.58)],
      ]
    return [
      [h - cap * (style === 1 ? 0.58 : 1), p],
      [h, step(style === 3 ? 0.63 : 0.82)],
    ]
  }
  const cap = Math.min(34, h * (0.068 + 0.021 * style))
  if (style === 0)
    return [
      [h - 5, p],
      [h, inset(0.73)],
    ]
  if (style === 1 || h < 140)
    return [
      [h - cap, p],
      [h, inset(0.79)],
    ]
  return [
    [h - cap, p],
    [h - cap * 0.42, inset(0.82)],
    [h, inset(style === 4 ? 0.39 : 0.6)],
  ]
}

// Sample along a whole polyline, carrying spacing across short OSM segments.
export function spaced(path, spacing, visit) {
  let next = spacing * 0.5
  for (let i = 2; i < path.length; i += 2) {
    const x = path[i - 2],
      z = path[i - 1],
      dx = path[i] - x,
      dz = path[i + 1] - z
    const length = Math.hypot(dx, dz)
    if (!length) continue
    for (; next < length; next += spacing)
      visit(
        x + (dx * next) / length,
        z + (dz * next) / length,
        dz / length,
        -dx / length,
      )
    next -= length
  }
}

// Ground light and contact masks in map coordinates, independent of the camera.
// R = boulevards, G = building contact, B = waterside lighting.
export function districtMap(map) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 2048, 2048)
  ctx.translate(1024, 1024)
  ctx.scale(2048 / 2688, 2048 / 2688)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.globalCompositeOperation = 'lighter'
  function line(p, width, color, closed = false) {
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    for (let j = 2; j < p.length; j += 2) ctx.lineTo(p[j], p[j + 1])
    if (closed) ctx.closePath()
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  for (const [, , , , h, b, , p] of map.b) {
    if (b > 3 || h < 4) continue
    line(p, 16, '#002000', true)
    line(p, 6, '#005900', true)
  }
  for (const [w, p] of landscape.paths) {
    line(p, w + 8, '#170000')
    line(p, w + 1, '#3e0000')
  }
  const { trees } = landscape
  ctx.fillStyle = '#005100'
  for (let i = 0; i < trees.length; i += 2) {
    ctx.beginPath()
    ctx.arc(trees[i], trees[i + 1], 3.4, 0, 2 * Math.PI)
    ctx.fill()
  }
  for (const [w, p] of map.t) {
    line(p, w + 26, '#180000')
    line(p, w + 10, '#330000')
    line(p, w, '#4a0000')
  }
  for (const p of map.s) {
    line(p, 32, '#00001c')
    line(p, 15, '#000035')
    line(p, 6, '#00006e')
  }
  const tex = new T.CanvasTexture(canvas)
  tex.generateMipmaps = true
  return tex
}

// Orthographic depth supplies a single top elevation per map cell. No scene
// rendering inside the animation loop is needed to update the height field.
export function heightField(renderer, city) {
  const target = new T.WebGLRenderTarget(2048, 2048, {
    depthTexture: new T.DepthTexture(2048, 2048),
  })
  const cam = new T.OrthographicCamera(-1344, 1344, 1344, -1344, 1, 1025)
  cam.position.set(0, 1025, 0)
  cam.up.set(0, 0, -1)
  cam.lookAt(0, 0, 0)
  const mesh = new T.Mesh(
    city.geometry,
    new T.MeshDepthMaterial({ side: T.DoubleSide }),
  )
  const scene = new T.Scene()
  scene.add(mesh)
  renderer.setRenderTarget(target)
  renderer.render(scene, cam)
  renderer.setRenderTarget(null)
  mesh.material.dispose()
  return target
}

export const reflection = `
uniform sampler2D heights;
uniform sampler2D district;
vec2 mapUV(vec2 p){return .5+p*vec2(1.,-1.)/2688.;}
vec3 reflectedCity(vec3 origin, vec3 ray, vec3 surface){
 vec3 sky=mix(horizon(ray),vec3(.17,.35,.58)*(.3+.7*haze()),smoothstep(.02,.7,ray.y));
 float hot=distance(ray,sun);
 sky+=vec3(1.,.65,.29)*haze()*(.91*exp(-hot*7.)+1.8*exp(-hot*32.));
 vec3 result=mix(sky*.68,sky,smoothstep(-.22,.02,ray.y));
 float t=4.;
 for(int i=0;i<24;i++){
   vec3 q=origin+surface*2.5+ray*t;
   vec2 uv=mapUV(q.xz);
   if(max(abs(uv.x-.5),abs(uv.y-.5))>.499 || q.y>830.)break;
   float roof=(1.-textureLod(heights,uv,0.).x)*1024.;
   if(q.y<=roof){
     vec3 pools=textureLod(district,uv,2.).rgb;
     vec3 body=vec3(.042,.098,.144)*(.51+.7*haze());
     vec2 cell=floor(vec2((q.x+q.z)*.16,q.y*.24));
     float lamps=step(.8,rng(cell))*step(4.,q.y);
     body+=vec3(.94,.63,.36)*(lamps*.36+pools.r*.63+pools.b*.72)*(1.-max(day,0.));
     body+=vec3(.26,.3,.37)*haze()*smoothstep(0.,160.,q.y)*(.65+.35*rng(vec2(roof)));
     return mix(body,result,smoothstep(100.,770.,t)*.76);
   }
   t=t*1.133+4.;
 }
 return result;
}
`
