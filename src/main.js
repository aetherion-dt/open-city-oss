import heatBefore from '../data/tour-heat-before.jpg'
import floodBefore from '../data/tour-flood-before.jpg'
import busBefore from '../data/tour-bus-before.jpg'
import crowdBefore from '../data/tour-crowd-before.jpg'
import heatPoster from '../data/tour-heat.jpg'
import floodPoster from '../data/tour-flood.jpg'
import busPoster from '../data/tour-bus.jpg'
import crowdPoster from '../data/tour-crowd.jpg'
import districts from '../data/civic.json'
import { neighborhood } from './districtLinks'
import { roles } from './brief.js'
import { openCivic } from './civic'
import { openViews } from './multiview'
import { showAlignment } from './alignment'
import demoPoints from '../data/validation.json'
import demoPhoto from '../data/validation.jpg'
import reference from '../data/view.json'
import { showLibrary } from './library'
import './language'
import sinCover from '../data/preview-sin.jpg'
import sfCover from '../data/preview-sf.jpg'
import selCover from '../data/preview-sel.jpg'
import { openAtlas } from './atlas'
import { startLab } from './lab'
import * as T from 'three'
import { createCity, map } from './city'
const $ = (id) => document.getElementById(id),
  el = $('view'),
  V = T.Vector3
document.dispatchEvent(new Event('city:building'))
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(47, 1, 0.8, 35000)
if (
  !el.getContext('webgl2', {
    antialias: true,
    powerPreference: 'high-performance',
  })
) {
  $('boot').textContent =
    'WebGL 2를 지원하는 브라우저에서 그래픽 가속을 켜 주세요.'
  throw Error('No WebGL 2')
}
const renderer = new T.WebGLRenderer({
  canvas: el,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
})
import { lens, projector } from './window'
import { radialFactor } from './optics'
import {
  film,
  radialUV,
  plate,
  plateReady,
  loadPlate,
  crop,
  split,
  reveal,
} from './film'
const civicRoute = [
  'civic',
  'heat',
  'policy',
  'flood',
  'local',
  'cinema',
  ...roles,
].includes(location.hash.split('/')[4])
const model = createCity(scene, cam, civicRoute),
  { U, city, ready, far, burjId } = model
