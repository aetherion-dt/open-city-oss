import { smooth } from './flight.js'
const rad = Math.PI / 180
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const angleDelta = (a) => Math.atan2(Math.sin(a), Math.cos(a))

function bounds(buildings) {
  return buildings.map((b) => {
    let left = Infinity,
      right = -Infinity,
      north = Infinity,
      south = -Infinity
    for (let j = 0; j < b[7].length; j += 2) {
      left = Math.min(left, b[7][j])
      right = Math.max(right, b[7][j])
      north = Math.min(north, b[7][j + 1])
      south = Math.max(south, b[7][j + 1])
    }
    return { left, right, north, south, top: b[4] + (b.ground || 0), p: b[7] }
  })
}
function contains(p, x, z) {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (
      p[i + 1] > z !== p[j + 1] > z &&
      x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]
    )
      hit = !hit
  return hit
}

// Penalize skyline blockers between a camera and the subject. Ignore
// building parts sharing the subject's centre. Broad bounds are conservative.
function viewCost(boxes, x, y, z, tx, ty, tz) {
  const dx = tx - x,
    dz = tz - z,
    d2 = Math.max(1, dx * dx + dz * dz)
  let worst = 0
  for (const b of boxes) {
    if (b.top < Math.min(y, ty)) continue
    if (b.left <= tx && b.right >= tx && b.north <= tz && b.south >= tz)
      continue
    const cx = 0.5 * (b.left + b.right),
      cz = 0.5 * (b.north + b.south)
    const t = clamp(((cx - x) * dx + (cz - z) * dz) / d2, 0, 1)
    const height = y + (ty - y) * t
    if (b.top < height) continue
    const rx = Math.max(0, Math.abs(x + t * dx - cx) - 0.5 * (b.right - b.left))
    const rz = Math.max(
      0,
      Math.abs(z + t * dz - cz) - 0.5 * (b.south - b.north),
    )
    const dist = Math.sqrt(rx * rx + rz * rz)
    const cover = 1 - smooth(0, 6 + Math.sqrt(d2) * 0.17 * (1 - t), dist)
    worst = Math.max(
      worst,
      cover * (1.2 - t) * Math.min(1, 0.31 + (b.top - height) / 65),
    )
  }
  return worst
}

