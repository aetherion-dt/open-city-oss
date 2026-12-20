import assert from 'node:assert/strict'
import { build } from 'esbuild'
const bundle = await build({
  stdin: {
    contents: "export * from './src/analysis'; export * from './src/energy'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  write: false,
  format: 'esm',
})
const a = await import(
  'data:text/javascript;base64,' +
    Buffer.from(bundle.outputFiles[0].contents).toString('base64')
)
const {
  eye,
  address,
  sun,
  search,
  pool,
  intersects,
  proposal,
  visibility,
  receives,
  sunshine,
  energy,
} = a
const date = '2026-06-21',
  o = eye(address, 38, 7)
assert.equal(pool.length, 330)
assert.equal(a.floors(address), 63)
assert.equal(visibility(o).tower, 6)
assert.equal(visibility(o).jets, 7)
const box = proposal(0, 0, 20, 20, 30)
assert(intersects(box, -40, 15, 0, 80, 0, 0))
assert(intersects(box, 0, 50, 0, 0, -200, 0))
assert(!intersects(box, -40, 35, 0, 80, 0, 0))
assert(!intersects(box, -40, 25, 15, 80, 0, 0))
const mid = proposal(o[0] / 2, o[2] / 2, 140, 140, 800)
assert.equal(visibility(o, { add: mid }).tower, 0)
assert.equal(visibility(o, { remove: a.burj }).tower, 0)
const c = { min: 20, needTower: 3, needJets: 3, date, scenario: {} }
const results = search(c)
assert(results.length > 0 && results.length < pool.length)
for (const q of results) {
  assert(q.f >= 20 && q.f <= a.floors(q.i) && q.tower >= 3 && q.jets >= 3)
  assert.equal(q.score, visibility(eye(q.i, q.f, q.dir)).score)
}
assert(search({ ...c, shade: true }).every((q) => q.hours === 0))
assert(sun(date, 12)[1] > 0.98 && sun(date, 0)[1] < 0)
assert(sun(date, 7)[0] > 0 && sun(date, 17)[0] < 0)
assert(Math.abs(sun('2026-12-21', 12.25)[1] - 0.66) < 0.015)
assert.equal(receives(o, sun(date, 0)), false)
console.log(
  'PASS floor, solar vector, blockers, search',
  results.length,
  '/ 330. Address 38F NW hours',
  sunshine(o, date),
)
let losses = 0,
  shade = 0
for (const i of pool) {
  const pt = eye(i, Math.min(20, a.floors(i)), a.direction(i))
  const change = { add: proposal(-120, 260, 68, 72, 280) }
  const pre = visibility(pt),
    post = visibility(pt, change)
  assert(post.score <= pre.score)
  losses += Number(post.score < pre.score)
  const dt =
    sunshine(pt, date, change, 5, 20, 0.5) - sunshine(pt, date, {}, 5, 20, 0.5)
  assert(dt <= 0)
  shade += Number(dt < 0)
}
console.log('PASS construction experiment', losses, shade)
for (const h of [0, 0.8, 2]) {
  const q = energy(date, 44, h)
  assert(q.before.every((x) => Number.isFinite(x) && x > 0))
  let soc = 0
  for (const [t, d] of q.delta.entries()) {
    assert(Math.abs(d) <= q.cap / 3 + 1e-6)
    assert(t < 10 ? d >= 0 : d <= 0)
    soc += d > 0 ? d * 0.88 : d
    assert(soc >= -1e-6 && soc <= q.cap + 1e-6)
  }
  assert(Math.abs(soc) < 1e-6)
  if (!h) assert.deepEqual(q.before, q.after)
  else assert(Math.max(...q.before) > Math.max(...q.after) && q.total < q.used)
  console.log(
    'PASS storage',
    h,
    'h, peak MW',
    Math.max(...q.before),
    Math.max(...q.after),
    'MWh',
    q.total,
    q.used,
  )
}
