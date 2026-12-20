// OpenMapTiles at zoom 14 contains many building footprints in one feature.
// Work in a shared integer coordinate system until tile seams are resolved.
import { VectorTile, classifyRings } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import clipping from 'polygon-clipping'
import { painter, land, pack, skyline } from './context.js'
import { bounds, convert } from './convert.js'

const z = 14,
  scale = 2 ** z,
  extent = 4096
const R = Math.PI / 180
const x = (lon) => ((lon + 180) * scale) / 360
const y = (lat) => ((1 - Math.asinh(Math.tan(lat * R)) / Math.PI) * scale) / 2
const geo = ([u, v]) => ({
  lon: (u / extent / scale) * 360 - 180,
  lat: Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / extent / scale))) / R,
})
const rectangle = (a, b, c, d) => [
  [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
    [a, b],
  ],
]
const tileHost = 'https://tiles.openfreemap.org'

export function coverage(area) {
  const [s, w, n, e] = bounds(area)
  const tiles = []
  for (let i = Math.floor(x(w)); i <= Math.floor(x(e)); i++)
    for (let j = Math.floor(y(n)); j <= Math.floor(y(s)); j++)
      tiles.push([i, j])
  return tiles
}

function limits(p) {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity
  for (const [u, v] of p) {
    a = Math.min(a, u)
    b = Math.min(b, v)
    c = Math.max(c, u)
    d = Math.max(d, v)
  }
  return [a, b, c, d]
}
function pieces(poly, box) {
  const [a, b, c, d] = limits(poly[0])
  const [w, n, e, s] = box
  if (c <= w || a >= e || d <= n || b >= s) return []
  if (a >= w && b >= n && c <= e && d <= s) return [poly]
  return clipping.intersection(poly, rectangle(...box))
}
// Cut long roads at the scene edge instead of discarding the entire street.
function lines(path, [w, n, e, s]) {
  const out = []
  let last
  for (let i = 1; i < path.length; i++) {
    const [u, v] = path[i - 1],
      du = path[i][0] - u,
      dv = path[i][1] - v
    let lo = 0,
      hi = 1
    for (const [p, q] of [
      [-du, u - w],
      [du, e - u],
      [-dv, v - n],
      [dv, s - v],
    ]) {
      if (!p && q < 0) {
        hi = -1
        break
      }
      if (p < 0) lo = Math.max(lo, q / p)
      if (p > 0) hi = Math.min(hi, q / p)
    }
    if (lo >= hi) continue
    const at = (t) => [u + du * t, v + dv * t]
    const start = at(lo)
    if (!last || last.at(-1)[0] !== start[0] || last.at(-1)[1] !== start[1]) {
      last = [start]
      out.push(last)
    }
    last.push(at(hi))
  }
  return out
}
// Fit a low-cost oriented box to each peripheral outline. These instances
// belong to the photographic background only, never to the analysis grid.
function contextBlock(points, height, area, center, meters) {
  const coords = points.map(([u, v]) => [
    (u - center[0]) * meters,
    (v - center[1]) * meters,
  ])
  let longest = 0,
    theta = 0
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1],
      b = coords[i]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len > longest) {
      longest = len
      theta = Math.atan2(b[1] - a[1], b[0] - a[0])
    }
  }
  const s = Math.sin(theta),
    c = Math.cos(theta)
  const [left, top, right, bottom] = limits(
    coords.map(([u, v]) => [u * c + v * s, v * c - u * s]),
  )
  const dx = (left + right) / 2,
    dy = (top + bottom) / 2
  const x = dx * c - dy * s,
    z = dy * c + dx * s
  const radius = Math.max(Math.abs(x), Math.abs(z))
  if (
    radius < area.width / 2 + 2 ||
    radius > 2030 ||
    longest < 4 ||
    longest > 185 ||
    right - left < 3 ||
    bottom - top < 3 ||
    !Number.isFinite(height) ||
    height < 1 ||
    height > 1000
  )
    return
  return [
    Math.round(x),
    Math.round(z),
    Math.round((right - left) * 0.89),
    Math.round((bottom - top) * 0.89),
    Math.round(height),
    Math.round(-theta * 100),
  ]
}
export function decodeTiles(area, tiles) {
  const [s, w, n, e] = bounds(area)
  const scene = [x(w) * extent, y(n) * extent, x(e) * extent, y(s) * extent]
  const meters = area.width / (scene[2] - scene[0])
  const margin = (1150 - area.width * 0.5) / meters
  const center = [(scene[2] + scene[0]) / 2, (scene[1] + scene[3]) / 2]
  const backdrop = [],
    landscape = painter(center, meters)
  const nearby = []
  const ways = [],
    water = [],
    edges = new Map()
  const emit = (p, tags, holes = []) =>
    ways.push({
      id: ways.length + 1,
      tags,
      geometry: p.map(geo),
      holes: holes.map((h) => h.map(geo)),
    })
  const addBuilding = (ring, h, min) =>
    emit(ring, { building: 'yes', height: h, min_height: min })
  for (const { i, j, bytes } of tiles) {
    const { layers } = new VectorTile(new PbfReader(bytes))
    const tile = [i * extent, j * extent, (i + 1) * extent, (j + 1) * extent]
    const box = tile.map((v, k) =>
      k < 2 ? Math.max(v, scene[k] - margin) : Math.min(v, scene[k] + margin),
    )
    const outer = box[0] >= box[2] || box[1] >= box[3]
    // Labels locate nearby buildings only. Vector tiles don't provide a
    // reliable one-to-one link between features and street addresses.
    if (!outer)
      for (const key of ['poi', 'transportation_name', 'housenumber']) {
        const layer = layers[key]
        if (!layer) continue
        for (let f = 0; f < layer.length && nearby.length < 2600; f++) {
          const feature = layer.feature(f),
            p = feature.properties
          const label = [
            ...new Set([p.name, p['name:en'], p.housenumber].filter(Boolean)),
          ].join(' · ')
          if (!label) continue
          const line = feature.loadGeometry()[0]
          if (!line?.length) continue
          const pt = line[Math.floor(line.length / 2)]
          const position = geo([
            tile[0] + (pt.x * extent) / feature.extent,
            tile[1] + (pt.y * extent) / feature.extent,
          ])
          if (
            position.lat >= s &&
            position.lat <= n &&
            position.lon >= w &&
            position.lon <= e
          )
            nearby.push([
              label.slice(0, 90),
              +position.lat.toFixed(6),
              +position.lon.toFixed(6),
            ])
        }
      }
    for (const key of ['building', 'water', 'landcover', 'transportation']) {
      const layer = layers[key]
      if (!layer) continue
      for (let f = 0; f < layer.length; f++) {
        const feature = layer.feature(f),
          props = feature.properties
        if (props.hide_3d || props.brunnel === 'tunnel' || props.indoor)
          continue
        const coord = ({ x, y }) => [
          tile[0] + Math.round((x * extent) / feature.extent),
          tile[1] + Math.round((y * extent) / feature.extent),
        ]
        if (key === 'transportation') {
          let highway = props.class
          if (highway === 'minor') highway = 'residential'
          if (highway === 'path' && props.subclass === 'pedestrian')
            highway = 'pedestrian'
          if (
            feature.type !== 2 ||
            ![
              'motorway',
              'trunk',
              'primary',
              'secondary',
              'tertiary',
              'residential',
              'service',
              'pedestrian',
            ].includes(highway)
          )
            continue
          for (const line of feature.loadGeometry()) {
            const path = line.map(coord)
            if (!['pedestrian', 'service'].includes(highway))
              landscape.road(
                path,
                props.brunnel === 'bridge',
                ['motorway', 'trunk', 'primary'].includes(highway),
              )
            if (outer) continue
            for (const p of lines(path, box)) {
              const close = p.some(
                ([u, v]) =>
                  Math.max(Math.abs(u - center[0]), Math.abs(v - center[1])) *
                    meters <
                  area.width * 0.6,
              )
              if (
                close ||
                !['pedestrian', 'service', 'residential'].includes(highway)
              )
                emit(p, { highway })
            }
          }
          continue
        }
        if (
          feature.type !== 3 ||
          (key === 'landcover' &&
            !['grass', 'wood', 'garden'].includes(props.class))
        )
          continue
        for (const rings of classifyRings(feature.loadGeometry())) {
          const poly = rings.map((r) => r.map(coord))
          if (!poly[0]?.length) continue
          landscape.surface(
            poly,
            key === 'building'
              ? land.roof
              : key === 'water'
                ? land.water
                : props.class === 'wood'
                  ? land.trees
                  : land.lawn,
          )
          if (outer && key !== 'building') continue
          if (key === 'building') {
            const [a, b, c, d] = limits(poly[0])
            if (c < scene[0] || d < scene[1] || a > scene[2] || b > scene[3]) {
              if (
                (a + c) / 2 >= tile[0] &&
                (a + c) / 2 < tile[2] &&
                (b + d) / 2 >= tile[1] &&
                (b + d) / 2 < tile[3]
              ) {
                const block = contextBlock(
                  poly[0],
                  +props.render_height || 6,
                  area,
                  center,
                  meters,
                )
                if (block) backdrop.push(block)
              }
              continue
            }

            const h = +props.render_height || 0,
              min = +props.render_min_height || 0
            if (a > tile[0] && b > tile[1] && c < tile[2] && d < tile[3])
              addBuilding(poly[0], h, min)
            else {
              const k = h + ':' + min
              if (!edges.has(k)) edges.set(k, { h, min, parts: [] })
              edges.get(k).parts.push(...pieces(poly, tile))
            }
          } else
            for (const shape of pieces(poly, box)) {
              if (key === 'water') water.push(shape)
              else if (
                shape[0].length < 400 &&
                shape[0].some(
                  ([u, v]) =>
                    Math.max(Math.abs(u - center[0]), Math.abs(v - center[1])) *
                      meters <
                    area.width * 0.59,
                )
              )
                emit(shape[0], { leisure: 'park' })
            }
        }
      }
    }
  }
  for (const { h, min, parts } of edges.values()) {
    if (parts.length)
      for (const shape of clipping.union(...parts))
        addBuilding(shape[0], h, min)
  }
  if (water.length)
    for (const [p, ...holes] of clipping.union(...water))
      emit(p, { natural: 'water' }, holes)
  const result = convert(ways, {
    ...area,
    id: 'custom',
    source: 'OpenFreeMap',
    name: '선택 영역',
  })
  result.map.nearby = nearby
  result.map.backdrop = skyline(backdrop)
  result.map.cover = pack(landscape.grid)
  // Tile features are generalized. Never report tile IDs or render heights as surveyed OSM ways.
  for (const [i, b] of result.map.b.entries()) {
    b[0] = 'tile-' + b[0]
    b[1] = '건물 ' + String(i + 1).padStart(3, '0')
  }
  return result
}

