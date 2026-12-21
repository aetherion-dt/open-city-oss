import fs from 'node:fs'
const read = (p) => fs.readFileSync(p, 'utf8')
const { lat, lon, width, map } = JSON.parse(read('data/sin.json'))
const footprints = map.b.map((b) => b[7])
fs.mkdirSync('output/Rain', { recursive: true })
fs.writeFileSync(
  'output/Rain/index.html',
  read('experiments/rain/rain.html').replace(
    '/*DATA*/',
    () =>
      'const archive=' +
      read('experiments/rain/nea-rain.json').replaceAll('<', '\\u003c') +
      ';const bay=' +
      JSON.stringify({ lat, lon, width, footprints }) +
      ';',
  ),
)
