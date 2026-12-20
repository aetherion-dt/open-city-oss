// A clear daytime skyline is the measurement. No feature database or
// photographs are sent to a server. X increases east, Z increases south.
const rad = Math.PI / 180,
  samples = 96,
  bins = 720
const wrap = (i) => ((i % bins) + bins) % bins
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const centre = (i) => (i + 0.5) / samples - 0.5
export function readSky({ data, width: w, height: h }, deck = false) {
  if (w < samples || h < 60) return null
  const line = []
  for (let i = 0; i < samples; i++) {
    const x = Math.floor(((i + 0.5) * w) / samples)
    let last,
      edge = -1
    for (let y = 2; y < h * 0.91; y++) {
      let red = 0,
        green = 0,
        blue = 0
      for (let k = -1; k <= 1; k++) {
        const j = (y * w + clamp(x + k, 0, w - 1)) * 4
        red += data[j] / 3
        green += data[j + 1] / 3
        blue += data[j + 2] / 3
      }
      if (!last && (blue < 105 || blue < red - 16 || green < 76)) break
      if (
        last &&
        (Math.abs(last[0] - red) +
          Math.abs(last[1] - green) +
          Math.abs(last[2] - blue) >
          91 ||
          blue < red - 25 ||
          blue < 88)
      ) {
        if (y > h * 0.055) edge = y / h
        break
      }
      last = last
        ? [
            last[0] * 0.66 + red * 0.34,
            last[1] * 0.66 + green * 0.34,
            last[2] * 0.66 + blue * 0.34,
          ]
        : [red, green, blue]
    }
    line.push(edge)
  }
  const clean = line.map((v, i) =>
    i > 0 && i < samples - 1
      ? [line[i - 1], v, line[i + 1]].sort((a, b) => a - b)[1]
      : v,
  )
  const good = clean.filter((v) => v >= 0)
  const jumps = clean.filter(
    (v, i) =>
      i && v >= 0 && clean[i - 1] >= 0 && Math.abs(v - clean[i - 1]) > 0.047,
  ).length
  if (
    good.length < samples * 0.5 ||
    (!deck && jumps < 3) ||
    jumps > 33 ||
    (!deck && Math.max(...good) - Math.min(...good) < 0.105)
  )
    return null
  return clean
}

function prepare(region, eye) {
  return region.map.b
    .map((b, id) => ({ id, h: b[4] - eye, p: b[7], area: b[11] || 1 }))
    .filter((b) => b.h > 1 && b.p.length >= 6)
    .sort((a, b) => b.h * Math.sqrt(b.area) - a.h * Math.sqrt(a.area))
    .slice(0, 260)
}
// Approximate the angular span of each roof, including spans across north.
function panorama(roofs, x, z) {
  const peaks = new Float32Array(bins)
  for (const { p, h } of roofs) {
    let lo = Infinity,
      hi = -Infinity,
      near = Infinity,
      origin
    for (let k = 0; k < p.length; k += 2) {
      const dx = p[k] - x,
        dz = z - p[k + 1]
      let a = Math.atan2(dx, dz)
      if (!k) origin = a
      if (a - origin > Math.PI) a -= 2 * Math.PI
      if (a - origin < -Math.PI) a += 2 * Math.PI
      lo = Math.min(a, lo)
      hi = Math.max(a, hi)
      near = Math.min(near, dx * dx + dz * dz)
    }
    if (hi - lo >= Math.PI) return null
    const slope = h / Math.max(1, Math.sqrt(near))
    for (let i = Math.ceil((lo * 2) / rad); i <= (hi * 2) / rad; i++) {
      const j = wrap(i)
      peaks[j] = Math.max(peaks[j], slope)
    }
  }
  return peaks
}
// Project the actual footprint edges with pitch, clipping at the near plane.
// Each sample retains the building that supplies the visible rooftop.
function project(roofs, pose, aspect) {
  const { x, z, bearing, pitch, focal } = pose
  const si = Math.sin(bearing * rad),
    co = Math.cos(bearing * rad)
  const up = Math.sin(pitch * rad),
    front = Math.cos(pitch * rad)
  const line = new Float32Array(samples).fill(1),
    ids = new Int32Array(samples).fill(-1)
  for (const { p, h, id } of roofs) {
    let last
    for (let j = 0; j <= p.length; j += 2) {
      const i = j % p.length,
        dx = p[i] - x,
        dz = p[i + 1] - z,
        d = dx * si - dz * co
      const depth = d * front + h * up
      const q = [
        (dx * co + dz * si) * focal,
        (h * front - d * up) * focal,
        depth,
      ]
      if (last && Math.max(last[2], depth) > 0.5) {
        let [a, b, c] = last,
          [f, g, k] = q
        if (Math.min(c, k) < 0.5) {
          const t = (0.5 - c) / (k - c),
            u = a + t * (f - a),
            v = b + t * (g - b)
          if (c < 0.5) {
            a = u
            b = v
            c = 0.5
          } else {
            f = u
            g = v
            k = 0.5
          }
        }
        const l = (0.5 + a / c) * samples - 0.5,
          r = (0.5 + f / k) * samples - 0.5
        const height = 0.5 - (b / c) * aspect,
          delta = (b / c - g / k) * aspect
        if (l !== r)
          for (
            let m = Math.max(0, Math.ceil(Math.min(l, r)));
            m <= Math.min(samples - 1, Math.max(l, r));
            m++
          ) {
            const edge = height + (delta * (m - l)) / (r - l)
            if (edge < line[m]) {
              line[m] = edge
              ids[m] = id
            }
          }
      }
      last = q
    }
  }
  return { line, ids }
}
export function projectedSky(region, pose, aspect) {
  return project(prepare(region, pose.y), pose, aspect)
}
const separated = (p, q, width) =>
  Math.hypot(p.x - q.x, p.z - q.z) > width * 0.112 ||
  Math.abs(((p.bearing - q.bearing + 540) % 360) - 180) > 21
