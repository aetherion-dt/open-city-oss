import { network } from './coolwalk.js'
import { snap } from './mobility.js'
import { reach } from './runoff.js'
import { dist } from './access.js'

// Choose a connected demonstration walk and one continuous run of sunny samples.
export function residentRoutes({ source, points, places, shadows }, homes) {
  const nodes = network(source, points),
    sunny = new Set(points.filter((_, i) => !shadows[i]))
  const results = Array(4).fill(null)
  const targets = places
    .map((p) => ({
      p,
      ...snap(nodes, p),
      kind: ['school', 'transit', 'shop', 'health'].indexOf(p.kind),
      code: p.code,
    }))
    .filter(
      (p) =>
        p.kind >= 0 &&
        p.gap < 100 &&
        !['library', 'pharmacy', 'bicycle_rental'].includes(p.code),
    )
  const starts = [...homes, ...places.filter((p) => p.kind === 'transit')]
  const origins = new Set()
  for (
    let i = 0;
    i < starts.length;
    i += Math.max(1, Math.ceil(starts.length / 28))
  ) {
    const { node, gap } = snap(nodes, starts[i])
    if (gap < 100) origins.add(node)
  }
  for (let i = 0; i < nodes.length; i += Math.ceil(nodes.length / 12))
    origins.add(nodes[i])
  for (const start of origins) {
    const tree = reach(start, () => false)
    for (const target of targets) {
      const kind = target.kind
      let node = target.node
      if (!tree.has(node)) {
        const near = snap(tree.keys(), target.p)
        if (near.gap >= 100) continue
        node = near.node
      }
      const m = tree.get(node)?.m
      if (!m || m < 60 || m > 850) continue
      const score = Math.abs(m - 300)
      if (results[kind]?.score <= score) continue
      let samples = []
      for (let n = node; n !== start; ) {
        const next = tree.get(n).next
        const edge = n.edges.find((e) => e.to === next)
        const list = edge.samples.slice()
        if (dist(n, list[0]) > dist(n, list.at(-1))) list.reverse()
        samples.push(...list)
        n = next
      }
      samples.reverse()
      let sun = 0,
        run = [],
        length = 0,
        saved = 0,
        covered = []
      for (const p of samples) {
        const d = p.m
        if (!sunny.has(p)) {
          length = 0
          run = []
          continue
        }
        sun += d
        run.push(p)
        length += d
        while (length > 32.001) {
          const q = run.shift()
          length -= q.m
        }
        if (length > saved) {
          saved = length
          covered = run.slice()
        }
      }
      if (saved < 8) continue
      results[kind] = {
        score,
        m,
        start,
        node,
        samples,
        sun,
        saved,
        covered: new Set(covered),
        site: covered[Math.floor(covered.length / 2)],
        sunny,
      }
    }
  }
  return results
}
