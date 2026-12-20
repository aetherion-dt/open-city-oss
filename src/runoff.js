import { groundAt } from './terrain.js'
function inside(x, z, p) {
  let yes = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (
      p[i + 1] > z !== p[j + 1] > z &&
      x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]
    )
      yes = !yes
  return yes
}
export function basin(width, terrain, water) {
  const n = Math.ceil(width / 32),
    step = width / n,
    area = step ** 2,
    cells = []
  const index = ({ x, z }) =>
    Math.min(n - 1, Math.max(0, Math.floor(x / step + n / 2))) +
    n * Math.min(n - 1, Math.max(0, Math.floor(z / step + n / 2)))
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * step,
        z = (j + 0.5 - n / 2) * step,
        k = cells.length
      cells.push({
        x,
        z,
        k,
        h: groundAt(terrain, x, z),
        water: water.some((p) => inside(x, z, p)),
        neighbors: [
          i ? k - 1 : -1,
          i < n - 1 ? k + 1 : -1,
          j ? k - n : -1,
          j < n - 1 ? k + n : -1,
        ],
      })
    }
  return { n, step, area, cells, index }
}
// Volumes in m³. Simultaneous four-way transfers cannot spend more than the available water.
export function storm(
  { cells, area },
  rate,
  hours,
  sites = [],
  onMinute = null,
) {
  const v = new Float64Array(cells.length),
    delta = v.slice(),
    peak = v.slice()
  let input = 0,
    outlet = 0,
    drained = 0,
    stored = 0
  const plan = sites.map((s) => ({ ...s, used: 0 }))
  for (let tick = 0; tick < hours * 60; tick++) {
    delta.fill(0)
    for (const { k, water } of cells)
      if (!water) {
        const rain = (rate * 0.8 * area) / 60000
        input += rain
        v[k] += rain
      }
    for (const s of plan) {
      const amount = Math.min(
        v[s.k],
        s.type === 'pump' ? 300 / 60 : 500 - s.used,
      )
      v[s.k] -= amount
      s.used += amount
      if (s.type === 'pump') drained += amount
      else stored += amount
    }
    for (const { k, h, water, neighbors } of cells)
      if (!water) {
        for (const j of neighbors) {
          const exit = j < 0 || cells[j].water
          const drop = exit ? v[k] : (h - cells[j].h) * area + v[k] - v[j]
          const flux = Math.max(0, Math.min(v[k], drop)) * 0.2
          delta[k] -= flux
          if (exit) outlet += flux
          else delta[j] += flux
        }
      }
    for (let k = 0; k < v.length; k++) {
      v[k] += delta[k]
      peak[k] = Math.max(peak[k], v[k] / area)
    }
    onMinute?.(tick + 1, peak)
  }
  return {
    peak,
    input,
    outlet,
    stored,
    drained,
    remaining: v.reduce((a, b) => a + b, 0),
    plan,
  }
}
export function reach(target, closed, blockedEdge = () => false) {
  const table = new Map([[target, { m: 0 }]]),
    q = new Set([target])
  while (q.size) {
    let u
    for (const p of q) if (!u || table.get(p).m < table.get(u).m) u = p
    q.delete(u)
    for (const edge of u.edges) {
      const m = table.get(u).m + edge.m
      if (
        m >= (table.get(edge.to)?.m ?? Infinity) ||
        blockedEdge(u, edge.to) ||
        closed(edge.to) ||
        edge.samples.some(closed)
      )
        continue
      table.set(edge.to, { m, next: u })
      q.add(edge.to)
    }
  }
  return table
}
export function route(table, start) {
  if (!table.has(start)) return null
  const line = []
  for (let u = start; u; u = table.get(u).next) line.push(u.x, u.z)
  return { line, m: table.get(start).m }
}
