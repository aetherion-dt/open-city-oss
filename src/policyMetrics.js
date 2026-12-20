export function closureSite(peak) {
  if (!peak) return []
  const [x, z, u, v] = peak.line
  return [{ x: (x + u) / 2, z: (z + v) / 2, angle: Math.atan2(u - x, v - z) }]
}
export function waterHeight(depth) {
  return Math.min(8, depth * 40)
}
export function change(before, after) {
  const a = Math.round(before),
    b = Math.round(after)
  return { from: a, to: b, delta: b - a }
}
