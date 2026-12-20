import assert from 'node:assert/strict'
import fs from 'node:fs'
import { basin, storm } from '../src/runoff.js'
import {
  comparePhase,
  historyOfRain,
  makeTracks,
  onTrack,
  routeChains,
} from '../src/civicMotion.js'
import { towerSkin } from '../src/jamsil.js'
assert.deepEqual(comparePhase(0.25, true), { after: false, time: 0.5 })
assert.deepEqual(comparePhase(0.75, true), { after: true, time: 0.5 })
const read = (k) => JSON.parse(fs.readFileSync('data/' + k + '.json'))
const { width, map } = read('sel'),
  b = basin(width, read('drainage').sel, map.w)
const frames = historyOfRain(b, { rateMMh: 60, hours: 1 }, [])
assert.equal(Math.max(...frames[0]), 0)
assert.deepEqual(frames.at(-1), storm(b, 60, 1).peak)
assert.ok(
  frames.every((a, i) => !i || a.every((v, j) => v >= frames[i - 1][j])),
)
const a = { x: 0, z: 0 },
  c = { x: 3, z: 4 }
const hit = { node: a, p: { kind: 'transit' } }
const tracks = makeTracks({
  results: [hit, hit],
  tree: new Map([
    [a, { next: c, m: 5 }],
    [c, {}],
  ]),
})
assert.equal(tracks.length, 1)
assert.deepEqual(onTrack(tracks[0], 2.5), [1.5, 2])
const chains = routeChains([
  [0, 0, 5, 0],
  [10, 0, 5, 0],
  [15, 0, 17, 0],
])
assert.deepEqual(
  chains.map((c) => c.total),
  [10, 2],
)
const skin = towerSkin(554.5)
for (const row of skin)
  assert.ok(Math.hypot(...row[0].map((v, i) => v - row.at(-1)[i])) < 0.001)
assert.ok(Math.abs(Math.max(...skin.flat().map((p) => p[1])) - 554.5) < 0.001)

import { promenades, dolly } from '../src/promenade.js'
assert.deepEqual(promenades({ t: [[8, [0, 0, 0, 0]]], b: [] }), [])
for (const city of ['sel', 'tyo', 'nyc', 'sin']) {
  const routes = promenades(read(city).map)
  assert.equal(routes.length, 5)
  for (const r of routes) {
    for (const u of [0, 0.5, 1]) {
      const { eye, aim, fov } = dolly(r, u, 0, 0, 1)
      assert.ok([...eye, ...aim, fov].every(Number.isFinite))
      assert.ok(
        eye[1] > 3 &&
          Math.abs((eye[0] - r.x) * r.dz - (eye[2] - r.z) * r.dx) < 1e-7,
      )
    }
  }
}

import { looks, readShot, shotPath, sceneTime } from '../src/sceneLink.js'
for (const [look, key] of looks.entries()) {
  const path = shotPath('sel', {
    street: true,
    look,
    routeIndex: 3,
    time: 0.721,
    camera: 'orbit',
    angle: 0.46,
    tilt: -0.31,
    zoom: 1.31,
    date: '2026-08-01',
  })
  const saved = readShot(path, 5)
  assert.deepEqual(saved, {
    mode: key === 'model' ? 'sky' : 'street',
    look,
    routeIndex: 3,
    time: 0.721,
    camera: 'orbit',
    angle: 0.46,
    tilt: -0.31,
    zoom: 1.31,
    date: '2026-08-01',
  })
  assert.ok(sceneTime(key, 0) < sceneTime(key, 1) && sceneTime(key, 1) < 24)
}
assert.equal(readShot('#lab/7/12/sel/cinema/sky/missing', 5), null)
const invalid = readShot(
  '#lab/7/12/sel/cinema/street/night/-5/Infinity/other/9/99/0/2026-02-31',
  5,
)
assert.equal(invalid.routeIndex, 0)
assert.equal(invalid.date, null)
assert.equal(invalid.zoom, 0.56)
assert.equal(invalid.camera, 'orbit')

import { change, waterHeight, closureSite } from '../src/policyMetrics.js'
assert.deepEqual(closureSite(null), [])
assert.deepEqual(closureSite({ line: [3, 4, 3, 16] }), [
  { x: 3, z: 10, angle: 0 },
])
assert.deepEqual(change(7363.1, 7257.7), { from: 7363, to: 7258, delta: -105 })
assert.deepEqual(change(6, 1), { from: 6, to: 1, delta: -5 })
assert.equal(waterHeight(0), 0)
assert.equal(waterHeight(0.1), 4)
assert.equal(waterHeight(1), 8)
