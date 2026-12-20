import assert from 'node:assert/strict'
import fs from 'node:fs'
import { build } from 'esbuild'
import { routeTable } from '../src/street.js'
import { elevation, finish } from '../src/elevation.js'

const bundle = await build({
  entryPoints: ['src/avenue.js'],
  bundle: true,
  platform: 'node',
  write: false,
  format: 'esm',
})
const { avenueLayout, onRoad } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(bundle.outputFiles[0].contents).toString('base64')
)
const junction = [
  [10, [-40, 0, 0, 0]],
  [10, [0, 0, 50, 0]],
  [6, [0, 0, 0, 0, 0, 25]],
]
const paved = onRoad(junction)
assert(paved(4, 0))
assert(paved(0, 15))
assert(!paved(-7, 8))
assert(!paved(0, 35))
const street = avenueLayout(junction)
assert.equal(street.indices.length, 36)
assert.equal(street.crossings[0], 10000)
assert.equal(street.crossings[9], 0)
assert.equal(street.crossings[16], 0)
const bend = routeTable([[10, [0, 0, 20, 0, 20, 20]]])
assert.equal(bend.starts.length, 8)
assert.deepEqual(bend.edges, [6.22, 6.22])
assert.deepEqual(bend.track.slice(-4), [20, 20, 0, 1])
assert.deepEqual(bend.track.slice(0, 4), [0, 0, 1, 0])
assert.deepEqual(routeTable([[6, [1, 1, 1, 1]]]).track, [])
for (const region of ['sel', 'tyo', 'nyc', 'sin', 'sf', 'map']) {
  const data = JSON.parse(fs.readFileSync('data/' + region + '.json'))
  const { b, t } = data.map || data
  const { position, station, crossings, indices, lamps } = avenueLayout(t)
  for (const attr of [position, station, crossings])
    assert(attr.every(Number.isFinite))
  assert.equal(position.length / 3, station.length / 4)
  assert.equal(position.length / 3, crossings.length / 2)
  assert(indices.every((i) => i >= 0 && i < position.length / 3))
  assert(lamps.length > 0 && lamps.length <= 4200)
  const { starts, spans, track, edges } = routeTable(t)
  assert(track.length <= 262144 * 4 && track.every(Number.isFinite))
  assert.equal(starts.length, spans.length)
  assert.equal(edges.length * 4, starts.length)
  assert(edges.every((e, i) => e > starts[4 * i + 2]))
  for (let i = 0; i < starts.length; i += 4)
    assert((starts[i] + starts[i + 1] + 1) * 4 <= track.length)
  for (const building of b) {
    const model = elevation(building)
    assert(model.every(Number.isFinite) && model[2] >= 1)
    if (building[10] === 'apartments') assert.equal(model[0], finish.terrace)
    if (building[0] === '116801004')
      assert.deepEqual([model[0], model[2]], [finish.marina, 193 / 55])
  }
  console.log(
    'PASS',
    region,
    b.length,
    'elevations,',
    t.length,
    'roads,',
    starts.length / 4,
    'vehicle paths',
  )
}

const slope = (x, z) => x * 0.085 + z * 0.03
const graded = avenueLayout(junction, slope)
assert(graded.position.length > street.position.length)
for (let i = 0; i < graded.position.length; i += 3) {
  const [x, y, z] = graded.position.slice(i, i + 3)
  const level = graded.station[(i / 3) * 4 + 3] ? 0.41 : 0.48
  assert(Math.abs(y - level - slope(x, z)) < 1e-5)
}

const { hipRoof } = await import('../src/roofline.js')
const { painter, land, pack, unpack, size, skyline } = await import(
  '../src/context.js'
)
const coverage = painter([0, 0], 8)
const squareRing = (n) => [
  [-n, -n],
  [-n, n],
  [n, n],
  [n, -n],
]
coverage.surface([squareRing(27), squareRing(7)], land.water)
coverage.road(
  [
    [-40, 3],
    [40, 3],
  ],
  true,
  false,
)
const at = (x, z) => coverage.grid[(size / 2 + z) * size + size / 2 + x]
assert.equal(at(0, 0), land.open)
assert.equal(at(0, 9), land.water)
assert.equal(at(16, 3), land.bridge)
assert.deepEqual(unpack(pack(coverage.grid)), coverage.grid)
const alternating = Uint8Array.from(coverage.grid, (_, i) => i % 7)
assert.deepEqual(unpack(pack(alternating)), alternating)
assert.throws(() => unpack('rAA=='))
const crowded = Array.from({ length: 100 }, (_, i) => [i, 0, 10, 10, 13, 0])
assert(
  skyline([...crowded, [1450, 0, 18, 20, 8, 0]], 9).some((b) => b[0] === 1450),
)

const contexts = JSON.parse(fs.readFileSync('data/backdrop.json'))
contexts.sf = JSON.parse(fs.readFileSync('data/sf.json')).map
for (const [name, { backdrop, cover }] of Object.entries(contexts)) {
  assert(backdrop.length > 0 && backdrop.length <= 9600)
  assert(
    backdrop.every(
      (b) => b.length === 6 && b.every(Number.isFinite) && b[4] > 0,
    ),
  )
  assert(backdrop.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) > 1450))
  const atlas = unpack(cover)
  assert(atlas.includes(land.roof) && atlas.includes(land.street))
  let count = 0
  const { map } = JSON.parse(fs.readFileSync('data/' + name + '.json'))
  for (const building of map.b) {
    const roof = hipRoof(building)
    if (!roof) continue
    count++
    assert.equal(roof.faces.length, 6)
    assert(roof.eaves > 0 && roof.eaves < building[4])
    let area = 0
    for (const [a, b, c] of roof.faces) {
      for (const [x, y, z] of [a, b, c])
        assert(Number.isFinite(x + z) && y >= roof.eaves && y <= building[4])
      area +=
        Math.abs(
          (a[0] - c[0]) * (b[2] - c[2]) - (a[2] - c[2]) * (b[0] - c[0]),
        ) * 0.5
    }
    assert(Math.abs(area - building[11]) < Math.max(3, building[11] * 0.05))
  }
  console.log(
    'PASS',
    name,
    backdrop.length,
    'peripheral buildings,',
    count,
    'hip roofs',
  )
}
