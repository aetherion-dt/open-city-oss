import fs from 'node:fs'
import assert from 'node:assert/strict'
import { inspectRoof, reconcile } from '../src/roofcheck.js'
import { projectedSky } from '../src/skyline.js'
for (const id of ['sel', 'nyc', 'tyo', 'sin', 'sf']) {
  const region = JSON.parse(fs.readFileSync('data/' + id + '.json'))
  const views = []
  for (const bearing of [5, 10]) {
    const pose = {
      x: 0,
      z: region.width * 0.44,
      y: 2,
      bearing,
      pitch: 14,
      focal: 0.72,
    }
    const { line } = projectedSky(region, pose, 1.6)
    views.push(inspectRoof(region, pose, line, 1.6))
  }
  console.log(
    id,
    views.map((v) => v.usable),
  )
  if (views.some((v) => v.usable < 24)) {
    assert.throws(() => reconcile(region, views))
    continue
  }
  const result = reconcile(region, views)
  assert.equal(result.edits.length, 0)
  console.log(id, result.pairs[0].consistent)
}
const building = (id, x, h) => [
  id,
  '',
  x,
  0,
  h,
  0,
  2,
  [x - 35, 0, x + 35, 0, x + 35, 35, x - 35, 35],
]
const model = (h) => ({
  map: { b: [building(1, -42, h), building(2, 42, 90)] },
})
function check(h, x) {
  const p = { x, z: 210, y: 2, pitch: 14, bearing: 0, focal: 0.81 }
  return inspectRoof(model(80), p, projectedSky(model(h), p, 1.6).line, 1.6)
}
const edit = reconcile(model(80), [check(84, 0), check(84, 7)]).edits
assert.equal(edit.length, 1)
assert(Math.abs(edit[0].proposed - 84) < 0.1)
assert.equal(reconcile(model(80), [check(84, 0), check(76, 7)]).edits.length, 0)
assert.throws(() =>
  reconcile(model(80), [check(84, 0), { roofs: [], usable: 0, support: 0 }]),
)
console.log(
  'PASS synthetic roof height recovery, conflict and missing evidence',
)
