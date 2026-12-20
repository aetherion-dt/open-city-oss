// Join only shared source nodes. A segment with missing samples is unusable.
export function network({ paths, links }, points) {
  const nodes = new Map(),
    groups = paths.map(() => [])
  for (const p of points) groups[p.segment].push(p)
  function node(id, x, z) {
    if (!nodes.has(id)) nodes.set(id, { id, x, z, edges: [] })
    return nodes.get(id)
  }
  paths.forEach(([x, z, u, v], i) => {
    const m = Math.hypot(u - x, v - z),
      samples = groups[i]
    if (samples.length !== Math.ceil(m / 4)) return
    const [a, b] = links[i],
      from = node(a, x, z),
      to = node(b, u, v)
    from.edges.push({ to, m, samples })
    to.edges.push({ to: from, m, samples })
  })
  return [...nodes.values()]
}
// Each metre in direct sun carries three extra units in shade mode.
function solve(start, weight, covered) {
  const seen = new Map([[start, { cost: 0, m: 0, sun: 0 }]]),
    queue = new Set([start])
  while (queue.size) {
    let u
    for (const v of queue) if (!u || seen.get(v).cost < seen.get(u).cost) u = v
    queue.delete(u)
    const current = seen.get(u)
    for (const { to, m, samples } of u.edges) {
      const sun = samples.reduce((a, p) => a + (covered(p) ? 0 : p.m), 0)
      const cost = current.cost + m + weight * sun
      if (cost >= (seen.get(to)?.cost ?? Infinity) - 1e-7) continue
      seen.set(to, { cost, m: current.m + m, sun: current.sun + sun, prev: u })
      queue.add(to)
    }
  }
  return seen
}
export function compareWalk(start, end, covered) {
  function extract(table) {
    const result = table.get(end)
    if (!result) return null
    const line = []
    for (let u = end; u; u = table.get(u).prev) line.push(u.x, u.z)
    return { line, m: result.m, sun: result.sun }
  }
  return {
    short: extract(solve(start, 0, covered)),
    shade: extract(solve(start, 3, covered)),
  }
}
export function demoWalk(nodes, covered) {
  let best = -1,
    pair
  for (let i = 0; i < nodes.length; i += Math.ceil(nodes.length / 15)) {
    const a = nodes[i],
      plain = solve(a, 0, covered),
      cool = solve(a, 3, covered)
    for (const [b, d] of plain) {
      const r = cool.get(b)
      if (d.m < 80 || d.m > 1200 || r.m > d.m * 1.45) continue
      const gain = d.sun - r.sun - 0.18 * (r.m - d.m)
      if (gain > best) {
        best = gain
        pair = [a, b]
      }
    }
  }
  return pair
}