const paint = film(renderer, scene, cam, model)
const record = location.pathname === '/export.html'
let W, H, ratio
function size() {
  W = innerWidth
  H = innerHeight
  ratio = W / H
  if (record) {
    ;[W, H] = window.renderSize
    ratio = W / H
  }
  renderer.setPixelRatio(
    record ? 1 : Math.min(devicePixelRatio, 1.65, Math.sqrt(4300000 / (W * H))),
  )
  renderer.setSize(W, H, false)
  cam.aspect = ratio
  cam.updateProjectionMatrix()
}
size()
if (!record) window.addEventListener('resize', size)
const sites = [
  ['어드레스 다운타운', 454, 306, 355, '532836513'],
  ['두바이 오페라', -250, 44, 172, '475848632'],
  ['두바이몰', 410, 23, -94, 'r18195959'],
  ['헤리티지 호텔', 329, 45, 665, '126601133'],
  ['두바이 분수', 126, 40, 195, 'fountain'],
  ['부르즈 비스타', -307, 255, -179, '838984831'],
  ['어드레스 스카이 뷰', -416, 264, -444, '723558047'],
]
const presets = [
  ['전경', [725, 508, 1110, -50, 339, 26, 47]],
  ['호수', [353, 84, 494, 14, 104, 113, 57]],
  ['오페라', [-115, 214, 251, -265, 33, 156, 49]],
  ['호텔 전망', [326, 55, 656, 14, 325, 40, 68]],
  ['상공', [35, 2030, 301, 12, 0, 51, 54]],
  ['첨탑', [351, 777, 359, -30, 634, 0, 51]],
]
const orbit = (th, r, y, h, f = 48, x = -22, z = 2) => [
  x + Math.sin(th) * r,
  y,
  z + Math.cos(th) * r,
  x,
  h,
  z,
  f,
]
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ease = (x) => x * x * (3 - 2 * x)
function setCam(p) {
  cam.position.set(...p.slice(0, 3))
  cam.fov = p[6]
  cam.lookAt(...p.slice(3, 6))
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
function cinema(t) {
  const vert = ratio < 1
  let p,
    L = 0.1,
    R = 1
  if (t < 5) {
    let u = t / 5
    p = orbit(
      0.31 + u * 0.36,
      vert ? 1350 - u * 298 : 1660 - u * 366,
      920 - 495 * u,
      155 + 200 * u,
      vert ? 56 : 46,
    )
    R = ease(clamp(t / 3.65))
  } else if (t < 9.5) {
    let u = (t - 5) / 4.5
    p = orbit(
      0.75 - u * 0.86,
      vert ? 491 : 595,
      756 - 233 * u,
      576 - u * 141,
      vert ? 62 : 49,
    )
    L = 0.1
  } else if (t < 14) {
    let u = (t - 9.5) / 4.5
    p = [
      320 - 110 * u,
      84 - 26 * u,
      510 - 183 * u,
      26 + 30 * u,
      127 - u * 74,
      91 + 54 * u,
      vert ? 74 : 56,
    ]
    L = 0.1 - 1.1 * ease(u)
  } else {
    let u = (t - 14) / 6
    p = orbit(
      0.39 + u * 0.52,
      vert ? 1038 + 296 * u : 1150 + 328 * u,
      287 + 548 * u,
      330 - u * 50,
      vert ? 58 : 50,
    )
    L = -1
  }
  return [p, L, R]
}
let pose = presets[0][1].slice(),
  track = null,
  mode = 0,
  play = false,
  day = 0.1,
  ev = false,
  elapsed = 0,
  origin = performance.now(),
  clipStart = 0
if (ratio < 1) pose = [652, 486, 1086, 50, 334, 0, 57]
const pins = sites.map((s) => {
  let e = document.createElement('button')
  e.className = 'pin'
  e.textContent = s[0]
  $('pins').append(e)
  e.onclick = () => {
    stop()
    select(s[4] == 'fountain' ? -1 : map.b.findIndex((b) => b[0] == s[4]))
  }
  return e
})
function showPins() {
  const rects = []
  for (let j of [0, 1, 2, 4, 3, 5, 6]) {
    const [label, x, y, z, id] = sites[j]
    const e = pins[j],
      v = new V(x, y, z).project(cam)
    const a = (0.5 + v.x * 0.5) * W,
      b = (0.5 - 0.5 * v.y) * H - 21
    let ok =
      (ratio > 0.94 || j < 3) &&
      !(ratio <= 0.94 && b < 265) &&
      v.z < 1 &&
      v.z > 0 &&
      a > 67 &&
      a < W - 65 &&
      b > H * 0.17 &&
      b < H * 0.78 &&
      !(a < W * 0.36 && b < H * 0.53) &&
      !(a > W - 285 && b < 175) &&
      !(Math.abs(a - W * 0.5) < W * 0.09 && mode == 0) &&
      !rects.some(([x, y]) => Math.abs(a - x) < 112 && Math.abs(b - y) < 60)
    if (ok) {
      rects.push([a, b])
      e.style.left = a + 'px'
      e.style.top = b + 'px'
    }
    e.hidden = !ok
  }
}
function close() {
  U.pick.value = -2
  $('card').hidden = true
  $('headline').style.opacity = mode == 0 ? 1 : 0
}
function select(i) {
  if (i < -1) return
  const f = i == -1,
    b = f
      ? ['r15670582', 'Dubai Fountain', 126, 195, 0, 0, 0, [], 0, 0, '']
      : map.b[i],
    id = b[0]
  const name =
    i == burjId
      ? '부르즈 할리파'
      : sites.find((s) => s[4] == (f ? 'fountain' : id))?.[0] ||
        b[1] ||
        (b[8] ? '건물 세부 구조' : '건물')
  const txt = f
    ? '지도에서 추출한 7개 분수 구역입니다. 물줄기는 자체 생성한 가상 안무입니다.'
    : (i == burjId
        ? '지도에 기록된 첨탑 기준 높이'
        : [
            '지도에 기록된 높이',
            '층수 × 3.4m 환산 높이',
            '용도·면적으로 추정한 높이',
          ][b[6]]) +
      (b[9] ? ' · 지도 ' + b[9] + '층' : '') +
      (b[10] == 'construction' ? ' · 공사 중 표기' : '')
  const tag = id.startsWith('r') ? 'relation' : 'way'
  U.pick.value = i
  $('headline').style.opacity = 0
  $('card').innerHTML =
    '<button aria-label="닫기">✕</button><small>DXB &nbsp;·&nbsp; ' +
    (f ? 'WATER' : b[8] ? 'STRUCTURE' : 'BUILDING') +
    '</small><h2></h2><b>' +
    (f ? '7' : i == burjId ? 828 : b[4]) +
    '</b> ' +
    (f ? '구역' : 'm') +
    '<p>' +
    txt +
    '</p><a href="https://www.openstreetmap.org/' +
    tag +
    '/' +
    id.replace(/^r/, '') +
    '" target="_blank" rel="noopener">OSM 기록 ↗</a>'
  $('card').querySelector('h2').textContent = name
  $('card').querySelector('button').onclick = close
  $('card').hidden = false
  const visit = document.createElement('button')
  visit.className = 'visit'
  visit.textContent = f
    ? '호수로 이동 ↗'
    : i === burjId
      ? '첨탑에서 내려다보기 ↗'
      : '이 건물에서 전망 보기 ↗'
  visit.onclick = () => {
    if (f) {
      to(1)
      return
    }
    stop()
    setMode(-1)
    close()
    const high = i === burjId
    const elev = b[4] + 7
    let finish = high
      ? [-20, 837, 1, 184, 0, 254, 65]
      : [b[2], elev, b[3], -25, Math.min(352, elev + 220), -2, 70]
    track = { from: pose.slice(), to: finish, start: performance.now() }
  }
  $('card').append(visit)
  if (!f) {
    const inspect = document.createElement('button')
    inspect.className = 'visit'
    inspect.textContent = '층별 조망 분석 ↗'
    inspect.onclick = () => (location.hash = 'lab/7/' + i)
    $('card').append(inspect)
  }
}
function setMode(i) {
  mode = i
  ;[...$('places').children].forEach((e, j) => e.classList.toggle('on', j == i))
  $('headline').style.opacity = mode == 0 ? 1 : 0
}
function stop() {
  if (play) {
    play = false
    $('play').innerHTML = '<span>▶</span> &nbsp;시네마 투어'
    $('hint').textContent = '드래그로 회전 · 스크롤로 확대 · 건물 선택'
    U.rise.value = 1
  }
  track = null
}
function to(i) {
  stop()
  setMode(i)
  close()
  let p = presets[i][1].slice()
  if (ratio < 1) {
    p[6] += 10
    if (i == 0) p = [652, 486, 1086, 50, 334, 0, 57]
  }
  track = { from: pose.slice(), to: p, start: performance.now() }
}
for (let [i, [name]] of presets.entries()) {
  let e = document.createElement('button')
  e.textContent = name
  e.onclick = () => to(i)
  $('places').append(e)
}
setMode(0)
function source(on) {
  ev = on
  U.truth.value = +on
  far.visible = model.grove.visible = !on
  $('key').hidden = !on
  $('evidence').classList.toggle('on', on)
}
$('evidence').onclick = () => {
  if (play) stop()
  source(!ev)
}
$('play').onclick = () => {
  if (play) {
    stop()
    return
  }
  close()
  source(false)
  play = true
  setMode(-1)
  clipStart = performance.now()
  $('play').innerHTML = '<span>Ⅱ</span> &nbsp;투어 정지'
  $('hint').textContent = 'DOWNTOWN DUBAI   /   20초 투어'
}
$('home').onclick = () => to(0)
$('info').onclick = () => {
  stop()
  document.querySelector('dialog').showModal()
}
$('close').onclick = () => document.querySelector('dialog').close()
function hud(off) {
  $('ui').hidden = off
  $('restore').hidden = !off
  $('shade').hidden = off
}
$('hide').onclick = () => hud(true)
$('restore').onclick = () => hud(false)
window.addEventListener('keydown', (e) => {
  if (location.hash.startsWith('#lab')) return
  if (document.querySelector('dialog[open]')) return
  if (journey) {
    if (e.key === 'Escape') {
      if (!landing) leave()
      return
    }
    if (landing) {
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault()
        $('startTour').click()
      }
      return
    }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      $('toggle').click()
    }
    return
  }
  if (e.key == 'Escape') {
    hud(false)
    stop()
    close()
  }
  if (e.key.toLowerCase() == 'h') hud(!$('ui').hidden)
})
const ls = document.querySelectorAll('[data-light]')
for (let b of ls)
  b.onclick = () => {
    if (play) stop()
    day = +b.dataset.light
  }
