// A straight dolly along a mapped centreline keeps the lens clear of turns.
export function promenades(map) {
  const list = []
  for (const [width, p] of map.t) {
    if (width < 7) continue
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        z = p[i - 1],
        dx = p[i] - x,
        dz = p[i + 1] - z,
        len = Math.hypot(dx, dz)
      if (len < 60) continue
      const a = x + dx / 2,
        b = z + dz / 2
      const blocks = map.b.filter(
        ([, , u, v, h]) => h > 10 && Math.hypot(u - a, v - b) < 110,
      ).length
      const score =
        Math.min(len, 170) +
        width * 5 +
        Math.min(24, blocks) * 4 -
        Math.hypot(a, b) * 0.09
      list.push({ x, z, dx, dz, len, a, b, score })
    }
  }
  const picks = []
  for (const r of list.sort((a, b) => b.score - a.score)) {
    if (picks.every((p) => Math.hypot(r.a - p.a, r.b - p.b) > 135))
      picks.push(r)
    if (picks.length === 5) break
  }
  return picks
}
export function dolly(r, u, angle, tilt, zoom) {
  const t = 0.14 + 0.65 * u,
    yaw = Math.atan2(r.dx, r.dz) + angle + 0.1 * Math.sin(u * 3.14)
  const x = r.x + t * r.dx,
    z = r.z + t * r.dz,
    y = 3.1 + 5.6 * (1 - u) ** 2
  return {
    eye: [x, y, z],
    aim: [x + 25 * Math.sin(yaw), y + 2.2 - tilt * 25, z + 25 * Math.cos(yaw)],
    fov: Math.max(36, Math.min(88, 65 * zoom)),
  }
}
