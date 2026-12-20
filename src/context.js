// A low-resolution land-use raster fills the gaps between background
// silhouettes. Each cell is 8 m. Only the selected area enters analysis.
export const size = 512,
  span = size * 8
export const land = {
  open: 0,
  lawn: 1,
  trees: 2,
  roof: 3,
  street: 4,
  water: 5,
  bridge: 6,
}
export function painter(center, meters) {
  const grid = new Uint8Array(size * size)
  const px = (v, i) => ((v - center[i]) * meters) / 8 + size / 2
  function put(x, y, kind) {
    if (x < 0 || x >= size || y < 0 || y >= size) return
    const k = x + y * size
    if (kind > grid[k]) grid[k] = kind
  }
  function road(path, bridge, wide) {
    const color = bridge ? land.bridge : land.street
    for (let i = 1; i < path.length; i++) {
      const x = px(path[i - 1][0], 0),
        y = px(path[i - 1][1], 1)
      const dx = px(path[i][0], 0) - x,
        dy = px(path[i][1], 1) - y
      const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)))
      for (let j = 0; j < steps; j++) {
        const a = Math.floor(x + (dx * j) / steps),
          b = Math.floor(y + (dy * j) / steps)
        put(a, b, color)
        if (wide)
          put(
            a + (Math.abs(dx) <= Math.abs(dy)),
            b + (Math.abs(dx) > Math.abs(dy)),
            color,
          )
      }
    }
  }
  // Even-odd scan conversion includes courtyards and islands. Scan at
  // pixel centres and clip spans so tile boundaries remain seamless.
  function surface(rings, kind) {
    const rows = new Map()
    for (const p of rings) {
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const x = px(p[j][0], 0),
          y = px(p[j][1], 1),
          u = px(p[i][0], 0),
          v = px(p[i][1], 1)
        const first = Math.max(0, Math.ceil(Math.min(y, v) - 0.5))
        const end = Math.min(size, Math.ceil(Math.max(y, v) - 0.5))
        for (let k = first; k < end; k++) {
          if (!rows.has(k)) rows.set(k, [])
          rows.get(k).push(x + ((u - x) * (k + 0.5 - y)) / (v - y))
        }
      }
    }
    for (const [k, cuts] of rows) {
      cuts.sort((a, b) => a - b)
      for (let i = 1; i < cuts.length; i += 2) {
        for (
          let u = Math.max(0, Math.ceil(cuts[i - 1] - 0.5));
          u < Math.min(size, cuts[i] - 0.5);
          u++
        )
          put(u, k, kind)
      }
    }
  }
  return { grid, road, surface }
}

// Three bits of land use and five bits of run length. A literal two-cell
// encoding is used instead when the raster contains too many short runs.
export function pack(grid) {
  let out = ''
  for (let i = 0; i < grid.length; ) {
    let n = 1
    while (n < 32 && grid[i + n] === grid[i]) n++
    out += String.fromCharCode(((n - 1) << 3) | grid[i])
    i += n
  }
  if (out.length > grid.length / 2) {
    out = ''
    for (let i = 0; i < grid.length; i += 2)
      out += String.fromCharCode(grid[i] * 8 + grid[i + 1])
    return 'p' + btoa(out)
  }
  return 'r' + btoa(out)
}
export function unpack(data) {
  const pixels = new Uint8Array(size * size)
  if (!data) return pixels
  const raw = atob(data.slice(1))
  let offset = 0
  for (let i = 0; i < raw.length; i++) {
    const v = raw.charCodeAt(i)
    if (data[0] === 'p') {
      pixels[offset++] = v >> 3
      pixels[offset++] = v & 7
    } else {
      const end = offset + (v >> 3) + 1
      pixels.fill(v & 7, offset, end)
      offset = end
    }
  }
  if (offset !== pixels.length) throw Error('Invalid land cover')
  return pixels
}

// Reserve room for each neighbourhood before filling in the nearest
// blocks. Within a cell, prefer tall and broad silhouettes.
export function skyline(blocks, limit = 9600) {
  const zones = new Map(),
    ranked = []
  for (const b of blocks) {
    const [x, z, w, d, h] = b
    const key = Math.floor(x / 112) * 100 + Math.floor(z / 112)
    if (!zones.has(key)) zones.set(key, [])
    zones
      .get(key)
      .push({
        b,
        area: w * d,
        score: Math.hypot(x, z) - 3 * h - 1.5 * Math.sqrt(w * d),
      })
  }
  for (const group of zones.values()) {
    group.sort((a, b) => b.b[4] - a.b[4] || b.area - a.area)
    group.forEach((it, i) => {
      it.score += i < 3 ? -2900 : i * 11
      ranked.push(it)
    })
  }
  return ranked
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((v) => v.b)
}