let touches = new Map(),
  moved = false
function change(dx, dy, zoom, pan) {
  stop()
  setMode(-1)
  let center = new V(...pose.slice(3, 6)),
    d = new V(...pose).sub(center)
  if (pan) {
    let m = d.length() * 0.0011,
      dir = new V(d.z, 0, -d.x).normalize()
    center
      .addScaledVector(dir, -dx * m)
      .addScaledVector(new V(dir.z, 0, -dir.x), dy * m)
    center.x = clamp(center.x, -1110, 1110)
    center.z = clamp(center.z, -1110, 1110)
  } else {
    let s = new T.Spherical().setFromVector3(d)
    s.theta -= dx * 0.005
    s.phi = clamp(s.phi - dy * 0.004, 0.03, 1.97)
    s.radius = clamp(s.radius * zoom, 45, 3150)
    d.setFromSpherical(s)
  }
  d.add(center)
  d.y = Math.max(7, d.y)
  pose = [...d.toArray(), ...center.toArray(), pose[6]]
}
el.oncontextmenu = (e) => e.preventDefault()
el.onpointerdown = (e) => {
  el.setPointerCapture(e.pointerId)
  touches.set(e.pointerId, [e.clientX, e.clientY])
  moved = touches.size > 1
}
el.onpointermove = (e) => {
  const p = touches.get(e.pointerId)
  if (!p) return
  const dx = e.clientX - p[0],
    dy = e.clientY - p[1]
  if (!moved && Math.hypot(dx, dy) < 3) return
  moved = true
  if (touches.size == 2) {
    const other = [...touches.values()].find((o) => o !== p)
    change(
      0,
      0,
      Math.hypot(p[0] - other[0], p[1] - other[1]) /
        Math.max(1, Math.hypot(e.clientX - other[0], e.clientY - other[1])),
    )
  } else change(dx, dy, 1, e.buttons == 2 || e.shiftKey)
  touches.set(e.pointerId, [e.clientX, e.clientY])
}
const ray = new T.Raycaster()
el.onpointerup = (e) => {
  touches.delete(e.pointerId)
  if (moved) return
  stop()
  ray.setFromCamera(
    new T.Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2),
    cam,
  )
  let hit = ray.intersectObject(city)[0]
  if (hit) select(city.geometry.attributes.meta.getZ(hit.face.a))
  else close()
}
el.onpointercancel = (e) => touches.delete(e.pointerId)
el.onwheel = (e) => {
  e.preventDefault()
  change(0, 0, Math.exp(clamp(e.deltaY * 0.0015, -0.5, 0.5)))
}
$('plus').onclick = () => change(0, 0, 0.8)
$('minus').onclick = () => change(0, 0, 1.25)
function draw(t) {
  U.clock.value = t
  setCam(pose)
  paint()
}
let journey = false,
  comparing = false,
  running = false,
  at = 0,
  position = 0.5,
  startTime,
  dragId
