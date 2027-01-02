import assert from 'node:assert/strict'
import fs from 'node:fs'
const map = JSON.parse(fs.readFileSync('data/map.json'))
const html = fs.readFileSync('index.html', 'utf8')
assert.equal(map.j.length, 7)
assert.equal(map.b.length, 2000)
assert.deepEqual(
  [0, 1, 2].map((n) => map.b.filter((b) => b[6] === n).length),
  [624, 116, 1260],
)
assert.equal(Math.max(...map.b.map((b) => b[4])), 828)
for (const id of [
  '446646206',
  '137147715',
  '126601133',
  'r18195959',
  '475848632',
])
  assert(map.b.some((b) => b[0] === id))
for (const [, , x, z, h, min, , p] of map.b) {
  assert(p.length >= 6 && p.length % 2 === 0 && p.every(Number.isFinite))
  assert([x, z, h, min].every(Number.isFinite) && h > min)
}
assert(
  html.includes(
    'data:image/jpeg;base64,' +
      fs.readFileSync('data/validation.jpg').toString('base64'),
  ),
)
assert(!/<script\s+src=|<link[^>]*stylesheet/.test(html))
assert(html.includes('OpenStreetMap contributors'))
console.log(
  'PASS · packaged textures, attribution, 2,000 objects, landmarks, height sources, 7 fountain outlines',
)

