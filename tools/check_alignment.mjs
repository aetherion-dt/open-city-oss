import assert from 'node:assert/strict'
import {
  radialFactor,
  inverseScale,
  cornerScale,
  warpMesh,
} from '../src/optics.js'
import fs from 'node:fs'
import * as T from 'three'
import {
  pair,
  points3D,
  skyResiduals,
  summarize,
  spatialBins,
} from '../src/residuals.js'
const sample = JSON.parse(fs.readFileSync('data/validation.json'))
const { width: w, height: h, checks, refinement } = sample
function project(shot) {
  const [x, y, z, yaw, pitch, roll, f] = shot.pose
  const rad = Math.PI / 180
  const camera = new T.PerspectiveCamera(
    (2 * Math.atan(h / 2 / f)) / rad,
    w / h,
    1,
    35000,
  )
  camera.position.set(x, y, z)
  camera.lookAt(
    x - Math.sin(yaw * rad),
    y + Math.tan(pitch * rad),
    z - Math.cos(yaw * rad),
  )
  camera.rotateZ(roll * rad)
  camera.updateMatrixWorld()
  const matrix = camera.projectionMatrix
    .clone()
    .multiply(camera.matrixWorldInverse)
  return points3D(checks, matrix, w, h, radialFactor(shot))
}
assert.equal(refinement.status, 'accepted')
assert.deepEqual(sample.pose, refinement.candidate)
assert.equal(sample.k1, refinement.k1)
const rows = project({ pose: refinement.baseline })
const after = project(sample)
assert.deepEqual(
  rows.map((r) => r.index),
  after.map((r) => r.index),
)
const calibrated = summarize(after, 5)
assert.equal(calibrated.within, 227)
assert.equal(calibrated.median.toFixed(2), '2.01')
assert.equal(calibrated.p90.toFixed(2), '4.39')
assert.equal(calibrated.rms.toFixed(2), '121.77')
assert.equal(
  summarize(
    after.filter((p) => p.consensus),
    5,
  ).rms.toFixed(2),
  '2.48',
)
assert(cornerScale(sample) > 1)
assert.equal(cornerScale({}), 1)
for (const a of [-0.08, -0.02, 0, 0.04, 0.08]) {
  const s = inverseScale(a)
  assert(Math.abs(s + a * s ** 3 - 1) < 1e-9)
}
const buffer = new Uint32Array(120 * 80)
for (let i = 0; i < buffer.length; i++) buffer[i] = i + 1
const pic = {
  width: 120,
  height: 80,
  data: new Uint8ClampedArray(buffer.byteLength),
}
warpMesh(
  new Uint8Array(buffer.buffer),
  pic,
  radialFactor(sample) * (w / 120) ** 2,
  1 / cornerScale(sample),
)
assert(new Uint32Array(pic.data.buffer).every((v) => v > 0))
assert.equal(new Uint32Array(pic.data.buffer)[0], 79 * 120 + 1)
assert.equal(rows.length, checks.length)
assert.equal(rows.length, 251)
for (const { col, line } of spatialBins(rows, w, h))
  assert.equal((col + 2 * line) % 5, 0)
const full = summarize(rows, 5),
  subset = summarize(
    rows.filter((r) => r.consensus),
    5,
  )
assert.equal(full.within, 201)
assert.equal(full.median.toFixed(2), '3.97')
assert.equal(full.p90.toFixed(2), '5.52')
assert.equal(full.rms.toFixed(2), '123.30')
assert.equal(subset.n, 239)
assert.equal(subset.rms.toFixed(2), '4.04')
assert.equal(summarize([], 3), null)
assert.equal(summarize([pair(0, 0, 3, 4, 1)], 5).within, 1)
const clean = skyResiduals(
  [0.5, -1, 0.3, 0.4],
  { line: [0.25, 0.2, 0.1, 1.1], ids: [2, 1, -1, 3] },
  800,
  400,
)
assert.equal(clean.length, 1)
assert.equal(clean[0].dy, -100)
assert.equal(
  points3D(
    [[0, 0, 0, 0, 2, 1]],
    new T.PerspectiveCamera().projectionMatrix,
    640,
    480,
  ).length,
  0,
)
console.log(
  'PASS · reserved Dubai matches, raw and consensus errors, missing sky and behind-camera points',
)
