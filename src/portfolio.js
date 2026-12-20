import { dist } from './access.js'
import { storm } from './runoff.js'
import { snap } from './mobility.js'
import { projectStop } from './impact.js'

export const costs = [25, 15, 30, 15, 30, 10]
export const zone = (p) => (p.x >= 0 ? 1 : 0) + (p.z >= 0 ? 2 : 0)
export const spend = (sites) => sites.reduce((a, p) => a + costs[p.mode], 0)

export function placement(input, model, mode, p, old) {
  if (
    !Number.isInteger(mode) ||
    mode < 0 ||
    mode >= costs.length ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    Math.max(Math.abs(p.x), Math.abs(p.z)) > input.width / 2
  )
    throw Error()
  const site =
    mode < 2
      ? projectStop(p, model.segments)
      : mode === 4
        ? input.b.cells[input.b.index(p)]
        : snap(model.points, p).node
  if (
    !site ||
    site.water ||
    (mode === 1 && (!Number.isInteger(old) || !model.stops[old]))
  )
    throw Error()
  return {
    mode,
    x: site.x,
    z: site.z,
    ...(mode === 1 ? { old } : {}),
    ...(mode === 4 ? { k: site.k, type: 'tank' } : {}),
  }
}
export function validate(input, model, project) {
  const { id, version, budget, sites } = project
  if (
    version !== 1 ||
    id !== input.id ||
    ![60, 80, 100, 120, 150, 200].includes(budget) ||
    !Array.isArray(sites) ||
    sites.length > 20
  )
    throw Error()
  const safe = []
  for (const p of sites) {
    const s = placement(input, model, p.mode, p, p.old)
    if (
      dist(p, s) > 0.01 ||
      safe.some(
        (q) =>
          (s.mode === 1 && q.old === s.old) ||
          (dist(s, q) < 3 && (s.mode === q.mode || (s.mode < 2 && q.mode < 2))),
      )
    )
      throw Error()
    safe.push(s)
  }
  if (spend(safe) > budget) throw Error()
  return { version, id, budget, sites: safe }
}

export function portfolio(input, model) {
  const { points, b, shadows } = input
  const baseline = storm(b, 90, 2).peak
  const stops = points.map((p) =>
    model.stops.flatMap((s, i) => (dist(p, s) <= 150 ? [i] : [])),
  )
  const cached = new Map()
  return (sites) => {
    const rows = Array.from({ length: 4 }, () => ({
      total: 0,
      gain: 0,
      loss: 0,
      multi: 0,
      cost: 0,
    }))
    const remove = new Set(sites.filter((s) => s.mode === 1).map((s) => s.old))
    const additions = sites.filter((s) => s.mode < 2),
      shade = sites.filter((s) => s.mode === 3),
      lights = sites.filter((s) => s.mode === 5),
      tanks = sites.filter((s) => s.mode === 4)
    const walks = new Map()
    const market = new Set()
    for (const s of sites) {
      rows[zone(s)].cost += costs[s.mode]
      if (s.mode !== 2) continue
      const key = s.x + ',' + s.z
      if (!cached.has(key)) cached.set(key, model.corridor(s))
      walks.set(s, [...cached.get(key)])
      for (const p of cached.get(key)) market.add(p)
    }
    const depth = tanks.length ? storm(b, 90, 2, tanks).peak : baseline
    const links = [],
      totals = [0, 0, 0, 0, 0]
    let gain = 0,
      loss = 0,
      multi = 0,
      mixed = 0
    points.forEach((p, i) => {
      const row = rows[zone(p)],
        m = p.m
      row.total += m
      const bus =
        stops[i].some((j) => !remove.has(j)) ||
        additions.some((s) => dist(s, p) <= 150)
      const k = b.index(p)
      const flags = [
        bus && !stops[i].length,
        market.has(p),
        !shadows[i] && shade.some((s) => dist(p, s) <= 12),
        baseline[k] >= 0.1 && depth[k] < 0.1,
        lights.some((s) => dist(p, s) <= 35),
      ]
      const lost =
        (!bus && stops[i].length > 0) || (depth[k] >= 0.1 && baseline[k] < 0.1)
      let count = 0
      flags.forEach((yes, j) => {
        if (yes) {
          totals[j] += m
          count++
        }
      })
      if (count) {
        gain += m
        row.gain += m
      }
      if (count >= 2) {
        multi += m
        row.multi += m
      }
      if (lost) {
        loss += m
        row.loss += m
        if (count) mixed += m
      }
      if (count || lost) links.push({ p, count, lost, flags })
    })
    return {
      sites,
      walks,
      rows,
      links,
      gain,
      loss,
      multi,
      mixed,
      totals,
      depth,
      baseline,
      cost: spend(sites),
    }
  }
}
