import assert from 'node:assert/strict'
import { build } from 'esbuild'
const bundled = await build({
  entryPoints: ['src/places.js'],
  bundle: true,
  format: 'esm',
  write: false,
  platform: 'node',
})
const { indexCities, lookup, point } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(bundled.outputFiles[0].contents).toString('base64')
)
import fs from 'node:fs'
const dataset = (id) =>
  JSON.parse(fs.readFileSync('data/' + id + '.json', 'utf8'))
const seoul = dataset('sel')
const city = {
  id: 'custom',
  name: 'Test area',
  lat: 0,
  lon: 0,
  width: 800,
  map: {
    b: [
      ['tile-1', '건물 001', 0, 0, 10],
      ['tile-2', '건물 002', 120, 0, 20],
    ],
    nearby: [
      ['Quay', 0, 0.001],
      ['Distant', 0, 0.003],
    ],
  },
}
const index = indexCities([seoul, dataset('nyc'), city])
assert.equal(lookup(index, '올림픽로289')[0].title, '잠실시그마타워')
assert.equal(lookup(index, 'Jamsil LOTTE Castle gold')[0].i, 12)
assert.equal(lookup(index, '262 5th avenue')[0].address, '262 5th Avenue')
assert.equal(lookup(index, '262 5th avenue', 'sel').length, 0)
assert.equal(lookup(index, '1417968061')[0].i, 12)
assert.equal(
  lookup(index, point(seoul, seoul.map.b[12]).join(', '))[0].distance,
  0,
)
assert.equal(lookup(index, 'Building 002')[0].i, 1)
assert.equal(lookup(index, 'Quay', 'custom')[0].distance, 9)
assert.equal(lookup(index, 'Distant', 'custom').length, 0)
assert.equal(lookup(index, '45, 45').length, 0)
console.log(
  'PASS · address and alias lookup, scene IDs, nearest labels and coordinate bounds',
)