export function skylineCandidates(
  line,
  region,
  { eye, focal, aspect, anchor },
) {
  if (
    !line ||
    line.length !== samples ||
    !(eye >= 1 && eye <= 900 && focal >= 0.25 && focal < 5 && aspect > 0)
  )
    return []
  const roofs = prepare(region, eye)
  if (roofs.length < 2) return []
  const half = region.width / 2,
    step = half / 6
  const offsets = line.flatMap((v, i) => {
    if (v < 0 || i % 2) return []
    const a = Math.atan(centre(i) / focal)
    return [
      [
        Math.round((a * 2) / rad),
        Math.cos(a),
        Math.atan((0.5 - v) / (focal * aspect)),
      ],
    ]
  })
  if (offsets.length < 18) return []
  const trials = [],
    delta = new Float32Array(offsets.length)
  const sites = []
  if (anchor) sites.push([anchor.x, anchor.z])
  else
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) sites.push([i * step, j * step])
  for (const [x, z] of sites) {
    const peaks = panorama(roofs, x, z)
    if (!peaks) continue
    for (let j = 0; j < bins; j += 4) {
      let mean = 0
      for (let i = 0; i < offsets.length; i++) {
        const [offset, cos, v] = offsets[i]
        const diff = Math.atan(peaks[wrap(j + offset)] / cos) - v
        delta[i] = diff
        mean += diff
      }
      mean /= offsets.length
      if (Math.abs(mean) > 0.83) continue
      let cost = 0
      for (const v of delta) cost += Math.min(0.2, Math.abs(v - mean))
      trials.push({
        x,
        y: eye,
        z,
        bearing: j / 2,
        pitch: mean / rad,
        focal,
        cost: cost / offsets.length,
        method: 'skyline',
      })
    }
  }
  const seeds = []
  for (const t of trials.sort((a, b) => a.cost - b.cost)) {
    if (seeds.every((p) => separated(t, p, region.width))) seeds.push(t)
    if (seeds.length >= 9) break
  }
  function score(p) {
    const { line: predicted, ids } = project(roofs, p, aspect)
    let cost = 0,
      total = 0,
      hits = 0
    const targets = new Map()
    for (let i = 0; i < samples; i++) {
      if (line[i] < 0) continue
      const diff = Math.abs(predicted[i] - line[i])
      cost += Math.min(diff, 0.19)
      total++
      if (diff < 0.046 && ids[i] >= 0) {
        hits++
        targets.set(ids[i], (targets.get(ids[i]) || 0) + 1)
      }
    }
    return {
      ...p,
      cost: cost / total,
      hits,
      total,
      targets: [...targets]
        .filter((e) => e[1] >= 4)
        .sort((a, b) => b[1] - a[1])
        .map((e) => e[0]),
      outline: predicted,
    }
  }
  const results = []
  for (const start of seeds) {
    let best = score(start)
    for (let scale = 1; scale > 0.04; scale *= 0.5) {
      for (let pass = 0; pass < 2; pass++) {
        for (const [key, range] of [
          ['bearing', 2],
          ['pitch', 3],
          ['x', step * 0.51],
          ['z', step * 0.51],
        ]) {
          const centre = best[key]
          for (const sign of [-1, 1]) {
            const test = {
              ...best,
              [key]:
                centre +
                sign *
                  scale *
                  (anchor && (key === 'x' || key === 'z') ? 5 : range),
            }
            if (
              Math.max(Math.abs(test.x), Math.abs(test.z)) > half ||
              Math.abs(test.pitch) > 53
            )
              continue
            const candidate = score(test)
            if (candidate.cost < best.cost) best = candidate
          }
        }
      }
    }
    // Only refine supported candidates. Keep user-specified lens and
    // GPS bounds intact. Do not trade away matching columns for a lower cost.
    if (
      best.hits >= best.total * 0.66 &&
      best.targets.length >= 2 &&
      best.cost < 0.052
    ) {
      for (const scale of [0.0625, 0.03125, 0.015625, 0.0078125]) {
        for (const [key, range] of [
          ['bearing', 2],
          ['pitch', 3],
          ['x', anchor ? 5 : step * 0.51],
          ['z', anchor ? 5 : step * 0.51],
        ]) {
          const centre = best[key]
          for (const sign of [-1, 1]) {
            const test = { ...best, [key]: centre + sign * scale * range }
            if (
              Math.max(Math.abs(test.x), Math.abs(test.z)) > half ||
              Math.abs(test.pitch) > 53
            )
              continue
            const trial = score(test)
            if (
              trial.hits >= best.hits &&
              trial.targets.length >= 2 &&
              trial.cost < best.cost
            )
              best = trial
          }
        }
      }
    }
    best.bearing = (best.bearing + 360) % 360
    if (
      best.cost < 0.052 &&
      best.hits / best.total >= 0.66 &&
      best.targets.length >= 2
    )
      results.push(best)
  }
  const choices = []
  for (const p of results.sort((a, b) => b.hits - a.hits || a.cost - b.cost)) {
    if (choices.every((q) => separated(p, q, region.width))) choices.push(p)
  }
  return choices.slice(0, 3)
}
