// Approximate a hip roof inside the original envelope. Choose the two
// shorter opposing sides for the ridge ends. Convex quadrilaterals only.
export function hipRoof(b) {
  const [id, , , , h, base, , p, part, , use, area] = b
  if (
    base > 0 ||
    part ||
    h < 4 ||
    h > 19 ||
    area < 38 ||
    area > 800 ||
    p.length !== 8 ||
    !/^(yes|house|residential|detached|terrace|apartments)$/.test(use)
  )
    return null
  const seed = Math.abs(Math.sin(Number(id.replace('tile-', '')) * 137.13))
  if (!Number.isFinite(seed) || seed < 0.58) return null
  const corners = Array.from({ length: 4 }, (_, i) => [p[i * 2], p[i * 2 + 1]])
  const lengths = []
  let sign = 0
  for (let i = 0; i < 4; i++) {
    const a = corners[i],
      b = corners[(i + 1) % 4],
      c = corners[(i + 2) % 4]
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      ex = c[0] - b[0],
      ez = c[1] - b[1]
    const turn = dx * ez - dz * ex,
      len = Math.hypot(dx, dz)
    if (
      len < 4 ||
      turn * sign < 0 ||
      Math.abs(turn) < 0.89 * len * Math.hypot(ex, ez)
    )
      return null
    lengths.push(len)
    sign = turn
  }
  if (lengths[0] + lengths[2] > lengths[1] + lengths[3]) {
    corners.push(corners.shift())
    lengths.push(lengths.shift())
  }
  const a = corners[0],
    b1 = corners[1],
    c = corners[2],
    d = corners[3]
  const mid = (a, b) => a.map((v, i) => (v + b[i]) * 0.5)
  const u = mid(a, b1),
    v = mid(c, d)
  const cut = Math.min(0.38, (0.39 * lengths[0]) / lengths[1])
  const along = (f) => u.map((x, i) => x + (v[i] - x) * f)
  const left = along(cut),
    right = along(1 - cut)
  const eaves = h - Math.min(h * 0.28, 2.9, (lengths[0] + lengths[2]) * 0.085)
  const cap = ([x, z]) => [x, h, z],
    low = ([x, z]) => [x, eaves, z]
  const faces = []
  for (let i = 0; i < 4; i++) {
    const p = low(corners[i]),
      q = low(corners[(i + 1) % 4])
    const ridge = cap(i < 2 ? left : right)
    faces.push([p, q, ridge])
    if (i % 2) faces.push([q, cap(i === 1 ? right : left), ridge])
  }
  return { eaves, faces }
}
