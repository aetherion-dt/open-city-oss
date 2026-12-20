import assert from 'node:assert/strict'
import { indicators, concentration } from '../src/brief.js'
const totals = { m: 1000, transit: 470, shade: 300, added: 100 }
const settings = {
  totals,
  daylight: true,
  hasTransit: true,
  flood: { afterM: 0 },
}
assert.deepEqual(
  indicators(settings).map((v) => v.share),
  [0.53, 0.6, 0],
)
assert.deepEqual(
  indicators({ ...settings, daylight: false, hasTransit: false }).slice(0, 2),
  [null, null],
)
assert.ok(
  indicators({ ...settings, totals: { m: 0 } }).every((v) => v === null),
)
const paths = [
  { x: -1, z: 1, m: 3 },
  { x: 0, z: -1, m: 2 },
  { x: 1, z: -2, m: 2 },
]
assert.deepEqual(
  concentration(paths, () => true),
  { quadrant: 1, m: 4 },
)
assert.equal(
  concentration(paths, () => false),
  null,
)
console.log('PASS district shares, unavailable layers and quadrant lengths')

import { diagnose } from '../src/diagnosis.js'
{
  const opts = { transit: true, sunlight: true, wet: (p) => p.wet }
  const paths = [
    { cell: 3, m: 20, transit: false, wet: true },
    { cell: 2, m: 20, transit: false, wet: true },
    { cell: 5, m: 15, transit: false, shade: true },
    { cell: 5, m: 15, transit: true },
    { cell: 1, m: 300, edge: true, transit: false },
    { cell: 4, m: 19.9, transit: false },
  ]
  const result = diagnose(paths, opts)
  assert.deepEqual(diagnose([...paths].reverse(), opts), result)
  assert.deepEqual(
    result.top.map((p) => p.id),
    [2, 3, 5],
  )
  assert.equal(result.top[0].overlap, 20000)
  assert.equal(result.top[2].overlap, 0)
  assert.equal(result.top[2].affected, 30000)
  assert.deepEqual(diagnose(paths, {}).top, [])
  assert.deepEqual(diagnose(paths, { wet: opts.wet }).top[0].lengths, [
    null,
    null,
    20000,
  ])
  assert.equal(
    diagnose([{ cell: 1, m: 20, transit: true, added: true }], opts).top.length,
    0,
  )
}

import { trial } from '../src/cellTrial.js'
{
  const paths = [0, 4, 20, 24, 28, 32].map((x) =>
    Object.freeze({ cell: 1, x, z: 0, m: 4, transit: false }),
  )
  const config = { transit: true, sunlight: true, wet: () => true }
  const row = diagnose(paths, config).top[0]
  const shade = trial(paths, row, config, 1)
  assert.equal(shade.after.lengths[1], 12000)
  assert.equal(shade.after.overlap, 24000)
  assert.equal(trial(paths, row, config, 0).after.lengths[0], 0)
  assert.equal(trial(paths, row, config, 2, () => null).error, 'blocked')
  const tank = trial(paths, row, config, 2, () => ({
    site: paths[0],
    wet: () => false,
    depth: () => [0.12, 0.05],
  }))
  assert.equal(tank.after.lengths[2], 0)
  assert.deepEqual(tank.depth, [12, 5])
  assert.deepEqual(trial(paths, row, config, 1), shade)
  assert.deepEqual(diagnose(paths, config).top[0], row)
  const dark = { ...config, sunlight: false }
  assert.equal(
    trial(paths, diagnose(paths, dark).top[0], dark, 1).error,
    'missing',
  )
}
