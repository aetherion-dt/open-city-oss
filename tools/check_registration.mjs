import assert from 'node:assert/strict'
import { geoPose, marinaPose, solveRoofs } from '../src/registration.js'
import { cruise } from '../src/flight.js'

const region = { lat: 37.5, lon: 127, width: 800 }
const meta = {
  latitude: 37.501,
  longitude: 127.001,
  GPSImgDirection: 123,
  GPSImgDirectionRef: 'T',
  FocalLengthIn35mmFormat: 28,
}
const geo = geoPose(meta, region, 1920, 1080)
assert.equal(geo.bearing, 123)
assert(Math.abs(geo.z + 111.32) < 0.01 && Math.abs(geo.x - 88.32) < 0.02)
for (const patch of [
  { GPSImgDirectionRef: 'M' },
  { GPSImgDirection: undefined },
  { latitude: 37.9 },
  { longitude: 120 },
  { latitude: NaN },
]) {
  assert.equal(geoPose({ ...meta, ...patch }, region, 1024, 768), null)
}
const towers = [
  [0, '', -90, -120, 112, 0, 0, [-100, -130, -90, -105, -70, -110]],
  [1, '', 110, -145, 142, 0, 0, [101, -136, 122, -153, 118, -137]],
]
const eye = 3,
  focal = 0.78
for (const yaw of [-0.18, 0.05, 0.3])
  for (const pitch of [0.06, 0.19, 0.34]) {
    const points = towers.map(([, , x, z, h]) => {
      const u = (x - 32) * Math.cos(yaw) + (z - 280) * Math.sin(yaw)
      const d = (x - 32) * Math.sin(yaw) - (z - 280) * Math.cos(yaw)
      const k = focal / (d * Math.cos(pitch) + (h - eye) * Math.sin(pitch))
      return [k * u, k * ((h - eye) * Math.cos(pitch) - d * Math.sin(pitch))]
    })
    const pose = solveRoofs(points, towers, eye, focal, 800)
    assert(pose && Math.hypot(pose.x - 32, pose.z - 280) < 0.001)
    assert(Math.abs(pose.pitch - (pitch * 180) / Math.PI) < 0.001)
    assert(
      Math.abs(pose.bearing - (((yaw * 180) / Math.PI + 360) % 360)) < 0.001,
    )
  }
assert.equal(
  solveRoofs(
    [
      [0, 0.1],
      [0, 0.1],
    ],
    towers,
    eye,
    focal,
    800,
  ),
  null,
)
assert.equal(
  solveRoofs(
    [
      [0, 0.1],
      [0.5, 0.1],
    ],
    towers,
    300,
    focal,
    800,
  ),
  null,
)
assert.equal(
  marinaPose(
    { width: 480, height: 270, data: new Uint8Array(480 * 270 * 4) },
    {},
  ),
  null,
)
const path = cruise([420, 400, 535], towers)
let last = path(0)
for (let i = 1; i <= 6000; i++) {
  const q = path(i / 60)
  assert(
    q.every(Number.isFinite) &&
      q[1] > 32 &&
      Math.hypot(...q.map((v, j) => v - last[j])) < 3,
  )
  last = q
}
console.log(
  'PASS EXIF bounds and true north, two roof centres, missing evidence, orbit continuity',
)
