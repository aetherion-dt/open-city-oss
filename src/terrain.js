// Mapzen Terrarium tiles. Work in the same small local east/south frame
// as the OSM importer. The output grid stores decimetres above its low point.
export const cells = 64,
  spacing = 32
const clamp = (v) => Math.max(0, Math.min(cells, v))
export function groundAt(grid, x, z) {
  if (!grid) return 0
  const a = clamp(x / spacing + cells / 2),
    b = clamp(z / spacing + cells / 2)
  const i = Math.min(cells - 1, Math.floor(a)),
    j = Math.min(cells - 1, Math.floor(b)),
    n = cells + 1,
    k = i + j * n
  const h = grid.samples,
    u = a - i,
    v = b - j
  const taper = Math.max(
    0,
    Math.min(1, (1536 - Math.max(Math.abs(x), Math.abs(z))) / 512),
  )
  return (
    ((1 - v) * ((1 - u) * h[k] + u * h[k + 1]) +
      v * ((1 - u) * h[k + n] + u * h[k + n + 1])) *
    0.1 *
    taper
  )
}

async function pixels(response) {
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
  })
  try {
    if (bitmap.width !== 256 || bitmap.height !== 256)
      throw Error('Unexpected DEM dimensions')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0)
    return ctx.getImageData(0, 0, 256, 256).data
  } finally {
    bitmap.close()
  }
}

export async function readTerrain(
  { lat, lon, width, map },
  signal,
  decode = pixels,
) {
  // This pass has no hydrology model. Avoid stretching large water bodies over hills.
  if (
    map.w.some((p) => {
      let area = 0
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        area += p[j] * p[i + 1] - p[i] * p[j + 1]
      return Math.abs(area) > 6000
    })
  )
    return { reason: '수면 포함' }
  if (Math.abs(lat) > 60) return { reason: '고위도' }
  const rad = (lat * Math.PI) / 180,
    N = 256 * 2 ** 13,
    mpp = (40075016.686 * Math.cos(rad)) / N
  const cx = ((lon + 180) / 360) * N,
    cy = ((1 - Math.asinh(Math.tan(rad)) / Math.PI) * N) / 2
  const tile = (p) => Math.floor(p / 256)
  const tiles = new Map(),
    queue = []
  const margin = ((cells / 2) * spacing) / mpp + 2
  for (let y = tile(cy - margin); y <= tile(cy + margin); y++)
    for (let x = tile(cx - margin); x <= tile(cx + margin); x++)
      queue.push([x, y])
  if (queue.length > 9) return { reason: '범위 초과' }
  const sources = new Set()
  async function worker() {
    while (queue.length) {
      const [x, y] = queue.shift()
      const response = await fetch(
        'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/' +
          x +
          '/' +
          y +
          '.png',
        { signal, credentials: 'omit', referrerPolicy: 'no-referrer' },
      )
      if (!response.ok) throw Error('DEM unavailable')
      const names = response.headers
        .get('x-amz-meta-x-imagery-sources')
        ?.split(/,\s*/)
      if (
        !names?.every((name) => /^(ned|srtm|3dep|gmted)(_|\/|\d)/i.test(name))
      )
        throw Error('Unsupported elevation source')
      for (const name of names) sources.add(name.split('/')[0])
      const data = await decode(response)
      if (data.length !== 256 * 256 * 4) throw Error('Incomplete tile')
      tiles.set(x + y * 8192, data)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  const heights = []
  for (let j = 0; j <= cells; j++)
    for (let i = 0; i <= cells; i++) {
      const x = Math.floor(cx + ((i - cells / 2) * spacing) / mpp),
        y = Math.floor(cy + ((j - cells / 2) * spacing) / mpp)
      const values = []
      for (let u = x - 1; u <= x + 1; u++)
        for (let v = y - 1; v <= y + 1; v++) {
          const data = tiles.get(tile(u) + tile(v) * 8192),
            k = ((u % 256) + (v % 256) * 256) * 4
          const h = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768
          if (!data[k + 3] || h < -430 || h > 7000)
            throw Error('Missing elevation')
          values.push(h)
        }
      heights.push(values.sort((a, b) => a - b)[4])
    }
  const low = Math.min(...heights),
    samples = []
  let min = Infinity,
    max = -Infinity
  for (let j = 0; j <= cells; j++)
    for (let i = 0; i <= cells; i++) {
      let h = 0
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++)
          h +=
            (heights[clamp(i + u) + clamp(j + v) * (cells + 1)] *
              (u ? 1 : 2) *
              (v ? 1 : 2)) /
            16
      samples.push(Math.round((h - low) * 10))
      if (Math.max(Math.abs(i - 32), Math.abs(j - 32)) * spacing <= width / 2) {
        max = Math.max(max, h)
        min = Math.min(min, h)
      }
    }
  const range = Math.round(max - min)
  if (range < 6 || range > 360)
    return { reason: range < 6 ? '작은 고도차' : '급경사' }
  return { samples, range, sources: [...sources].sort() }
}

export async function terrainFor(scene, signal) {
  const job = new AbortController(),
    stop = () => job.abort(),
    timer = setTimeout(stop, 7500)
  signal.addEventListener('abort', stop, { once: true })
  try {
    signal.throwIfAborted()
    return await readTerrain(scene, job.signal)
  } catch {
    return { reason: '고도 자료 미지원 또는 연결 실패' }
  } finally {
    clearTimeout(timer)
    stop()
    signal.removeEventListener('abort', stop)
  }
}
