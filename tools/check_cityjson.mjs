import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { readCityJSON } from '../src/cityjson.js'
import { buildingRef } from '../src/sources.js'
const text = readFileSync('data/jamsil.city.json', 'utf8')
const scene = readCityJSON(text, 9)
assert.equal(scene.map.b.length, 27)
const source = JSON.parse(readFileSync('data/sel.json')).map.b
for (const b of scene.map.b) {
  const { sceneId } = buildingRef(scene, b)
  const original = source.find((row) => 'way-' + row[0] === sceneId)
  assert.equal(b[4], original[4])
  assert(Math.hypot(b[2], b[3]) < 1400)
}
assert.throws(() => readCityJSON(text.replace('CRS84h', '3857'), 0))
assert.throws(() => readCityJSON('{"type":"CityJSON"}', 0))
assert.throws(() => readCityJSON(text.replace('0.1]', '0.0]'), 0))
console.log(
  'PASS 27 Seoul building IDs and heights, rejected malformed input, CRS and scale',
)
