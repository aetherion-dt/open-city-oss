import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { convert, bounds } from '../src/convert.js'
const origin = { lat: 37.5, lon: 127, width: 400 }
const [s, w, n, e] = bounds(origin)
assert.ok(s < 37.5 && n > 37.5 && w < 127 && e > 127)
assert.throws(() => convert([], origin))
const square = (id, tags) => ({
  id,
  tags,
  geometry: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0],
  ].map(([x, y]) => ({ lat: 37.5 + y * 0.0002, lon: 127 + x * 0.0002 })),
})
const sample = convert(
  [
    square(1, { building: 'yes', height: '100 ft' }),
    square(2, { building: 'yes', 'building:levels': '5' }),
    square(3, { building: 'yes' }),
  ],
  origin,
)
assert.deepEqual(
  sample.map.b.map((b) => [b[6], b[4]]),
  [
    [0, 30.5],
    [1, 17],
    [2, 10.2],
  ],
)
for (const [key, winter, summer] of [
  ['sel', 9, 9],
  ['nyc', -5, -4],
  ['sin', 8, 8],
  ['tyo', 9, 9],
  ['dxb', 4, 4],
]) {
  const out = await build({
    stdin: {
      contents:
        "export * from './src/analysis';export * from './src/region';export * from './src/energy'",
      resolveDir: process.cwd(),
    },
    define: { location: JSON.stringify({ hash: '#lab/7//' + key }) },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
  })
  const a = await import(
    'data:text/javascript;base64,' +
      Buffer.from(out.outputFiles[0].contents).toString('base64')
  )
  assert.equal(a.region.id, key)
  assert.equal(a.offset('2026-01-15'), winter)
  assert.equal(a.offset('2026-06-15'), summer)
  assert.equal(a.targets.length, 13)
  assert(a.pool.length)
  for (const [i, b] of a.buildings.entries()) {
    assert(b[4] > b[5] && b[7].length >= 6 && b[7].every(Number.isFinite))
    assert(a.eye(i, 1, a.direction(i)).every(Number.isFinite))
  }
  assert(
    a
      .energy('2026-06-21', 35, 0.8)
      .after.every((v) => Number.isFinite(v) && v > 0),
  )
  console.log(
    'PASS',
    key,
    a.buildings.length,
    'shapes',
    a.pool.length,
    'candidates',
  )
}

// Exercise the complete outage path in CI without depending on external traffic.
const { loadArea, coverage } = await import('../src/tiles.js')
assert(coverage(origin).length >= 1)
const savedFetch = globalThis.fetch
try {
  const urls = []
  globalThis.fetch = async (url) => {
    urls.push(new URL(url).hostname)
    return urls.length === 1
      ? new Response(null, { status: 502 })
      : Response.json({
          elements: [
            square(1, { building: 'yes' }),
            square(2, { building: 'yes' }),
          ],
        })
  }
  const result = await loadArea(origin, new AbortController().signal, () => {})
  assert.equal(result.source, 'Overpass')
  assert.deepEqual(urls, ['tiles.openfreemap.org', 'overpass-api.de'])
  const cancelled = new AbortController()
  cancelled.abort()
  await assert.rejects(
    loadArea(origin, cancelled.signal, () => {}),
    { name: 'AbortError' },
  )
  assert.equal(urls.length, 2)
  globalThis.fetch = async () => new Response(null, { status: 502 })
  await assert.rejects(
    loadArea(origin, new AbortController().signal, () => {}),
    /지도 서비스/,
  )
  console.log('PASS map failover, cancellation and service outage')
} finally {
  globalThis.fetch = savedFetch
}
