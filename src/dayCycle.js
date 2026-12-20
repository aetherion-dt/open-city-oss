import { network } from './coolwalk.js'
import { walks, demand } from './mobility.js'
import { makeTracks, routeChains, onTrack } from './civicMotion.js'

export function samples(source, points, homes, places) {
  const nodes = network(source, points)
  const targets = places.filter(
    (p) => p.kind === 'shop' || p.code === 'bus_stop',
  )
  const n = Math.min(24, homes.length)
  const trips = []
  for (let i = 0; i < n; i++) {
    const home = homes[Math.floor((i * homes.length) / n)]
    const walk = walks(nodes, home, targets, 10, 1.2)
    const near = (kind) => {
      const result = walk.results.find((r) => r.p.kind === kind)
      if (!result) return null
      const track = makeTracks({
        tree: walk.tree,
        results: [{ ...result, p: { kind: 'transit' } }],
      })[0]
      return { ...result, track }
    }
    trips.push({ home, shop: near('shop'), bus: near('transit') })
  }
  return trips
}
export function activity(hour, count, walk) {
  const phase = hour < 10 ? 0 : hour < 17 ? 1 : hour < 21 ? 2 : 3
  const crowd = phase >= 2 ? count : 0
  const flow = demand(walk, crowd)
  return {
    phase,
    crowd,
    flow,
    rate: flow.peak ? Math.ceil(flow.peak.people / 30) : null,
  }
}
export function busRoutes(data) {
  return Object.values(data.lines)
    .filter((l) => l.mode === 'bus' && l.stops.length && l.segments.length)
    .map((l) => ({
      ...l,
      stops: l.stops.map((k) => data.stops[k]),
      paths: routeChains(l.segments),
    }))
    .sort((a, b) => b.stops.length - a.stops.length)
}
export function animateDay(layer, pieces, state, seconds) {
  const {
    bus,
    trips,
    tracks,
    plan,
    hour,
    activity: { phase, crowd, flow },
  } = state
  const night = hour >= 19,
    gold = [1, 0.59, 0.14],
    mint = [0.05, 0.96, 0.72],
    blue = [0.16, 0.65, 1]
  for (const site of plan)
    pieces.mark(
      site,
      ['shade', 'trees'].includes(site.type) ? site.type : 'flood',
      true,
      false,
    )
  if (bus) {
    for (const s of bus.segments) layer.line(...s, 6, blue, 4)
    for (const p of bus.stops) layer.pin(p.x, p.z, blue)
    for (const path of bus.paths) {
      const spacing = [80, 140, 90, 160][phase]
      for (let d = (seconds * 25) % spacing; d < path.total; d += spacing) {
        const [x, z] = onTrack(path, d)
        const [u, v] = onTrack(path, Math.min(d + 1, path.total))
        pieces.vehicle(x, z, Math.atan2(v - z, u - x), d < spacing, night)
      }
    }
  }
  function walk(track, index, outbound, color) {
    const f = ((seconds * 9) / track.total + index * 0.618) % 1
    const [x, z] = onTrack(track, (outbound ? 1 - f : f) * track.total)
    pieces.person(
      x + 2 * Math.sin(index * 13),
      z + 2 * Math.cos(index * 11),
      color,
    )
  }
  trips.forEach((trip, i) => {
    const r = phase === 1 ? trip.shop : trip.bus
    if (!r) return
    layer.dot(trip.home.x, trip.home.z, 10, mint, 7)
    layer.dot(r.p.x, r.p.z, 12, gold, 8)
    if (!r.track) return
    for (const s of r.track.segments)
      layer.line(s.x, s.z, s.x + s.dx, s.z + s.dz, 3, mint, 5)
    for (let j = 0; j < (phase === 0 ? 5 : 2); j++)
      walk(r.track, i * 5 + j, phase < 2, mint)
  })
  if (crowd && state.closed) layer.line(...state.closed, 12, [1, 0.08, 0.05], 9)
  if (crowd && tracks.length) {
    for (const e of flow.edges)
      layer.line(...e.line, 5 + Math.min(12, e.people / 100), gold, 6)
    for (let i = 0; i < Math.min(200, Math.ceil(crowd / 12)); i++)
      walk(tracks[i % tracks.length], i, phase === 3, gold)
  }
}
