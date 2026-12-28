import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { build } from 'esbuild'
const compact = process.argv.includes('--compact-ground')
const web = process.argv.includes('--web-hq')
if (web && compact)
  throw Error('The high-quality build requires original textures.')
const webDir = 'output/V161-HQ/web'
if (web) fs.mkdirSync(webDir + '/assets', { recursive: true })
const read = (p) => fs.readFileSync(p, 'utf8')
const notices = [
  '@mapbox/vector-tile/LICENSE.txt',
  '@mapbox/point-geometry/LICENSE',
  'pbf/LICENSE',
  'exifr/LICENSE',
  'mediabunny/LICENSE',
  'polygon-clipping/LICENSE.md',
  'robust-predicates/LICENSE',
  'tz-lookup/LICENSE',
  '@fontsource/bodoni-moda/LICENSE',
]
  .map((p) => read('node_modules/' + p))
  .concat(
    read('node_modules/splaytree/Readme.md')
      .split('The MIT License (MIT)')
      .at(-1),
  )
  .join('\n')
async function interfaceScript(entry, globalName) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    globalName,
    write: false,
    minify: true,
    format: 'iife',
  })
  return result.outputFiles[0].text.replaceAll('</script', '<\/script')
}
// Drop camera and editor metadata without re-encoding the picture.
function strip(jpeg) {
  const chunks = [jpeg.subarray(0, 2)]
  let offset = 2
  while (jpeg[offset] === 255 && jpeg[offset + 1] !== 218) {
    const marker = jpeg[offset + 1],
      end = offset + 2 + jpeg.readUInt16BE(offset + 2)
    if (![225, 237, 254].includes(marker))
      chunks.push(jpeg.subarray(offset, end))
    offset = end
  }
  chunks.push(jpeg.subarray(offset))
  return Buffer.concat(chunks)
}
const poster = (name) =>
  'data:image/jpeg;base64,' +
  strip(fs.readFileSync(`data/tour-${name}.jpg`)).toString('base64')
const posters = Object.fromEntries(
  ['heat', 'flood', 'bus', 'crowd'].map((topic) => [
    topic,
    [poster(topic + '-before'), poster(topic)],
  ]),
)
const still =
  'data:image/webp;base64,' +
  fs.readFileSync('data/home-still.webp').toString('base64')
// The first screen is readable while the 3D bundle is still arriving.
const firstScript = await interfaceScript('src/home.js', 'First')
const campusScript = await interfaceScript('src/campus.js', 'Campus')
const guestScript = await interfaceScript('src/visit.js', 'Visit')
// The web build links the icon files; a single offline file carries its own.
const icons = web
  ? '<link rel="icon" href="./favicon.ico" sizes="32x32"><link rel="icon" href="./favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="./apple-touch-icon.png">'
  : `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${fs.readFileSync('brand/favicon.svg').toString('base64')}">`
if (web)
  for (const file of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'])
    fs.copyFileSync('brand/' + file, webDir + '/' + file)
// Local exports remain self-contained and do not load visit measurement.
const visits = web ? '<script>' + read('tools/visits.js') + '</script>' : ''
if (web) fs.copyFileSync('llms.txt', webDir + '/llms.txt')
const guestPage =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">' +
  icons +
  visits +
  '<title>방문 안내</title><style>' +
  read('src/campus.css') +
  '</style></head><body class="campus"><main class="cpRoot"></main><script>' +
  guestScript +
  ';Visit.startGuest(document.querySelector("main"))</script></body></html>'
if (!compact)
  fs.writeFileSync(web ? webDir + '/visit.html' : 'visit.html', guestPage)
const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
  loader: { '.jpg': 'dataurl' },
  plugins: [
    {
      name: 'strip-jpeg-metadata',
      setup(build) {
        build.onLoad({ filter: /\.jpg$/ }, ({ path }) => {
          if (compact && path.endsWith('/data/ground.jpg')) {
            const webp = execFileSync(
              'cwebp',
              [
                '-quiet',
                '-metadata',
                'none',
                '-resize',
                '2048',
                '2048',
                '-q',
                '86',
                path,
                '-o',
                '-',
              ],
              { maxBuffer: 8 * 1024 * 1024 },
            )
            return {
              contents: 'data:image/webp;base64,' + webp.toString('base64'),
              loader: 'text',
            }
          }
          const contents = strip(fs.readFileSync(path))
          // Use the exact same JPEG stream as the offline build, including
          // its metadata policy. Keep small navigation posters embedded.
          if (web && contents.length > 256 * 1024) {
            const digest = createHash('sha256')
              .update(contents)
              .digest('hex')
              .slice(0, 16)
            const file =
              'assets/' + basename(path, '.jpg') + '-' + digest + '.jpg'
            fs.writeFileSync(webDir + '/' + file, contents)
            return { contents: './' + file, loader: 'text' }
          }
          return { contents, loader: 'dataurl' }
        })
      },
    },
  ],
})
const cityScript =
  '/* ' +
  read('node_modules/three/LICENSE') +
  read('node_modules/leaflet/LICENSE') +
  'Mediabunny 1.66.8 · MPL-2.0 · Source https://www.npmjs.com/package/mediabunny/v/1.66.8\n' +
  notices.replaceAll('*/', '* /') +
  ' */\n' +
  campusScript +
  ';if(!Campus.start()){' +
  outputFiles[0].text.replaceAll('</script', '<\\/script') +
  '}'
if (compact) fs.mkdirSync('output', { recursive: true })
fs.writeFileSync(
  web
    ? webDir + '/index.html'
    : compact
      ? 'output/Open-City-compact.html'
      : 'index.html',
  read('src/shell.html')
    .replace(
      '<head>',
      process.argv.includes('--noindex')
        ? '<head><meta name="robots" content="noindex">'
        : '<head>',
    )
    .replace('<!--icons-->', () => icons + visits)
    .replace(
      '<!--css-->',
      () =>
        '<style>' +
        ['normal', 'italic']
          .map((style) => {
            const font = fs.readFileSync(
              'node_modules/@fontsource/bodoni-moda/files/bodoni-moda-latin-500-' +
                style +
                '.woff2',
            )
            return `@font-face{font-family:'OC Bodoni';font-weight:500;font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`
          })
          .join('') +
        read('src/styles.css') +
        read('src/lab.css') +
        read('src/theme.css') +
        read('node_modules/leaflet/dist/leaflet.css').replaceAll(
          /url\(images\/[^)]*\)/g,
          'none',
        ) +
        read('src/atlas.css') +
        read('src/photo.css') +
        read('src/compare.css') +
        read('src/home.css') +
        read('src/library.css') +
        read('src/report.css') +
        read('src/alignment.css') +
        read('src/multiview.css') +
        read('src/civic.css') +
        read('src/guide.css') +
        read('src/campus.css') +
        '</style>',
    )
    .replace(
      '<!--first-->',
      () =>
        '<script>' +
        firstScript +
        '</script><script>First.posters(' +
        JSON.stringify(posters) +
        ',' +
        JSON.stringify(still) +
        ')</script>',
    )
    // The loading screen compares the received text with this length.
    .replace(
      '<!--js-->',
      () =>
        `<script id="cityScript" data-length="${cityScript.length}">${cityScript}</script>`,
    ),
)
