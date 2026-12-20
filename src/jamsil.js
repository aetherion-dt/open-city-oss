// Visual envelope only. The access and solar studies retain the OSM building parts.
export function towerSkin(height) {
  const rows = [],
    slices = 96
  for (let j = 0; j <= 72; j++) {
    const f = j / 72,
      r = 45 - 31.8 * f ** 0.87,
      round = 0.52 + 0.44 * f
    const row = []
    for (let i = 0; i <= slices; i++) {
      const angle = (2 * Math.PI * i) / slices
      const axis = (v) => Math.sign(v) * Math.abs(v) ** round
      const a = axis(Math.cos(angle)),
        b = axis(Math.sin(angle))
      const crown = height - 33 * Math.exp(-((Math.abs(a) * 5) ** 2))
      const y = f * height + Math.max(0, (f - 0.92) / 0.08) * (crown - height)
      const x = r * (0.92 * a - 0.392 * b),
        z = r * (0.392 * a + 0.92 * b)
      row.push([14 + x, y, 51 + z])
    }
    rows.push(row)
  }
  return rows
}
