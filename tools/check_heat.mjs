import assert from 'node:assert/strict'
import fs from 'node:fs'
import { network, compareWalk } from '../src/coolwalk.js'
import { forecastRows } from '../src/forecast.js'
const paths = [
  [0, 0, 4, 0],
  [0, 0, 2, 2],
  [2, 2, 4, 0],
  [1, -1, 1, 1],
]
const nodes = network(
  {
    paths,
    links: [
      [0, 1],
      [0, 2],
      [2, 1],
      [3, 4],
    ],
  },
  paths.map(([x, z, u, v], segment) => ({
    segment,
    m: Math.hypot(u - x, v - z),
  })),
)
const routes = compareWalk(nodes[0], nodes[1], (p) => p.segment !== 0)
assert.equal(routes.short.sun, 4)
assert.equal(routes.shade.sun, 0)
assert.ok(routes.shade.m > 4)
assert.equal(compareWalk(nodes[0], nodes[3], () => false).short, null)
const time = '2026-07-01T00:00:00Z',
  data = {
    properties: {
      meta: { updated_at: time },
      timeseries: [
        { time, data: { instant: { details: { air_temperature: 0 } } } },
      ],
    },
  }
assert.equal(forecastRows(data, Date.parse(time)).rows[0].temp, 0)
assert.throws(() => forecastRows(data, Date.parse(time) + 86400000), /stale/)
const civic = JSON.parse(fs.readFileSync('data/civic.json'))
for (const [key, { n, lst, ndvi }] of Object.entries(
  JSON.parse(fs.readFileSync('data/thermal.json')),
)) {
  assert.equal(civic[key].paths.length, civic[key].links.length)
  assert.equal(lst.length, n * n)
  assert.equal(ndvi.length, n * n)
  assert.ok(lst.filter(Number.isFinite).length > n * n * 0.6)
  assert.ok(ndvi.every((v) => v === null || Math.abs(v) <= 1))
}
