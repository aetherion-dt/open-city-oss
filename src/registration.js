// A constrained facade detector for the frontal view across Marina Bay.
// Search a scale pyramid for three piers, two open sky gaps, and the
// overhanging deck. Work on reduced pixels in the client, without GPS.
const rad = Math.PI / 180
export function findDeck({ data, width: w, height: h }) {
  if (h < 0.34 * w || h > 1.55 * w) return null
  const rgb = new Float32Array(data.length)
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = 4 * (x + y * w)
      for (let c = i; c < i + 3; c++)
        rgb[c] =
          (data[c] +
            data[c - 4] +
            data[c + 4] +
            data[c - 4 * w] +
            data[c + 4 * w]) *
          0.2
    }
  const index = (x, y) => 4 * (Math.round(y) * w + Math.round(x))
  function diff(a, b) {
    return (
      Math.abs(rgb[a] - rgb[b]) +
      Math.abs(rgb[a + 1] - rgb[b + 1]) +
      Math.abs(rgb[a + 2] - rgb[b + 2])
    )
  }
  function evaluate(cx, cy, d, k = 0, lean = 0) {
    let sum = 0,
      weakest = 1000
    for (let row = 0; row < 3; row++) {
      const y = 0.32 + row * 0.415
      const x = cx + d * lean * y
      const left = index(x - 0.5 * d, cy + d * (y - 0.5 * k)),
        right = index(x + 0.5 * d, cy + d * (y + 0.5 * k))
      const sky = diff(left, right)
      if (sky > 99 || rgb[left + 2] < 116 || rgb[right + 2] < 116) return -1
      let signal = 0
      for (let j = -1; j <= 1; j++) {
        const mid = index(x + j * d, cy + d * (y + j * k))
        const edge = diff(mid, j === 1 ? right : left)
        weakest = Math.min(weakest, edge)
        signal += Math.min(170, edge)
      }
      sum += signal / 3 - 0.76 * sky
    }
    if (weakest < 25) return -1
    let deck = 0
    for (const offset of [-1.57, -0.5, 0.5]) {
      const x = cx + d * offset,
        y = cy + k * d * offset
      const a = index(x, y - 0.18 * d),
        b = index(x, y),
        c = index(x, y + 0.19 * d)
      const contrast = Math.min(diff(a, b), diff(b, c))
      deck += Math.min(170, contrast) - 0.5 * diff(a, c)
    }
    return sum / 3 + 0.47 * weakest + deck * 0.4
  }
  let best = { score: 0 }
  function sample(x, y, d, k, lean) {
    if (
      x < 1.72 * d + 2 ||
      x > w - 1.29 * d - 3 ||
      y < d * 0.29 + 2 ||
      y > h - 1.32 * d - 3
    )
      return
    const score = evaluate(x, y, d, k, lean)
    if (score > best.score) best = { x, y, d, k, lean, score }
  }
  for (let d = w * 0.061; d < w * 0.314; d *= 1.058) {
    const step = Math.max(2, Math.round(d * 0.053))
    for (let y = Math.ceil(d * 0.29) + 3; y < h - 1.32 * d - 3; y += step) {
      for (let x = Math.ceil(d * 1.72) + 3; x < w - 1.29 * d - 3; x += step)
        sample(x, y, d, 0, 0)
    }
  }
  if (!best.d) return null
  // Refine the six vertical edges with a local colour gradient maximum.
  const { x, y, d } = best
  for (let i = -4; i <= 4; i++)
    for (let j = -3; j <= 3; j++)
      for (let l = -2; l <= 2; l++)
        for (let k = -2; k <= 2; k++)
          for (let s = -1; s <= 1; s++)
            sample(
              x + i * 0.024 * d,
              y + j * 0.023 * d,
              d * (1 + 0.024 * l),
              k * 0.022,
              s * 0.05,
            )
  const rows = []
  for (const v of [0.26, 0.48, 0.7, 0.92, 1.14]) {
    const edges = []
    for (const j of [-1, 0, 1])
      for (const sign of [-1, 1]) {
        const cx = best.x + best.d * (j + v * best.lean),
          cy = best.y + best.d * (v + j * best.k)
        let sharp = 0,
          px
        const r = Math.max(2, Math.round(best.d * 0.035))
        for (
          let i = Math.floor(best.d * 0.135);
          i <= best.d * (sign === j ? 0.72 : 0.485);
          i++
        ) {
          const x = cx + sign * i
          const g = diff(index(x - r, cy), index(x + r, cy))
          if (g > sharp) {
            sharp = g
            px = x
          }
        }
        if (sharp < 28) break
        edges.push(px)
      }
    if (edges.length === 6) rows.push(edges)
  }
  if (rows.length < 3) return null
  const edges = rows[0].map(
    (_, i) =>
      rows.map((r) => r[i]).sort((a, b) => a - b)[Math.floor(rows.length / 2)],
  )
  const centres = [0, 2, 4].map((i) => (edges[i] + edges[i + 1]) * 0.5)
  const spacing = (centres[2] - centres[0]) * 0.5
  const error = rows
    .flatMap((r) => r.map((x, i) => Math.abs(x - edges[i])))
    .sort((a, b) => a - b)
  const jitter = error[Math.floor(0.75 * error.length)] / spacing
  const bridge = []
  for (const u of [-1.55, -0.5, 0.5]) {
    const x = centres[1] + u * spacing,
      y = best.y + best.k * spacing * u
    const above = index(x, y - spacing * 0.19)
    let strength = 0,
      py = y
    const samples = []
    for (let dy = -0.12 * spacing; dy <= 0.12 * spacing; dy++) {
      const p = index(x, y + dy)
      const a = diff(p, above)
      samples.push([a, y + dy])
      strength = Math.max(strength, a)
    }
    const strong = samples.filter((p) => p[0] > strength * 0.72)
    if (strong.length) py = strong.reduce((a, p) => a + p[1], 0) / strong.length
    bridge.push([x, py, strength])
  }
  const marker =
    bridge.every((p) => p[2] > 105) &&
    Math.abs(bridge[2][1] - bridge[1][1]) < spacing * 0.15
  const widths = [0, 2, 4].map((i) => (edges[i + 1] - edges[i]) / spacing)
  if (widths.some((v) => v < 0.46 || v > 0.84)) return null
  if (
    best.score < 169 ||
    jitter > 0.075 ||
    !marker ||
    Math.abs(centres[1] - (centres[0] + centres[2]) * 0.5) > spacing * 0.1
  )
    return null
  return { centres, edges, bridge, spacing, jitter }
}