const section = $('journey'),
  rail = $('scrub')
const homeDistrict = $('homeDistrict')
function syncDistrict() {
  const { connected, buses } = neighborhood(
    districts[homeDistrict.value].places.map(([x, z, kind, , , code]) => ({
      x,
      z,
      kind,
      code,
    })),
    150,
  )
  $('stopCount').textContent = connected.length + ' / ' + buses.length
  for (const link of document.querySelectorAll(
    '.civicLinks a,#roleLinks a,#expertMode,#nearby,#cityFilm,#policyEntry,#areaEntry,#designEntry,#guideEntry,#lifeEntry,#missionEntry,#fieldLinks a',
  )) {
    const parts = link.hash.split('/')
    parts[3] = homeDistrict.value
    link.hash = parts.join('/')
  }
}
const tourCards = [...document.querySelectorAll('#fieldLinks a')]
const modes = [...document.querySelectorAll('#tourModes button')]
tourCards.forEach(
  (card, i) =>
    (card.querySelector('img').src = [
      heatPoster,
      floodPoster,
      busPoster,
      crowdPoster,
    ][i]),
)
tourCards.forEach((card, i) => {
  const baseline = new Image()
  baseline.alt = ''
  baseline.src = [heatBefore, floodBefore, busBefore, crowdBefore][i]
  baseline.className = 'baseline'
  card.append(baseline)
})
modes.forEach(
  (button, i) =>
    (button.onclick = () => {
      modes.forEach((b) => b.setAttribute('aria-pressed', b === button))
      $('tourPrompt').textContent = i
        ? '카드를 고르면 22초 동안 자동으로 진행됩니다.'
        : '카드를 고르고 강조된 버튼을 따라가세요.'
      for (const card of tourCards)
        card.hash =
          card.hash.split('/').slice(0, 8).join('/') + (i ? '/auto' : '/guided')
    }),
)
homeDistrict.onchange = syncDistrict
syncDistrict()
let landing = false
for (const [id, src] of Object.entries({ sinCover, sfCover, selCover }))
  $(id).src = src
