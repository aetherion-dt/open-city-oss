import { costs, zone, placement, validate } from './portfolio.js'
import { dist } from './access.js'

export function comparePaths(left, right) {
  const a = new Set(left.links.filter((l) => l.count).map((l) => l.p)),
    b = new Set(right.links.filter((l) => l.count).map((l) => l.p))
  const onlyA = [],
    both = [],
    onlyB = []
  for (const p of a) (b.has(p) ? both : onlyA).push(p)
  for (const p of b) if (!a.has(p)) onlyB.push(p)
  return [onlyA, both, onlyB]
}
export const lengthOf = (points) => points.reduce((v, p) => v + p.m, 0)
export function gaps(input, model, base) {
  const cells = new Map(),
    risk = new Map()
  input.points.forEach((p, i) => {
    const exposure = [
      !model.stops.some((s) => dist(p, s) <= 150),
      !input.shadows[i],
      base.depth[input.b.index(p)] >= 0.1,
    ]
    const n = exposure.filter(Boolean).length
    risk.set(p, { exposure, n })
    if (n < 2) return
    const id = Math.floor(p.x / 100) + '/' + Math.floor(p.z / 100)
    if (!cells.has(id)) cells.set(id, { points: [], m: 0 })
    const c = cells.get(id)
    c.points.push(p)
    c.m += p.m
  })
  const clusters = [...cells.values()].sort((a, b) => b.m - a.m)
  return { clusters, risk }
}

export function selectSites(pool, goal, budget, rows, risk, power = 0.5) {
  const covered = new Set(),
    picked = [],
    amount = [0, 0, 0, 0]
  let left = budget
  // Reserve one effective drainage site in the safety scenario.
  const reserve =
    goal === 2 && pool.some((c) => c.site.mode === 4 && c.depthCredit > 0)
  while (left >= 10) {
    let best,
      value = 0
    for (const c of pool) {
      const { site, points } = c,
        price = costs[site.mode]
      if (
        price > left ||
        picked.some(
          (q) => q.mode === site.mode && (site.mode === 4 || dist(q, site) < 3),
        )
      )
        continue
      if (goal === 2 && ![3, 4].includes(site.mode)) continue
      if (reserve && !picked.length && site.mode !== 4) continue
      const delta = [0, 0, 0, 0]
      for (const p of points)
        if (!covered.has(p))
          delta[zone(p)] += p.m * (goal === 2 ? risk.get(p).n : 1)
      let score = delta.reduce((sum, v, i) => {
        if (goal !== 1) return sum + v
        const size = rows[i].total || 1
        return (
          sum + ((amount[i] + v) / size) ** power - (amount[i] / size) ** power
        )
      }, 0)
      if (goal === 2) score += c.depthCredit
      score /= price
      if (score > value) {
        value = score
        best = c
      }
    }
    if (!best) break
    picked.push(best.site)
    left -= costs[best.site.mode]
    for (const p of best.points)
      if (!covered.has(p)) {
        covered.add(p)
        amount[zone(p)] += p.m
      }
  }
  return picked
}

export function recommendations(input, model, solve) {
  const base = solve([]),
    { risk, clusters } = gaps(input, model, base)
  const pool = [],
    { points, b } = input
  function add(mode, p) {
    const site = placement(input, model, mode, p)
    if (pool.some((c) => c.site.mode === mode && dist(site, c.site) < 3)) return
    const trial = solve([site])
    if (trial.loss) return
    let depthCredit = 0
    if (mode === 4)
      for (const q of points) {
        const k = b.index(q)
        if (base.depth[k] >= 0.1)
          depthCredit +=
            q.m *
            Math.min(1, Math.max(0, (base.depth[k] - trial.depth[k]) / 0.1))
      }
    pool.push({
      site,
      points: trial.links.filter((l) => l.count).map((l) => l.p),
      depthCredit,
    })
  }
  for (let i = 0; i < points.length; i += Math.ceil(points.length / 48)) {
    const p = points[i]
    for (const mode of [0, 3, 5]) add(mode, p)
  }
  for (const c of clusters.slice(0, 10))
    for (const mode of [0, 3, 5]) add(mode, c.points[0])
  const shops = input.places.filter(
    (p) =>
      p.kind === 'shop' &&
      Math.max(Math.abs(p.x), Math.abs(p.z)) <= input.width / 2,
  )
  for (let i = 0; i < shops.length; i += Math.ceil(shops.length / 10))
    add(2, shops[i])
  const wet = new Map()
  for (const p of points) {
    const k = b.index(p)
    if (!b.cells[k].water && base.depth[k] >= 0.1)
      wet.set(k, (wet.get(k) || 0) + p.m)
  }
  for (const [k] of [...wet].sort((a, b) => b[1] - a[1]).slice(0, 12))
    add(4, b.cells[k])
  function plans(budget) {
    function build(goal, power) {
      const sites = selectSites(pool, goal, budget, base.rows, risk, power)
      const clean = validate(input, model, {
        sites,
        id: input.id,
        version: 1,
        budget,
      })
      return solve(clean.sites)
    }
    // Balance coverage of the least served quadrant against the coverage spread.
    const balance = (plan) => {
      const rates = plan.rows
        .filter((r) => r.total)
        .map((r) => r.gain / r.total)
      return 2 * Math.min(...rates) - Math.max(...rates)
    }
    const fair = [0.5, 0.2, 0.08, 0.75, 0.92]
      .map((power) => build(1, power))
      .sort((a, b) => balance(b) - balance(a) || b.gain - a.gain)
    return [build(0), fair[0], build(2)]
  }
  return { plans, base, clusters, risk }
}