import * as T from 'three'
import { build } from 'esbuild'
const bundled = await build({
  entryPoints: ['src/window.js'],
  write: false,
  bundle: true,
  platform: 'node',
  format: 'esm',
})
const { lens, projector } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(bundled.outputFiles[0].contents).toString('base64')
)
const view = JSON.parse(fs.readFileSync('data/view.json'))
const m = projector(T)
assert.equal(view.xyz.length, 5)
for (const [i, world] of view.xyz.entries()) {
  const pt = new T.Vector3(...world).applyMatrix4(m)
  const error = Math.hypot(
    (pt.x + 1) * 600 - view.uv[i][0],
    (1 - pt.y) * 400 - view.uv[i][1],
  )
  assert(Math.abs(error - view.errors[i]) < 1e-6 && error < 10)
}
for (const aspect of [9 / 16, 16 / 9, 1, 2.39]) {
  let previous
  for (let i = 0; i <= 480; i++) {
    const q = lens(i / 24, aspect)
    assert(q.pose.every(Number.isFinite) && q.clip > 0 && q.pose[1] > q.clip)
    if (previous)
      assert(Math.hypot(...q.pose.map((v, j) => v - previous.pose[j])) < 20)
    previous = q
    if (q.reveal >= 1) continue
    const cam = new T.PerspectiveCamera(q.pose[6], aspect, q.clip, 35000)
    cam.setViewOffset(q.w, q.h, q.shift, 0, q.w, q.h)
    cam.position.set(...q.pose.slice(0, 3))
    cam.lookAt(...q.pose.slice(3, 6))
    cam.rotateZ(q.roll)
    cam.updateMatrixWorld()
    for (const world of view.xyz) {
      const q0 = new T.Vector3(...world).applyMatrix4(m)
      const p = new T.Vector3(...world).project(cam)
      assert(
        Math.abs((q0.x + 1) / 2 - ((p.x * q.crop[0]) / 2 + q.crop[2])) < 1e-7,
      )
      assert(
        Math.abs((q0.y + 1) / 2 - ((p.y * q.crop[1]) / 2 + q.crop[3])) < 1e-7,
      )
    }
  }
}
// Count JPEG payloads by their signature. Runtime texture loaders also
// contain the data URL prefix, without a bundled image.
assert.equal((html.match(/data:image\/jpeg;base64,\/9j\//g) || []).length, 16)
assert(
  html.includes('7777777kz') &&
    html.includes('creativecommons.org/licenses/by/3.0'),
)
console.log(
  'PASS · camera motion, source attribution, 5 controls, 4 aspect ratios, shot alignment',
)
for (const shot of [
  {
    width: 1500,
    height: 1000,
    reference: 'address',
    pose: [442, 180, 335, 106.82, -11.96, 3.97, 1263],
  },
  {
    width: 1500,
    height: 1125,
    pose: [-19, 459, 8, -162.28, -34.25, -0.42, 849],
  },
  {
    width: 1125,
    height: 1500,
    pose: [-21, 407, -6, -131.44, -28.5, 0.13, 1155],
  },
  {
    width: 960,
    height: 1440,
    pose: [330, 40, 660, -333, 5, 8, 990],
    method: 'gps',
  },
]) {
  for (const aspect of [9 / 16, 16 / 9]) {
    const proj = projector(T, shot)
    for (let i = 0; i <= 480; i++) {
      const q = lens(i / 24, aspect, shot)
      assert(q.pose.every(Number.isFinite) && q.clip > 0)
      if (q.reveal >= 1) continue
      const cam = new T.PerspectiveCamera(q.pose[6], aspect, q.clip, 35000)
      cam.setViewOffset(q.w, q.h, q.shift, 0, q.w, q.h)
      cam.position.set(...q.pose.slice(0, 3))
      cam.lookAt(...q.pose.slice(3, 6))
      cam.rotateZ(q.roll)
      cam.updateMatrixWorld()
      const p = new T.Vector3(110, 0, 168)
      const reference = p.clone().applyMatrix4(proj)
      p.project(cam)
      assert(
        Math.abs(p.x * q.crop[0] - reference.x) < 1e-6 &&
          Math.abs(p.y * q.crop[1] - reference.y) < 1e-6,
      )
    }
  }
}
console.log('PASS · uploaded photo registration and projected UV continuity')

// V5 terracing must preserve selection/source heights and the original footprint.
const districtBundle = await build({
  entryPoints: ['src/district.js'],
  write: false,
  bundle: true,
  platform: 'node',
  format: 'esm',
})
const { tiers, spaced } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(districtBundle.outputFiles[0].contents).toString('base64')
)
let stepped = 0
for (const b of map.b) {
  const levels = tiers(b)
  if (levels.length > 1) stepped++
  assert.deepEqual(levels[0][1], b[7])
  assert.equal(levels.at(-1)[0], b[4])
  let prev = b[5]
  for (const [height, ring] of levels) {
    assert(height > prev)
    assert.equal(ring.length, b[7].length)
    assert(ring.every(Number.isFinite))
    prev = height
  }
}
assert.equal(stepped, 142)
const landscape = JSON.parse(fs.readFileSync('data/landscape.json'))
assert.equal(landscape.paths.length, 861)
assert.equal(landscape.trees.length, 2913 * 2)
assert(landscape.trees.every(Number.isFinite))
const samples = []
spaced([0, 0, 3, 0, 3, 0, 3, 6, 3, 13], 4, (x, z) => samples.push([x, z]))
assert.deepEqual(samples, [
  [2, 0],
  [3, 3],
  [3, 7],
  [3, 11],
])
console.log(
  'PASS · V5 roof heights, footprints, landscape counts and polyline spacing',
)

// The low hotel pass starts at a facade. After the departure, test the
// camera centre against the full extruded footprints (no roof insets).
function distanceToFootprint(x, z, ring) {
  let inside = false,
    nearest = Infinity
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[j],
      az = ring[j + 1],
      dx = ring[i] - ax,
      dz = ring[i + 1] - az
    if (az > z !== ring[i + 1] > z && x < ax + (dx * (z - az)) / dz)
      inside = !inside
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)),
    )
    nearest = Math.min(nearest, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2)
  }
  return inside ? 0 : Math.sqrt(nearest)
}
const hotel = {
  reference: 'address',
  width: 1500,
  height: 1000,
  pose: [441.9992, 180.0939, 335.8397, 106.8211, -11.9588, 3.9715, 1263.06],
}
for (const [aspect, shot] of [
  [16 / 9, hotel],
  [9 / 16, undefined],
]) {
  let min = Infinity,
    minHeight = Infinity
  for (let k = 6 * 96; k <= 20 * 96; k++) {
    const [x, y, z] = lens(k / 96, aspect, shot).pose
    minHeight = Math.min(y, minHeight)
    for (const [, , , , top, base, , ring] of map.b) {
      const dy = Math.max(0, y - top, base - y)
      if (dy >= min) continue
      min = Math.min(min, Math.hypot(dy, distanceToFootprint(x, z, ring)))
    }
  }
  assert(minHeight >= 56 && minHeight < 58)
  assert(min > 10)
  console.log(
    'PASS · hotel pass at 96 Hz, aspect',
    aspect.toFixed(3),
    'minimum model clearance',
    min.toFixed(2),
    'm',
  )
}
for (const city of ['sel', 'sf', 'sin']) {
  const poster = fs.readFileSync('data/preview-' + city + '.jpg')
  assert(html.includes('data:image/jpeg;base64,' + poster.toString('base64')))
}
assert.equal((html.match(/data:font\/woff2;base64,/g) || []).length, 2)
for (const topic of ['heat', 'flood', 'bus', 'crowd']) {
  assert(html.includes('/guide/' + topic + '/guided'))
  for (const suffix of ['', '-before']) {
    const poster = fs.readFileSync('data/tour-' + topic + suffix + '.jpg')
    assert(poster.length < 60000)
    // The packager removes JPEG metadata before base64 encoding.
    assert(
      [0, 1, 2].some((skip) =>
        html.includes(poster.subarray(-1200 + skip).toString('base64')),
      ),
    )
  }
}
