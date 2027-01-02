import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { basename, resolve } from 'node:path'
import { build } from 'esbuild'
const visionDir = process.argv.find(s=>s.startsWith('--camera-engine='))?.slice('--camera-engine='.length)
const compact = process.argv.includes('--compact-ground')
const web = process.argv.includes('--web-hq')
if (web && compact)
  throw Error('The high-quality build requires original textures.')
const pair = process.argv.includes('--camera-pair')
const pairDir = 'output/camera-study'
if (pair) {
  if (!visionDir || compact || web) throw Error('Use --camera-pair with --camera-engine=PATH and the standard assets.')
  fs.mkdirSync(pairDir, { recursive: true })
  execFileSync('python3', [
    resolve(visionDir, 'field-view/tools/standalone.py'),
    resolve(pairDir, 'index.html'),
    '--open-city',
    '--esbuild', resolve('node_modules/.bin/esbuild'),
  ], { stdio: 'inherit' })
}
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
  fs.writeFileSync(pair ? pairDir + '/visit.html' : web ? webDir + '/visit.html' : 'visit.html', guestPage)
// Paired builds link the local sight model. The ordinary distribution has
// no other source dependency and supports imported coverage frames.
const cameraBlocks=[]
let cameraText=0
const engine = visionDir ? resolve(visionDir,'field-view','city-bridge.mjs') : null
const regionFiles = {}
const visionLicense = visionDir ? [
  read(resolve(visionDir,'LICENSE')),
  read(resolve(visionDir,'motion-stage/assets/vendor/three-license.txt')),
  read('docs/camera-study.md'),
  read(resolve(visionDir,'field-view','SOURCES.md'))
].join('\n') : ''
const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
  loader: { '.jpg': 'dataurl' },
  plugins: [
    ...(engine ? [{
      name:'camera-study',
      setup(build) {
        build.onLoad({filter:/sight-sites\.js$/},()=>{
          // Preserve the original JSON escaping of embedded binary payloads
          // when a recording moves between the standalone and paired views.
          const literals=new Map()
          function readRecord(path){
            const raw=read(path)
            for(const token of raw.split('"')){
              if(token.length>128 && token.includes('\\u00') && /^[\w+\\/=:;,.-]+$/.test(token)){
                literals.set(JSON.parse('"'+token+'"'),token)
              }
            }
            return JSON.parse(raw)
          }
          const archive={}
          for(const [site,study] of [['frick','frick'],['shibuya','tokyo'],['chicago','chicago'],['songdo','songdo'],['depot','depot'],['tallinn','tallinn']]){
            const area=JSON.parse(read('data/sight/'+site+'.json'))
            const trace=readRecord(resolve(visionDir,'field-view','data',study+'.json'))
            if(trace.origin[0]!==area.lon||trace.origin[1]!==area.lat)throw Error('Unexpected origin for '+site)
            archive[site]={area,trace}
            if(trace.video){
              archive[site].clip=trace.video
              delete trace.video
            }
          }
          archive.shibuya.clip=fs.readFileSync(resolve(visionDir,'media','crowd.mp4')).toString('base64')
          const plans={}
          for(const key of ['campus','floors']){
            plans[key]=readRecord(resolve(visionDir,'field-view','data',key+'.json'))
          }
          // Keep recordings out of the JavaScript parser. Only the first
          // request for a particular study materialises its JSON objects.
          const entries={buildingPlans:plans}
          const panels={
            roadTiles:'drift',driveRun:'aura',driveFlow:'aura-flow',
            driveVision:'aura-vision',storageRun:'warehouse',
            lensSamples:'lenses',plazaSurvey:'plaza'
          }
          for(const [key,id] of Object.entries(panels)){
            entries[key]=readRecord(resolve(visionDir,id.startsWith('aura')?'street':'field-view','data',id+'.json'))
          }
          const sites=Object.keys(archive)
          for(const site of sites)entries[site]=archive[site]
          const files={}
          for(const [key,record] of Object.entries(entries)){
            const json=JSON.stringify(record).split('"').map(t=>literals.get(t)??t).join('"').replaceAll('<','\\u003c')
            if(web){
              const hash=createHash('sha256').update(json).digest('hex').slice(0,12)
              const path='assets/sight-'+key+'-'+hash+'.json'
              fs.writeFileSync(webDir+'/'+path,json)
              if(sites.includes(key))regionFiles[key]=path
              else files[key]=path
              continue
            }
            cameraText+=json.length
            cameraBlocks.push(`<script type="application/json" id="study-${key}" data-record>${json}</script>`)
          }
          const source=`
            const files=${JSON.stringify(files)}
            function load(key){
              let value
              return ()=>{
                if(files[key]){
                  return value??=fetch(files[key]).then(r=>{
                    if(!r.ok)throw Error(r.status)
                    return r.json()
                  }).catch(error=>{value=undefined;throw error})
                }
                if(value===undefined){
                  const node=document.getElementById('study-'+key)
                  value=JSON.parse(node.textContent)
                  node.textContent=''
                }
                return value
              }
            }
            function region(key){
              const read=load(key)
              return {
                get area(){return read().area},
                get trace(){return read().trace},
                get clip(){return read().clip}
              }
            }
            export const observationRegions=Object.fromEntries(${JSON.stringify(sites)}.map(k=>[k,region(k)]))
          `
          const access=['buildingPlans',...Object.keys(panels)].map(k=>`export const ${k}=load('${k}')`)
          return {contents:source+access.join(';'),loader:'js'}
        })
        build.onResolve({filter:/^three$/},()=>({path:resolve('node_modules/three/build/three.module.js')}))
        build.onResolve({filter:/^\.\/sight-engine\.js$/},()=>({path:engine}))
      }
    }] : []),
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
// Region selection is synchronous. Load just the requested recording before
// constructing the region, leaving all modal studies for their first use.
const streamed = web && engine
const preload = streamed ? `(async()=>{
  const files=${JSON.stringify(regionFiles)}
  const route=location.hash.split('/'), key=route[3]
  if(route[0]==='#lab' && Object.hasOwn(files,key)){
    const language=(new URLSearchParams(location.search).get('lang')||navigator.language).slice(0,2)
    const label=(ko,en,ja)=>language==='ko'?ko:language==='ja'?ja:en
    const status=document.createElement('div')
    status.style='position:fixed;bottom:12%;left:50%;transform:translateX(-50%);z-index:2147483647;padding:12px 20px;background:#122333;color:white;border-radius:12px;max-width:85vw'
    status.setAttribute('role','status')
    status.textContent=label('촬영 기록 불러오는 중…','Loading recording…','撮影記録を読み込み中…')
    document.body.append(status)
    const change=()=>location.reload()
    addEventListener('hashchange',change)
    try{
      const response=await fetch(files[key])
      if(!response.ok)throw Error(response.status)
      const node=document.createElement('script')
      node.type='application/json'
      node.id='study-'+key
      node.textContent=await response.text()
      document.body.append(node)
      status.remove()
      removeEventListener('hashchange',change)
    }catch{
      const retry=document.createElement('button')
      retry.textContent=label('다시 불러오기','Retry loading recording','再読み込み')
      retry.onclick=change
      status.replaceChildren(retry)
      return
    }
  }
` : ''
const cityScript =
  '/* ' +
  read('node_modules/three/LICENSE') +
  read('node_modules/leaflet/LICENSE') +
  'Mediabunny 1.66.8 · MPL-2.0 · Source https://www.npmjs.com/package/mediabunny/v/1.66.8\n' +
  (engine ? 'Aetherion Edge Vision · field-view interface\n'+ visionLicense.replaceAll('*/','* /')+'\n' : '') +
  notices.replaceAll('*/', '* /') +
  ' */\n' +
  campusScript +
  ';if(!Campus.start()){' +
  preload + outputFiles[0].text.replaceAll('</script', '<\\/script') +
  (streamed ? '\n})()}' : '}')
if (compact) fs.mkdirSync('output', { recursive: true })
fs.writeFileSync(
  pair
    ? pairDir + '/OpenCity.html'
    : web
    ? webDir + '/index.html'
    : compact
      ? 'output/Open-City-compact.html'
      : 'index.html',
  read('src/shell.html')
    .replace(
      '<head>',
      pair
        ? '<head><meta name="field-view" content="index.html">' +
          "<script>if(location.protocol==='file:'&&!location.href.includes('#'))" +
          "{history.replaceState(null,'','#lab/7/12/sel/sight')}</script>"
        : streamed
        ? '<head><meta name="field-view" content="https://vision.atrn.ai/field-view/">'
        : process.argv.includes('--noindex')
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
        read('src/sight-review.css') +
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
        (cameraText ? `<meta name="study-size" content="${cameraText+cityScript.length}">`+cameraBlocks.join('') : '') +
        `<script id="cityScript" data-length="${cityScript.length}">${cityScript}</script>`,
    ),
)
