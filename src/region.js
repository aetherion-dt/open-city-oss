import { observationRegions } from './sight-sites.js'
import sf from '../data/sf.json'
import { groundAt } from './terrain.js'
import surroundings from '../data/backdrop.json'
import dubai from '../data/map.json'
import original from '../data/landscape.json'
import sel from '../data/sel.json'
import nyc from '../data/nyc.json'
import tyo from '../data/tyo.json'
import sin from '../data/sin.json'

export const cities = [
  {
    id: 'dxb',
    name: '두바이 · 다운타운',
    lat: 25.1972,
    lon: 55.2744,
    width: 2650,
    zone: 'Asia/Dubai',
    map: dubai,
  },
  sel,
  nyc,
  tyo,
  sin,
  sf,
]
const route = typeof location === 'undefined' ? [] : location.hash.split('/')
const key = route[0] === '#lab' ? route[3] : 'dxb'
let custom
if (key === 'custom') {
  try {
    custom = JSON.parse(sessionStorage.getItem('open-city.area'))
  } catch {}
  if (!custom?.map?.b?.length) location.replace('#atlas')
}
export const region = custom || observationRegions[key]?.area || cities.find((c) => c.id === key) || cities[0]
// Only the dedicated take uses terrain. Analytical views and photo calibration
// use the original common datum and unmodified OSM heights.
export const relief =
  route[1] === '7' && route[4] === 'relief' && region.terrain?.samples
    ? region.terrain
    : null
export const grade = (x, z) => groundAt(relief, x, z)
export const map = region.map
if (relief) {
  region.grade = grade
  for (const b of map.b) b.ground = grade(b[2], b[3])
  // Small pools do not have reliable water levels in the elevation raster.
  map.w = []
  map.s = []
}
export const regional = region.id !== 'dxb'
const context = map.backdrop ? map : surroundings[region.id]
export const blocks = context?.backdrop || []
export const cover = context?.cover
export const landscape = regional ? { trees: [], paths: [] } : original
const zones = new Map()
export function utcHours(timeZone, date) {
  const key = timeZone + date
  if (!zones.has(key)) {
    const name = new Intl.DateTimeFormat('en', {
      timeZone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(new Date(date + 'T12:00:00Z'))
      .find((p) => p.type === 'timeZoneName').value
    const match = name.match(/GMT([+-])(\d+):(\d+)/)
    zones.set(
      key,
      match ? (+match[2] + match[3] / 60) * (match[1] === '-' ? -1 : 1) : 0,
    )
  }
  return zones.get(key)
}
export function offset(date) {
  return region.zone ? utcHours(region.zone, date) : region.offset
}

export function ground() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const g = canvas.getContext('2d')
  g.fillStyle = '#4c5e68'
  g.fillRect(0, 0, 2048, 2048)
  g.translate(1024, 1024)
  g.scale(2048 / 2688, 2048 / 2688)
  g.lineCap = g.lineJoin = 'round'
  const path = (p) => {
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
  }
  let seed = 2141
  const rng = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const [x, z, w, d, , angle] of blocks) {
    if (Math.max(Math.abs(x), Math.abs(z)) > 1450) continue
    g.save()
    g.translate(x, z)
    g.rotate(-angle / 100)
    g.fillStyle = '#25384b'
    g.shadowColor = '#162b3f'
    g.shadowBlur = 8
    g.fillRect(-w / 2, -d / 2, w, d)
    g.restore()
  }
  for (const p of map.parks) {
    path(p)
    g.fillStyle = '#335844'
    g.fill()
    const xs = p.filter((_, i) => i % 2 === 0),
      zs = p.filter((_, i) => i % 2 === 1)
    const a = Math.min(...xs),
      b = Math.max(...xs),
      c = Math.min(...zs),
      d = Math.max(...zs)
    for (
      let i = 0;
      i < Math.min(360, ((b - a) * (d - c)) / 39) &&
      landscape.trees.length < 6000;
      i++
    ) {
      const x = a + rng() * (b - a),
        z = c + rng() * (d - c)
      if (
        g.isPointInPath(((x + 1344) * 2048) / 2688, ((z + 1344) * 2048) / 2688)
      )
        landscape.trees.push(x, z)
    }
  }
  for (const [w, p] of map.t) {
    path(p)
    g.lineWidth = w + 3
    g.strokeStyle = '#858780'
    g.stroke()
    g.lineWidth = w
    g.strokeStyle = '#273648'
    g.stroke()
  }
  for (const b of map.b) {
    path(b[7])
    g.closePath()
    g.fillStyle = '#344453'
    g.fill()
    g.lineWidth = 3
    g.strokeStyle = '#596265'
    g.stroke()
  }
  return canvas.toDataURL()
}
