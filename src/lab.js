import { dynamicSight, sightReview } from './sight-review.js'
import { saveCameraMap } from './camera-map.js'
import { buildingRef, heightLabel } from './sources.js'
import { openViews } from './multiview'
import { showLibrary, getBookmark } from './library'
import { compareFloors } from './compare'
import { photoStudio } from './photo'
import { cruise } from './flight'
import { relief, region, regional, offset, blocks } from './region'
import { openAtlas } from './atlas'
import { landmarks, setLandmarks } from './analysis'
const towerName = regional ? '목표 A' : '할리파',
  jetName = regional ? '목표 B' : '분수'
const tiled = region.source === 'OpenFreeMap'
const featureRef = (i) => buildingRef(region, B[i])
const localStudio = location.origin === 'http://127.0.0.1:8358'
const zoneLabel = (date) =>
  '시간 · UTC' + (offset(date) >= 0 ? '+' : '') + offset(date)
import { syncTheme, isLight } from './theme'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  buildings as B,
  burj,
  address,
  names,
  direction,
  floors,
  bearing,
  eye,
  visibility,
  pool,
  search,
  sun,
  sunshine,
  receives,
  proposal,
  height,
} from './analysis'
import { bimViewer } from './bim'
import { energy } from './energy'
import { words } from './locale.js'

const $ = (id) => document.getElementById(id)
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const num = (x, d = 1) =>
  x.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })
const pct = (a, b) => num((100 * (a - b)) / a)
const pages = [7, 8, 9, 10, 11, 12, 18]
const tabs = [
  '층별 전망',
  '조망 검색',
  '일조 분석',
  '개발 비교',
  'BIM 탐색',
  '에너지',
  '층별 비교',
]
const codes = [
  'VIEWPOINT',
  'VIEW SEARCH',
  'SOLAR ACCESS',
  'SCENARIO',
  'BIM EXPLORER',
  'ENERGY',
  'FLOOR STUDY',
]
const btn = (id, text, cl = '') =>
  `<button id="${id}" class="${cl}">${text}</button>`
const options = (a, key) =>
  a
    .map(
      ([k, v]) =>
        `<option value="${esc(k)}" ${String(key) === String(k) ? 'selected' : ''}>${esc(v)}</option>`,
    )
    .join('')
const range = (key, label, v, lo, hi, step = 1, unit = '') =>
  `<label>${label}<b id="${key}Val">${v}${unit}</b><input aria-label="${label}" type="range" min="${lo}" max="${hi}" value="${v}" step="${step}" id="${key}"></label>`
const stat = (k, v) => `<div><small>${k}</small><strong>${v}</strong></div>`
const stats = (...v) => '<div class="metrics">' + v.join('') + '</div>'
// Results that a slider changes stay in view while the panel scrolls.
const held = (...v) => '<div class="metrics held">' + v.join('') + '</div>'
const note = (t) => '<p class="lnote">' + t + '</p>'
const ramp = (x) => {
  const f = Math.max(0, Math.min(1, x)) * 2,
    colors = [
      [70, 144, 255],
      [72, 237, 204],
      [255, 166, 73],
    ],
    a = Math.min(1, Math.floor(f))
  return colors[a].map((v, i) => v + (colors[a + 1][i] - v) * (f - a))
}
const status = (v) =>
  stats(
    stat(towerName + ' · 표본', v.tower + ' / 6'),
    stat(jetName + (regional ? ' · 표본' : ' · 구역'), v.jets + ' / 7'),
  )
const clock = (h) =>
  String(Math.floor(h)).padStart(2, '0') +
  ':' +
  String(Math.round((h % 1) * 60)).padStart(2, '0')