function landingMode(on) {
  landing = on
  $('nextSteps').hidden = true
  if (on) {
    split.value = -1
    cam.userData.bank = 0
  }
  section.classList.toggle('landing', on)
  $('welcome').hidden = !on
  $('transport').hidden = on
  section.lastFrame = ''
}
function coverScene(now) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const time = reduced ? 0 : now * 0.001
  const key = [W, H, Math.floor(time * 15)].join('_')
  if (key === section.lastFrame) return
  section.lastFrame = key
  const mobile = W < 720,
    angle = 0.58 + 0.073 * Math.sin(time * 0.084)
  const distance = mobile ? 1390 : 1370
  const offset = mobile ? 0.235 : 0.197
  cam.setViewOffset(W, H, -W * offset, 0, W, H)
  cam.near = 2
  setCam(
    orbit(
      angle,
      distance,
      495 + 7 * Math.sin(time * 0.09),
      367,
      mobile ? 50 : 48,
    ),
  )
  U.day.value = -0.47
  U.clock.value = time + 13
  U.drape.value = 0
  reveal.value = 1
  U.flow.value = 1
  paint()
}
function enter() {
  landingMode(false)
  stop()
  close()
  source(false)
  section.lastFrame = ''
  journey = true
  running = !matchMedia('(prefers-reduced-motion: reduce)').matches
  at = 0
  startTime = performance.now()
  $('ui').hidden = $('shade').hidden = true
  section.hidden = false
  setupCompare(false)
}
function leave() {
  landingMode(false)
  journey = running = false
  section.hidden = true
  hud(false)
  split.value = -1
  reveal.value = 1
  U.drape.value = 0
  U.flow.value = 1
  cam.userData.bank = 0
  cam.clearViewOffset()
  cam.near = 0.8
  if (comparing || at < 7.5) {
    pose = presets[0][1].slice()
    setMode(0)
    day = U.day.value = 0.1
  } else setMode(-1)
  origin = performance.now() - at * 1000
  setCam(pose)
}
function setupCompare(active) {
  comparing = active
  $('estimate').hidden = !current || active
  $('pane').hidden = $('handle').hidden = !active
  $('compare').textContent = active ? '영상으로' : '실사 비교'
  $('compare').setAttribute('aria-pressed', active)
  section.classList.toggle('comparing', active)
  rail.max = active ? 1 : 20
  rail.setAttribute('aria-label', active ? '실사와 3D 경계' : '영상 재생 위치')
  if (active) {
    running = false
    position = 0.5
  }
}
// Pause the photo action until its full-resolution source is available.
// Keep only one active attempt, including when the dialog is reopened.
function withPhoto(action) {
  if (originalPlate) return action()
  return photoRequest(loadPlate, (texture) => {
    originalPlate = plate.value = texture
    return action()
  })
}
function photoRequest(load, done) {
  if ($('photoWait')?.open) return
  const dialog = document.createElement('dialog')
  dialog.id = 'photoWait'
  const en = document.documentElement.lang === 'en'
  const message = document.createElement('p'),
    retry = document.createElement('button'),
    cancel = document.createElement('button')
  message.setAttribute('role', 'status')
  retry.textContent = en ? 'Retry' : '다시 시도'
  cancel.textContent = en ? 'Cancel' : '취소'
  dialog.setAttribute('aria-label', en ? 'Original photo' : '원본 사진')
  let attempt, timer
  function stopRequest() {
    clearTimeout(timer)
    attempt?.abort()
  }
  cancel.onclick = () => dialog.close()
  dialog.append(message, retry, cancel)
  document.body.append(dialog)
  dialog.onclose = () => {
    stopRequest()
    dialog.remove()
  }
  retry.hidden = true
  dialog.showModal()
  async function fetchPhoto() {
    stopRequest()
    const job = (attempt = new AbortController())
    retry.hidden = true
    cancel.focus()
    message.textContent = en
      ? 'Loading full-resolution photo…'
      : '원본 사진을 불러오고 있습니다…'
    timer = setTimeout(() => {
      if (!job.signal.aborted && dialog.open) {
        message.textContent = en
          ? 'The photo is taking longer than usual. Keep waiting or retry.'
          : '사진을 불러오는 데 시간이 걸리고 있습니다. 기다리거나 다시 시도하세요.'
        retry.hidden = false
      }
    }, 10000)
    let texture
    try {
      texture = await load(job.signal)
    } catch {
      if (job.signal.aborted || !dialog.open) return
      clearTimeout(timer)
      message.textContent = en
        ? 'Could not load the photo. Check your connection and retry.'
        : '사진을 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도하세요.'
      retry.hidden = false
      retry.focus()
      return
    }
    if (job.signal.aborted || !dialog.open) return
    clearTimeout(timer)
    dialog.close()
    return done(texture)
  }
  retry.onclick = fetchPhoto
  return fetchPhoto()
}
$('window').onclick = () => withPhoto(enter)
$('explore').onclick = leave
$('compare').onclick = () =>
  withPhoto(() => {
    landingMode(false)
    setupCompare(!comparing)
  })
$('startTour').onclick = () =>
  withPhoto(() => {
    enter()
    running = true
  })
function verifyDubai(sample) {
  if (!sample) return inspectPhoto(false, plate.value.image)
  return photoRequest(
    async (signal) => {
      const image = new Image()
      const abort = () => image.removeAttribute('src')
      signal.addEventListener('abort', abort)
      image.src = demoPhoto
      try {
        await image.decode()
      } finally {
        signal.removeEventListener('abort', abort)
      }
      return image
    },
    (image) => inspectPhoto(true, image),
  )
}
function inspectPhoto(sample, image) {
  const atStart = running
  const shot = sample
    ? demoPoints
    : current || { ...reference, width: 1200, height: 800 }
  const credits = sample
    ? author.replace('7777777kz.jpg', '7777777kz_(1).jpg')
    : $('original').innerHTML
  running = false
  showAlignment({
    renderer,
    city,
    shot,
    image,
    credits,
    onfly: sample
      ? () => apply({ ...demoPoints, image: demoPhoto, sample: 'hotel' })
      : null,
    onclose() {
      if (location.hash === '#alignment')
        history.replaceState(null, '', location.pathname + location.search)
      if (atStart) {
        running = true
        startTime = performance.now() - at * 1000
      }
    },
  })
}
function multi() {
  openViews({
    city,
    map,
    renderer,
    cam,
    U,
    paint,
    local,
    exit() {
      if (location.hash === '#views')
        history.replaceState(null, '', location.pathname + location.search)
      section.lastFrame = ''
      cam.userData.bank = 0
    },
  })
}
$('openViews').onclick = multi
$('showCheck').onclick = () => verifyDubai(true)
$('verifyDubai').onclick = () => withPhoto(() => verifyDubai(false))
$('openPlaces').onclick = () => showLibrary()
$('buildArea').onclick = () => {
  openAtlas()
  $('mapLoad').click()
}
for (const brand of document.querySelectorAll('.brand'))
  brand.onclick = (e) => {
    e.preventDefault()
    if (location.hash) {
      location.hash = ''
      return
    }
    if (current) {
      location.reload()
      return
    }
    enter()
    running = false
    landingMode(true)
  }
