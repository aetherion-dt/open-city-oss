import { dist } from './access.js'
import { prices, spent } from './streetPlan.js'

// Ratios refer to the OSM path segment and survive screen/camera changes.
export function position(input, segment, f) {
  if (!Number.isInteger(segment) || !Number.isFinite(f) || f < 0 || f > 1)
    return null
  const line = input.source.paths[segment]
  if (!line) return null
  const [x, z, u, v] = line
  const dx = u - x,
    dz = v - z,
    m = Math.hypot(dx, dz)
  if (!m) return null
  const p = { segment, f, x: x + dx * f, z: z + dz * f, ux: dx / m, uz: dz / m }
  return input.points.some(
    (q) => q.segment === segment && dist(q, p) <= q.m / 2 + 0.001,
  )
    ? p
    : null
}
export function streetPick(input, point, max) {
  let best,
    limit = max
  for (const q of input.points) {
    const x = q.x - q.dx / 2,
      z = q.z - q.dz / 2
    const f = Math.min(
      1,
      Math.max(0, ((point.x - x) * q.dx + (point.z - z) * q.dz) / (q.m * q.m)),
    )
    const p = { x: x + q.dx * f, z: z + q.dz * f }
    const gap = dist(p, point)
    if (gap > limit) continue
    const [a, b, c, d] = input.source.paths[q.segment]
    const t =
      ((p.x - a) * (c - a) + (p.z - b) * (d - b)) /
      ((c - a) ** 2 + (d - b) ** 2)
    best = {
      ...p,
      segment: q.segment,
      f: Math.max(0, Math.min(1, t)),
      ux: q.dx / q.m,
      uz: q.dz / q.m,
    }
    limit = gap
  }
  return best
}
export const costOf = (sites) => spent(sites.map((s) => s.type))
export function blockEdit(plan, site, replace = -1) {
  const next = plan.slice()
  if (replace < 0) next.push(site)
  else next[replace] = site
  if (costOf(next) > 80) return 'budget'
  if (next.some((s) => s !== site && dist(s, site) < 4)) return 'overlap'
  return next
}
const radii = [0, 4, 8, 50, 150]
export const service = (type) => (type <= 2 ? 0 : type - 2)
export function coverage(input) {
  const prior = [
    [],
    input.places.filter((p) => p.code === 'bench'),
    input.places.filter((p) => p.code === 'bus_stop'),
  ]
  return input.points.map((p, i) => ({
    p,
    base: [
      !!input.shadows[i],
      ...prior
        .slice(1)
        .map((sites, k) => sites.some((q) => dist(q, p) <= radii[k + 3])),
    ],
  }))
}
export function impact(base, plan, center) {
  const group = () => ({ total: 0, before: [0, 0, 0], gain: [0, 0, 0] })
  const district = group(),
    local = group(),
    paths = []
  for (const { p, base: prior } of base) {
    const near = dist(p, center) <= 150
    const add = [false, false, false]
    for (const site of plan) {
      const k = service(site.type)
      if (!prior[k] && !add[k] && dist(p, site) <= radii[site.type])
        add[k] = true
    }
    const mask = add.reduce((a, v, i) => a + (v ? 1 << i : 0), 0)
    if (mask) paths.push({ p, mask })
    for (const g of near ? [district, local] : [district]) {
      g.total += p.m
      for (let i = 0; i < 3; i++) {
        if (prior[i]) g.before[i] += p.m
        if (add[i]) g.gain[i] += p.m
      }
    }
  }
  return { district, local, paths }
}
export function response(input, data) {
  if (
    data?.format !== 'open-city-voice-1' ||
    data.district !== input.id ||
    !Array.isArray(data.votes) ||
    !data.votes.length ||
    data.votes.length > 32 ||
    typeof data.id !== 'string' ||
    !/^[-a-zA-Z0-9]{8,64}$/.test(data.id)
  )
    return null
  const votes = []
  for (const v of data.votes) {
    if (!v || ![0, 1, 2].includes(v.kind)) return null
    const p = position(input, v.segment, v.f)
    if (!p) return null
    votes.push({ ...p, kind: v.kind })
  }
  return { id: data.id, votes }
}
// One vote per response per issue within a 50 m neighborhood.
export function priorities(ballots, base, plan) {
  const candidates = []
  for (const v of ballots
    .flatMap((b) => b.votes)
    .sort((a, b) => a.segment - b.segment || a.f - b.f || a.kind - b.kind)) {
    if (candidates.some((c) => c.kind === v.kind && dist(c, v) <= 50)) continue
    const count = ballots.filter((b) =>
      b.votes.some((p) => p.kind === v.kind && dist(p, v) <= 50),
    ).length
    const type = [2, 3, 4][v.kind]
    const reach = radii[type]
    const gain = base.reduce(
      (n, { p, base: prior }) =>
        n +
        (!prior[v.kind] &&
        dist(p, v) <= reach &&
        !plan.some(
          (s) => service(s.type) === v.kind && dist(p, s) <= radii[s.type],
        )
          ? p.m
          : 0),
      0,
    )
    candidates.push({
      ...v,
      count,
      type,
      gain,
      score: (count * gain) / prices[type],
    })
  }
  return candidates.sort((a, b) => b.score - a.score || b.count - a.count)
}
