import { route, storm } from './runoff.js'

export function makeTracks(walk) {
  const nodes = [
    ...new Set(
      walk.results.filter((r) => r.p.kind === 'transit').map((r) => r.node),
    ),
  ]
  return nodes
    .map((n) => {
      const { line } = route(walk.tree, n),
        segments = []
      let total = 0
      for (let i = 2; i < line.length; i += 2) {
        const x = line[i - 2],
          z = line[i - 1],
          dx = line[i] - x,
          dz = line[i + 1] - z,
          m = Math.hypot(dx, dz)
        if (m > 0) {
          segments.push({ x, z, dx, dz, m, start: total })
          total += m
        }
      }
      return { segments, total }
    })
    .filter((t) => t.total > 0)
}
export function onTrack(track, d) {
  const s =
    track.segments.find((v) => v.start + v.m >= d) || track.segments.at(-1)
  const f = Math.max(0, Math.min(1, (d - s.start) / s.m))
  return [s.x + f * s.dx, s.z + f * s.dz]
}
export function historyOfRain(b, f, sites) {
  const frames = [new Float64Array(b.cells.length)]
  storm(b, f.rateMMh, f.hours, sites, (_, peak) => frames.push(peak.slice()))
  return frames
}
export function comparePhase(u, compare) {
  if (!compare) return { after: true, time: u }
  return { after: u >= 0.5, time: u < 0.5 ? 2 * u : 2 * u - 1 }
}
// Follow adjacent mapped segments without bridging gaps. Direction is illustrative.
export function routeChains(segments) {
  const links = new Map(),
    used = new Set(),
    chains = []
  for (const [i, [x, z, u, v]] of segments.entries()) {
    for (const [a, b, c, d] of [
      [x, z, u, v],
      [u, v, x, z],
    ]) {
      const key = a + ',' + b
      if (!links.has(key)) links.set(key, [])
      links
        .get(key)
        .push({
          i,
          x: a,
          z: b,
          dx: c - a,
          dz: d - b,
          to: c + ',' + d,
          m: Math.hypot(c - a, d - b),
        })
    }
  }
  const keys = [...links.keys()].sort(
    (a, b) => links.get(a).length - links.get(b).length,
  )
  for (const key of keys)
    for (const first of links.get(key)) {
      if (used.has(first.i)) continue
      let next = first,
        total = 0
      const steps = []
      while (next) {
        used.add(next.i)
        if (next.m > 0) steps.push({ ...next, start: total })
        total += next.m
        next = links.get(next.to).find((v) => !used.has(v.i))
      }
      if (total > 0) chains.push({ segments: steps, total })
    }
  return chains
}
