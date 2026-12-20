import assert from 'node:assert/strict'
import { coverage, fetchSceneTiles } from '../src/tiles.js'

const area = { lat: 51.505, lon: -0.09, width: 400 }
const required = coverage(area).map(([x, y]) => '/' + x + '/' + y)
const original = globalThis.fetch
const order = []
let blocked = 0,
  mode = 'slow'
globalThis.fetch = async (url, { signal }) => {
  if (url.endsWith('/planet'))
    return Response.json({ tiles: [url + '/test/{z}/{x}/{y}'], maxzoom: 14 })
  const needed = required.some((suffix) => url.endsWith(suffix))
  order.push(needed)
  if (mode === 'failed') return new Response(null, { status: 502 })
  if (needed || mode === 'fast') return new Response(new Uint8Array([1]))
  blocked++
  return new Promise((resolve, reject) =>
    signal.addEventListener('abort', () => reject(signal.reason), {
      once: true,
    }),
  )
}
try {
  const job = new AbortController()
  const tiles = await fetchSceneTiles(area, job.signal, () => {}, 25)
  assert.ok(blocked > 0)
  assert.equal(tiles.length, required.length)
  assert.ok(order.slice(0, required.length).every(Boolean))
  mode = 'fast'
  assert.ok(
    (await fetchSceneTiles(area, job.signal, () => {})).length > tiles.length,
  )
  mode = 'failed'
  await assert.rejects(
    fetchSceneTiles(area, job.signal, () => {}),
    /502/,
  )
  mode = 'slow'
  await assert.rejects(
    fetchSceneTiles(area, job.signal, () => job.abort()),
    { name: 'AbortError' },
  )
  console.log(
    'Required tiles, optional timeout, upstream errors and cancellation passed',
  )
} finally {
  globalThis.fetch = original
}