export function districtStart(region, index) {
  const b = region.map.b[index],
    boxes = bounds(region.map.b)
  const reach = Math.min(
    region.width * 0.72,
    Math.max(130, b[4] * 1.65, region.width * 0.42),
  )
  const base = Math.hypot(b[2], b[3]) < 40 ? -0.58 : Math.atan2(b[2], -b[3])
  const pad = b.ground || 0,
    baseY = Math.max(48, b[4] * 0.72, Math.min(145, region.width * 0.095))
  let best
  for (let k = 0; k < 20; k++) {
    const a = base + (k * Math.PI) / 10
    const x = b[2] - Math.sin(a) * reach,
      z = b[3] + Math.cos(a) * reach
    const y = region.grade
      ? Math.max(baseY * 0.48 + pad * 0.6, region.grade(x, z) + 34)
      : baseY
    const excess = Math.max(
      0,
      Math.abs(x) - region.width * 0.47,
      Math.abs(z) - region.width * 0.47,
    )
    const cost =
      viewCost(boxes, x, y, z, b[2], pad + b[4] * 0.37, b[3]) * 10 +
      (excess / region.width) * 3 +
      0.25 * (1 - Math.cos(a - base))
    if (!best || cost < best.cost)
      best = {
        x,
        z,
        y,
        bearing: a / rad,
        pitch: Math.atan2(pad + b[4] * 0.43 - y, reach) / rad,
        method: 'map',
        target: index,
        focal: 0.77,
        cost,
      }
  }
  return best
}
export function planTake(shot, region) {
  const buildings = region.map.b,
    boxes = bounds(buildings)
  const marina = shot.method === 'facade',
    mapOnly = shot.method === 'map'
  const { x, z } = shot,
    heading = shot.bearing * rad
  let target = shot.target,
    best = -1
  if (target === undefined)
    for (const [i, b] of buildings.entries()) {
      const dx = b[2] - x,
        dz = b[3] - z,
        d = Math.hypot(dx, dz)
      const delta = Math.abs(angleDelta(Math.atan2(dx, -dz) - heading))
      if (d < 40 || delta > 0.92) continue
      const score =
        (Math.sqrt(b[4]) *
          Math.exp(-delta * delta * 3.4) *
          Math.min(1, d / 150)) /
        (1 + d / region.width)
      if (score > best) {
        best = score
        target = i
      }
    }
  const b = buildings[target],
    fallback = clamp(region.width * 0.42, 80, 520)
  const tx = marina ? 299 : b ? b[2] : x + fallback * Math.sin(heading)
  const tz = marina ? -65 : b ? b[3] : z - fallback * Math.cos(heading)
  const pad = b?.ground || 0,
    height = marina ? 207 : b?.[4] || 90
  const range = Math.hypot(x - tx, z - tz),
    startAngle = Math.atan2(x - tx, z - tz)
  let launch = shot.y
  for (const box of boxes)
    if (box.top + 3 > launch && contains(box.p, x, z)) launch = box.top + 12
  const begin = mapOnly ? 0 : 4.15
  let winner
  for (const rotation of marina ? [-2.95, -2.48] : [1.75, -1.75, 1.19, -1.19]) {
    const at = (t) => {
      const f = smooth(begin, 18, t),
        turn = smooth(mapOnly ? 1.85 : 6.25, 18, t)
      const radius =
        range * (1 - (marina ? 0.59 : 0.41) * turn + 0.18 * smooth(13, 18, t))
      const a = startAngle + turn * rotation
      return [
        tx + radius * Math.sin(a),
        tz + radius * Math.cos(a),
        radius,
        f,
        turn,
      ]
    }
    // Bound each short interval of the arc by its chord box plus padding.
    // Start vertical lifts before horizontal movement reaches the obstruction.
    const requirements = []
    let cost = 0,
      maxLift = 0
    let prev = at(begin)
    for (let k = 1; k <= 100; k++) {
      const t = begin + ((18 - begin) * k) / 100
      const next = at(t)
      let lift = Math.max(
        0,
        (region.grade?.(next[0], next[1]) || 0) + 21 - launch,
      )
      for (const box of boxes) {
        if (box.top + 18 <= launch + lift) continue
        const dx = Math.max(
          box.left - Math.max(prev[0], next[0]),
          Math.min(prev[0], next[0]) - box.right,
          0,
        )
        const dz = Math.max(
          box.north - Math.max(prev[1], next[1]),
          Math.min(prev[1], next[1]) - box.south,
          0,
        )
        if (dx * dx + dz * dz > 100) continue
        if (Math.hypot(next[0] - x, next[1] - z) < 0.00001) continue
        lift = box.top + 18 - launch
      }
      if (lift > 0) {
        const enter = begin + ((18 - begin) * (k - 1)) / 100
        requirements.push([enter, lift])
        cost += lift / (0.6 + t - begin)
        maxLift = Math.max(lift, maxLift)
      }
      if (k % 5 === 0) {
        const predicted = launch + next[3] * (range * 0.32 + height * 0.58)
        cost +=
          viewCost(
            boxes,
            next[0],
            predicted,
            next[1],
            tx,
            pad + height * 0.45,
            tz,
          ) * 54
      }
      cost +=
        Math.max(
          0,
          Math.max(Math.abs(next[0]), Math.abs(next[1])) - region.width * 0.54,
        ) * 0.025
      prev = next
    }
    cost += maxLift * 1.8 - 13 * Math.abs(rotation)
    if (winner && cost >= winner.cost) continue
    const gain = marina
      ? 328
      : Math.max(
          60,
          Math.min(360, range * 0.32 + height * 0.68),
          pad + height * 0.92 - launch,
        )
    function camera(t) {
      const [px, pz, r, f, turn] = at(t)
      let clearance = 0
      for (const [enter, lift] of requirements) {
        // The camera only moves sideways after the first two seconds. A lift needed from
        // the start is spread over them, so the view leaves the photograph without a hop.
        clearance = Math.max(
          clearance,
          lift *
            smooth(
              Math.max(begin, enter - 4.8),
              Math.max(enter, begin + 1.8),
              t,
            ),
        )
      }
      const rise =
        gain *
        (0.22 * smooth(begin, begin + 5.7, t) +
          0.78 * smooth(begin + 0.8, 16.8, t))
      // A smooth upper envelope removes the kink where a lift meets the climb.
      const y =
        launch +
        Math.max(clearance, rise) +
        ((0.25 * Math.max(0, 8 - Math.abs(clearance - rise)) ** 2) / 8) *
          smooth(begin, begin + 1, t)
      const follow = smooth(begin, begin + 5.1, t)
      const focus =
        pad +
        height * (marina ? 0.575 + 0.25 * smooth(12, 18, t) : 0.42 + 0.09 * f)
      const yaw =
        heading + angleDelta(Math.atan2(tx - px, pz - tz) - heading) * follow
      const pitch =
        shot.pitch * rad * (1 - follow) + Math.atan2(focus - y, r) * follow
      return {
        x: px,
        y,
        z: pz,
        yaw,
        pitch,
        bank: Math.sign(rotation) * 0.04 * Math.sin(turn * Math.PI),
      }
    }
    winner = { camera, launch, rotation, cost, target, tx, tz, requirements }
  }
  return winner
}
