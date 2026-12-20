import assert from 'node:assert/strict'
import fs from 'node:fs'
import { network } from '../src/coolwalk.js'
import { samplePaths } from '../src/access.js'
import { walks, demand, transfers, reachableEdges } from '../src/mobility.js'
const paths = [
    [0, 0, 300, 0],
    [300, 0, 600, 0],
    [200, -1, 200, 1],
  ],
  links = [
    [0, 1],
    [1, 2],
    [3, 4],
  ]
const nodes = network(
  { paths, links },
  samplePaths(paths, [], 1500, () => false),
)
const p = (x) => ({ x, z: 0, kind: 'transit' }),
  dest = [p(300), p(600), p(200)]
const short = walks(nodes, p(0), dest, 5, 1),
  long = walks(nodes, p(0), dest, 10, 1)
assert.equal(short.results.length, 1)
assert.equal(long.results.length, 2)
assert.ok(reachableEdges(short).length)
assert.equal(walks(nodes, p(-121), dest, 15, 1).results.length, 0)
assert.equal(walks(nodes, p(0), dest, 5, 0.8).results.length, 0)
const model = demand(long, 1000)
assert.equal(model.peak.people, 1000)
assert.equal(
  demand(walks(nodes, p(0), dest, 10, 1, model.peak.key), 1000).entries,
  0,
)
for (const [id, d] of Object.entries(
  JSON.parse(fs.readFileSync('data/neighborhood.json')),
)) {
  const modes = new Set()
  let pairs = 0
  for (const [key, l] of Object.entries(d.lines)) {
    modes.add(l.mode)
    assert.ok(l.segments.length || l.stops.length)
    assert.ok(l.stops.every((s) => d.stops[s].lines.includes(key)))
    for (const hit of transfers(d, key)) {
      assert.ok(hit.d <= 150 && hit.k !== key)
      pairs++
    }
  }
  assert.ok(pairs > 0 && modes.size === 2 && d.spots.length > 0)
  console.log(id, d.spots.length, Object.keys(d.lines).length, pairs)
}
import { overlaps } from '../src/mobility.js'
const slot = { date: '2026-12-31', time: '23:55', window: 30 }
assert.ok(overlaps(slot, { date: '2027-01-01', time: '00:10', window: 30 }))
assert.ok(!overlaps(slot, { date: '2027-01-01', time: '00:25', window: 30 }))
