// Coordinates in a camera map are local metres, east and south from its WGS84 origin.
const rnd = n => Math.round(n * 1000) / 1000
const finite = Number.isFinite
export function localPoint({ lat, lon }, longitude, latitude) {
  if (![lat, lon, latitude, longitude].every(finite)) throw new Error('Invalid coordinate')
  return [rnd(111320 * Math.cos(lat * Math.PI / 180) * (longitude - lon)), rnd(111320 * (lat - latitude))]
}
function pairs(values) {
  if (!Array.isArray(values) || values.length % 2 !== 0 || !values.every(finite)) return []
  const out = []
  for (let j = 0; j < values.length; j += 2) {
    const x = rnd(values[j]), z = rnd(values[j+1]), last = out[out.length - 1]
    if (!last || last[0] !== x || last[1] !== z) out.push([x,z])
  }
  return out
}
function overlaps(p, minX, minZ, maxX, maxZ) {
  return p.some(v => v[0] >= minX) && p.some(v => v[0] <= maxX) &&
    p.some(v => v[1] >= minZ) && p.some(v => v[1] <= maxZ)
}
function trim([x,z],[u,v],[l,t,r,b]) {
  const dx = u-x, dz = v-z
  let near = 0, far = 1
  for (const [m,n] of [[-dx,x-l],[dx,r-x],[-dz,z-t],[dz,b-z]]) {
    if (!m && n < 0) return null
    if (m < 0) near = Math.max(near,n/m)
    else if (m > 0) far = Math.min(far,n/m)
    if (near >= far) return null
  }
  return [[rnd(x+dx*near),rnd(z+dz*near)], [rnd(x+dx*far),rnd(z+dz*far)]]
}
export function cameraMap(region, { center = [0,0], width = 210 } = {}) {
  const {lat, lon, map} = region
  const [x,z] = center.map(rnd), side = Math.min(region.width, width)
  if (![x,z,lat,lon,side].every(finite) || side < 20 || side > 800) throw new Error('Invalid map extent')
  const r = side/2, bounds = [x-r,z-r,x+r,z+r].map(rnd)
  const buildings = [], roads = []
  for (const row of map.b) {
    const top = row[4], base = row[5] ?? 0, p = pairs(row[7])
    if (p.length < 3 || !overlaps(p,...bounds) || !finite(top) || !finite(base) || top <= base) continue
    if (p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop()
    if (p.length >= 3) buildings.push([rnd(top), p, 'building', rnd(base)])
  }
  for (const [w,line] of map.t || []) {
    if (!finite(w) || w <= 0) continue
    const p = pairs(line)
    for (let i=1; i<p.length; i++) {
      const segment = trim(p[i-1],p[i],bounds)
      if (segment) roads.push([rnd(w),segment])
    }
  }
  // Keep the format geometric. It contains no photo, address or camera identifier.
  return {
    schema:'open-city.sight/1', origin:[lon,lat], axes:'east,south,up', unit:'m',
    bounds, buildings, roads,
    source: region.source === 'MEVA' ? 'MEVA · MUTC' : region.source === 'OpenFreeMap' ? 'OpenFreeMap · OpenMapTiles' :
      region.source === 'CityJSON' ? 'CityJSON' : 'OpenStreetMap',
    attribution: region.source === 'MEVA' ? 'Kitware, Inc. & IARPA · MEVA · CC BY 4.0 · https://mevadata.org/' : region.source === 'CityJSON' ? 'Source model terms apply' :
      '© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',
    note:'Flat terrain. Generalized footprints and roof heights. Local simulation only.'
  }
}
export function saveCameraMap(region, center) {
  const json = JSON.stringify(cameraMap(region,{ center }))
  const a = document.createElement('a')
  a.download = 'open-city.sight.json'
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
