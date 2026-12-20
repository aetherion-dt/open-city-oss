import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { basin, storm, reach, route } from '../src/runoff.js'
const read = (k) => JSON.parse(fs.readFileSync('data/' + k + '.json'))
for (const [id, dem] of Object.entries(read('drainage'))) {
  const { width, map } = read(id),
    b = basin(width, dem, map.w)
  assert.equal(dem.samples.length, 65 * 65)
  assert.ok(b.cells.every((c) => c.k === b.index(c) && Number.isFinite(c.h)))
  const dry = storm(b, 0, 1),
    wet = storm(b, 60, 2),
    light = storm(b, 30, 2)
  assert.equal(Math.max(...dry.peak), 0)
  assert.ok(
    wet.peak.every(
      (v, i) => v >= light.peak[i] - 1e-8 && (!b.cells[i].water || v === 0),
    ),
  )
  const [a, c] = b.cells
    .filter((c) => !c.water)
    .sort((a, c) => wet.peak[c.k] - wet.peak[a.k])
  const plan = storm(b, 60, 2, [
    { k: a.k, type: 'pump' },
    { k: c.k, type: 'tank' },
  ])
  assert.ok(
    plan.drained > 0 &&
      plan.drained <= 600 &&
      plan.stored > 0 &&
      plan.stored <= 500,
  )
  assert.ok(plan.peak.every((v, i) => v >= 0 && v <= wet.peak[i] + 1e-8))
  for (const r of [wet, plan])
    assert.ok(
      Math.abs(r.remaining + r.stored + r.drained + r.outlet - r.input) <
        0.0001,
    )
}
const [a, b, c, d] = [0, 1, 2, 3].map((x) => ({ x, z: 0, edges: [] }))
function edge(u, v, m, wet) {
  u.edges.push({ to: v, m, samples: [wet] })
  v.edges.push({ to: u, m, samples: [wet] })
}
edge(a, b, 1, true)
edge(a, c, 2, false)
edge(b, c, 3, false)
assert.equal(
  route(
    reach(a, () => false),
    b,
  ).m,
  1,
)
assert.equal(
  route(
    reach(a, (v) => v === true),
    b,
  ).m,
  5,
)
assert.equal(
  route(
    reach(a, () => true),
    b,
  ),
  null,
)
assert.equal(
  route(
    reach(a, () => false),
    d,
  ),
  null,
)
console.log('PASS runoff balance, capacity, masks and route exclusions')
