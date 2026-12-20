// Pixels in the uncropped, orientation-corrected working photo. Error vectors
// run from the image measurement to its reprojection, with +Y downward.
export function pair(x, y, u, v, index, consensus = true) {
  const dx = u - x,
    dy = v - y
  return { index, x, y, u, v, dx, dy, error: Math.hypot(dx, dy), consensus }
}
export function summarize(rows, limit) {
  if (!rows.length) return null
  const errors = rows.map((r) => r.error).sort((a, b) => a - b)
  const quantile = (p) => {
    const at = p * (errors.length - 1),
      i = Math.floor(at)
    return errors[i] + (errors[Math.ceil(at)] - errors[i]) * (at - i)
  }
  return {
    n: rows.length,
    median: quantile(0.5),
    p90: quantile(0.9),
    rms: Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / errors.length),
    max: errors.at(-1),
    within: errors.filter((e) => e <= limit).length,
  }
}

export function points3D(checks, camera, width, height, k = 0) {
  const rows = []
  for (const [i, [x, y, X, Y, Z, keep]] of checks.entries()) {
    const m = camera.elements
    const f = (k) => X * m[k] + Y * m[k + 4] + Z * m[k + 8] + m[k + 12]
    const depth = f(3)
    if (depth <= 0) continue
    const dx = (f(0) * width) / (2 * depth),
      dy = (-f(1) * height) / (2 * depth)
    const scale = 1 + k * (dx * dx + dy * dy)
    const u = width / 2 + dx * scale,
      v = height / 2 + dy * scale
    if (Number.isFinite(u + v + x + y))
      rows.push(pair(x, y, u, v, i + 1, !!keep))
  }
  return rows
}

export function skyResiduals(observations, projection, w, h) {
  if (!observations) return []
  const rows = []
  for (const [i, y] of observations.entries()) {
    const estimated = projection.line[i]
    if (
      y < 0 ||
      y > 1 ||
      projection.ids[i] < 0 ||
      !(estimated >= 0 && estimated <= 1)
    )
      continue
    const x = (w * (i + 0.5)) / observations.length
    rows.push(pair(x, h * y, x, h * estimated, i + 1))
  }
  return rows
}

// Median magnitudes by fixed image cell. A blank cell is never zero error.
export function spatialBins(rows, w, h) {
  const bins = new Map()
  for (const row of rows) {
    const col = Math.min(9, Math.max(0, Math.floor((row.x * 10) / w)))
    const line = Math.min(7, Math.max(0, Math.floor((row.y * 8) / h)))
    const id = line * 10 + col
    if (!bins.has(id)) bins.set(id, { col, line, points: [] })
    bins.get(id).points.push(row)
  }
  return [...bins.values()].map(({ col, line, points }) => ({
    col,
    line,
    count: points.length,
    median: summarize(points, 0).median,
  }))
}