// Every change draws the panel again. This finds the used control in the new one.
// A date is left out: its focus would jump back to the first part of the date.
const again = (el) => {
  if (!el?.closest('#panel') || el.type === 'date') return null
  if (el.id) return '#' + el.id
  const [key, value] = Object.entries(el.dataset)[0] ?? []
  return key
    ? `[data-${key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${value}"]`
    : null
}
export async function startLab({ el, scene, cam, renderer, model, paint }) {
  const lab = $('lab'),
    U = model.U
  document.body.classList.add('labMode')
  lab.hidden = false
  const parts = location.hash.split('/')
  let page = pages.includes(+parts[1]) ? +parts[1] : 7,
    id = parts[2] && B[+parts[2]] ? +parts[2] : address
  let floor = Math.min(page === 18 ? 22 : 38, floors(id)),
    dir = direction(id),
    date = page === 18 ? '2026-12-21' : '2026-06-21',
    hour = 15
  let report
  let view = 'overview',
    saved,
    geoChanged = true,
    timer,
    results = [],
    placing = false
  const plan = {
    x: -120,
    z: 260,
    w: 68,
    d: 72,
    h: 280,
    mode: 'add',
    active: true,
  }
  const criteria = {
    min: regional ? 1 : 20,
    needTower: regional ? 1 : 3,
    needJets: regional ? 0 : 3,
    shade: false,
  }
  let temp = 44,
    store = 0.8,
    optimized = true,
    loads
  const original = U.sun.value.clone()
  let lightingMode = 1,
    orbit = false,
    route,
    flightTime = 0,
    lastOrbit = 0
  const skies = ['day', 'sunset', 'night']
  if (parts[4] === 'focus') view = 'focus'
  if (page === 7 && skies.includes(parts[4])) {
    lightingMode = skies.indexOf(parts[4])
    const level = Number(parts[5]),
      side = Number(parts[6])
    if (
      Number.isInteger(level) &&
      level > 0 &&
      level <= floors(id) &&
      Number.isInteger(side) &&
      side >= 0 &&
      side < 8
    ) {
      view = 'window'
      floor = level
      dir = side
    }
  }
  const dayValues = [0.95, 0.09, -0.95]
  function atmosphere() {
    const vector =
      lightingMode === 0
        ? new T.Vector3(-0.47, 0.82, -0.31).normalize()
        : original
    if (!U.sun.value.equals(vector) || lastPage !== 7) {
      U.sun.value.copy(vector)
      model.updateSun(null, true)
    }
    U.day.value = dayValues[lightingMode]
  }
  const controls = new OrbitControls(cam, el)
  controls.enableDamping = false
  controls.maxDistance = 3500
  controls.minDistance = 0.25
  const modelCity = model,
    bim = bimViewer(cam, controls)
  let placed = false,
    yaw = 0,
    level = '',
    services = false,
    explode = 0.42,
    open = true,
    objects = [],
    fileName = 'Lab 04 · 가상 연구동',
    fileJob = 0
  const ray = new T.Raycaster()
  const mass = new T.Mesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      color: 0xff9d50,
      transparent: true,
      opacity: 0.82,
    }),
  )
  mass.add(
    new T.LineSegments(
      new T.EdgesGeometry(mass.geometry),
      new T.LineBasicMaterial({ color: 0xffe8b7 }),
    ),
  )
  const dot = new T.Mesh(
    new T.SphereGeometry(5, 20, 12),
    new T.MeshBasicMaterial({
      color: 0xffb84c,
      depthTest: false,
      transparent: true,
    }),
  )
  dot.renderOrder = 20
  const plate = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({ color: 0xffb858, side: T.DoubleSide }),
  )
  scene.add(mass, dot, plate)
  lab.innerHTML = `<div id="labTop"><a href="#" id="labHome">← 처음으로</a>
 <div id="labTabs">${tabs.map((v, i) => `<button data-page="${pages[i]}"><i>0${i + 1}</i>${v}</button>`).join('')}</div><div id="labTools"><label class="language" translate="no"></label><button type="button" class="themeSwitch"></button><a href="#atlas" id="openAtlas">도시 선택</a><a href="#dubai" id="back">실사 투어 ↗</a></div></div>
 <div id="work"><div id="context"></div><div id="panel"></div></div>
 <div id="sceneInfo"></div><div id="weather"><button data-sky="0">낮</button><button data-sky="1">노을</button><button data-sky="2">야경</button><button id="orbit">↻ 비행</button></div><div id="sceneFoot"><span id="legend"></span>${btn('recenter', '⌖ &nbsp;시점 초기화')}</div>
 <div id="labCredit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a>${blocks.length || tiled ? ' · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org" target="_blank" rel="noopener">© OpenMapTiles</a>' : ' &nbsp; / &nbsp; 연구용 시뮬레이션'}</div>`
  if(region.source==='MEVA'){
    $('labCredit').innerHTML='<a href="https://mevadata.org/" target="_blank" rel="noopener">MEVA · Kitware, Inc. / IARPA</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>'
  }
  $('openAtlas').onclick = (e) => {
    e.preventDefault()
    openAtlas()
  }
  document.title = region.name + ' · Aetherion Open City'
  syncTheme()
  function applyTheme() {
    bim.theme(isLight())
    geoChanged = true
  }
  applyTheme()
  window.addEventListener('themechange', applyTheme)
  let quality = matchMedia('(max-width: 620px)').matches ? 0 : 1
  try {
    const stored = localStorage.getItem('open-city.quality')
    if (['0', '1', '2'].includes(stored)) quality = +stored
  } catch {}
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight
    U.quality.value = quality
    renderer.setPixelRatio(
      Math.min(
        [1, 1.6, 2][quality],
        Math.max(quality === 2 ? 1.5 : 1, devicePixelRatio),
        Math.sqrt([930000, 2150000, 4200000][quality] / (w * h)),
      ),
    )
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    geoChanged = true
  }
  window.addEventListener('resize', () => {
    if (!photo.recording) resize()
  })
  resize()
  function pose(pos, target, fov = 47) {
    cam.fov = fov
    cam.near = page === 11 ? 0.025 : 0.45
    cam.far = page === 11 ? 100000 : 35000
    cam.clearViewOffset()
    cam.position.set(...pos)
    controls.target.set(...target)
    cam.updateProjectionMatrix()
    controls.update()
    geoChanged = true
  }
  function showOverview() {
    const k = Math.max(1, 1 / cam.aspect)
    if (regional) {
      const size = region.width,
        top = B[0][4],
        d = Math.max(size * 0.75, top * 1.82) * Math.min(1.75, k)
      return pose([0.53 * d, 0.63 * d, 0.87 * d], [0, top * 0.44, 0], 52)
    }
    pose([665 * k, 710 * k, 1100 * k], [0, 265, 90], 51)
  }
  function move() {
    const b = B[id],
      o = eye(id, floor, dir),
      [x, y, z, nx, nz] = o
    if (view === 'window') {
      pose(
        [x, y, z],
        [x + nx * 330, Math.max(3, y * 0.61), z + nz * 330],
        cam.aspect < 1 ? 94 : 74,
      )
    } else if (view === 'section') {
      const r = Math.max(85, Math.sqrt(b[11]) * 2.6)
      pose([b[2] + r, y + r * 0.72, b[3] + r * 0.9], [b[2], y - 10, b[3]], 48)
    } else if (view === 'focus') {
      const r = Math.max(120, height(id) * 1.32, Math.sqrt(b[11]) * 2)
      pose(
        [b[2] + r * 0.76, height(id) * 0.7 + r * 0.45, b[3] + r],
        [b[2], height(id) * 0.5, b[3]],
      )
    } else showOverview()
  }
  const study = compareFloors({
    el,
    cam,
    lab,
    controls,
    mass,
    paint,
    model,
    pose,
    setTitle,
    helpers: { note, btn, range, esc },
  })
  function showStudy() {
    const s = sun(date, hour)
    U.sun.value.fromArray(s)
    U.day.value = s[1] <= 0 ? -1 : Math.min(0.95, s[1] * 1.38)
    report = study.render({
      id,
      dir,
      floor,
      date,
      hour,
      floorSelect,
      dateSelect,
      feature: {
        ...featureRef(id),
        targets: regional ? landmarks.map(names) : ['부르즈 할리파', '분수'],
      },
    })
  }
  const sight = sightReview({
    scene, cam, el, model, region, setTitle, pose, resize,
    refresh() { geoChanged = true },
    exit() {
      render()
      move()
      $('cameraStudy')?.focus({preventScroll:true})
    },
  })
  controls.addEventListener('start', () => sight.release())
  function enterSight() {
    if (page !== 7 || relief || !dynamicSight) return
    stopFlight()
    view = 'focus'
    dot.visible = mass.visible = plate.visible = false
    U.day.value = .68
    sight.start(B[id].slice(2,4))
    if (sight.active) history.replaceState(null, '', '#lab/7/'+id+'/'+region.id+'/sight')
  }
  function draw() {
    if (page === 18) {
      study.draw()
      geoChanged = false
      return
    }
    if (page === 11 && !placed) renderer.render(bim.scene, cam)
    else paint()
    if (sight.active) sight.place()
    geoChanged = false
  }
  controls.addEventListener('change', () => (geoChanged = true))
  function stopFlight() {
    orbit = false
    $('orbit').classList.remove('active')
    $('orbit').textContent = '↻ 비행'
  }
  controls.addEventListener('start', stopFlight)
  const photo = photoStudio({
    region,
    renderer,
    city: model.city,
    paint,
    cam,
    U,
    controls,
    resize,
    landmarks,
    names,
    refresh(shadow) {
      if (shadow) model.updateSun(null, true)
      geoChanged = true
    },
    overview() {
      view = 'overview'
      render()
    },
    exit() {
      if (relief) {
        location.hash = '#lab/7/' + id + '/' + region.id
        return
      }
      render()
      move()
    },
  })
  function multiPhoto() {
    stopFlight()
    const copy = cam.clone()
    const pick = U.pick.value
    U.pick.value = -1
    controls.enabled = false
    openViews({
      city: model.city,
      map: region.map,
      renderer,
      cam,
      U,
      paint,
      region,
      resize,
      exit() {
        cam.copy(copy)
        U.pick.value = pick
        controls.enabled = true
        resize()
        draw()
      },
    })
  }
  function animate(t) {
    if ($('multiView')) {
      requestAnimationFrame(animate)
      return
    }
    if (photo.recording) {
      requestAnimationFrame(animate)
      return
    }
    if (sight.active) sight.update(t)
    else photo.tick(t)
    if (orbit) {
      const dt = Math.max(0, Math.min(0.12, (t - lastOrbit) * 0.001))
      lastOrbit = t
      flightTime += dt
      const [x, y, z, dive] = route(flightTime)
      pose(
        [x, y, z],
        [
          0,
          (regional ? B[0][4] * 0.44 : 265) * (1 - 0.3 * dive),
          regional ? 0 : 90,
        ],
        (regional ? 52 : 51) - dive * 7,
      )
      U.pick.value = -1
      geoChanged = true
    }
    requestAnimationFrame(animate)
    if (geoChanged || (page !== 11 && page !== 18 && t - el.lastDraw > 90)) {
      el.lastDraw = t
      if (!photo.active) U.clock.value = t / 1000
      draw()
    }
  }
  function paintMap(values = []) {
    const a = U.heat.value.image.data
    a.fill(0)
    for (const [i, c] of values) a.set([...c, 255], i * 4)
    U.heat.value.needsUpdate = true
    U.analytics.value = values.length ? 1 : 0
  }
  function sunLight(actual = false) {
    const s = actual ? sun(date, hour) : original.toArray()
    U.sun.value.fromArray(s)
    U.day.value = actual ? Math.max(-1, Math.min(1, s[1] * 2.6)) : 0.21
    if (actual && s[1] < 0) U.day.value = -1
    model.updateSun(mass.visible ? mass : null, true)
  }
  function select(i) {
    id = i
    floor = Math.min(floor, floors(id))
    dir = direction(i)
    if (page === 7) view = 'focus'
    if (page === 18 && !study.state.custom) study.load(null)
    render()
  }
  function setTitle(title, subtitle) {
    $('sceneInfo').innerHTML =
      (sight.active ? '' : '<small>' + esc(region.name) + ' &nbsp; / &nbsp; ' + codes[pages.indexOf(page)] + '</small>') +
      '<h2>' +
      esc(title) +
      '</h2><span>' +
      esc(subtitle) +
      '</span>'
  }
  function floorSelect() {
    return `<label>건물 선택<select id="building">${options(
      [
        ...new Set([id, address, ...(regional ? landmarks : [burj]), ...pool]),
      ].map((i) => [i, names(i)]),
      id,
    )}</select></label>
  ${range('floor', '관측 층', floor, 1, floors(id), 1, ' F')}
  <div class="dirs">${bearing.map((b, i) => `<button data-dir="${i}" class="${dir === i ? 'active' : ''}">${b}</button>`).join('')}</div>`
  }
  function dateSelect() {
    return `<label>현지 날짜<input type="date" id="date" value="${date}"></label>`
  }
  function showFloor() {
    const o = eye(id, floor, dir),
      v = visibility(o),
      b = B[id]
    report = {
      ...featureRef(id),
      floor,
      side: bearing[dir],
      eye: o,
      visibility: v,
      compared: saved,
    }
    dot.visible = view !== 'window' && view !== 'section' && view !== 'overview'
    dot.position.set(...o.slice(0, 3))
    U.pick.value = view === 'window' ? -2 : id
    if (view === 'section') {
      U.cut.value = o[1]
      U.isolate.value = id
      model.grove.visible = false
      model.far.visible = false
      plate.geometry.dispose()
      const pts = []
      for (let j = 0; j < b[7].length; j += 2)
        pts.push(new T.Vector2(b[7][j], -b[7][j + 1]))
      plate.geometry = new T.ShapeGeometry(new T.Shape(pts)).rotateX(
        -Math.PI / 2,
      )
      plate.position.y = o[1]
      plate.visible = true
    }
    setTitle(
      names(id),
      floor + '층 · ' + bearing[dir] + '측  /  관측 높이 ' + num(o[1]) + '\u00a0m',
    )
    $('legend').textContent =
      view === 'section'
        ? '외곽선 기준 가상 수평 단면'
        : blocks.length && view === 'overview'
          ? '건물 선택 · 단순화한 원경은 분석 제외'
          : '건물 클릭으로 선택 · 드래그로 회전'
    $('panel').innerHTML =
      (region.id === 'custom'
        ? note(
            esc(region.source || 'OSM XML') +
              ' · ' +
              region.width +
              ' m · ' +
              B.length.toLocaleString('ko-KR') +
              '개 형상 · ' +
              region.lat.toFixed(4) +
              ', ' +
              region.lon.toFixed(4),
          )
        : '') +
      (dynamicSight && !relief ? btn('cameraStudy', '드론·회전형 카메라 시야 비교 ↗', 'full') : '') +
      btn('compareNew', '신축 전후 비교 · PDF 저장 ↗', 'full') +
      note(
        id === burj
          ? '관측 상한 585 m 가정'
          : '높이 근거 · ' +
              heightLabel(region, b) +
              ' · ' +
              num(height(id)) +
              ' m',
      ) +
      '<div class="takeActions">' +
      btn('photoFlight', '사진에서 출발하기 ↗') +
      (regional ? btn('multiPhoto', '다중 사진 정합 ↗') : '') +
      btn('districtFlight', '지도 비행·저장 ↗') +
      '</div>' +
      (region.terrain?.samples
        ? btn(
            'hillFlight',
            '지형 비행 · 고도차 약 ' + region.terrain.range + ' m ↗',
            'full',
          ) +
          note('지형은 비행 전용입니다. 분석과 사진 정합은 평면 기준입니다.')
        : region.terrain?.reason
          ? note('평면 기준 · ' + esc(region.terrain.reason))
          : '') +
      '<label>렌더링 품질<select id="quality">' +
      ['모바일', '일반', '고품질']
        .map(
          (s, i) =>
            '<option value="' +
            i +
            '" ' +
            (quality === i ? 'selected' : '') +
            '>' +
            s +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      floorSelect() +
      '<div class="pair">' +
      btn('windowView', '이 층에서 보기', view === 'window' ? 'active' : '') +
      btn('sectionView', '단면', view === 'section' ? 'active' : '') +
      btn('focus', '외관') +
      '</div>' +
      btn('floorStudy', '전 층 신축 전후 비교 ↗', 'full') +
      (view === 'window' &&
      region.id !== 'custom' &&
      /^https?:$/.test(location.protocol)
        ? btn('viewLink', '층·방향·조명 링크 복사', 'full')
        : '') +
      '<h4>랜드마크 조망</h4>' +
      status(v) +
      targetPanel() +
      (regional
        ? '<div class="pair">' +
          btn('setA', '이 건물을 A로') +
          btn('setB', '이 건물을 B로') +
          '</div>'
        : '') +
      note(
        '선택 방향 전방 180°의 가시 표본 수입니다. 실제 창 위치와 시야는 다를 수 있습니다.',
      ) +
      btn('saveView', '+  현재 관측점 비교에 고정', 'full') +
      (saved
        ? `<div class="compareBox"><b>${esc(names(saved.id))}</b><br>${saved.floor} F · ${bearing[saved.dir]}측 &nbsp; / &nbsp; ${towerName} ${saved.v.tower} · ${jetName} ${saved.v.jets}${btn('recall', '이동 ↗')}</div>`
        : '') +
      note(
        (b[9] ? '지도 층수' : '3.4 m 기준 추정') +
          ' ' +
          floors(id) +
          '층 · ' +
          (id === burj
            ? '관측 상한 585 m 가정'
            : [
                region.source === 'CityJSON'
                  ? '3D 파일 높이'
                  : tiled
                    ? '타일 표현 높이'
                    : '지도 높이',
                '층수 환산',
                '추정 높이',
              ][b[6]] +
              ' ' +
              num(height(id)) +
              ' m'),
      ) +
      btn('toBim', '이 위치에 IFC 가상 배치 ↗', 'full')
    move()
  }
  function targetPanel() {
    return regional
      ? note(
          'A · ' +
            esc(names(landmarks[0])) +
            '<br>B · ' +
            esc(names(landmarks[1])) +
            '<br>각 건물 높이를 나눈 가상 표본입니다.',
        )
      : ''
  }
  function findViews() {
    const param = (k, v, max) =>
      range(k, v, criteria[k], k === 'min' ? 1 : 0, max)
    results = search({ ...criteria, date, scenario: {} })
    report = {
      criteria,
      date,
      results: results.map((q) => ({
        ...q,
        ...featureRef(q.i),
        name: names(q.i),
      })),
    }
    paintMap(results.map((q) => [q.i, ramp(q.score / 100)]))
    setTitle(
      '전망이 열리는 곳',
      pool.length + '개 후보 중 ' + results.length + '개 형상',
    )
    $('legend').innerHTML = '<i class="spectrum"></i> 가시 점수 0 – 100'
    $('panel').innerHTML =
      targetPanel() +
      param('min', '최소 층', 90) +
      param('needTower', towerName + ' 최소 표본 / 6', 6) +
      param('needJets', jetName + ' 최소 표본 / 7', 7) +
      `<label class="check"><input type="checkbox" id="shadeOnly" ${criteria.shade ? 'checked' : ''}>13–17시 직사광 없는 곳만</label>` +
      dateSelect() +
      `<h4>검색 결과 · ${results.length}곳</h4>` +
      note(
        '랜드마크 쪽 8방위 중 한 방향, 층별 최상 점수. 동점은 낮은 층 우선. 매물 정보가 아닙니다.',
      ) +
      (results.length
        ? results
            .map(
              (q, j) =>
                `<button data-result="${j}" class="row"><span>${esc(names(q.i))}<small>${q.f} F · ${bearing[q.dir]}측 &nbsp; ${towerName} ${q.tower}/6 · ${jetName} ${q.jets}/7</small></span><b>${q.score} ↗</b></button>`,
            )
            .join('')
        : note('조건을 낮추면 더 많은 후보가 표시됩니다.'))
  }
  function solarStudy() {
    const o = eye(id, floor, dir),
      s = sun(date, hour)
    const hours = sunshine(o, date),
      lit = receives(o, s)
    report = {
      ...featureRef(id),
      floor,
      side: bearing[dir],
      date,
      hour,
      eye: o,
      sun: s,
      hours,
      lit,
    }
    const heat = pool.map((i) => [
      i,
      ramp(
        sunshine(
          eye(i, Math.min(floor, floors(i)), dir),
          date,
          {},
          5,
          20,
          0.5,
        ) / 10,
      ),
    ])
    paintMap(heat)
    sunLight(true)
    setTitle(
      clock(hour) + '  ·  ' + region.name,
      date + '  /  태양 고도 ' + num((Math.asin(s[1]) * 180) / Math.PI) + '°',
    )
    $('legend').innerHTML = '<i class="spectrum"></i> 직사광 0 – 10+ h'
    dot.visible = true
    dot.position.set(...o.slice(0, 3))
    $('panel').innerHTML =
      dateSelect() +
      range('hour', zoneLabel(date), hour, 0, 23.75, 0.25) +
      btn('runSun', timer ? '시간 정지 Ⅱ' : '하루 재생 ▶', 'full') +
      floorSelect() +
      held(
        stat('일일 직사광', num(hours, 2) + ' h'),
        stat('선택 시각', s[1] <= 0 ? '밤' : lit ? '직사광' : '그늘'),
      ) +
      '<div class="sunbars">' +
      Array.from(
        { length: 60 },
        (_, i) =>
          `<i class="${receives(o, sun(date, 5 + (i + 0.5) * 0.25)) ? 'sunny' : ''}"></i>`,
      ).join('') +
      '</div><div class="tick"><span>05시</span><span>12시</span><span>20시</span></div>' +
      note(
        '선택 외벽은 15분, 지도 색상은 30분 간격입니다. 같은 방향과 층을 비교하며 낮은 건물은 최상층으로 제한합니다. 기상·실내·지도 밖 가림은 제외합니다.',
      )
    $('hourVal').textContent = clock(hour)
  }
  function whatIf() {
    const scenario =
      plan.mode === 'add'
        ? { add: proposal(plan.x, plan.z, plan.w, plan.d, plan.h) }
        : { remove: id }
    if (plan.active) {
      if (scenario.add) {
        mass.visible = true
        mass.scale.set(plan.w, plan.h, plan.d)
        mass.position.set(plan.x, plan.h / 2, plan.z)
      } else {
        U.omitted.value = id
        model.grove.visible = false
      }
    }
    const effects = []
    let count = 0,
      lost = 0,
      gain = 0,
      shade = 0,
      bright = 0
    for (const i of pool) {
      if (i === scenario.remove) continue
      const o = eye(i, Math.min(20, floors(i)), direction(i))
      const pre = visibility(o),
        post = visibility(o, scenario)
      const delta =
        sunshine(o, date, scenario, 5, 20, 0.5) -
        sunshine(o, date, {}, 5, 20, 0.5)
      if (pre.score > post.score) lost++
      if (pre.score < post.score) gain++
      if (delta < 0) shade++
      if (delta > 0) bright++
      if (delta || pre.score !== post.score)
        effects.push({ i, delta, diff: post.score - pre.score })
      count++
    }
    report = {
      scenario:
        plan.mode === 'add'
          ? { ...plan }
          : { mode: plan.mode, removedId: B[id][0] },
      date,
      points: count,
      lost,
      gain,
      shade,
      bright,
      effects: effects.map((q) => ({
        ...featureRef(q.i),
        directSunChangeHours: q.delta,
        viewScoreChange: q.diff,
      })),
    }
    if (plan.active)
      paintMap(
        effects.map((q) => [
          q.i,
          q.delta < 0 || q.diff < 0 ? [255, 101, 77] : [68, 233, 196],
        ]),
      )
    sunLight(true)
    setTitle(
      plan.active ? '변경 후' : '변경 전',
      plan.mode === 'add'
        ? '가상 신축 · ' + plan.h + ' m'
        : '가상 철거 · ' + names(id),
    )
    $('legend').textContent = placing
      ? '지도에서 새 중심을 클릭하세요'
      : '주황 · 신축   /   빨강 · 감소   /   민트 · 증가'
    $('panel').innerHTML =
      '<div class="pair">' +
      btn('add', '신축', plan.mode === 'add' ? 'active' : '') +
      btn('remove', '철거', plan.mode === 'remove' ? 'active' : '') +
      '</div>' +
      (plan.mode === 'add'
        ? btn(
            'place',
            placing ? '지도에서 위치 선택 중…' : '지도에서 위치 지정 ⌖',
            'full',
          ) +
          range('h', '높이', plan.h, 30, 600, 10, ' m') +
          range('w', '폭', plan.w, 20, 160, 4, ' m') +
          range('d', '깊이', plan.d, 20, 160, 4, ' m')
        : '<label>철거 대상<select id="building">' +
          options(
            [...new Set([id, ...pool])].map((i) => [i, names(i)]),
            id,
          ) +
          '</select></label>') +
      dateSelect() +
      '<div class="pair">' +
      btn('before', '변경 전', !plan.active ? 'active' : '') +
      btn('after', '변경 후', plan.active ? 'active' : '') +
      '</div>' +
      (plan.mode === 'add'
        ? btn('importSite', '이 신축안으로 층별 비교 ↗', 'full')
        : '') +
      '<h4>변경 영향 · ' +
      count +
      '개 관측점</h4>' +
      held(
        stat('조망 감소 / 증가', lost + ' / ' + gain),
        stat('일조 감소 / 증가', shade + ' / ' + bright),
      ) +
      note(
        '각 형상의 20층 또는 최상층 한 지점 기준. 일조는 30분 간격이며 가상 신축의 기존 건물 중첩을 허용합니다.',
      ) +
      effects
        .slice(0, 12)
        .map(
          (q) =>
            `<div class="impact">${esc(names(q.i))}<b>${q.diff}점 · ${q.delta} h</b></div>`,
        )
        .join('')
  }
  function detail(obj) {
    const row = bim.pick(obj)
    $('element').translate = !row
    $('element').innerHTML = row
      ? `<h4>${esc(row.label)}</h4><b>${esc(row.kind)}</b><small>${esc(row.floor)} · ${esc(row.guid)}</small>` +
        Object.entries(row.props)
          .map(
            ([key, value]) =>
              `<div class="impact">${esc(key)}<b>${esc(value)}</b></div>`,
          )
          .join('')
      : note('화면에서 부재를 선택하면 IFC 속성을 표시합니다.')
    geoChanged = true
  }
  function showBim() {
    if (!bim.model) bim.load()
    const model = bim.model
    const base = B[id]
    if (placed) {
      U.omitted.value = id
      U.siteMask.value.set(base[2], base[3], bim.radius)
      modelCity.grove.visible = false
      U.day.value = 0.45
    }
    if (placed) sunLight()
    bim.place(scene, placed ? [base[2], base[5] + 0.8, base[3]] : null, yaw)
    objects = bim.filter(level, services, explode, open)
    setTitle(
      fileName,
      model.schema +
        '   /   ' +
        bim.levels.length +
        '개 층 분류 · ' +
        objects.length +
        '개 표시',
    )
    $('legend').textContent = '드래그 회전 · 우클릭 이동 · 스크롤 확대'
    $('panel').innerHTML =
      (localStudio
        ? `<div class="pair">${btn('demo', '예제 복원')}${btn('import', 'IFC 열기 ↗', 'active')}</div><input hidden type="file" id="ifcFile" accept=".ifc">`
        : '') +
      '<div role="status" id="bimStatus"></div>' +
      note(
        localStudio
          ? '예제는 가상 4층 연구동입니다. 내 IFC는 로컬 서버에서만 처리합니다.'
          : '가상 4층 연구동의 IFC 예제입니다. 개인 IFC 파일은 로컬 스튜디오에서 열 수 있습니다.',
      ) +
      btn(
        'site',
        placed ? '독립 모델로 돌아가기' : '지도에 가상 배치 ↗',
        'full',
      ) +
      (placed
        ? note(
            esc(names(id)) + ' · 중심 기준 · 가상 배치 · 주변 형상 일부 숨김',
          ) + range('yaw', '회전', yaw, 0, 360, 5, '°')
        : '') +
      `<label>층 선택<select id="level">${options([['', '전체 층'], ...bim.levels.map((v) => [v, v])], level)}</select></label>` +
      (!level ? range('explode', '층간 분리', explode, 0, 1, 0.01) : '') +
      '<div class="pair">' +
      btn('mep', '설비만', services ? 'active' : '') +
      btn('glass', '유리 숨김', open ? 'active' : '') +
      btn('fit', '맞춤') +
      '</div>' +
      `<label>부재 · ${objects.length} / ${model.objects.length}<select id="part">${options([['', '부재 검색 목록'], ...objects.map((o, k) => [k, o.userData.row.floor + ' · ' + o.userData.row.label])], '')}</select></label>` +
      '<div id="element"></div>' +
      btn('zoomElement', '선택 부재로 확대', 'full') +
      (localStudio
        ? note(
            'STEP .ifc · 최대 12 MB / 형상 부재 2,800개 / 꼭짓점 42만 개. 미변환 형상 ' +
              model.skipped +
              '개.',
          )
        : '') +
      (localStudio
        ? '<a class="download" href="/Lab04.ifc" download>예제 IFC 다운로드 ↓</a>'
        : '')
    const first =
      objects.find((o) => o.userData.row.kind === 'IfcUnitaryEquipment') ||
      objects[0]
    detail(first)
    if (first) $('part').value = objects.indexOf(first)
    if (!objects.length)
      $('bimStatus').textContent = '표시할 부재가 없습니다. 필터를 변경하세요.'
    bim.fit(objects)
  }
  async function readFile(file) {
    if (!file) return
    const status = $('bimStatus'),
      job = ++fileJob
    if (!localStudio) {
      status.textContent = 'Dubai Studio.command로 실행 후 열어 주세요.'
      return
    }
    if (file.size > 12000000) {
      status.textContent = '12 MB 이하 파일을 선택하세요.'
      return
    }
    status.textContent = '로컬 IFC 변환 중…'
    try {
      const res = await fetch('/ifc', {
        method: 'POST',
        body: file,
        headers: { 'X-Local-IFC': '1' },
      })
      const data = await res.json()
      if (!res.ok || !data.objects?.length)
        throw Error(data.error || '로컬 IFC 변환 서버가 필요합니다.')
      if (fileJob !== job || page !== 11) return
      bim.load(data)
      fileName = file.name
      placed = false
      level = ''
      services = open = false
      explode = 0
      render()
    } catch (err) {
      if (job === fileJob && page === 11)
        $('bimStatus').textContent = err.message
    }
  }
  function power() {
    loads = energy(date, temp, store)
    const { mix, before, after, forecast, delta, cap, total, used, error } =
      loads
    report = {
      synthetic: true,
      date,
      temp,
      storageHours: store,
      capacityMWh: cap,
      beforeMW: before,
      afterMW: after,
      forecastMW: forecast,
      storageMW: delta,
      maeMW: error,
      baselineMWh: total,
      afterMWh: used,
    }
    const peak = Math.max(...before),
      lower = Math.max(...after),
      h = Math.floor(hour)
    paintMap(
      mix.map((m) => [
        m.i,
        ramp(
          (m.profile.actual[h] *
            1000 *
            (optimized ? after[h] / before[h] : 1)) /
            85,
        ),
      ]),
    )
    sunLight(true)
    const line = (a, color, dash = '') =>
      `<polyline points="${a.map((v, i) => [i * 12, 104 - (100 * v) / peak].join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}"/>`
    setTitle(
      '냉방 피크 실험',
      clock(h) +
        '  /  ' +
        num((optimized ? after : before)[h]) +
        ' MW · 합성 부하',
    )
    $('legend').innerHTML = '<i class="spectrum"></i> 전력 밀도 0 – 85+ W/m²'
    $('panel').innerHTML =
      held(stat('기준 피크 MW', num(peak)), stat('운전 후 MW', num(lower))) +
      `<h4>최대 수요 ${pct(peak, lower)}% 감소 · 모의 결과</h4>
    <svg id="curve" viewBox="0 0 276 110"><path d="M0 54H276 M0 104H276" stroke="#324559"/>${line(before, '#ffac71')}${line(forecast, '#d0dcea', '2 3')}${line(after, '#61ead5')}<line x1="${h * 12}" x2="${h * 12}" y1="0" y2="104" stroke="#ffffff85"/></svg>
    <div class="tick"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    <div class="seriesKey"><b>● 기준</b> ‧‧ 예측 &nbsp; <em>● 축열 운전</em></div>` +
      '<div class="pair">' +
      btn('raw', '기준', !optimized ? 'active' : '') +
      btn('optimized', '축열 운전', optimized ? 'active' : '') +
      '</div>' +
      range('hour', zoneLabel(date), h, 0, 23) +
      range('temp', '가상 최고 기온', temp, 28, 48, 1, ' °C') +
      range('store', '저장 용량 · 피크 기준', store, 0, 2, 0.1, ' h') +
      dateSelect() +
      '<div class="impact">하루 총량 MWh<b>' +
      num(total, 0) +
      ' → ' +
      num(used, 0) +
      '</b></div>' +
      '<div class="impact">충전(+) / 방전(−) MW<b>' +
      num(delta[h]) +
      '</b></div>' +
      '<div class="impact">예측 평균 절대오차<b>' +
      num(error) +
      ' MW</b></div>' +
      note(
        pool.length +
          '개 형상 · 합성 72일로 학습한 최근접 이웃 예측. 냉열 저장 효율 88%, 총량은 손실로 증가할 수 있습니다. 실측·실제 제어와 무관합니다.',
      )
  }
  function render() {
    sight.leave()
    photo.close()
    study.leave()
    stopFlight()
    $('weather').hidden = page !== 7
    $('weather')
      .querySelectorAll('[data-sky]')
      .forEach((b) =>
        b.classList.toggle('active', +b.dataset.sky === lightingMode),
      )
    const scroll = $('work').scrollTop,
      used = again(document.activeElement)
    // A new date field would start at its first part again. Where the browser can move
    // the field without losing the keyboard, the one in use stays.
    const dated = $('panel').querySelector('input[type=date]:focus')
    if (dated && $('work').moveBefore) $('work').moveBefore(dated, null)
    if (page !== 11) bim.place(scene, null, 0)
    if (page !== 18 && lastPage === 18) {
      U.sun.value.copy(original)
      model.updateSun(null, true)
    }
    mass.visible = dot.visible = plate.visible = false
    U.omitted.value = U.pick.value = U.isolate.value = -1
    U.siteMask.value.z = 0
    U.cut.value = 10000
    model.grove.visible = true
    model.far.visible = !regional || (page === 7 && view !== 'section')
    paintMap()
    $('context').innerHTML =
      '<small>OPEN CITY &nbsp; / &nbsp; ' +
      codes[pages.indexOf(page)] +
      '</small><h3>' +
      tabs[pages.indexOf(page)] +
      '</h3>'
    if (page === 7 || page === 18)
      $('context').insertAdjacentHTML(
        'beforeend',
        '<div class="placeTools">' +
          btn('findPlace', '⌕ &nbsp;건물 검색') +
          btn('pinPlace', '☆ &nbsp;관심 시점') +
          '</div>',
      )
    $('labTabs')
      .querySelectorAll('button')
      .forEach((b) => b.classList.toggle('active', +b.dataset.page === page))
    if (lastPage !== page) requestAnimationFrame(showTab)
    if (page === 7 || page === 8) {
      if (page === 8 && (!U.sun.value.equals(original) || lastPage !== 8)) {
        U.sun.value.copy(original)
        model.updateSun(null, true)
      }
      if (page === 7) atmosphere()
      else U.day.value = 0.19
    }
    ;[showFloor, findViews, solarStudy, whatIf, showBim, power, showStudy][
      pages.indexOf(page)
    ]()
    if (page !== 11)
      $('panel').insertAdjacentHTML(
        'beforeend',
        btn('report', '분석 결과 저장 · JSON ↓', 'full') +
          (page === 7 ? btn('cameraMap', '카메라 시야 분석용 지도 저장 · JSON ↓', 'full') +
            (!relief ? btn('cameraImport', '카메라 시야 분석 결과 열기', 'full') : '') : ''),
      )
    lastPage = page
    $('work').scrollTop = scroll
    if (dated) {
      const fresh = $('panel').querySelector('input[type=date]')
      if (dated.isConnected && fresh) {
        fresh.parentNode.moveBefore(dated, fresh)
        fresh.remove()
      } else dated.remove()
    }
    if (used) $('panel').querySelector(used)?.focus({ preventScroll: true })
    history.replaceState(
      null,
      '',
      '#lab/' +
        page +
        '/' +
        id +
        (regional ? '/' + region.id : '') +
        (relief ? '/relief' : ''),
    )
    geoChanged = true
  }
  let lastPage = 0
  // The names have their final width once they are in the chosen language.
  function showTab() {
    $('labTabs')
      .querySelector('.active')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }
  new MutationObserver(showTab).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang'],
  })
  function reset() {
    if (sight.active) return sight.reset()
    if (page === 18) {
      study.state.percent = 50
      render()
      return
    }
    if (page === 7) move()
    else if (page === 11) bim.fit(objects)
    else if (!regional && (page === 9 || page === 10))
      pose([731, 1350, 1262], [0, 20, 80], 52)
    else showOverview()
  }
  function go(next) {
    clearInterval(timer)
    timer = null
    placing = false
    fileJob++
    page = next
    controls.maxPolarAngle = page === 11 ? Math.PI : Math.PI * 0.495
    controls.maxDistance = page === 11 ? 50000 : 3500
    if (page === 11) {
      pose([30, 22, 24], [0, 5, 0], 42)
    } else {
      placed = false
      if (page !== 7 && page !== 18) reset()
    }
    $('work').scrollTop = 0
    render()
  }
  function updateField(e) {
    const k = e.target.id,
      v = e.target.value
    if (page === 18 && ['minView', 'minSun', 'studyHeight'].includes(k)) {
      if (k === 'studyHeight') study.state.site.h = +v
      else study.state[k] = +v
      render()
      return
    }
    if (k === 'quality') {
      quality = +v
      try {
        localStorage.setItem('open-city.quality', v)
      } catch {}
      resize()
      return
    }
    if (k === 'ifcFile') {
      readFile(e.target.files[0])
      e.target.value = ''
      return
    }
    if (k === 'building') {
      select(+v)
      return
    }
    if (k === 'part') {
      detail(v === '' ? null : objects[+v])
      return
    }
    if (k === 'level') level = v
    else if (k === 'shadeOnly') criteria.shade = e.target.checked
    else if (k === 'floor') floor = +v
    else if (k === 'date') {
      if (
        !v ||
        !e.target.validity.valid ||
        !Number.isFinite(Date.parse(v + 'T00:00:00Z'))
      )
        return
      date = v
    } else if (k === 'hour') hour = +v
    else if (k === 'temp') temp = +v
    else if (k === 'store') store = +v
    else if (k === 'yaw') yaw = +v
    else if (k === 'explode') explode = +v
    else if (k in plan) plan[k] = +v
    else if (k in criteria) criteria[k] = +v
    else return
    render()
  }
  lab.onchange = e => { if (!e.target.closest('#sightStudy')) updateField(e) }
  lab.oninput = (e) => {
    const el = e.target
    if (el.type !== 'range' || el.closest('#sightStudy')) return
    $(el.id + 'Val').textContent =
      el.id === 'hour' ? clock(+el.value) : el.value
    if (el.id === 'floor' && page === 7) {
      floor = +el.value
      if (view === 'window') move()
      const o = eye(id, floor, dir)
      dot.position.set(...o.slice(0, 3))
      if (view === 'section') {
        U.cut.value = o[1]
        plate.position.y = o[1]
        move()
      }
    }
  }
  lab.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const k = b.id,
      d = b.dataset
    if (k === 'findPlace' || k === 'pinPlace') {
      showLibrary({
        save: k === 'pinPlace',
        page,
        id,
        feature: B[id][0],
        title: names(id),
        floor,
        dir,
        light: lightingMode,
        date,
        hour,
        targets: [...landmarks],
        study: page === 18 ? structuredClone(study.state) : null,
        select(i) {
          select(i)
          $('work').scrollTop = 0
        },
      })
      return
    }
    if (k === 'floorStudy' || k === 'importSite') {
      study.load(k === 'importSite' ? plan : null)
      go(18)
      return
    }
    if (page === 18) {
      if (k === 'floorReport') return study.preview()
      if (k === 'floorCsv') return study.download()
      if (k === 'editSite') {
        Object.assign(plan, study.state.site, { mode: 'add', active: true })
        go(10)
        return
      }
      if (d.exposure) study.state.show = d.exposure
      else if (d.floorPick) floor = +d.floorPick
      else if (k === 'firstFit') floor = report.matches[0]
      else if (k === 'ahead') study.center(id, dir)
      if (d.exposure || d.floorPick || k === 'firstFit' || k === 'ahead') {
        render()
        return
      }
    }
    if (k === 'viewLink') {
      const url = new URL(location.pathname, location.origin)
      url.hash = [
        'lab',
        7,
        id,
        region.id,
        skies[lightingMode],
        floor,
        dir,
      ].join('/')
      const fallback = () => {
        const field = document.createElement('input')
        field.readOnly = true
        field.value = url.href
        field.setAttribute('aria-label', '층별 전망 링크')
        b.replaceWith(field)
        field.select()
      }
      if (!navigator.clipboard?.writeText) return fallback()
      navigator.clipboard.writeText(url.href).then(() => {
        b.textContent = '링크 복사 완료'
        setTimeout(() => (b.textContent = '층·방향·조명 링크 복사'), 1700)
      }, fallback)
      return
    }
    if (k === 'hillFlight') {
      location.hash = '#lab/7/' + id + '/' + region.id + '/relief'
      return
    }
    if (k === 'compareNew')
      return $('labTabs').querySelector('[data-page="18"]').click()
    if (k === 'districtFlight') return photo.fly(id)
    if (k === 'multiPhoto') return multiPhoto()
    if (k === 'photoFlight') return photo.open()
    if (d.sky !== undefined) {
      lightingMode = +d.sky
      $('weather')
        .querySelectorAll('[data-sky]')
        .forEach((el) => el.classList.toggle('active', el === b))
      atmosphere()
      geoChanged = true
      return
    }
    if (k === 'orbit') {
      if (orbit) {
        stopFlight()
        return
      }
      view = 'overview'
      render()
      orbit = true
      flightTime = 0
      route = cruise(cam.position.toArray(), B)
      lastOrbit = performance.now()
      b.classList.add('active')
      b.textContent = 'Ⅱ 정지'
      return
    }
    if (k === 'setA' || k === 'setB') {
      const [a, c] = landmarks
      if (k === 'setA') setLandmarks(id, id === c ? a : c)
      else setLandmarks(id === a ? c : a, id)
      saved = null
      dir = direction(id)
      render()
      return
    }
    if (k === 'cameraStudy') return enterSight()
    if (k === 'cameraImport') {
      stopFlight()
      return sight.pick(B[id].slice(2,4))
    }
    if (k === 'cameraMap') return saveCameraMap(region, B[id].slice(2, 4))
    if (k === 'report') {
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                study: codes[pages.indexOf(page)],
                region: {
                  id: region.id,
                  lat: region.lat,
                  lon: region.lon,
                  widthMeters: region.width,
                  utcOffsetHours: offset(date),
                  source: region.source,
                  [tiled ? 'targetSceneIds' : 'targetWays']: regional
                    ? landmarks.map((i) => B[i][0])
                    : undefined,
                },
                attribution:
                  (tiled ? 'OpenFreeMap · © OpenMapTiles · ' : '') +
                  '© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',
                note: 'Approximate simulation only. Not measured results.',
                ...report,
              },
              null,
              2,
            ),
          ],
          { type: 'application/json' },
        ),
      )
      const a = document.createElement('a')
      a.href = url
      a.download = region.id + '-' + page + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      return
    }
    if (d.page === '18' && page !== 18)
      study.load(page === 10 && plan.mode === 'add' ? plan : null)
    if (d.page) {
      view = 'overview'
      go(+d.page)
      return
    }
    if (d.result) {
      const q = results[+d.result]
      id = q.i
      floor = q.f
      dir = q.dir
      view = 'window'
      go(7)
      return
    }
    if (d.dir) dir = +d.dir
    else if (k === 'windowView') view = 'window'
    else if (k === 'sectionView') view = 'section'
    else if (k === 'focus') view = 'focus'
    else if (k === 'saveView')
      saved = { id, floor, dir, v: visibility(eye(id, floor, dir)) }
    else if (k === 'recall') {
      ;({ id, floor, dir } = saved)
      view = 'window'
    } else if (k === 'toBim') {
      placed = true
      explode = 0
      go(11)
      return
    } else if (k === 'site') {
      placed = !placed
      explode = placed ? 0 : 0.42
    } else if (k === 'recenter') {
      reset()
      return
    } else if (k === 'runSun') {
      if (timer) {
        clearInterval(timer)
        timer = null
      } else
        timer = setInterval(() => {
          hour = (hour + 0.5) % 24
          render()
        }, 650)
    } else if (k === 'add' || k === 'remove') {
      plan.mode = k
      placing = false
      plan.active = true
    } else if (k === 'place') placing = !placing
    else if (k === 'before' || k === 'after') plan.active = k === 'after'
    else if (k === 'import') {
      $('ifcFile').click()
      return
    } else if (k === 'demo') {
      fileJob++
      bim.load()
      fileName = 'Lab 04 · 가상 연구동'
      level = ''
      placed = false
      explode = 0.42
      services = false
      open = true
    } else if (k === 'mep') services = !services
    else if (k === 'glass') open = !open
    else if (k === 'fit') {
      bim.fit(objects)
      return
    } else if (k === 'zoomElement') {
      if ($('part').value !== '') bim.fit([objects[+$('part').value]])
      return
    } else if (k === 'raw' || k === 'optimized') optimized = k === 'optimized'
    else return
    render()
  }
  let down
  el.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY]
  })
  el.addEventListener('pointerup', (e) => {
    if (
      page === 18 ||
      sight.active ||
      photo.active ||
      !down ||
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5
    )
      return
    const rect = el.getBoundingClientRect()
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      cam,
    )
    if (page === 11) {
      const obj = ray.intersectObjects(objects, false)[0]?.object
      if (obj) {
        detail(obj)
        $('part').value = objects.indexOf(obj)
      }
      return
    }
    if (page === 10 && placing) {
      const p = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), 0),
        new T.Vector3(),
      )
      if (p) {
        plan.x = Math.round(Math.min(1280, Math.max(-1280, p.x)))
        plan.z = Math.round(Math.min(1280, Math.max(-1280, p.z)))
        placing = false
        plan.active = true
        render()
      }
      return
    }
    const hit = ray.intersectObject(model.city)[0]
    if (!hit) return
    const i = model.city.geometry.attributes.meta.getZ(hit.face.a)
    if (page === 7 && view === 'section') return
    if (page === 7 || page === 9 || page === 10) select(i)
    else {
      id = i
      floor = Math.min(38, floors(i))
      dir = direction(i)
      view = 'focus'
      go(7)
    }
  })
  if (parts[4] === 'saved') {
    try {
      const item = await getBookmark(parts[5])
      if (
        !item ||
        item.city !== region.id ||
        item.page !== page ||
        item.feature !== B[id][0] ||
        item.floor > floors(id)
      )
        throw Error('Stale view')
      floor = item.floor
      dir = item.dir
      lightingMode = item.light
      date = item.date
      hour = item.hour
      if (regional) setLandmarks(...item.targets)
      view = 'window'
      if (page === 18) Object.assign(study.state, item.study)
    } catch {
      alert(
        words(
          '저장한 시점을 불러올 수 없습니다.',
          'This view is no longer available.',
          '保存した視点を開けません。',
        ),
      )
    }
  }
  go(page)
  if (parts[4] === 'sight' && dynamicSight && !relief && page === 7) enterSight()
  else if (parts[4] === 'views' && regional && page === 7) multiPhoto()
  else if (parts[4] === 'verify' && region.id === 'sin' && page === 7)
    photo.open('verify')
  else if (parts[4] === 'photo' && region.id === 'sin' && page === 7)
    photo.open(true)
  else if (parts[4] === 'skyline' && page === 7 && region.id === 'sin')
    photo.open('skyline')
  else if (relief || (parts[4] === 'flight' && page === 7)) {
    photo.fly(id)
  }
  requestAnimationFrame(animate)
}
