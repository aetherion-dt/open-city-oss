import { dist } from './access.js'
import { reach, route } from './runoff.js'

export function snap(nodes, p) {
  let node = null,
    gap = Infinity
  for (const n of nodes) {
    const d = dist(p, n)
    if (d < gap) {
      node = n
      gap = d
    }
  }
  return { node, gap }
}
export function walks(nodes, origin, targets, minutes, speed, closed = null) {
  const a = snap(nodes, origin),
    limit = minutes * 60 * speed
  const tree =
    a.gap <= 120
      ? reach(
          a.node,
          () => false,
          (u, v) => closed && edgeKey(u, v) === closed,
        )
      : new Map()
  const results = []
  for (const p of targets) {
    const b = snap(nodes, p)
    if (b.gap > 60 || !tree.has(b.node)) continue
    const m = a.gap + tree.get(b.node).m + b.gap
    if (m <= limit) results.push({ p, m, node: b.node })
  }
  return { tree, results: results.sort((a, b) => a.m - b.m), a, limit }
}
const edgeKey = (a, b) => [a.id, b.id].sort().join('/')
export function reachableEdges({ tree, a, limit }) {
  const parts = []
  for (const [u, d] of tree)
    for (const { to: v, m } of u.edges) {
      const budget = limit - a.gap - d.m
      if (budget <= 0) continue
      const f = Math.min(1, budget / m)
      parts.push([u.x, u.z, u.x + (v.x - u.x) * f, u.z + (v.z - u.z) * f])
    }
  return parts
}
// Equal shares across distinct reachable access nodes, then shortest paths.
export function demand(walk, count) {
  const entries = [
    ...new Set(
      walk.results.filter((r) => r.p.kind === 'transit').map((r) => r.node),
    ),
  ]
  const loads = new Map()
  for (const entry of entries) {
    for (let u = entry, v; (v = walk.tree.get(u).next); u = v) {
      const key = edgeKey(u, v)
      const edge = loads.get(key) || {
        key,
        line: [u.x, u.z, v.x, v.z],
        people: 0,
      }
      edge.people += count / entries.length
      loads.set(key, edge)
    }
  }
  const edges = [...loads.values()].sort((a, b) => b.people - a.people)
  return { entries: entries.length, edges, peak: edges[0] || null }
}
export function transfers(data, key) {
  const hits = new Map()
  for (const id of data.lines[key].stops) {
    const a = data.stops[id]
    for (const b of Object.values(data.stops)) {
      const d = dist(a, b)
      if (d > 150) continue
      for (const k of b.lines)
        if (k !== key && (!hits.has(k) || hits.get(k).d > d))
          hits.set(k, { k, a, b, d })
    }
  }
  return [...hits.values()].sort((a, b) => a.d - b.d)
}
export function trip(walk, p) {
  return route(walk.tree, p.node)?.line
}
// Compare local wall-clock arrival windows within a single district.
export function overlaps(a, b) {
  const end = (s) => Date.parse(s.date + 'T' + s.time + 'Z')
  return (
    Math.max(end(a) - a.window * 60000, end(b) - b.window * 60000) <
    Math.min(end(a), end(b))
  )
}
