// Local tangent plane, metres east and south. Closed OSM ways only for surfaces.
const scale = 111320
const round = (x) => Math.round(x * 10) / 10
const east = (lat) => scale * Math.cos((lat * Math.PI) / 180)
export function bounds({ lat, lon, width }) {
  const dy = width / 2 / scale,
    dx = width / 2 / east(lat)
  return [lat - dy, lon - dx, lat + dy, lon + dx]
}
function metres(s) {
  const m = String(s).match(/^([0-9]+(?:\.\d+)?)\s*(m|ft|')?$/i)
  return m
    ? round(+m[1] * (m[2] && m[2].toLowerCase() !== 'm' ? 0.3048 : 1))
    : 0
}
export function convert(ways, region) {
  const { lat, lon, width } = region
  const map = { b: [], j: [], s: [], t: [], w: [], holes: [], parks: [] }
  const roads = {
    motorway: 15,
    trunk: 14,
    primary: 12,
    secondary: 10,
    tertiary: 9,
    residential: 7,
    unclassified: 6,
    service: 4,
    living_street: 5,
    pedestrian: 4,
  }
  let points = 0
  for (const { id, tags: t, geometry: g, holes = [] } of ways) {
    if (
      !Number.isSafeInteger(id) ||
      !t ||
      !g ||
      g.length < 2 ||
      g.length > 1000
    )
      continue
    const p = []
    for (const n of g) {
      if (!n) break
      const x = round((n.lon - lon) * east(lat)),
        z = round((lat - n.lat) * scale)
      if (
        !Number.isFinite(x + z) ||
        Math.max(Math.abs(x), Math.abs(z)) > 1340
      ) {
        p.length = 0
        break
      }
      if (p.at(-2) !== x || p.at(-1) !== z) p.push(x, z)
    }
    if (p.length < 4) continue
    points += p.length / 2
    if (points > 120000 || map.b.length >= 3200)
      throw Error('형상이 너무 많습니다. 더 작은 범위를 선택하세요.')
    if (Object.hasOwn(roads, t.highway) && !t.tunnel && !t.indoor)
      map.t.push([roads[t.highway], p.slice()])
    if (p.length < 8 || p[0] !== p.at(-2) || p[1] !== p.at(-1)) continue
    p.splice(-2)
    if (t.natural === 'water') {
      map.w.push(p)
      map.holes.push(
        holes.map((ring) =>
          ring
            .slice(0, -1)
            .flatMap((n) => [
              round((n.lon - lon) * east(lat)),
              round((lat - n.lat) * scale),
            ]),
        ),
      )
      map.s.push([...p, ...p.slice(0, 2)])
      continue
    }
    if (t.leisure === 'park' || t.natural === 'wood') map.parks.push(p)
    const type = t['building:part'] || t.building
    if (!type || type === 'no' || type === 'roof') continue
    let a = 0,
      cx = 0,
      cz = 0
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const k = p[j] * p[i + 1] - p[i] * p[j + 1]
      a += k
      cx += (p[j] + p[i]) * k
      cz += (p[j + 1] + p[i + 1]) * k
    }
    const x = round(cx / (3 * a)),
      z = round(cz / (3 * a)),
      area = Math.round(Math.abs(a) / 2)
    if (area < 12 || Math.max(Math.abs(x), Math.abs(z)) > width / 2) continue
    const levels = Math.min(220, Math.floor(metres(t['building:levels'])))
    const base =
      metres(t.min_height) || round(metres(t['building:min_level']) * 3.4)
    const tagged = metres(t.height)
    const guess = /house|garage|shed/.test(type)
      ? 6.8
      : area > 600
        ? 20.4
        : 10.2
    const h = round(tagged || levels * 3.4 || guess)
    if (h <= base || h > 1000) continue
    const building = [
      String(id),
      String(t['name:ko'] || t.name || t['name:en'] || '').slice(0, 100),
      x,
      z,
      h,
      base,
      tagged ? 0 : levels ? 1 : 2,
      p,
      +!!t['building:part'],
      levels,
      String(type).slice(0, 40),
      area,
    ]
    const street = t['addr:street'] || t['addr:place']
    if (street || t['name:en'] || t['alt_name']) {
      const pair = [t['addr:housenumber'], street]
      if (/[가-힣]/.test(street)) pair.reverse()
      building.push([
        street ? pair.filter(Boolean).join(' ').slice(0, 140) : '',
        ...[t.name, t['name:en'], t['alt_name']]
          .filter(Boolean)
          .map((n) => String(n).slice(0, 100)),
      ])
    }
    map.b.push(building)
  }
  if (map.b.length < 2)
    throw Error('건물 형상이 부족합니다. 중심이나 범위를 바꿔 주세요.')
  map.b.sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]))
  return { ...region, map }
}

// Browser-only import for small OSM XML extracts with explicit bounds.
export function readExtract(xml, offset) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error('DTD가 포함된 파일은 지원하지 않습니다.')
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const bbox = doc.querySelector('osm > bounds')
  if (!bbox || doc.querySelector('parsererror'))
    throw Error('영역 정보가 있는 OSM XML 파일을 선택하세요.')
  const [s, w, n, e] = ['minlat', 'minlon', 'maxlat', 'maxlon'].map((k) =>
    Number(bbox.getAttribute(k)),
  )
  const lat = (n + s) / 2,
    lon = (w + e) / 2,
    width = Math.max((n - s) * scale, (e - w) * east(lat))
  if (
    !(
      n > s &&
      e > w &&
      width <= 2400 &&
      Math.abs(lat) <= 80 &&
      Math.abs(lon) <= 180
    )
  )
    throw Error('최대 2.4 km 이내의 추출본을 사용하세요.')
  const points = new Map()
  for (const node of doc.querySelectorAll('osm > node'))
    points.set(node.getAttribute('id'), {
      lat: +node.getAttribute('lat'),
      lon: +node.getAttribute('lon'),
    })
  const ways = []
  for (const way of doc.querySelectorAll('osm > way')) {
    const tags = Object.fromEntries(
      [...way.querySelectorAll('tag')].map((tag) => [
        tag.getAttribute('k'),
        tag.getAttribute('v'),
      ]),
    )
    const geometry = [...way.querySelectorAll('nd')].map((n) =>
      points.get(n.getAttribute('ref')),
    )
    if (geometry.every(Boolean))
      ways.push({ id: +way.getAttribute('id'), geometry, tags })
  }
  return convert(ways, {
    id: 'custom',
    lat,
    lon,
    width: Math.round(width),
    sourceBounds: [w, s, e, n],
    offset,
    name: 'OSM 파일',
  })
}
