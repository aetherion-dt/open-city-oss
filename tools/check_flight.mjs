import { groundAt, readTerrain } from '../src/terrain.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { districtStart, planTake } from '../src/route.js'
import { readSky, projectedSky, skylineCandidates } from '../src/skyline.js'
const blocks = [
  [-160, 0, 92, 54],
  [-80, -30, 147, 44],
  [-12, 15, 69, 38],
  [74, 0, 180, 55],
  [148, -21, 111, 62],
  [30, -120, 102, 44],
  [-50, -130, 70, 43],
]
const region = {
  width: 800,
  map: {
    b: blocks.map(([x, z, h, w], i) => [
      i,
      '',
      x,
      z,
      h,
      0,
      0,
      [
        x - w / 2,
        z - 10,
        x + w / 2,
        z - 10,
        x + w / 2,
        z + 10,
        x - w / 2,
        z + 10,
      ],
    ]),
  },
}
const pose = {
  x: 0,
  z: (400 * 5) / 6,
  bearing: 0,
  pitch: 12,
  y: 2,
  focal: 0.79,
}
const w = 384,
  h = 240
const { line } = projectedSky(region, pose, w / h)
const data = new Uint8Array(4 * w * h)
for (let i = 0; i < w; i++)
  for (let j = 0; j < h; j++)
    data.set(
      j / h < line[Math.floor(i / 4)] ? [95, 163, 224, 255] : [59, 71, 87, 255],
      4 * (j * w + i),
    )
const observed = readSky({ width: w, height: h, data })
assert(observed)
for (const anchor of [null, { x: 0, z: 333 }]) {
  const c = skylineCandidates(observed, region, {
    eye: 2,
    aspect: 1.6,
    focal: 0.79,
    anchor,
  })
  assert.equal(c.length, 1)
  assert(Math.hypot(c[0].x - pose.x, c[0].z - pose.z) < 2)
  assert(Math.abs(c[0].pitch - 12) < 0.5)
  assert(c[0].bearing === 0)
  assert(c[0].targets.length >= 3)
}
assert.equal(readSky({ width: w, height: h, data: data.fill(180) }), null)
assert.equal(readSky({ width: w, height: h, data: data.fill(0) }), null)
assert.deepEqual(
  skylineCandidates(null, region, { eye: 2, aspect: 1.6, focal: 0.8 }),
  [],
)
function verify(model, shot) {
  const route = planTake(shot, model)
  const boxes = model.map.b.map((b) => {
    const xs = b[7].filter((_, i) => i % 2 === 0),
      zs = b[7].filter((_, i) => i % 2 !== 0)
    return [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...zs),
      Math.max(...zs),
      b[4] + (b.ground || 0),
    ]
  })
  let prev
  for (let n = 0; n <= 432; n++) {
    const q = route.camera(n / 24)
    if (model.grade) assert(q.y > model.grade(q.x, q.z) + 12)
    assert(Object.values(q).every(Number.isFinite))
    if (n <= 99 && shot.method !== 'map') {
      assert(Math.hypot(q.x - shot.x, q.z - shot.z) < 1e-6)
      assert.equal(q.y, route.launch)
      assert(Math.abs(q.bank) < 1e-6)
    }
    if (prev) {
      const yawDelta = Math.atan2(
        Math.sin(q.yaw - prev.yaw),
        Math.cos(q.yaw - prev.yaw),
      )
      assert(Math.abs(yawDelta) < 0.05)
      assert(Math.abs(q.pitch - prev.pitch) < 0.09)
    }
    assert(
      !boxes.some(
        ([l, r, a, b, h]) =>
          q.x >= l && q.x <= r && q.z >= a && q.z <= b && q.y < h,
      ),
      'camera intersects roof envelope at ' + n,
    )
    prev = q
  }
}
verify(region, { ...pose, method: 'skyline' })
{
  // The photo comparison stops at the exact moment the photograph gives way to the model.
  const model = JSON.parse(fs.readFileSync('data/sin.json'))
  const shot = {
    x: -390.811,
    y: 4,
    z: -370.833,
    bearing: 115.2,
    pitch: 6.2,
    method: 'facade',
  }
  verify(model, shot)
  const route = planTake(shot, model)
  const q = route.camera(4.15)
  assert(Object.values(q).every(Number.isFinite))
  assert.equal(q.y, route.launch)
  for (let n = 0, y = route.launch; n <= 18 * 60; n++) {
    const next = route.camera(n / 60).y
    assert(Math.abs(next - y) < 1, 'camera height jumps at ' + n / 60)
    y = next
  }
}
for (const [city, index] of [
  ['sel', 12],
  ['sin', 10],
  ['nyc', 9],
  ['tyo', 6],
  ['map', 508],
]) {
  const data = JSON.parse(fs.readFileSync('data/' + city + '.json'))
  const model = city === 'map' ? { width: 2650, map: data } : data
  verify(model, districtStart(model, index))
  if (city === 'sin')
    verify(model, {
      x: -390,
      y: 4,
      z: -276,
      bearing: 114.8,
      pitch: 6,
      method: 'facade',
    })
}
console.log(
  'PASS skyline fit, blank rejection, launch continuity and flight clearance',
)

const sf = JSON.parse(fs.readFileSync('data/sf.json'))
const { terrain } = sf
assert(
  terrain.samples.length === 65 ** 2 &&
    terrain.range > 65 &&
    terrain.range < 120,
)
sf.grade = (x, z) => groundAt(terrain, x, z)
assert.equal(sf.grade(0, 0), terrain.samples[32 * 65 + 32] * 0.1)
assert.equal(sf.grade(1700, 0), 0)
assert.equal(groundAt(null, 40, 40), 0)
for (const b of sf.map.b) b.ground = sf.grade(b[2], b[3])
for (const index of [1, 8, 12, 22, 31]) verify(sf, districtStart(sf, index))
assert((await readTerrain({ ...sf, lat: 79 })).reason)
assert(
  (await readTerrain({ ...sf, map: { w: [[0, 0, 0, 100, 100, 100, 100, 0]] } }))
    .reason,
)
console.log(
  'PASS elevation grid, terrain clearance, high latitude and water fallback',
)
