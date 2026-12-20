import assert from 'node:assert/strict'
import fs from 'node:fs'
import { scoreWalls, chooseWalls } from '../src/sources.js'
const { pairs, shots } = JSON.parse(fs.readFileSync('data/multiview.json'))
assert.equal(shots.length, 2)
assert(
  shots.every(
    (s) =>
      s.reference === 'address' &&
      s.pose.length === 7 &&
      s.pose.every(Number.isFinite) &&
      !s.image,
  ),
)
assert(
  pairs[0].accepted &&
    pairs[0].count >= 1000 &&
    pairs[0].median < 3 &&
    pairs[0].within / pairs[0].count > 0.9,
)
const sample = scoreWalls(
  [0, 0, 255, 255, 1, 0, 255, 255, 1, 0, 0, 255, 2, 1, 255, 255],
  300,
)
assert.equal(sample[0], 1)
assert.equal(sample[257], 1)
assert.equal(sample[1], 0)
const { result, counts } = chooseWalls([
  [0, 120, 90, 48],
  [22, 120, 95, 48],
  [40, 102, 51, 80],
])
assert.deepEqual([...result], [0, 1, 2, 3])
assert.deepEqual(counts, [1, 1, 1])
const html = fs.readFileSync('index.html', 'utf8')
const images = [...html.matchAll(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g)]
for (const [, image] of images) {
  const data = Buffer.from(image, 'base64')
  assert(!data.includes(Buffer.from('Exif\0\0')))
  assert(!data.includes(Buffer.from('http://ns.adobe.com/xap/')))
}
console.log(
  'PASS · cross-view sample, visible wall weighting, stable ties and embedded JPEG metadata',
)