async function request(url, signal, options = {}) {
  const response = await fetch(url, { ...options, credentials: 'omit', signal })
  if (!response.ok) throw Error('Map request ' + response.status)
  return response
}
export async function fetchSceneTiles(
  area,
  signal,
  progress,
  backgroundMs = 2000,
) {
  // Auxiliary tiles are optional. Prioritize the study area and keep
  // the nine-tile background budget even at higher latitudes.
  const padded =
    [4100, 3600, 3000, 2250]
      .map((width) => coverage({ ...area, width }))
      .find((c) => c.length <= 9) || []
  const required = coverage(area)
  const extra =
    padded.length <= 9
      ? padded.filter(
          ([i, j]) => !required.some(([u, v]) => u === i && v === j),
        )
      : []
  const cells = [...required, ...extra]
  if (cells.length > 20) throw Error('Tile limit')
  const info = await (await request(tileHost + '/planet', signal)).json()
  const template = info.tiles[0]
  if (!template.startsWith(tileHost + '/planet/') || info.maxzoom < z)
    throw Error('Unsupported tiles')
  const data = []
  // Finish the requested area before spending time on the distant skyline.
  async function batch(queue, controller, optional) {
    let index = 0
    async function next() {
      while (index < queue.length && !controller.signal.aborted) {
        const [i, j] = queue[index++]
        const url = template
          .replace('{z}', z)
          .replace('{x}', i)
          .replace('{y}', j)
        try {
          const response = await request(url, controller.signal)
          const bytes = new Uint8Array(await response.arrayBuffer())
          controller.signal.throwIfAborted()
          if (!bytes.length || bytes.length > 12000000)
            throw Error('Invalid tile')
          data.push({ i, j, bytes })
          progress(
            '벡터 지도 불러오는 중 · ' + data.length + ' / ' + cells.length,
          )
        } catch (error) {
          if (!optional) throw error
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, next))
  }
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal.throwIfAborted()
  signal.addEventListener('abort', cancel, { once: true })
  let timer
  try {
    await batch(required, controller, false)
    signal.throwIfAborted()
    if (extra.length) {
      timer = setTimeout(cancel, backgroundMs)
      await batch(extra, controller, true)
    }
    signal.throwIfAborted()
    return data.sort((a, b) => a.i - b.i || a.j - b.j)
  } finally {
    clearTimeout(timer)
    cancel()
    signal.removeEventListener('abort', cancel)
  }
}
async function tileScene(area, signal, progress) {
  return decodeTiles(area, await fetchSceneTiles(area, signal, progress))
}
async function wayScene(area, signal) {
  const box = bounds(area)
    .map((n) => n.toFixed(6))
    .join(',')
  const q =
    '[out:json][timeout:15][bbox:' +
    box +
    '];(way["building"];way["building:part"];way["highway"];way["natural"="water"];way["leisure"="park"];);out geom;'
  const response = await request(
    'https://overpass-api.de/api/interpreter',
    signal,
    { method: 'POST', body: new URLSearchParams({ data: q }) },
  )
  const data = await response.json()
  if (data.remark || !Array.isArray(data.elements))
    throw Error('Incomplete response')
  return convert(data.elements, {
    ...area,
    id: 'custom',
    source: 'Overpass',
    name: '선택 영역',
  })
}
export async function loadArea(area, signal, progress) {
  let issue
  for (const [load, timeout, label] of [
    [tileScene, 15000, '벡터 지도 요청 중…'],
    [wayScene, 21000, '보조 지도에서 건물과 도로를 확인하는 중…'],
  ]) {
    signal.throwIfAborted()
    const job = new AbortController()
    const cancel = () => job.abort()
    const timer = setTimeout(cancel, timeout)
    signal.addEventListener('abort', cancel, { once: true })
    try {
      progress(label)
      return await load(area, job.signal, progress)
    } catch (e) {
      if (e.message.startsWith('형상이') || e.message.startsWith('건물 형상'))
        issue = e
    } finally {
      clearTimeout(timer)
      job.abort()
      signal.removeEventListener('abort', cancel)
    }
  }
  signal.throwIfAborted()
  throw (
    issue ||
    Error(
      '지도 서비스에 연결할 수 없습니다. 내장 도시 또는 로컬 .osm 파일을 사용하세요.',
    )
  )
}
