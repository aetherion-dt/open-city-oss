import { dist } from './access.js'
import { storm, reach } from './runoff.js'
import { network } from './coolwalk.js'
import { snap } from './mobility.js'

export function changes(points, before, after) {
  const gain = [],
    loss = [],
    kept = [],
    miss = []
  let plus = 0,
    minus = 0,
    start = 0
  for (const p of points) {
    const a = before(p),
      b = after(p)
    if (a) start += p.m
    if (a && b) kept.push(p)
    else if (a) {
      loss.push(p)
      minus += p.m
    } else if (b) {
      gain.push(p)
      plus += p.m
    } else miss.push(p)
  }
  return {
    gain,
    loss,
    miss,
    kept,
    plus,
    minus,
    start,
    end: start + plus - minus,
  }
}
// Whole metres that still add up: start + gained - lost gives the end shown.
export function whole({ start, plus, minus = 0 }) {
  const [a, b, c] = [start, plus, minus].map(Math.round)
  return { start: a, plus: b, minus: c, end: a + b - c }
}
export function projectStop(p, segments) {
  let best,
    gap = Infinity
  for (const [x, z, u, v] of segments) {
    const dx = u - x,
      dz = v - z
    const f = Math.max(
      0,
      Math.min(1, ((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz || 1)),
    )
    const site = { x: x + dx * f, z: z + dz * f }
    const d = dist(site, p)
    if (d < gap) {
      gap = d
      best = site
    }
  }
  return best
}
export function impactModel({
  points,
  places,
  source,
  b,
  shadows,
  data,
  width,
}) {
  const stops = places.filter((p) => p.code === 'bus_stop')
  const shops = places.filter((p) => p.kind === 'shop')
  const segments = Object.values(data.lines)
    .filter((l) => l.mode === 'bus')
    .flatMap((l) => l.segments)
    .filter((s) => Math.max(...s.map(Math.abs)) <= width / 2)
  const paths = network(source, points)
  const access = new Map(
    points.map((p) => [p, stops.filter((s) => dist(p, s) <= 150)]),
  )
  const sunny = new Set(points.filter((_, i) => !shadows[i]))
  const lo = () => false
  let rain
  function corridor(site) {
    const { node } = snap(paths, site)
    const samples = new Set()
    if (node) {
      const tree = reach(node, lo)
      for (const [u, { m }] of tree) {
        if (m > 100) continue
        for (const e of u.edges) {
          let d = m
          const forward = dist(u, e.samples[0]) <= dist(u, e.samples.at(-1))
          for (const p of forward ? e.samples : [...e.samples].reverse()) {
            if (d + p.m / 2 > 100) break
            samples.add(p)
            d += p.m
          }
        }
      }
    }
    return samples
  }
  function test(mode, p, old = stops[0]) {
    let site = p,
      extra = {}
    let before = lo,
      after
    if (mode < 2) {
      site = projectStop(p, segments)
      before = (q) => access.get(q).length > 0
      after = (q) =>
        dist(q, site) <= 150 ||
        access.get(q).some((s) => mode === 0 || s !== old)
      if (mode === 1) extra.old = old
    } else if (mode === 2) {
      site = snap(paths, p).node || p
      const walk = corridor(site)
      after = (q) => walk.has(q)
      extra.shops = shops.filter((s) => [...walk].some((q) => dist(q, s) <= 30))
    } else if (mode === 3) {
      before = (q) => !sunny.has(q)
      after = (q) => before(q) || dist(q, site) <= 12
    } else if (mode === 4) {
      rain ??= storm(b, 90, 2).peak
      site = b.cells[b.index(p)]
      if (site.water) return null
      const next = storm(b, 90, 2, [{ k: site.k, type: 'tank' }]).peak
      before = (q) => rain[b.index(q)] < 0.1
      after = (q) => next[b.index(q)] < 0.1
      extra.depth = [rain, next]
      extra.local = extra.depth.map((a) => a[site.k] * 100)
    } else after = (q) => dist(q, site) <= 35
    return { site, ...extra, ...changes(points, before, after) }
  }
  function suggest(mode, old) {
    let best,
      score = -Infinity
    let pool = mode === 2 && shops.length ? shops : points
    if (mode === 4) {
      rain ??= storm(b, 90, 2).peak
      const lengths = new Map()
      for (const p of points) {
        const k = b.index(p)
        if (!b.cells[k].water && rain[k] >= 0.1)
          lengths.set(k, (lengths.get(k) || 0) + p.m)
      }
      pool = [...lengths]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 16)
        .map(([k]) => b.cells[k])
      if (!pool.length) pool = b.cells.filter((c) => !c.water).slice(0, 1)
    }
    for (
      let i = 0;
      i < pool.length;
      i += Math.ceil(pool.length / (mode === 2 ? 12 : 64))
    ) {
      const p = mode === 2 ? snap(points, pool[i]).node : pool[i]
      const r = test(mode, p, old)
      if (!r) continue
      const value =
        r.plus -
        r.minus +
        (r.shops?.length || 0) * 40 +
        (r.local ? Math.min(1, (r.local[0] - r.local[1]) / 100) * 0.01 : 0)
      if (value > score) {
        best = r
        score = value
      }
    }
    return best
  }
  return { test, suggest, stops, segments, points, corridor }
}
