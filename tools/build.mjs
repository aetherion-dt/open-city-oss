import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { build } from 'esbuild'
const web = process.argv.includes('--web-hq')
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
          const jpeg = fs.readFileSync(path)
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
          const contents = Buffer.concat(chunks)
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
fs.writeFileSync(
  web ? webDir + '/index.html' : 'index.html',
  read('src/shell.html')
    .replace(
      '<head>',
      process.argv.includes('--noindex')
        ? '<head><meta name="robots" content="noindex">'
        : '<head>',
    )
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
        '</style>',
    )
    .replace(
      '<!--js-->',
      () =>
        '<script>/* ' +
        read('node_modules/three/LICENSE') +
        read('node_modules/leaflet/LICENSE') +
        'Mediabunny 1.66.8 · MPL-2.0 · Source https://www.npmjs.com/package/mediabunny/v/1.66.8\n' +
        notices.replaceAll('*/', '* /') +
        ' */\n' +
        outputFiles[0].text.replaceAll('</script', '<\\/script') +
        '</script>',
    ),
)
