// Tangent-continuous motion. Keep the orbit above a conservative envelope
// of nearby footprints, including the approach and departure arc.
export function smooth(a, b, t) {
  const f = Math.max(0, Math.min(1, (t - a) / Math.max(1e-9, b - a)))
  return f * f * (3 - 2 * f)
}
export function cruise(start, buildings) {
  const [x, y, z] = start,
    d = Math.hypot(x, z),
    angle = Math.atan2(x, z)
  const envelopes = buildings.map((b) => {
    let radius = 0
    const p = b[7]
    for (let i = 0; i < p.length; i += 2)
      radius = Math.max(radius, Math.hypot(p[i] - b[2], p[i + 1] - b[3]))
    return [b[2], b[3], radius, b[4]]
  })
  const ceiling = Array.from({ length: 120 }, (_, k) => {
    const a = (k * Math.PI) / 60
    let h = 32
    for (const [u, v, r, top] of envelopes) {
      const along = u * Math.sin(a) + v * Math.cos(a)
      const distance = Math.hypot(
        u - Math.sin(a) * Math.max(0.64 * d, Math.min(d, along)),
        v - Math.cos(a) * Math.max(0.64 * d, Math.min(d, along)),
      )
      h = Math.max(
        h,
        (top + 45) * (1 - smooth(r + d * 0.062, r + d * 0.34, distance)),
      )
    }
    return h
  })
  return (t) => {
    const a = angle + t * 0.101 - 0.19 * Math.sin(0.31 * t)
    const dive = 0.5 - 0.5 * Math.cos(t * 0.29)
    const r = d * (1 - 0.36 * dive)
    const q = ((((a * 60) / Math.PI) % 120) + 120) % 120,
      i = Math.floor(q)
    const h =
      ceiling[i] + (ceiling[(i + 1) % 120] - ceiling[i]) * smooth(0, 1, q - i)
    return [
      r * Math.sin(a),
      Math.max(h, y * (1 - 0.65 * dive)),
      r * Math.cos(a),
      dive,
    ]
  }
}