$('toggle').onclick = () => {
  if (comparing) setupCompare(false)
  if (at >= 20) at = 0
  running = !running
  startTime = performance.now() - at * 1000
}
rail.oninput = () => {
  running = false
  if (comparing) position = +rail.value
  else at = +rail.value
}
section.onpointerdown = (e) => {
  if (!comparing || e.target.closest('button,a,#transport')) return
  section.setPointerCapture((dragId = e.pointerId))
  position = clamp(e.clientX / W)
}
section.onpointermove = (e) => {
  if (comparing && dragId === e.pointerId) position = clamp(e.clientX / W)
}
section.onlostpointercapture = () => {
  dragId = undefined
}
$('anotherArea').onclick = () => $('buildArea').click()
function showJourney(now) {
  if (running) {
    at = clamp((now - startTime) / 1000, 0, 20)
    if (at >= 20) running = false
  }
  $('nextSteps').hidden = comparing || at < 20
  $('estimate').classList.toggle('subtle', running && at > 6.5)
  const still = comparing ? 4.45 : at
  const divider = comparing ? position : -1
  const key = [still, divider, W, H].join('_')
  if (key !== section.lastFrame) {
    expose(still, divider)
    section.lastFrame = key
  }
  $('handle').style.left = 100 * position + '%'
  $('toggle').textContent = running ? 'Ⅱ' : at >= 20 ? '↻' : '▶'
  $('toggle').setAttribute(
    'aria-label',
    running ? '정지' : at >= 20 ? '다시 재생' : '재생',
  )
  $('sceneLabel').textContent = comparing
    ? '화면을 좌우로 밀어 비교하세요'
    : at < 1.95
      ? current
        ? '사진에서 추정한 시점'
        : '더 어드레스에서 본 두바이 · 2010'
      : at < 6.7
        ? '사진에서 3D로 · 두바이 분수'
        : at < 14.5
          ? '부르즈 할리파 · 828 m'
          : '두바이 다운타운 · 야경'
  rail.value = comparing ? position : at
  $('seconds').textContent = comparing
    ? Math.round(100 * position) + '%'
    : String(Math.floor(at)).padStart(2, '0') + ' / 20 s'
}
function update(now) {
  if (journey) {
    if ($('alignment') || $('multiView')) {
      requestAnimationFrame(update)
      return
    }
    if (landing) coverScene(now)
    else showJourney(now)
    requestAnimationFrame(update)
    return
  }
  section.lastFrame = ''

  if (play) {
    let t = (now - clipStart) / 1000
    if (t >= 20) {
      stop()
      to(0)
    } else {
      ;[pose, day, U.rise.value] = cinema(t)
      U.day.value = day
    }
  }
  if (track) {
    const k = clamp((now - track.start) / 1700)
    pose = mix(track.from, track.to, ease(k))
    pose[1] += Math.sin(k * Math.PI) * 210
    if (k >= 1) track = null
  }
  U.day.value += (day - U.day.value) * 0.12
  ls.forEach((b) =>
    b.classList.toggle(
      'on',
      +b.dataset.light === (day > 0.55 ? 1 : day < -0.36 ? -1 : 0.1),
    ),
  )
  if (!play && !track && now - el.lastDraw < 29) {
    requestAnimationFrame(update)
    return
  }
  el.lastDraw = now
  draw((now - origin) / 1000)
  $('pins').hidden = play || ev || !$('card').hidden
  if (!$('pins').hidden && !$('ui').hidden) showPins()
  requestAnimationFrame(update)
}
function expose(t, compare = -1) {
  const q = lens(t, ratio, current)
  pose = q.pose
  U.day.value = day = q.day
  U.clock.value = t
  U.drape.value = compare >= 0 ? 0 : 0.34 * (1 - ease(clamp((t - 2.65) / 2.2)))
  U.flow.value = q.flow
  reveal.value = q.reveal
  split.value = compare
  crop.value.set(...q.crop)
  cam.near = q.clip
  cam.setViewOffset(q.w, q.h, q.shift, 0, q.w, q.h)
  setCam(pose)
  cam.userData.bank = q.roll
  cam.rotateZ(q.roll)
  cam.updateMatrixWorld()
  paint()
}
Promise.all([ready, plateReady]).then(async () => {
  originalPlate = plate.value
  document.dispatchEvent(new Event('city:ready'))
  $('boot').hidden = true
  if (!record && location.hash.startsWith('#lab')) {
    window.removeEventListener('resize', size)
    el.onpointerdown =
      el.onpointerup =
      el.onpointermove =
      el.onwheel =
      el.onpointercancel =
        null
    hud(true)
    $('restore').hidden = true
    const mode = location.hash.split('/')[4]
    if (
      [
        'civic',
        'policy',
        'heat',
        'flood',
        'local',
        'cinema',
        ...roles,
      ].includes(mode)
    )
      return openCivic({ model, cam, renderer, paint, el }, mode)
    startLab({ el, scene, cam, renderer, model, paint })
    return
  }
  if (record) {
    if (window.chosen) await apply(window.chosen)
    const frames = window.renderList
    // Integrate a short shutter only during offline travel. The interactive
    // player keeps a single draw per frame and the original input latency.
    const accumulator = document.createElement('canvas')
    accumulator.width = W
    accumulator.height = H
    const ctx = accumulator.getContext('2d', { alpha: false })
    for (let [id, t, shot, d] of frames) {
      ;[pose, day, U.rise.value] = cinema(t)
      if (shot >= 0) {
        pose = presets[shot][1]
        day = d
        U.rise.value = 1
      }
      U.day.value = day
      const samples =
        window.shutter && t > 5.5 && t < 17.5 ? (t > 12 && t < 14 ? 5 : 3) : 1
      if (window.windowFilm) {
        for (let k = 0; k < samples; k++) {
          const dt = (((k + 0.5) / samples - 0.5) * 0.46) / 24
          expose(t + dt)
          if (samples > 1) {
            ctx.globalAlpha = 1 / (k + 1)
            ctx.drawImage(el, 0, 0)
          }
        }
      } else draw(t)
      const frame = samples > 1 ? accumulator : el
      const image = await new Promise((ok) =>
        frame.toBlob(ok, 'image/jpeg', 0.97),
      )
      await fetch('/frame/' + id, { method: 'POST', body: image })
    }
    await fetch('/done', { method: 'POST' })
  } else {
    enter()
    if (location.hash === '#alignment') verifyDubai(true)
    if (location.hash === '#views') multi()
    if (location.hash !== '#dubai') {
      running = false
      landingMode(true)
    }
    requestAnimationFrame(update)
  }
})

