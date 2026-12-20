import { loadArea } from '../src/tiles.js'
import fs from 'node:fs'
const blocks = {}
for (const id of ['sel', 'nyc', 'tyo', 'sin', 'sf']) {
  const { lat, lon, width } = JSON.parse(
    fs.readFileSync('data/' + id + '.json'),
  )
  const scene = await loadArea(
    { lat, lon, width },
    new AbortController().signal,
    () => {},
  )
  if (!scene.map.backdrop?.length) throw Error('No regional context for ' + id)
  const { backdrop, cover } = scene.map
  if (id === 'sf') {
    const original = JSON.parse(fs.readFileSync('data/sf.json'))
    Object.assign(original.map, { backdrop, cover })
    fs.writeFileSync('data/sf.json', JSON.stringify(original))
  } else blocks[id] = { backdrop, cover }
  console.log(id, backdrop.length, cover.length)
}
fs.writeFileSync('data/backdrop.json', JSON.stringify(blocks))
