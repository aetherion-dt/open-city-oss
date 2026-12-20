import { loadArea } from '../src/tiles.js'
import { readTerrain } from '../src/terrain.js'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const signal = AbortSignal.timeout(60000)
const scene = await loadArea(
  {
    lat: 37.7928,
    lon: -122.413,
    width: 1200,
    zone: 'America/Los_Angeles',
    offset: -7,
  },
  signal,
  console.log,
)
scene.id = 'sf'
scene.name = '샌프란시스코 · 노브힐'
scene.terrain = await readTerrain(scene, signal, async (response) =>
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-i',
      'pipe:0',
      '-pix_fmt',
      'rgba',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { input: Buffer.from(await response.arrayBuffer()) },
  ),
)
if (!scene.terrain.samples || scene.source !== 'OpenFreeMap')
  throw Error(scene.terrain.reason || 'Missing tiles')
console.log(scene.map.b.length, scene.terrain.range, scene.terrain.sources)
fs.writeFileSync('data/sf.json', JSON.stringify(scene))
