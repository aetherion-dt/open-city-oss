import { buildingRef } from './sources.js'
import { projectedSky } from './skyline.js'
const median = (a) => {
  const b = [...a].sort((x, y) => x - y)
  return b.length
    ? (b[Math.floor((b.length - 1) / 2)] + b[Math.floor(b.length / 2)]) / 2
    : null
}
export function inspectRoof(region, pose, line, aspect) {
  const expected = projectedSky(region, pose, aspect)
  const raised = projectedSky(
    {
      map: {
        b: region.map.b.map((b) => {
          const c = b.slice()
          c[4] += 1
          return c
        }),
      },
    },
    pose,
    aspect,
  )
  const groups = new Map(),
    errors = []
  for (let i = 0; i < 96; i++) {
    const id = expected.ids[i],
      y = expected.line[i],
      slope = raised.line[i] - y
    if (
      line[i] < 0 ||
      id < 0 ||
      y < 0 ||
      y > 1 ||
      raised.ids[i] !== id ||
      slope >= -1e-5
    )
      continue
    const error = line[i] - y
    errors.push(Math.abs(error))
    if (Math.abs(error) > 0.09) continue
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push({ column: i, error, slope, delta: error / slope })
  }
  const roofs = [...groups]
    .filter(([, rows]) => rows.length >= 3)
    .map(([id, rows]) => ({ id, rows }))
  return {
    roofs,
    usable: errors.length,
    median: median(errors),
    support: errors.filter((e) => e <= 0.05).length,
  }
}
export function reconcile(region, views) {
  const pairs = [],
    edits = [],
    linked = new Set([0])
  for (let i = 0; i < views.length; i++)
    for (let j = i + 1; j < views.length; j++) {
      const a = views[i],
        b = views[j]
      const shared = a.roofs.filter((r) => b.roofs.some((t) => t.id === r.id))
      const agree = shared.filter(
        (r) =>
          Math.abs(
            median(r.rows.map((t) => t.delta)) -
              median(
                b.roofs.find((t) => t.id === r.id).rows.map((t) => t.delta),
              ),
          ) <= Math.max(5, region.map.b[r.id][4] * 0.12),
      )
      const accepted =
        agree.length >= 1 &&
        [a, b].every((v) => v.usable >= 24 && v.support / v.usable >= 0.55)
      pairs.push({
        i,
        j,
        accepted,
        shared: shared.length,
        consistent: agree.length,
      })
    }
  for (const v of views)
    for (const p of pairs)
      if (p.accepted && (linked.has(p.i) || linked.has(p.j))) {
        linked.add(p.i)
        linked.add(p.j)
      }
  if (linked.size !== views.length) throw Error('overlap')
  for (const id of new Set(views.flatMap((v) => v.roofs.map((r) => r.id)))) {
    const b = region.map.b[id]
    const groups = views
      .map((v) => v.roofs.find((r) => r.id === id)?.rows || [])
      .filter((rows) => rows.length >= 6)
    if (groups.length < 2 || b[5] > 0) continue
    const train = groups.map((rows) =>
      median(rows.filter((_, i) => i % 2 === 0).map((r) => r.delta)),
    )
    const delta = median(train)
    if (
      Math.abs(delta) > 0.12 * b[4] ||
      Math.abs(delta) < 0.25 ||
      Math.max(...train) - Math.min(...train) > Math.max(2, 0.05 * b[4])
    )
      continue
    const tests = groups.map((rows) => {
      const valid = rows.filter((_, i) => i % 2)
      return {
        before: median(valid.map((r) => Math.abs(r.error))),
        after: median(valid.map((r) => Math.abs(r.error - r.slope * delta))),
      }
    })
    if (tests.every((t) => t.after < t.before * 0.9))
      edits.push({
        id,
        ...buildingRef(region, b),
        original: b[4],
        proposed: b[4] + delta,
        tests,
      })
  }
  return { pairs, edits }
}
