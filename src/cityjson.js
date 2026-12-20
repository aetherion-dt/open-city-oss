import { convert } from './convert.js'

// Small geographic extracts. Never guess the axes of a projected dataset.
export function readCityJSON(text, offset) {
  const invalid = () => {
    throw Error('지원되는 건물 데이터가 없습니다.')
  }
  let doc
  try {
    doc = JSON.parse(text)
  } catch {
    invalid()
  }
  if (
    doc?.type !== 'CityJSON' ||
    !/(?:^|\/)CRS84h?$/i.test(doc.metadata?.referenceSystem) ||
    !Array.isArray(doc.vertices) ||
    doc.vertices.length > 240000 ||
    !doc.CityObjects
  )
    invalid()
  const { scale = [1, 1, 1], translate = [0, 0, 0] } = doc.transform || {}
  if (
    ![scale, translate].every(
      (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite),
    ) ||
    scale.some((k) => k <= 0)
  )
    invalid()
  const objects = Object.entries(doc.CityObjects),
    ways = [],
    keys = []
  let south = 90,
    north = -90,
    west = 180,
    east = -180,
    datum = Infinity,
    budget = 500000
  for (const [key, obj] of objects) {
    if (!['Building', 'BuildingPart'].includes(obj?.type)) continue
    const geo = obj.geometry?.find((g) =>
      ['Solid', 'MultiSurface', 'CompositeSurface'].includes(g.type),
    )
    if (!geo) continue
    const faces = geo.type === 'Solid' ? geo.boundaries[0] : geo.boundaries
    let lo = Infinity,
      hi = -Infinity,
      base,
      lowest = Infinity
    for (const rings of faces) {
      if (
        !Array.isArray(rings) ||
        !Array.isArray(rings[0]) ||
        rings.length !== 1
      )
        invalid()
      const poly = rings[0].map((index) => {
        if (--budget < 0 || !Number.isInteger(index)) invalid()
        const point = doc.vertices[index]
        if (
          !Array.isArray(point) ||
          point.length !== 3 ||
          !point.every(Number.isFinite)
        )
          invalid()
        const [lon, lat, z] = point.map((x, i) => x * scale[i] + translate[i])
        if (
          !(Math.abs(lat) <= 80 && Math.abs(lon) <= 180 && Math.abs(z) < 10000)
        )
          invalid()
        south = Math.min(south, lat)
        north = Math.max(north, lat)
        west = Math.min(west, lon)
        east = Math.max(east, lon)
        lo = Math.min(lo, z)
        hi = Math.max(hi, z)
        return { lon, lat, z }
      })
      if (poly.length < 3 || poly.length > 999) invalid()
      const max = Math.max(...poly.map((v) => v.z))
      if (max < lowest) {
        lowest = max
        base = poly
      }
    }
    if (!base || lowest > lo + 0.5 || hi - lo < 1 || hi - lo > 1000) continue
    datum = Math.min(datum, lo)
    keys.push(key.slice(0, 120))
    ways.push({
      id: keys.length,
      tags: {
        building: 'yes',
        name: String(obj.attributes?.name || key),
        height: hi,
        min_height: lo,
      },
      geometry: [...base, base[0]],
    })
  }
  const lat = (north + south) / 2,
    lon = (west + east) / 2,
    width = Math.ceil(
      111320 *
        Math.max(
          north - south,
          (east - west) * Math.cos((lat * Math.PI) / 180),
        ),
    )
  if (!ways.length || ways.length > 5000 || width > 2400) invalid()
  for (const { tags } of ways) {
    tags.height -= datum
    tags.min_height -= datum
  }
  const scene = convert(ways, {
    id: 'custom',
    name: 'CityJSON',
    source: 'CityJSON',
    lat,
    lon,
    width: Math.max(width, 400),
    offset,
  })
  for (const b of scene.map.b) b[0] = 'cj-' + b[0]
  scene.objectIds = keys
  return scene
}
