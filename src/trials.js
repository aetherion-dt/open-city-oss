import { storm, reach } from './runoff.js'
import { dist } from './access.js'
import { demand } from './mobility.js'

export const prices = { trees: 10, shade: 15, tank: 30, pump: 25 }
export const cost = (plan) => plan.reduce((a, p) => a + prices[p.type], 0)
export function place(plan, site, index, budget) {
  const next = plan.slice()
  if (index < 0) next.push(site)
  else next[index] = site
  if (cost(next) > budget) return 'budget'
  if (
    next.some(
      (p, i) =>
        p === site &&
        next.some(
          (q, j) =>
            i !== j && (dist(p, q) < 3 || (p.k !== undefined && p.k === q.k)),
        ),
    )
  )
    return 'overlap'
  return next
}
export function trial({ points, shadows, b, weather, data }, plan) {
  const heat = plan.filter((p) => p.k === undefined),
    drains = plan.filter((p) => p.k !== undefined)
  const depth = storm(b, weather.rateMMh, weather.hours, drains).peak
  const wet = (p) => depth[b.index(p)] >= weather.thresholdM
  const exposed = new Set()
  let sun = 0,
    water = 0
  points.forEach((p) => {
    if (wet(p)) water += p.m
  })
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (
      !shadows[i] &&
      !heat.some((c) => dist(p, c) <= (c.type === 'trees' ? 4 : 6))
    ) {
      sun += p.m
      exposed.add(p)
    }
  }
  // Re-test original transit entries over the surviving walking network.
  const { a, limit, results } = data.baseline
  const tree =
    a.node && a.gap <= 120 && !wet(a.node)
      ? reach(a.node, wet, () => false)
      : new Map()
  const connected = results.filter(
    (r) =>
      r.p.kind === 'transit' &&
      tree.has(r.node) &&
      tree.get(r.node).m + r.m - data.baseline.tree.get(r.node).m <=
        limit + 1e-6,
  )
  const flow = demand({ tree, results: connected }, data.slot.count)
  let burden = 0
  const weights = new Map(flow.edges.map((e) => [e.key, e.people]))
  for (const [node, entry] of tree) {
    if (!entry.next) continue
    const people = weights.get([node.id, entry.next.id].sort().join('/'))
    if (!people) continue
    const link = node.edges.find((e) => e.to === entry.next)
    for (const p of link.samples) if (exposed.has(p)) burden += people * p.m
  }
  return {
    plan,
    cost: cost(plan),
    depth,
    exposed,
    wet,
    sun,
    water,
    flow,
    burden: flow.entries ? burden / data.slot.count : null,
  }
}
export function seedTrials(input, candidates) {
  const base = trial(input, [])
  const shade = candidates
    .slice(0, 4)
    .map(({ x, z }) => ({ x, z, type: 'shade' }))
  const score = new Map()
  for (const p of input.points)
    if (base.wet(p)) {
      const k = input.b.index(p)
      if (!input.b.cells[k].water) score.set(k, (score.get(k) || 0) + p.m)
    }
  const water = [...score]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k]) => ({ ...input.b.cells[k], type: 'tank' }))
  const mixed = water.slice(0, 1)
  for (const p of shade)
    if (mixed.length < 4 && mixed.every((c) => dist(c, p) > 3))
      mixed.push({ ...p, type: 'trees' })
  return [base, trial(input, shade), trial(input, mixed)]
}
// One-step screening. Test at most eight wet cells, or a regular subsample of paths.
export function recommend(input, r, type, budget, weight = () => 1) {
  if (r.cost + prices[type] > budget) return 'budget'
  let best = null,
    gain = 0
  if (type === 'shade' || type === 'trees') {
    const radius = type === 'trees' ? 4 : 6
    const available = [...r.exposed]
    for (
      let i = 0;
      i < available.length;
      i += Math.max(1, Math.ceil(available.length / 600))
    ) {
      const { x, z } = available[i],
        site = { x, z, type }
      if (r.plan.some((p) => dist(p, site) < 3)) continue
      let score = 0
      for (const p of available)
        if (
          Math.abs(p.x - x) <= radius &&
          (p.x - x) ** 2 + (p.z - z) ** 2 <= radius ** 2
        )
          score += p.m * weight(p)
      if (score > gain) {
        best = site
        gain = score
      }
    }
  } else {
    const scores = new Map()
    for (const p of input.points)
      if (r.wet(p)) {
        const k = input.b.index(p)
        if (!input.b.cells[k].water && !r.plan.some((s) => s.k === k))
          scores.set(k, (scores.get(k) || 0) + p.m * weight(p))
      }
    for (const [k] of [...scores].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
      const { x, z } = input.b.cells[k],
        site = { x, z, k, type }
      if (typeof place(r.plan, site, -1, budget) === 'string') continue
      const peak = storm(input.b, input.weather.rateMMh, input.weather.hours, [
        ...r.plan.filter((p) => p.k !== undefined),
        site,
      ]).peak
      let delta = 0
      for (const p of input.points)
        delta +=
          (Number(r.wet(p)) -
            Number(peak[input.b.index(p)] >= input.weather.thresholdM)) *
          p.m *
          weight(p)
      if (delta > gain + 0.01) {
        best = site
        gain = delta
      }
    }
  }
  return best ? place(r.plan, best, -1, budget) : null
}