// A promenade prior resolves the ambiguity between focal length and range.
// Fit the mapped tower centres, their podium-side widths and the SkyPark.
// Bearing is clockwise from north. Elevation is relative to the model ground.
export function marinaPose(pixels, map) {
  const buildings = map.b
  const hit = findDeck(pixels)
  if (!hit) return null
  const { width: w, height: h } = pixels
  const tri = ['172307471', '172307472', '116801004'].map((id) =>
    buildings.find((b) => b[0] === id),
  )
  const roof = buildings.find((b) => b[0] === '116800998')
  if (!roof || tri.some((t) => !t)) return null
  const mid = tri[1],
    deckY = (roof[4] + roof[5]) * 0.5,
    deckV = (hit.bridge[1][1] + hit.bridge[2][1]) * 0.5
  function measure(x, z, facing, pitch, f) {
    const sin = Math.sin(facing),
      cos = Math.cos(facing)
    function project(b, y) {
      const u = b[2] - x,
        v = b[3] - z
      const d = u * sin - v * cos,
        up = y - 4
      const k = f / (d * Math.cos(pitch) + up * Math.sin(pitch))
      return [
        w * 0.5 + k * (u * cos + v * sin),
        h * 0.5 - k * (up * Math.cos(pitch) - d * Math.sin(pitch)),
      ]
    }
    const projected = tri.map((b) => project(b, 110))
    const deck = tri.map((b) => project(b, deckY))
    let cost = 0
    for (let i = 0; i < 3; i++) cost += (projected[i][0] - hit.centres[i]) ** 2
    cost +=
      ((deck[0][1] + deck[1][1]) / 2 - hit.bridge[1][1]) ** 2 +
      ((deck[1][1] + deck[2][1]) / 2 - hit.bridge[2][1]) ** 2
    const rms = Math.sqrt(cost / 5)

    return { cost, rms }
  }
  let best
  // Sample the western quay at two-metre intervals. A single silhouette
  // cannot independently recover range, heading and focal length.
  const shore = map.s.reduce((a, b) => (a.length > b.length ? a : b), [])
  for (let i = 2; i < shore.length; i += 2) {
    const dx = shore[i] - shore[i - 2],
      dz = shore[i + 1] - shore[i - 1]
    const length = Math.hypot(dx, dz)
    for (let t = 0; t < length; t += 2) {
      const x = shore[i - 2] + (dx * t) / length + 6,
        z = shore[i - 1] + (dz * t) / length
      if (x > -318 || z < -514 || z > -192) continue
      const a = Math.atan2(mid[2] - x, z - mid[3]) / rad
      const range = Math.hypot(mid[2] - x, z - mid[3])
      for (let scale = 0.94; scale <= 1.081; scale += 0.01) {
        const facing =
          a * rad -
          Math.atan(
            (hit.centres[1] - w * 0.5) / ((range * hit.spacing * scale) / 109),
          )
        const f = (range * hit.spacing * scale) / 109
        const pitch =
          Math.atan2(deckY - 4, range) - Math.atan((h * 0.5 - deckV) / f)
        let { cost, rms } = measure(x, z, facing, pitch, f)
        cost += (hit.spacing * 0.005 * (a - 114)) ** 2
        if (!best || cost < best.cost)
          best = {
            x,
            z,
            y: 4,
            bearing: facing / rad,
            pitch: pitch / rad,
            focal: f / w,
            cost,
            rms,
            method: 'facade',
            hit,
          }
      }
    }
  }
  // Gate before refinement. Keep the quay position and eye height fixed.
  // Jointly refine the lens, pitch and yaw against the same five observations
  // rather than forcing the middle tower to occupy a single image column.
  if (!best || best.rms >= hit.spacing * 0.085) return null
  const initial = best
  for (let step = 1; step >= 1 / 128; step *= 0.5) {
    for (let pass = 0; pass < 3; pass++)
      for (const [field, limit] of [
        ['bearing', 0.85],
        ['pitch', 0.85],
        ['focal', initial.focal * 0.05],
      ]) {
        const centre = best[field]
        for (const sign of [-1, 1]) {
          const value = centre + sign * step * limit
          if (Math.abs(value - initial[field]) > limit) continue
          const p = { ...best, [field]: value }
          const result = measure(
            p.x,
            p.z,
            p.bearing * rad,
            p.pitch * rad,
            p.focal * w,
          )
          if (result.rms < best.rms) best = { ...p, ...result }
        }
      }
  }
  return { ...best, initialRms: initial.rms }
}

