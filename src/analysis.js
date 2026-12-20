// East +X, south +Z, metres. Keep the analytics independent of the renderer.
import { map, region, regional, offset } from './region'
export const buildings = map.b
const ranked = buildings
  .map((b, i) => i)
  .sort((i, j) => buildings[j][4] - buildings[i][4])
const main =
  ranked.find(
    (i) =>
      buildings[i][5] === 0 &&
      buildings[i][4] >= buildings[ranked[0]][4] * 0.98 &&
      buildings[i][1],
  ) ?? ranked[0]
const first = buildings[main]
const other =
  ranked.find(
    (i) =>
      Math.hypot(buildings[i][2] - first[2], buildings[i][3] - first[3]) >
      region.width * 0.2,
  ) ?? ranked.find((i) => i !== main)
const observer = ranked.find(
  (i) =>
    i !== main &&
    i !== other &&
    buildings[i][1] &&
    buildings[i][5] === 0 &&
    Math.hypot(buildings[i][2] - first[2], buildings[i][3] - first[3]) >
      region.width * 0.15,
)
export const address = regional
  ? (observer ?? other)
  : buildings.findIndex((b) => b[0] === '532836513')
export const burj = buildings.findIndex((b) => b[0] === '446646206')
export const isSpire = (b) =>
  !regional && b[0].startsWith('137') && Math.hypot(b[2] + 25, b[3]) < 86
export const names = (i) => buildings[i][1] || '지도 형상 ' + buildings[i][0]
export const bearing = ['북', '북동', '동', '남동', '남', '남서', '서', '북서']
export const height = (i) => (i === burj ? 585 : buildings[i][4])
export const floors = (i) =>
  Math.min(
    220,
    Math.max(
      1,
      Math.round(buildings[i][9] || (height(i) - buildings[i][5]) / 3.4),
    ),
  )
export const mean = (p) => {
  let x = 0,
    z = 0
  for (let j = 0; j < p.length; j += 2) {
    x += p[j]
    z += p[j + 1]
  }
  return [(2 * x) / p.length, (2 * z) / p.length]
}
const tower = [85, 200, 350, 520, 700, 828].map((y) => [-24.6, y, -2])
const jets = map.j.map((p) => {
  const [x, z] = mean(p)
  return [x, 3, z]
})
export const landmarks = [main, other]
export const targets = [...tower, ...jets]
export function setLandmarks(a, b) {
  if (!regional || a === b || !buildings[a] || !buildings[b]) return
  landmarks[0] = a
  landmarks[1] = b
  targets.length = 0
  for (const [i, n] of [
    [a, 6],
    [b, 7],
  ]) {
    const [, , x, z, h, base] = buildings[i]
    for (let k = 1; k <= n; k++)
      targets.push([x, base + ((h - base) * k) / n, z])
  }
}
setLandmarks(main, other)
export function direction(i) {
  const b = buildings[i]
  const [x, , z] = regional ? targets[i === landmarks[0] ? 6 : 0] : [55, 0, 90]
  return (Math.round((Math.atan2(x - b[2], b[3] - z) * 4) / Math.PI) + 8) % 8
}
const r = Math.PI / 180
export function eye(i, f, dir) {
  const b = buildings[i],
    y = b[5] + ((height(i) - b[5]) * (f - 0.51)) / floors(i)
  let ring = b[7]
  if (i === burj) {
    const active = buildings.filter((q) => isSpire(q) && q[4] > y)
    ring = active.flatMap((q) => q[7])
  }
  const nx = Math.sin((dir * Math.PI) / 4),
    nz = -Math.cos((dir * Math.PI) / 4)
  // Midpoint of the portion of the frontmost edge near the support line.
  let max = -Infinity
  for (let j = 0; j < ring.length; j += 2) {
    const s = ring[j] * nx + ring[j + 1] * nz
    max = Math.max(s, max)
  }
  let tx = 0,
    tz = 0,
    n = 0
  for (let j = 0; j < ring.length; j += 2)
    if (max - ring[j] * nx - ring[j + 1] * nz < 1.3) {
      tx += ring[j]
      tz += ring[j + 1]
      n++
    }
  return [tx / n + 4 * nx, y, tz / n + 4 * nz, nx, nz]
}
const size = 64,
  grid = new Map()
