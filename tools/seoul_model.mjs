// Build a portable LoD1 subset from the bundled OSM extract with tagged heights.
import { readFileSync, writeFileSync } from 'node:fs'
const { lat, lon, map } = JSON.parse(readFileSync('data/sel.json'))
const vertices = [],
  CityObjects = {}
for (const [id, name, x, z, height, base, quality, p, part] of map.b) {
  if (quality !== 0 || base || part || Math.hypot(x, z) > 830) continue
  const bottom = [],
    top = []
  for (let i = 0; i < p.length; i += 2) {
    const xy = [
      Math.round((p[i] * 1e7) / (111320 * Math.cos((lat * Math.PI) / 180))),
      Math.round((-p[i + 1] * 1e7) / 111320),
    ]
    bottom.push(vertices.push([...xy, 0]) - 1)
    top.push(vertices.push([...xy, Math.round(height * 10)]) - 1)
  }
  const area = bottom.reduce((sum, k, i) => {
    const [x, y] = vertices[k],
      [a, b] = vertices[bottom[(i + 1) % bottom.length]]
    return sum + x * b - y * a
  }, 0)
  if (area < 0) {
    bottom.reverse()
    top.reverse()
  }
  const walls = bottom.map((k, i) => {
    const j = (i + 1) % bottom.length
    return [[k, bottom[j], top[j], top[i]]]
  })
  CityObjects['way-' + id] = {
    type: 'Building',
    attributes: { name: name || 'OSM ' + id },
    geometry: [
      {
        type: 'Solid',
        lod: '1',
        boundaries: [[[bottom.slice().reverse()], [top], ...walls]],
      },
    ],
  }
}
const model = {
  type: 'CityJSON',
  version: '2.0',
  metadata: {
    referenceSystem: 'https://www.opengis.net/def/crs/OGC/0/CRS84h',
    title:
      'Jamsil · © OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',
  },
  transform: { scale: [1e-7, 1e-7, 0.1], translate: [lon, lat, 0] },
  vertices,
  CityObjects,
}
console.log(Object.keys(CityObjects).length)
writeFileSync('data/jamsil.city.json', JSON.stringify(model) + '\n')