export function geoPose(tags, region, w, h) {
  const {
    latitude,
    longitude,
    GPSImgDirection: direction,
    GPSImgDirectionRef: ref,
  } = tags || {}
  if (
    ![latitude, longitude, direction].every(Number.isFinite) ||
    direction < 0 ||
    direction >= 360 ||
    !['T', 'True North'].includes(ref)
  )
    return null
  const x = (longitude - region.lon) * 111320 * Math.cos(region.lat * rad),
    z = (region.lat - latitude) * 111320
  if (Math.max(Math.abs(x), Math.abs(z)) > region.width / 2) return null
  const lens = tags.FocalLengthIn35mmFormat
  return {
    x,
    z,
    y: 2,
    bearing: direction,
    pitch: 0,
    focal:
      ((lens >= 12 && lens <= 200 ? lens : 28) * Math.hypot(w, h)) /
      (43.27 * w),
    method: 'gps',
  }
}

// Two roof centres, fixed eye height and equivalent focal length. Intersect
// both rays with the roof planes. The horizontal baseline determines pitch,
// and its bearing gives the rotation from camera space into map space.
export function solveRoofs(points, buildings, eye, focal, width) {
  if (
    !Number.isFinite(eye) ||
    eye < 1 ||
    !Number.isFinite(focal) ||
    focal <= 0 ||
    points.length !== 2
  )
    return null
  const [a, b] = buildings
  if (!a || !b || Math.min(a[4], b[4]) < eye + 3) return null
  const dx = b[2] - a[2],
    dz = b[3] - a[3],
    baseline = Math.hypot(dx, dz)
  if (
    baseline < 25 ||
    Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]) < 0.085
  )
    return null
  function fit(p) {
    const c = Math.cos(p),
      s = Math.sin(p)
    const rays = points.map(([x, y], i) => {
      const h = s * focal + c * y
      if (h <= 0.001) return null
      const k = (buildings[i][4] - eye) / h
      return [k * x, k * (c * focal - s * y)]
    })
    if (rays.includes(null)) return null
    const [[u, v], [l, m]] = rays
    return { u, v, l, m, residual: Math.hypot(l - u, m - v) - baseline }
  }
  const results = []
  let previous
  for (let i = -240; i <= 240; i++) {
    let p = i * 0.25 * rad
    const current = fit(p)
    if (
      previous &&
      current &&
      Math.sign(current.residual) !== Math.sign(previous.residual)
    ) {
      let lo = p - 0.25 * rad,
        hi = p
      for (let j = 0; j < 24; j++) {
        const mid = (lo + hi) / 2
        if (Math.sign(fit(mid).residual) === Math.sign(previous.residual))
          lo = mid
        else hi = mid
      }
      const { u, v, l, m } = fit(hi)
      const yaw = Math.atan2(dx, -dz) - Math.atan2(l - u, m - v)
      const x = a[2] - u * Math.cos(yaw) - v * Math.sin(yaw),
        z = a[3] - u * Math.sin(yaw) + v * Math.cos(yaw)
      if (
        Math.max(Math.abs(x), Math.abs(z)) < width * 0.92 &&
        !results.some((o) => Math.hypot(o.x - x, o.z - z) < 1)
      )
        results.push({
          x,
          z,
          y: eye,
          bearing: (yaw / rad + 360) % 360,
          pitch: hi / rad,
          focal,
          method: 'roofs',
        })
    }
    previous = current
  }
  return results.length === 1 ? results[0] : null
}
