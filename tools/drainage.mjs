import { readTerrain } from '../src/terrain.js'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const signal = AbortSignal.timeout(60000)
const result = {}
for (const id of ['sel', 'tyo', 'nyc', 'sin']) {
  const scene = JSON.parse(fs.readFileSync('data/' + id + '.json'))
  // Water polygons are masked separately in the runoff model.
  const grid = await readTerrain(
    { ...scene, map: { w: [] } },
    signal,
    async (response) =>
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

  console.log(id, grid.reason, grid.range, grid.sources)
  if (!grid.samples) throw Error(id)
  result[id] = grid
}
fs.writeFileSync('data/drainage.json', JSON.stringify(result) + '\n')
