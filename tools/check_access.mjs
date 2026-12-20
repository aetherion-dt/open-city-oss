import assert from 'node:assert/strict'
import { samplePaths, evaluate, suggest } from '../src/access.js'
import fs from 'node:fs'
const pts = samplePaths([[0, 0, 100, 0]], [], 500, () => false)
assert.equal(pts.length, 25)
assert.equal(pts[0].transit, null)
pts[0].shade = true
const a = { x: 10, z: 0, type: 'shade' },
  b = { ...a, type: 'cool' }
let r = evaluate(pts, [a, a, b, b], true)
assert.equal(r.totals.cool, 100)
assert.equal(r.totals.added, 12)
assert.equal(r.totals.shade, 4)
assert.equal(suggest(pts, 'cool'), undefined)
assert.equal(evaluate(pts, [a], false).totals.added, 0)
const data = JSON.parse(fs.readFileSync('data/civic.json'))
for (const [key, { places, paths }] of Object.entries(data)) {
  const { width } = JSON.parse(fs.readFileSync('data/' + key + '.json'))
  const p = samplePaths(
    paths,
    places.map(([x, z, kind]) => ({ x, z, kind })),
    width,
    () => false,
  )
  assert(p.length > 100)
  const first = evaluate(p, [], true)
  const site = { ...suggest(p, 'cool'), type: 'cool' }
  const next = evaluate(p, [site], true)
  assert(next.totals.cool > 0 && next.totals.cool <= first.totals.m)
  assert(
    Math.abs(
      first.totals.m - [...first.cells.values()].reduce((a, b) => a + b.m, 0),
    ) < 0.01,
  )
  console.log(
    key,
    p.length,
    Math.round(first.totals.m),
    Math.round(next.totals.cool),
  )
}