function makeBlock(p, base, top, id) {
  const a = [],
    b = []
  for (let k = 0; k < p.length; k += 2) {
    a.push(p[k])
    b.push(p[k + 1])
  }
  return {
    x0: Math.min(...a),
    x1: Math.max(...a),
    z0: Math.min(...b),
    z1: Math.max(...b),
    p,
    base,
    top,
    id,
    tag: 0,
  }
}
const cell = (x) => Math.floor(x / size)
const key = (x, z) => x * 10000 + z
const blocks = buildings.map((b, i) =>
  makeBlock(b[7], b[5], b[4], isSpire(b) ? burj : i),
)
for (const b of blocks)
  for (let x = cell(b.x0); x <= cell(b.x1); x++)
    for (let z = cell(b.z0); z <= cell(b.z1); z++) {
      const k = key(x, z)
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(b)
    }
export function proposal(x, z, w, d, h) {
  const a = w / 2,
    c = d / 2
  return makeBlock(
    [x - a, z - c, x + a, z - c, x + a, z + c, x - a, z + c],
    0,
    h,
    -3,
  )
}
function inside(p, x, z) {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (
      p[j + 1] > z != p[i + 1] > z &&
      x < ((p[i] - p[j]) * (z - p[j + 1])) / (p[i + 1] - p[j + 1]) + p[j]
    )
      hit = !hit
  return hit
}
export function intersects(b, x, y, z, dx, dy, dz) {
  if (
    b.top < Math.min(y, y + dy) ||
    b.base > Math.max(y, y + dy) ||
    b.x0 > Math.max(x, x + dx) ||
    b.x1 < Math.min(x, x + dx) ||
    b.z0 > Math.max(z, z + dz) ||
    b.z1 < Math.min(z, z + dz)
  )
    return false
  const lo = dy ? (b.base - y) / dy : 0,
    hi = dy ? (b.top - y) / dy : 1
  const start = Math.max(0.000001, Math.min(lo, hi)),
    end = Math.min(0.999999, Math.max(lo, hi))
  if (start > end) return false
  const p = b.p
  if (inside(p, x + start * dx, z + start * dz)) return true
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ex = p[i] - p[j],
      ez = p[i + 1] - p[j + 1],
      det = dx * ez - dz * ex
    if (Math.abs(det) < 1e-10) continue
    const a = p[j] - x,
      c = p[j + 1] - z,
      t = (a * ez - c * ex) / det,
      u = (a * dz - c * dx) / det
    if (t >= start && t <= end && u >= 0 && u <= 1) return true
  }
  return false
}
// Test footprint containment in either direction as well as crossed edges.
export function overlappingBlocks(box) {
  return blocks.filter((b) => {
    if (
      b.base >= box.top ||
      b.top <= box.base ||
      b.x0 > box.x1 ||
      b.x1 < box.x0 ||
      b.z0 > box.z1 ||
      b.z1 < box.z0
    )
      return false
    if (inside(b.p, box.x0, box.z0)) return true
    const p = b.p
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if (
        intersects(
          box,
          p[j],
          b.base,
          p[j + 1],
          p[i] - p[j],
          0,
          p[i + 1] - p[j + 1],
        )
      )
        return true
    }
    return false
  }).length
}
let tag = 0
export function blocked(origin, dx, dy, dz, scenario = {}, ignore = -10) {
  const [x, y, z] = origin
  if (scenario.add && intersects(scenario.add, x, y, z, dx, dy, dz)) return true
  let ix = cell(x),
    iz = cell(z),
    sx = Math.sign(dx),
    sz = Math.sign(dz)
  const stepX = Math.abs(size / dx),
    stepZ = Math.abs(size / dz)
  let tx = dx ? ((ix + (dx > 0 ? 1 : 0)) * size - x) / dx : Infinity
  let tz = dz ? ((iz + (dz > 0 ? 1 : 0)) * size - z) / dz : Infinity
  tag++
  for (let count = 0; count < 155; count++) {
    const list = grid.get(key(ix, iz))
    if (list)
      for (const b of list) {
        if (regional && ignore >= 0 && b.id !== ignore) {
          const u = buildings[ignore],
            v = buildings[b.id]
          if ((u[8] || v[8]) && Math.hypot(u[2] - v[2], u[3] - v[3]) < 12)
            continue
        }
        if (b.tag === tag || b.id === scenario.remove || b.id === ignore)
          continue
        b.tag = tag
        if (intersects(b, x, y, z, dx, dy, dz)) return true
      }
    if (Math.min(tx, tz) > 1) break
    if (tx < tz) {
      ix += sx
      tx += stepX
    } else {
      iz += sz
      tz += stepZ
    }
  }
  return false
}
export function visibility(o, scenario = {}) {
  let t = 0,
    j = 0
  for (let k = 0; k < targets.length; k++) {
    const target = regional ? landmarks[+(k >= 6)] : k < 6 ? burj : -10
    if (scenario.remove === target) continue
    const [x, y, z] = targets[k],
      dx = x - o[0],
      dz = z - o[2]
    if (dx * o[3] + dz * o[4] <= 0) continue
    if (!blocked(o, dx, y - o[1], dz, scenario, target)) k < 6 ? t++ : j++
  }
  return { tower: t, jets: j, score: Math.round(50 * (t / 6 + j / 7)) }
}
// Fractional-year solar approximation, civil time at the scene origin.
export function sun(date, hour) {
  const day =
    (Date.parse(date + 'T00:00:00Z') -
      Date.parse(date.slice(0, 4) + '-01-01T00:00:00Z')) /
    86400000
  const g = ((2 * Math.PI) / 365) * (day + (hour - 12) / 24),
    lat = region.lat * r
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g))
  const dec =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g)
  const a = (hour * 15 + eq / 4 + region.lon - 15 * offset(date) - 180) * r
  const c = Math.cos(dec),
    s = Math.sin(dec)
  return [
    -c * Math.sin(a),
    Math.sin(lat) * s + Math.cos(lat) * c * Math.cos(a),
    Math.sin(lat) * c * Math.cos(a) - Math.cos(lat) * s,
  ]
}
export function receives(o, s, scenario) {
  return (
    s[1] > 0 &&
    s[0] * o[3] + s[2] * o[4] > 0 &&
    !blocked(o, s[0] * 4500, s[1] * 4500, s[2] * 4500, scenario)
  )
}
export function sunshine(o, date, scenario, from = 5, to = 20, step = 0.25) {
  let hours = 0
  for (let h = from + step / 2; h < to; h += step)
    if (receives(o, sun(date, h), scenario)) hours += step
  return hours
}
export const pool = buildings
  .map((b, i) => i)
  .filter((i) => {
    const b = buildings[i]
    return b[4] >= 30 && b[11] >= 240 && b[5] <= 8 && !isSpire(b) && i !== burj
  })
if (regional && !pool.length) pool.push(...ranked.slice(0, 300))
export function search({ min, needTower, needJets, shade, date, scenario }) {
  const result = []
  for (const i of pool) {
    if (i === scenario.remove || floors(i) < min) continue
    const dir = direction(i)
    let best
    for (let f = min; f <= floors(i); f++) {
      const o = eye(i, f, dir),
        v = visibility(o, scenario)
      if (
        v.tower < needTower ||
        v.jets < needJets ||
        (best && best.score >= v.score)
      )
        continue
      const hours = sunshine(o, date, scenario, 13, 17, 0.5)
      if (shade && hours > 0) continue
      best = { i, f, dir, hours, ...v }
      if (v.score === 100) break
    }
    if (best) result.push(best)
  }
  return result.sort((a, b) => b.score - a.score || a.f - b.f)
}