let current, originalPlate, job
const upload = $('upload'),
  notice = $('notice')
const local = location.origin === 'http://127.0.0.1:8358'
$('photo').hidden = !local
const author = $('original').innerHTML
async function apply(result, signal) {
  if (!originalPlate) return withPhoto(() => apply(result, signal))
  const texture = result
    ? await new T.TextureLoader().loadAsync(result.image)
    : originalPlate
  if (signal?.aborted) {
    texture.dispose()
    return
  }
  if (plate.value !== originalPlate) plate.value.dispose()
  plate.value = texture
  const k = radialFactor(result)
  radialUV.value.set(
    k * (result?.width || 0) ** 2,
    k * (result?.height || 0) ** 2,
  )
  current = result || undefined
  U.projectionPhoto.value = projector(T, current)
  $('pane').firstElementChild.textContent = current ? '실사' : '실사 · 2010'
  $('original').innerHTML = !current
    ? author
    : result.sample === 'top'
      ? '<a href="https://commons.wikimedia.org/wiki/File:Dubai_Fountain_from_Burj_Khalifa_(15795939749).jpg" target="_blank" rel="noopener">Photo © edward stojakovic</a> · <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a> (cropped &amp; projected)'
      : result.sample === 'hotel'
        ? author.replace('7777777kz.jpg', '7777777kz_(1).jpg')
        : '내 사진 · 로컬 처리'
  if (result) {
    const [x, y, z, yaw, pitch] = result.pose
    locatorMap(result)
    const compass = (((360 - yaw) % 360) + 360) % 360
    const location =
      result.method === 'gps'
        ? 'GPS 근사'
        : result.reference === 'address'
          ? '어드레스 다운타운 부근'
          : '부르즈 할리파 부근'
    $('place').textContent =
      location +
      '  ·  ' +
      ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][
        Math.round(compass / 45) % 8
      ] +
      ' ' +
      (Math.round(compass) % 360) +
      '°'
    $('details').textContent =
      (25.1972 - z / 110776).toFixed(4) +
      '° N   ' +
      (55.2744 + x / 100810).toFixed(4) +
      '° E\n' +
      (result.method === 'gps'
        ? '지도 대조 미확인 · 높이·기울기 근사'
        : '특징점 ' +
          result.inliers +
          '개  ·  고도 약 ' +
          Math.round(y) +
          ' m  ·  상하 ' +
          Math.round(pitch) +
          '°')
  }
  if (!record) {
    upload.close()
    enter()
    running = true
  }
}
$('resetShot').onclick = () => apply()
function openPhoto() {
  running = false
  notice.textContent = local
    ? ''
    : '자동 분석은 로컬 스튜디오에서 작동합니다. 프로젝트 폴더의 Dubai Studio.command를 실행하세요.'
  $('file').disabled = $('trial').disabled = $('sample').disabled = !local
  upload.showModal()
}
$('photo').onclick = openPhoto
$('cancelUpload').onclick = () => upload.close()
upload.onclose = () => {
  job?.abort()
  job = null
  $('file').value = ''
}
async function submitPhoto(file, sample = false) {
  if (!local || !file || job) return
  if (file.size > 24000000) {
    notice.textContent = '24 MB 이하의 사진을 선택해 주세요.'
    return
  }
  const controller = (job = new AbortController())
  $('trial').disabled = $('sample').disabled = $('file').disabled = true
  notice.textContent = '두바이 지도와 사진의 특징점을 대조하는 중…'
  try {
    const res = await fetch('/pose', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'X-Local-Photo': '1' },
      body: file,
    })
    const data = await res.json()
    if (!res.ok) {
      notice.textContent = data.error || '사진을 분석할 수 없습니다.'
      return
    }
    data.sample = sample
    await apply(data, controller.signal)
  } catch (e) {
    if (!controller.signal.aborted)
      notice.textContent =
        '로컬 분석 서버를 확인하세요. Dubai Studio.command로 다시 열 수 있습니다.'
  } finally {
    if (job === controller) {
      job = null
      $('file').value = ''
      $('trial').disabled = $('sample').disabled = $('file').disabled = false
    }
  }
}
$('sample').onclick = () => example('top')
$('trial').onclick = () => example('hotel')
async function example(which) {
  try {
    const r = await fetch(which === 'top' ? '/sample.jpg' : '/test.jpg')
    if (upload.open) await submitPhoto(await r.blob(), which)
  } catch {
    notice.textContent = '예시 사진을 읽을 수 없습니다.'
  }
}
$('file').onchange = (e) => submitPhoto(e.target.files[0])
$('drop').onkeydown = (e) => {
  if (['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    $('file').click()
  }
}
window.addEventListener('dragover', (e) => e.preventDefault())
window.addEventListener('drop', (e) => {
  e.preventDefault()
  if (!local || !journey || document.querySelector('dialog').open) return
  if (!upload.open) openPhoto()
  submitPhoto(e.dataTransfer.files[0])
})

function locatorMap(result) {
  const ctx = $('finder').getContext('2d')
  const [x, y, z, yaw, pitch, roll, f] = result.pose
  const angle = (-(90 + yaw) * Math.PI) / 180,
    delta = Math.atan(result.width / 2 / f)
  const span = Math.max(760, Math.hypot(x, z) * 1.32)
  ctx.setTransform(88 / span, 0, 0, 88 / span, 88, 88)
  ctx.fillStyle = '#0a1828'
  ctx.fillRect(-span, -span, 2 * span, 2 * span)
  function path(arr) {
    ctx.beginPath()
    for (let i = 0; i < arr.length; i += 2) ctx.lineTo(arr[i], arr[i + 1])
  }
  ctx.fillStyle = '#17516a'
  for (let p of map.w) {
    path(p)
    ctx.fill()
  }
  ctx.lineWidth = 4
  ctx.strokeStyle = '#657282'
  for (const [width, p] of map.t) {
    if (width > 6) {
      path(p)
      ctx.stroke()
    }
  }
  ctx.fillStyle = '#435767'
  for (const b of map.b) {
    if (b[4] > 40) {
      path(b[7])
      ctx.fill()
    }
  }
  ctx.fillStyle = '#fbce8d'
  ctx.beginPath()
  ctx.arc(-22, 2, 0.046 * span, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x, z)
  ctx.arc(x, z, span * 1.15, angle - delta, angle + delta)
  ctx.closePath()
  ctx.fillStyle = '#7ff6d852'
  ctx.fill()
  ctx.strokeStyle = '#a7fff2'
  ctx.lineWidth = 0.012 * span
  ctx.stroke()
  ctx.fillStyle = '#a7fff2'
  ctx.beginPath()
  ctx.arc(x, z, 0.067 * span, 0, Math.PI * 2)
  ctx.fill()
}

window.addEventListener('hashchange', () => location.reload())

if (location.hash === '#atlas') openAtlas()
if (location.hash === '#places') showLibrary()
