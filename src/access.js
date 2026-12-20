export const radius = { shade: 6, cool: 150, service: 150 }
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const within = (p, list, r) =>
  list.some((q) => Math.abs(p.x - q.x) <= r && dist(p, q) <= r)
// Integrate by horizontal path length, not by the number of OSM vertices.
export function samplePaths(paths, places, width, inside) {
  const points = [],
    n = Math.ceil(width / 50)
  const transit = places.filter((p) => p.kind === 'transit')
  const amenities = places.filter((p) => p.kind === 'public')
  for (const [segment, [x, z, u, v]] of paths.entries()) {
    const size = Math.hypot(u - x, v - z),
      count = Math.ceil(size / 4)
    for (let i = 0; i < count; i++) {
      const p = {
        segment,
        x: x + ((u - x) * (i + 0.5)) / count,
        z: z + ((v - z) * (i + 0.5)) / count,
        m: size / count,
        dx: (u - x) / count,
        dz: (v - z) / count,
      }
      if (inside(p)) continue
      const ix = Math.floor((p.x + width / 2) / 50),
        iz = Math.floor((p.z + width / 2) / 50)
      p.cell = iz * n + ix
      p.edge =
        Math.max(Math.abs(p.x), Math.abs(p.z)) > width / 2 - radius.service
      p.transit = transit.length ? within(p, transit, radius.service) : null
      p.public = amenities.length ? within(p, amenities, radius.service) : null
      points.push(p)
    }
  }
  return points
}
export function evaluate(points, sites, daylight) {
  const cells = new Map(),
    totals = { m: 0, shade: 0, added: 0, cool: 0, transit: 0, public: 0 }
  const bands = sites.filter((s) => s.type === 'shade'),
    centers = sites.filter((s) => s.type === 'cool')
  for (const p of points) {
    const cell = cells.get(p.cell) || {
      id: p.cell,
      m: 0,
      shade: 0,
      added: 0,
      cool: 0,
      transit: 0,
      public: 0,
      x: 0,
      z: 0,
      edge: false,
    }
    cells.set(p.cell, cell)
    p.added = daylight && !p.shade && within(p, bands, radius.shade)
    p.cool = within(p, centers, radius.cool)
    for (const a of [cell, totals]) {
      a.m += p.m
      for (const k of ['shade', 'added', 'cool', 'transit', 'public'])
        if (p[k]) a[k] += p.m
    }
    cell.edge ||= p.edge
    cell.x += p.x * p.m
    cell.z += p.z * p.m
  }
  for (const c of cells.values()) {
    c.x /= c.m
    c.z /= c.m
  }
  return { cells, totals }
}
// Greedy marginal gain among sampled locations, bounded for mobile.
export function suggest(points, type) {
  const covered = type === 'cool' ? (p) => p.cool : (p) => p.shade || p.added
  const available = points.filter((p) => !covered(p))
  let best,
    score = 0
  for (
    let i = 0;
    i < available.length;
    i += Math.max(1, Math.floor(available.length / 900))
  ) {
    const q = available[i],
      r = radius[type]
    let total = 0
    for (const p of available)
      if (
        Math.abs(p.x - q.x) <= r &&
        Math.abs(p.z - q.z) <= r &&
        (p.x - q.x) ** 2 + (p.z - q.z) ** 2 <= r * r
      )
        total += p.m
    if (total > score) {
      score = total
      best = q
    }
  }
  return best
}
