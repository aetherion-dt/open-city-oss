import { place, recommend, trial, prices } from './trials.js'

export const zones = ['NW', 'NE', 'SW', 'SE']
const zone = (p) => (p.x >= 0 ? 1 : 0) + (p.z >= 0 ? 2 : 0)
export function access(points, r) {
  const rows = zones.map((id) => ({
    id,
    m: 0,
    public: 0,
    transit: 0,
    sun: 0,
    water: 0,
  }))
  for (const p of points) {
    const q = rows[zone(p)]
    q.m += p.m
    for (const key of ['public', 'transit']) {
      if (p[key] == null) q[key] = null
      else if (p[key] && q[key] != null) q[key] += p.m
    }
    if (r.exposed.has(p)) q.sun += p.m
    if (r.wet(p)) q.water += p.m
  }
  return rows
}
export function rank(input, r, budget, heat, priority) {
  const before = access(input.points, r)
  const share = (q) => (q.m && q.public != null ? q.public / q.m : null)
  const shares = before.map(share).filter((v) => v != null)
  const low = Math.min(...shares)
  const focus = (q) => share(q) === low && Math.max(...shares) > low
  const weight = (p) => (priority && focus(before[zone(p)]) ? 2 : 1)
  const options = []
  for (const type of Object.keys(prices)) {
    const plan = recommend(input, r, type, budget, weight)
    if (!Array.isArray(plan)) continue
    const next = trial(input, plan),
      after = access(input.points, next)
    const score =
      before.reduce(
        (sum, q, i) =>
          sum +
          weight({ x: i % 2 ? 1 : -1, z: i >= 2 ? 1 : -1 }) *
            ((q.sun - after[i].sun) * heat +
              (q.water - after[i].water) * (100 - heat)),
        0,
      ) /
      100 /
      prices[type]
    if (score > 0)
      options.push({
        type,
        plan,
        score,
        sun: r.sun - next.sun,
        water: r.water - next.water,
        zone: zones[zone(plan.at(-1))],
      })
  }
  return options.sort((a, b) => b.score - a.score)
}
export function project(input, plans, budget, preset) {
  const { id, width, date, weather, data } = input
  return {
    version: 1,
    id,
    width,
    date: String(date),
    rain: weather.rateMMh,
    hours: weather.hours,
    threshold: weather.thresholdM,
    count: data.slot.count,
    budget,
    preset,
    plans: plans
      .slice(1)
      .map((r) => r.plan.map(({ x, z, k, type }) => ({ x, z, k, type }))),
  }
}
export function restore(raw, scenario) {
  const { budget, preset, plans } = raw
  if (
    ![40, 60, 80, 100, 150, 200].includes(budget) ||
    ![0, 1, 2].includes(preset) ||
    !Array.isArray(plans) ||
    plans.length !== 2
  )
    throw Error()
  const input = scenario(preset)
  const expected = project(input, [], budget, preset)
  for (const [key, v] of Object.entries(expected))
    if (key !== 'plans' && raw[key] !== v) throw Error()
  const checked = plans.map((sites) => {
    if (!Array.isArray(sites) || sites.length > 20) throw Error()
    return sites.reduce((list, { x, z, k, type }) => {
      if (typeof type !== 'string' || !Object.hasOwn(prices, type))
        throw Error()
      if (type === 'tank' || type === 'pump') {
        const cell = input.b.cells[k]
        if (
          !Number.isInteger(k) ||
          !cell ||
          cell.water ||
          cell.x !== x ||
          cell.z !== z
        )
          throw Error()
      } else if (
        k !== undefined ||
        !input.points.some((p) => p.x === x && p.z === z)
      )
        throw Error()
      const result = place(list, { x, z, k, type }, -1, budget)
      if (!Array.isArray(result)) throw Error()
      return result
    }, [])
  })
  return {
    input,
    budget,
    preset,
    plans: [[], ...checked].map((plan) => trial(input, plan)),
  }
}
