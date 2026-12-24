import { roleReview } from './roleReview.js'
import { cellTrial } from './cellTrial.js'
import { screeningTour } from './screeningTour.js'
import { diagnose, explain } from './diagnosis.js'
import { cinema } from './civicCinema'
import { neighborhood, localViews } from './neighborhood.js'
import { renderBrief, roles } from './brief.js'
import { heatLab } from './heat.js'
import data from '../data/civic.json'
import { region, map } from './region'
import { blocked, sun } from './analysis'
import { samplePaths, evaluate, suggest, radius, dist } from './access'
import { syncTheme, isLight } from './theme'
import { languages, words } from './locale.js'
import { Vector3 } from 'three'
// Building names in OpenStreetMap that are written in Korean only.
const towers = {
  롯데월드타워: ['Lotte World Tower', 'ロッテワールドタワー'],
  롯데월드몰: ['Lotte World Mall', 'ロッテワールドモール'],
  롯데월드: ['Lotte World', 'ロッテワールド'],
  롯데호텔월드: ['Lotte Hotel World', 'ロッテホテルワールド'],
  잠실롯데캐슬골드: ['Castle Gold', 'キャッスルゴールド'],
  KT송파빌딩: ['KT Songpa Building', 'KT松坡ビル'],
  '향군타워 A동': ['Hyanggun Tower A', '郷軍タワー A棟'],
  '향군타워 B동': ['Hyanggun Tower B', '郷軍タワー B棟'],
  '소피텔 앰배서더': ['Sofitel Ambassador', 'ソフィテル'],
  타워730: ['Tower 730', 'タワー730'],
  잠실시그마타워: ['Jamsil Sigma Tower', '蚕室シグマタワー'],
  '도쿄도청 제1본청사': ['Tokyo City Hall', '東京都庁第一本庁舎'],
  '도쿄도청 제2본청사': ['Tokyo City Hall No. 2', '東京都庁第二本庁舎'],
  '신주쿠 센터 빌딩': ['Shinjuku Center Bldg', '新宿センタービル'],
  모드학원: ['Cocoon Tower', 'コクーンタワー'],
  '손포 재팬': ['Sompo Japan', '損保ジャパン'],
  '신주쿠 아이랜드 타워': ['Shinjuku I-Land Tower', '新宿アイランドタワー'],
  '신주쿠 오크 타워': ['Shinjuku Oak Tower', '新宿オークタワー'],
  '게이오 플라자 호텔': ['Keio Plaza Hotel', '京王プラザホテル'],
  'KDDI 빌딩': ['KDDI Building', 'KDDIビル'],
  '신주쿠 NS 빌딩': ['Shinjuku NS Building', '新宿NSビル'],
  '힐튼 도쿄': ['Hilton Tokyo', 'ヒルトン東京'],
  스카이파크: ['SkyPark', 'スカイパーク'],
  '마리나 베이 샌즈 타워 1': ['Marina Bay Sands 1', 'サンズ タワー1'],
  '마리나 베이 샌즈 타워 2': ['Marina Bay Sands 2', 'サンズ タワー2'],
  '마리나 베이 샌즈 타워 3': ['Marina Bay Sands 3', 'サンズ タワー3'],
}
export function openCivic({ model, cam, renderer, paint, el }, mode) {
  const tongue = document.documentElement.lang,
    en = tongue !== 'ko',
    t = words
  const names = {
    sel: t('서울 · 잠실', 'Seoul · Jamsil', 'ソウル・蚕室'),
    tyo: t('도쿄 · 신주쿠', 'Tokyo · Shinjuku', '東京・新宿'),
    nyc: t(
      '뉴욕 · 미드타운',
      'New York · Midtown',
      'ニューヨーク・ミッドタウン',
    ),
    sin: t(
      '싱가포르 · 마리나 베이',
      'Singapore · Marina Bay',
      'シンガポール・マリーナベイ',
    ),
  }
  const cats = {
    transit: [t('대중교통', 'Transit', '公共交通'), '#54baff', 'T'],
    public: [t('편의시설', 'Amenities', '生活施設'), '#ffda81', 'i'],
    park: [t('공원·놀이터', 'Parks', '公園・遊び場'), '#7ce7a1', 'P'],
    health: [t('의료·약국', 'Health', '医療・薬局'), '#ff8fa9', '+'],
    school: [t('교육·도서관', 'Education', '教育・図書館'), '#c8abff', 'E'],
    shop: [t('상점·시장', 'Shops', '店・市場'), '#ffae69', 'S'],
  }
  const labels = t(
    '버스 정류장|지하철 입구|슈퍼마켓|자전거 대여|백화점|편의점|벤치|화장실|쇼핑몰|유치원|공원|의원|놀이터|대학교|도서관|학교|병원|약국|음수대|의원|정원|대학|비가림 시설',
    '',
    'バス停|地下鉄の入口|スーパー|自転車の貸し出し|百貨店|コンビニ|ベンチ|トイレ|ショッピングモール|幼稚園|公園|診療所|遊び場|大学|図書館|学校|病院|薬局|水飲み場|医院|庭園|短期大学|雨よけ',
  ).split('|')
  const types =
    'bus_stop subway_entrance supermarket bicycle_rental department_store convenience bench toilets mall kindergarten park clinic playground university library school hospital pharmacy drinking_water doctors garden college shelter'.split(
      ' ',
    )
  const id = region.id,
    { width, lat, lon } = region,
    source = data[id]
  if (!source) {
    location.replace('#lab/7/12/sel/civic')
    return
  }
  let diagnosis, highlight
  const targetMode = location.hash.split('/')[5]
  let workspace =
    mode === 'citizen' && ['manage', 'field'].includes(targetMode)
      ? targetMode
      : null
  let review
  let local = false
  let role = roles.includes(mode) ? mode : null
  let lastRole =
    role ||
    (mode === 'policy' ? 'planner' : mode === 'flood' ? 'response' : 'citizen')
  let policy = mode === 'policy',
    volume = false,
    tool = '',
    active = null,
    selected = null,
    sites = [],
    cells,
    totals,
    solar,
    daylight,
    places = source.places.map(([x, z, kind, ko, english, type, ref]) => ({
      x,
      z,
      kind,
      code: type,
      // The first name is the local one: Japanese in Tokyo.
      name: (en && !(tongue === 'ja' && id === 'tyo') ? english : ko) || ko,
      type: labels[types.indexOf(type)] || type.replaceAll('_', ' '),
      ref,
    }))
  const points = samplePaths(source.paths, places, width, (p) =>
    blocked([p.x, 1.5, p.z], 0.001, 0.01, 0.001),
  )
  const root = document.createElement('section')
  root.id = 'civic'
  root.setAttribute('translate', 'no')
  const $ = (k) => root.querySelector('#cv' + k)
  // A plan stays in the address with its day and hour, so a reload or a copied
  // link shows the same sites and the same figures.
  const plan = () =>
    sites.length
      ? '/' +
        [
          sites
            .map((s) => [s.type, s.x.toFixed(2), s.z.toFixed(2)].join('~'))
            .join('_'),
          date(),
          time(),
        ].join('/')
      : ''
  const link = (key = id, m = policy ? 'policy' : 'civic') =>
    '#lab/7/12/' + key + '/' + m + (m === 'policy' && key === id ? plan() : '')
  const fmt = (v) => Math.round(v).toLocaleString('en-US') + ' m'
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 + '%' : '—')
  const coords = (p) => [
    (lat - p.z / 111320).toFixed(5),
    (lon + p.x / (111320 * Math.cos((lat * Math.PI) / 180))).toFixed(5),
  ]
  const kinds = Object.keys(cats),
    visible = new Set(['transit', 'park', 'public'])
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: region.zone,
  }).format(new Date())
  root.innerHTML = `<div class="cvHead"><a class="cvHome" href="#">${t('← 처음으로', '← Home', '← 最初へ')}</a><button id="cvOverview">${t('<span class="cvWide">도시&nbsp;</span>요약', 'Overview', '概要')}</button><button id="cvFilm">3D ▶</button><select id="cvCity" aria-label="${t('지역', 'District', '地域')}">${Object.entries(
    names,
  )
    .map(([k, n]) => '<option value="' + k + '">' + n + '</option>')
    .join(
      '',
    )}</select><label class="cvLang"><span aria-hidden="true">${tongue.toUpperCase()}</span><select id="cvTongue" aria-label="${t('언어', 'Language', '言語')}">${Object.entries(
    languages,
  )
    .map(
      ([k, name]) =>
        `<option value="${k}" lang="${k}"${k === tongue ? ' selected' : ''}>${name}</option>`,
    )
    .join('')}</select></label><button class="themeSwitch"></button></div>
 <div class="cvLayout"><div id="cvStage">
 <canvas id="cvMap" aria-label="${t('보행로와 시설 지도', 'Walks and amenities', '歩道と施設の地図')}"></canvas>
 <div class="cvBar"><select id="cvMetric" aria-label="${t('지도에 칠할 값', 'Layer', '地図に塗る値')}"><option value="shade">${t('보행로 그늘', 'Path shade', '歩道の日陰')}</option><option value="transit">${t('교통 접근성', 'Transit access', '公共交通への近さ')}</option><option value="public">${t('편의 접근성', 'Amenity access', '生活施設への近さ')}</option><option value="cool">${t('가상 쉼터', 'Trial centers', '仮の涼み所')}</option></select><button id="cvGrid" aria-pressed="true">${t('50m 격자', '50 m grid', '50 m格子')}</button><button id="cvVolume">3D</button></div>
 <div id="cvScenario"></div><div class="cvZoom"><button id="cvPlus" aria-label="${t('확대', 'Zoom in', '拡大')}">＋</button><button id="cvMinus" aria-label="${t('축소', 'Zoom out', '縮小')}">−</button><button id="cvFit" aria-label="${t('전체 보기', 'Fit', '全体を見る')}">⌂</button></div><button id="cvBefore"></button><div id="cvKey"></div><a id="cvCredit" target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a></div>
 <div id="cvPanel"><div id="cvBrief" hidden></div>
 <div class="cvTabs"><button id="cvDiscover">${t('동네', 'Local', '地域')}</button><button id="cvExplore" >${t('시민 탐색', 'Explore', '地図')}</button><button id="cvPolicy">${t('정책 실험', 'Policy', '政策ラボ')}</button><button id="cvSun">${t('폭염', 'Heat', '猛暑')}</button><button id="cvRain">${t('침수', 'Flood', '浸水')}</button></div>
 <div id="cvLocal" hidden></div><button id="cvNext" hidden></button><div id="cvHeat"></div><h2 id="cvTitle"></h2><div id="cvStats"></div>
 <section id="cvPlan"><div class="cvPair"><button id="cvShade">${t('＋ 그늘막', '＋ Canopy', '＋ 日よけ')}</button><button id="cvCool">${t('＋ 무더위쉼터', '＋ Cooling center', '＋ 涼み所')}</button></div>
 <p id="cvHelp"></p><div class="cvPair"><button id="cvSuggest">${t('후보지 자동 추가', 'Suggest & add', '候補地を自動で追加')}</button><button id="cvUndo">${t('실행 취소', 'Undo', '元に戻す')}</button></div>
 <div id="cvImpact" aria-live="polite"></div>
 <div class="cvPair"><button id="cvPrint">${t('보고서 · PDF', 'Report · PDF', '報告書・PDF')}</button><button id="cvJson">JSON ↓</button><button id="cvClear">${t('초기화', 'Reset', '初期化')}</button></div></section>
 <button id="cvFocus"></button>
 <div id="cvInfo" aria-live="polite"></div>
 <section class="cvTime"><h3>${t('현지 시각 · 가상 날씨', 'Local time · Scenario', '現地時刻・仮の天気')} <b id="cvPhase"></b></h3>
 <div class="cvPair"><input type="date" id="cvDate" aria-label="${t('날짜', 'Date', '日付')}" value="2026-07-15" min="2000-01-01" max="2100-12-31"><select id="cvWeather" aria-label="${t('가상 날씨', 'Weather', '仮の天気')}"><option value="sun">${t('맑음', 'Sunny', '晴れ')}</option><option value="heat">${t('폭염 가정', 'Extreme heat', '猛暑を仮定')}</option><option value="rain">${t('강우 가정', 'Rain', '雨を仮定')}</option></select></div>
 <label><output id="cvClock"></output><input id="cvHour" type="range" min="0" max="23.75" value="14" step=".25"></label>
 <div id="cvEvent"></div>
 <div class="cvPair"><select id="cvStart" aria-label="${t('행사 시작 시각', 'Event start', 'イベントの開始時刻')}">${Array.from({ length: 22 }, (_, h) => '<option value="' + h + '" ' + (h === 17 ? 'selected' : '') + '>' + String(h).padStart(2, '0') + ':00 ' + t('시작', 'start', '開始') + '</option>').join('')}</select><select id="cvDuration" aria-label="${t('행사 길이', 'Duration', 'イベントの長さ')}">${[1, 2, 3].map((h) => '<option ' + (h === 3 ? 'selected' : '') + ' value="' + h + '">' + h + t('시간', ' h', '時間') + '</option>').join('')}</select></div><p id="cvWeatherNote"></p></section>
 <section><h3>${t('생활시설', 'Local places', '生活施設')} · ${places.length}</h3>
 <div id="cvLayers">${kinds.map((k) => '<button data-kind="' + k + '"><i style="background:' + cats[k][1] + '"></i>' + cats[k][0] + ' ' + places.filter((p) => p.kind === k).length + '</button>').join('')}</div>
 <input type="search" id="cvSearch" placeholder="${t('시설 이름 또는 종류 검색', 'Search name or type', '施設の名前か種類で検索')}"><div id="cvResults"></div></section>
 <details><summary>${t('데이터 출처와 계산 한계', 'Sources and limitations', 'データの出典と計算の限界')}</summary>
 <p>${t('2026-12-18 보관 OSM 자료 · 형상', 'OSM snapshot archived 2026-12-18 · shapes', '2026-12-18に保存したOSMの資料・形')} ${map.b.length} · ${t('높이 추정', 'Height inferred', '高さは推定')} ${map.b.filter((b) => b[6] !== 0).length}. ${t('지도 누락, 경계 밖 시설과 수목, 운영 시간은 반영하지 않습니다. 시설 0건은 자료 없음입니다. 그늘은 지상 1.5m에서 건물만 고려합니다. 접근성은 직선 150m 기준이며 경로·인구·실제 수용력을 뜻하지 않습니다.', 'Missing data, off-map features, trees and opening hours are excluded. Zero records means unknown. Shade uses buildings at 1.5 m above ground. Access uses a 150 m radius, without routing, population or capacity data.', '地図の欠け、範囲の外の施設と樹木、営業時間は含みません。施設0件は資料なしを意味します。日陰は地上1.5 mで建物だけを考えます。近さは直線150 mが基準で、経路、人口、実際の収容力は表しません。')}</p></details>
 <a href="#lab/7/12/${id}">${t('건물별 3D 분석 열기 ↗', 'Open 3D building studies ↗', '建物ごとの3D分析を開く ↗')}</a>
 </div></div>`
  document.body.append(root)
  // Changing the language keeps the view that is open.
  let view = link()
  const keep = (path) => {
    view = path
  }
  $('Tongue').onchange = ({ target }) => {
    location.href = '?lang=' + target.value + view
    target.value = tongue
  }
  syncTheme()
  const stage = $('Stage'),
    canvas = $('Map'),
    g = canvas.getContext('2d')
  stage.prepend(el)
  el.hidden = true
  $('City').value = id
  $('City').onchange = (e) =>
    (location.hash = link(
      e.target.value,
      workspace
        ? 'citizen/' + workspace
        : role ||
            (local
              ? district.path
              : heat.flood
                ? 'flood'
                : heat.active
                  ? 'heat'
                  : undefined),
    ))
  const time = () => Number($('Hour').value)
  const date = () => $('Date').value
  const weather = () => $('Weather').value
  const metric = () => $('Metric').value
  const district = neighborhood({
    box: $('Local'),
    id,
    source,
    points,
    t,
    refresh,
    zone: region.zone,
  })
  const heat = heatLab({
    box: $('Heat'),
    region,
    map,
    source,
    points,
    t,
    refresh,
    save: () => $('Json').click(),
    frame: (pair) => {
      zoom = 1
      focus = { x: 0, z: 0 }
      if (pair.length === 2) {
        const [a, b] = pair
        zoom = Math.min(3, Math.max(1, width / (dist(a, b) * 3)))
        focus = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
      }
      draw()
    },
    info: (s) => ($('Info').textContent = s),
    apply: (day, h) => {
      $('Date').value = day
      $('Hour').value = h
      recalc()
    },
    reset: () => {
      before = volume = policy = false
      tool = ''
      active = selected = null
      $('Metric').value = 'shade'
    },
  })
  const player = cinema({
    source,
    places,
    root,
    stage,
    region,
    map,
    model,
    renderer,
    cam,
    paint,
    el,
    points,
    t,
    name: names[id],
    returnToMap(edit, routeKey) {
      if (edit === 'transit' || edit === 'walk' || edit === 'event')
        showLocal({ transit: 1, walk: 2, event: 3 }[edit])
      else if (edit === 'shade' || edit === 'flood') {
        role = null
        local = false
        volume = false
        if (edit === 'flood') {
          heat.open('flood')
          root.querySelector('[data-step="3"]').click()
        } else choose('shade')
        $('Panel').scrollTop = 0
      }
      if (edit === 'transit') {
        const line = root.querySelector('#nbLine')
        line.value = routeKey
        line.onchange()
      }
      if (!edit && location.hash.includes('/cinema'))
        history.replaceState(null, '', link())
      refresh()
    },
  })
  function enterCinema(initial) {
    const data = district.snapshot()
    player.open({
      data,
      date: date(),
      sites,
      flood: heat.rainSnapshot,
      mode:
        initial ||
        (local
          ? ['walk', 'transit', 'walk', 'event'][data.mode]
          : heat.flood
            ? 'flood'
            : role === 'citizen'
              ? 'transit'
              : 'shade'),
    })
  }
  $('Film').onclick = () => {
    screening?.stop()
    enterCinema()
  }
  function recalc() {
    solar = sun(date(), time())
    daylight = solar[1] > 0
    for (const p of points)
      p.shade =
        daylight && blocked([p.x, 1.5, p.z], ...solar.map((v) => v * 4500))
    refresh()
  }
  let scale,
    cx,
    cy,
    grid = true,
    zoom = 1,
    focus = { x: 0, z: 0 },
    before = false
  const vacant = () =>
    ['transit', 'public'].includes(metric()) &&
    !places.some((p) => p.kind === metric())
  const empty = () => vacant() || (metric() === 'shade' && !daylight)
  const good = (p) =>
    metric() === 'shade'
      ? p.shade || (!before && p.added)
      : metric() === 'cool'
        ? !before && p.cool
        : p[metric()]
  const reach = (c) =>
    before && metric() === 'cool'
      ? 0
      : c[metric()] + (metric() === 'shade' && !before ? c.added : 0)
  const coord = (x, z) => [cx + x * scale, cy + z * scale]
  function draw() {
    if (player.active) return
    const w = stage.clientWidth,
      h = stage.clientHeight,
      dpr = Math.min(2, devicePixelRatio)
    if (!w || !h) return
    // Only leave room for what is laid over the map: a chip or the layer bar
    // on top, the legend below and, on phones, the zoom buttons on the right.
    const phone = w < 480,
      top = workspace || (role && !heat.flood) ? 14 : 56,
      high = h - top - 61,
      side = phone ? 37 : 0,
      base = Math.min(w - 22 - side, high) / width
    scale = base * zoom
    const clamp = (f, l) =>
      Math.sign(f) *
      Math.min(Math.abs(f) * scale, Math.max(0, (width * scale - l) / 2))
    cx =
      (w - side * Math.max(0, 1 - (zoom - 1) * 2)) / 2 - clamp(focus.x, w - 22)
    cy = top + high / 2 - clamp(focus.z, high)
    root.querySelector('.cvZoom').hidden = volume
    $('Before').hidden = volume || !sites.length || !policy
    $('Before').textContent = before
      ? t('설치 후 보기', 'Show proposal', '設置後を見る')
      : t('설치 전 보기', 'Show baseline', '設置前を見る')
    $('Before').setAttribute('aria-pressed', before)
    $('Plus').disabled = zoom >= 4
    $('Minus').disabled = zoom === 1
    canvas.width = w * dpr
    canvas.height = h * dpr
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const light = !!workspace || isLight(),
      mint = light ? '#007e70' : '#58f6cf',
      hot = weather() === 'heat' ? '#ff6454' : light ? '#b04d10' : '#ffad67'
    const c = coord(-width / 2, -width / 2),
      size = width * scale
    function circle(x, y, r, color, border) {
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fillStyle = color
      g.fill()
      if (border) {
        g.strokeStyle = border
        g.lineWidth = 1.3
        g.stroke()
      }
    }
    function label(text, x, y, color, font = 11) {
      g.font = '600 ' + font + 'px system-ui'
      g.textAlign = 'center'
      g.fillStyle = color
      g.fillText(text, x, y + font * 0.34)
    }
    el.hidden = !volume
    canvas.style.cursor = volume ? 'default' : tool ? 'crosshair' : 'pointer'
    if (volume) {
      renderer.setPixelRatio(Math.min(1.5, dpr))
      renderer.setSize(w, h, false)
      cam.aspect = w / h
      cam.fov = 51
      cam.near = 2
      cam.far = 35000
      cam.position.set(
        width * 0.26,
        width * 0.93,
        width * (w < h ? 1.55 : 0.92),
      )
      cam.lookAt(0, 125, 0)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      const U = model.U
      U.civicLens.value = 1
      U.sun.value.fromArray(solar)
      U.day.value = daylight ? Math.min(0.95, solar[1] * 1.4) : -1
      model.updateSun(null, true)
      paint()
      if (!before)
        sites.forEach((s, i) => {
          const q = new Vector3(s.x, 7, s.z).project(cam),
            x = (w * (q.x + 1)) / 2,
            y = (h * (1 - q.y)) / 2
          circle(x, y, 11, '#b4f9e3', '#10243a')
          label(i + 1, x, y, '#112235')
        })
      $('Key').textContent = t(
        '태양 위치 · 3D 참고 화면 / 배치는 2D에서',
        '3D sun study · Switch to 2D to place sites',
        '太陽の位置・3Dの参考画面／配置は2Dで行います',
      )
      return
    }
    g.save()
    g.beginPath()
    g.rect(8, top - 6, w - 16, high + 12)
    g.clip()
    g.beginPath()
    g.rect(...c, size, size)
    g.clip()
    g.fillStyle = light ? '#e2ebed' : '#152a3d'
    g.fillRect(...c, size, size)
    function line(p, fill, stroke, l = 1, offset = 0) {
      g.beginPath()
      for (let i = 0; i < p.length; i += 2) {
        const [x, y] = coord(p[i], p[i + 1])
        g.lineTo(x, y - offset)
      }
      if (fill) {
        g.closePath()
        g.fillStyle = fill
        g.fill()
      }
      if (stroke) {
        g.strokeStyle = stroke
        g.lineWidth = l
        g.stroke()
      }
    }
    for (const p of map.parks) line(p, light ? '#b3dac5' : '#204d49')
    for (const p of map.w) line(p, light ? '#99cde6' : '#15486a')
    for (const [d, p] of map.t)
      line(p, null, light ? '#ffffff' : '#324659', Math.max(1, d * scale))
    for (const b of map.b) {
      const lift = Math.min(5, b[4] * 0.035) * scale
      line(b[7], light ? '#b3c3c9' : '#0c1c2d')
      line(
        b[7],
        light ? '#cedce1' : '#294258',
        light ? '#a9bec6' : '#425970',
        0.65,
        lift,
      )
    }
    const n = Math.ceil(width / 50)
    for (const cell of cells.values()) {
      const x = c[0] + (cell.id % n) * 50 * scale,
        y = c[1] + Math.floor(cell.id / n) * 50 * scale,
        l = 50 * scale
      if (grid && !workspace && !local && !heat.active && !empty()) {
        const val = reach(cell) / cell.m
        g.fillStyle =
          val < 0.4 ? hot + '42' : val > 0.7 ? mint + '38' : '#bccada18'
        g.fillRect(x + 0.7, y + 0.7, l - 1.4, l - 1.4)
        if (cell.edge) {
          g.fillStyle = light ? '#283d5666' : '#d0e1ff70'
          g.fillRect(x + 2, y + 2, 2, 2)
        }
      }
      if (cell === active) {
        g.strokeStyle = light ? '#163e67' : 'white'
        g.lineWidth = 2
        g.strokeRect(x, y, l, l)
      }
    }
    g.lineCap = 'round'
    for (const p of points)
      line(
        [p.x - p.dx / 2, p.z - p.dz / 2, p.x + p.dx / 2, p.z + p.dz / 2],
        null,
        workspace
          ? '#839aaa'
          : local
            ? '#8297ae66'
            : heat.active || empty()
              ? '#8698ab'
              : good(p)
                ? mint
                : hot,
        workspace ? 2 : Math.max(1.5, scale * 2.45),
      )
    if (heat.active) heat.draw({ g, coord, scale, line, circle, label })
    const labelsUsed = []
    for (const b of [...map.b]
      .filter((b) => b[1] && b[4] > 45)
      .sort((a, b) => b[4] - a[4])) {
      const name = t(b[1], ...(towers[b[1]] || [b[1], b[1]]))
      const [x, y] = coord(b[2], b[3])
      if (
        labelsUsed.length >= 5 ||
        name.length > 22 ||
        x < c[0] + 54 ||
        x > c[0] + size - 54 ||
        y < c[1] + 20 ||
        y > c[1] + size - 20 ||
        labelsUsed.some(
          (p) =>
            p.name === name ||
            Math.hypot(x - p.x, y - p.y) < Math.max(115, size * 0.27),
        )
      )
        continue
      labelsUsed.push({ x, y, name })
      g.font = '600 11px system-ui'
      g.textAlign = 'center'
      g.lineWidth = 3
      g.strokeStyle = light ? '#f3f7f5' : '#112033'
      g.strokeText(name, x, y + 3.74)
      label(name, x, y, light ? '#214567' : '#d1e5f3')
    }
    for (const p of places)
      if (!local && !heat.active && visible.has(p.kind) && p !== selected) {
        const [x, y] = coord(p.x, p.z),
          r = w < 620 ? 4 : 7
        circle(x, y, r, cats[p.kind][1], '#112535')
        if (r > 5) label(cats[p.kind][2], x, y, '#112535', 9)
      }
    if (selected) {
      const [x, y] = coord(selected.x, selected.z)
      circle(x, y, 12, cats[selected.kind][1], 'white')
      label(cats[selected.kind][2], x, y, '#102031')
    }
    const used = []
    if (!local && !before && !heat.flood)
      sites.forEach((s, i) => {
        const [x, y] = coord(s.x, s.z)
        circle(x, y, radius[s.type] * scale, '#60cafa26', '#91c9ff')
        let px = x,
          py = y
        for (
          let j = 0;
          j < 32 && used.some((q) => Math.hypot(q.px - px, q.py - py) < 23);
          j++
        ) {
          const l = 26 + Math.floor(j / 8) * 23
          px = x + l * Math.cos((j * Math.PI) / 4)
          py = y + l * Math.sin((j * Math.PI) / 4)
        }
        used.push({ px, py })
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(px, py)
        g.strokeStyle = '#dafafa'
        g.stroke()
        circle(px, py, 10, s.type === 'cool' ? '#beedff' : '#ffe3af', '#153047')
        label(i + 1, px, py, '#153047')
      })
    if (role)
      diagnosis?.top.forEach(({ id }, i) => {
        const x = c[0] + (id % n) * 50 * scale,
          y = c[1] + Math.floor(id / n) * 50 * scale,
          l = 50 * scale
        if (highlight === id) {
          g.fillStyle = '#ffdf7726'
          g.fillRect(x, y, l, l)
        }
        g.strokeStyle = '#112940'
        g.lineWidth = 3
        g.strokeRect(x, y, l, l)
        g.strokeStyle = '#ffe193'
        g.lineWidth = 1.5
        g.strokeRect(x, y, l, l)
        circle(
          x + l / 2,
          y + l / 2,
          9,
          highlight === id ? '#ffdf77' : '#fff',
          '#142940',
        )
        label(i + 1, x + l / 2, y + l / 2, '#102940')
      })
    if (role && preview) {
      const after = preview.phase === 'after'
      for (const outline of [true, false])
        for (const { p, before, after: now } of preview.segments) {
          if (!before && !(after && now)) continue
          const path = [
            p.x - p.dx / 2,
            p.z - p.dz / 2,
            p.x + p.dx / 2,
            p.z + p.dz / 2,
          ]
          if (outline) line(path, null, '#082238', 7)
          else
            line(
              path,
              null,
              !after || (before && now)
                ? '#ffaf45'
                : now
                  ? '#ff5561'
                  : '#58ffbf',
              4,
            )
        }
      if (after)
        circle(...coord(preview.site.x, preview.site.z), 6, '#fff', '#14334f')
    }
    if (role && preview?.marker) {
      const pos = coord(preview.marker.x, preview.marker.z)
      circle(...pos, 14, '#1b69fd40')
      circle(...pos, 8, '#134dcc', '#fff')
      circle(...pos, 3, '#fff')
    }
    if (local) district.draw({ g, coord, line, circle, label, scale })
    g.restore()
    const ink = light ? '#213c53' : '#d1e3ef',
      bar = zoom >= 3 ? 25 : zoom >= 1.5 ? 50 : 100
    const left = Math.max(12, c[0]),
      bottom = h - 51
    g.fillStyle = ink
    g.fillRect(left, bottom, bar * scale, 2)
    label(bar + ' m', left + (bar * scale) / 2, bottom + 10, ink, 12)
    if (phone) label('↑ N', w - 24, 206, ink, 12)
    else label('↑ N', Math.min(w - 18, c[0] + size - 13), bottom + 9, ink)
    if (local) {
      $('Key').textContent = district.legend()
      return
    }
    if (workspace) {
      $('Scenario').textContent = preview
        ? (preview.phase === 'after'
            ? t('변경 후', 'After', '変更後')
            : t('변경 전', 'Before', '変更前')) +
          '   ·   #' +
          highlight +
          (preview.marker
            ? t(
                '   ·   파란 점은 선택 지점',
                '   ·   Blue point selected',
                '   ・   青い点は選んだ地点',
              )
            : '')
        : t('모의 분석', 'Simulation', '模擬分析')
      $('Key').textContent = t(
        '굵은 선 · 주황 유지 · 민트 개선 · 흰 점 시설',
        'Bold paths · orange remains · mint improved · white site',
        '太い線・オレンジ＝そのまま・ミント＝改善・白い点＝施設',
      )
      return
    }
    const shade = metric() === 'shade'
    if (heat.active) {
      $('Key').textContent = heat.legend()
      return
    }
    $('Key').innerHTML = empty()
      ? t(
          '비교 불가 · 야간 또는 자료 없음',
          'Unavailable · night or missing data',
          '比較できません・夜間または資料なし',
        )
      : `<b style="color:${mint}">━ ${shade ? t('그늘', 'Shade', '日陰') : t('150m 이내', 'Within 150 m', '150 m以内')}</b>　<b style="color:${hot}">━ ${shade ? t('햇빛', 'Sun', '日なた') : t('범위 밖', 'Beyond', '範囲外')}</b>　${t('빈칸 미집계 · 점은 경계부', 'Blank = no samples · Dot = edge', '空欄は標本なし・点は端の区画')}`
  }
  function info() {
    const box = $('Info')
    box.textContent = ''
    if (selected) {
      const p = selected
      box.textContent =
        (p.name || cats[p.kind][0]) +
        ' · ' +
        p.type +
        ' · ' +
        coords(p).join(', ') +
        '  '
      const a = document.createElement('a')
      a.href = 'https://www.openstreetmap.org/' + p.ref
      a.target = '_blank'
      a.rel = 'noopener'
      a.textContent = 'OSM ↗'
      box.append(a)
    } else if (active)
      box.textContent =
        t('선택 격자', 'Cell', '選んだ格子') +
        ' · ' +
        fmt(active.m) +
        ' · ' +
        (empty() ? '—' : pct(reach(active), active.m)) +
        (active.edge
          ? t(' · 경계 밖 자료 누락 가능', ' · Edge incomplete', ' ・範囲外の資料が欠けている可能性')
          : '')
    else
      box.textContent = policy
        ? t(
            '후보는 보행로 길이 기준입니다. 설치 가능 여부는 현장 확인이 필요합니다.',
            'Ranked by path length. Verify site feasibility separately.',
            '候補は歩道の長さで選びました。設置できるかは現地の確認が必要です。',
          )
        : t(
            '시설이나 격자를 눌러 확인하세요.',
            'Select a place or grid cell.',
            '施設か格子を押して確かめてください。',
          )
  }
  let screening, preview
  function refresh() {
    screening?.dispose()
    screening = null
    preview = null
    const key = active?.id
    ;({ totals, cells } = evaluate(points, sites, daylight))
    active = cells.get(key)
    const m = metric(),
      shade = m === 'shade'
    const worst = [...cells.values()]
      .filter((c) => c.m >= 20 && !c.edge)
      .sort((a, b) => b.m - reach(b) - (a.m - reach(a)))[0]
    $('Focus').hidden =
      policy || !worst || empty() || worst.m - reach(worst) < 0.01
    $('Focus').textContent =
      t('우선 검토 격자 · ', 'Focus cell · ', '優先して見る格子・') +
      (shade ? t('햇빛 ', 'Sun ', '日なた ') : t('범위 밖 ', 'Outside ', '範囲外 ')) +
      (worst ? fmt(worst.m - reach(worst)) : '') +
      ' ↗'
    $('Focus').onclick = () => {
      active = worst
      focus = worst
      selected = null
      grid = true
      volume = false
      refresh()
    }
    $('Title').textContent = policy
      ? t('어디에 설치할까요?', 'Where should it go?', 'どこに設置しますか？')
      : shade
        ? t('그늘이 부족한 길은?', 'Which paths lack shade?', '日陰が足りない道は？')
        : t('가까운 시설이 있는 길은?', 'Which paths have access?', '近くに施設がある道は？')
    $('Stats').innerHTML =
      (before && policy && sites.length
        ? '<b>' + t('설치 전', 'Before', '設置前') + '</b>'
        : '') +
      '<strong>' +
      (empty() ? '—' : pct(reach(totals), totals.m)) +
      '</strong><span>' +
      $('Metric').selectedOptions[0].textContent +
      ' · ' +
      (empty() ? '—' : fmt(reach(totals))) +
      ' / ' +
      fmt(totals.m) +
      '</span>'
    $('Plan').hidden = !policy
    for (const [k, val] of Object.entries({
      Explore: !policy && !heat.active,
      Policy: policy,
      Shade: tool === 'shade',
      Cool: tool === 'cool',
      Grid: grid && !heat.active,
    }))
      $(k).setAttribute('aria-pressed', val)
    $('Help').textContent = volume
      ? t(
          '배치하려면 2D로 돌아가세요.',
          'Return to 2D to place a site.',
          '配置するには2Dに戻ってください。',
        )
      : tool === 'cool'
        ? t(
            '보행로 클릭 · 가상 쉼터 반경 150m. 기존 쉼터 자료는 미포함.',
            'Tap a path · Trial center radius 150 m. Existing centers unknown.',
            '歩道を押して配置・仮の涼み所は半径150 m。実在の涼み所の資料は含みません。',
          )
        : t(
            '보행로 클릭 · 그늘막 반경 6m 가정.',
            'Tap a path · Assumed 6 m shade radius.',
            '歩道を押して配置・日よけは半径6 mと仮定。',
          )
    $('Impact').innerHTML =
      '<b>' +
      t('그늘', 'Shade', '日陰') +
      ' ' +
      (daylight
        ? fmt(totals.shade) + ' → ' + fmt(totals.shade + totals.added)
        : '—') +
      '</b><br>' +
      t('신규 쉼터 범위', 'Trial center reach', '新しい涼み所の範囲') +
      ' +' +
      fmt(totals.cool) +
      ' · ' +
      sites.length +
      '/12'
    $('Suggest').disabled =
      volume || sites.length >= 12 || (!daylight && tool === 'shade')
    $('Undo').disabled = $('Clear').disabled = !sites.length
    $('Clock').textContent =
      String(Math.floor(time())).padStart(2, '0') +
      ':' +
      String((time() % 1) * 60).padStart(2, '0')
    $('Phase').textContent =
      (date() < today
        ? t('과거', 'Past', '過去')
        : date() > today
          ? t('미래', 'Future', '未来')
          : t('오늘', 'Today', '今日')) +
      ' · ' +
      t('모의', 'Model', '模擬')
    const start = Number($('Start').value),
      end = start + Number($('Duration').value)
    const clockLabel = (h) => String(h).padStart(2, '0') + ':00'
    $('Event').textContent =
      t('가상 야외 행사', 'Trial outdoor event', '仮の屋外イベント') +
      '　' +
      clockLabel(start) +
      '–' +
      clockLabel(end) +
      ' · ' +
      (time() < start
        ? t('시작 전', 'Upcoming', '開始前')
        : time() < end
          ? t('진행 중', 'Active', '開催中')
          : t('종료', 'Ended', '終了'))
    $('WeatherNote').textContent =
      t('관측·예보 아님. ', 'Scenario only. ', '観測や予報ではありません。') +
      {
        sun: t('건물에 의한 그늘만 계산합니다.', 'Building shade only.', '建物による日陰だけを計算します。'),
        heat: t(
          '햇빛 노출 구간을 강조합니다. 기온 예측은 제외합니다.',
          'Sun exposure highlighted. No temperature model.',
          '日なたの区間を強調します。気温の予測は含みません。',
        ),
        rain: t(
          '강우 시에도 그늘은 맑은 하늘 기준입니다. 침수 예측은 제외합니다.',
          'Clear-sky geometry retained. No flood prediction.',
          '雨のときも、日陰は晴天を基準にします。浸水の予測は含みません。',
        ),
      }[weather()]
    if (time() >= start && time() < end)
      $('Event').textContent +=
        ' · ' +
        {
          sun: t('그늘 확인', 'Review shade', '日陰を確かめる'),
          heat: t('쉼터 배치 검토', 'Check cooling access', '涼み所の配置を調べる'),
          rain: t('우천 대안 검토', 'Review rain plan', '雨の代替案を調べる'),
        }[weather()]
    const extra =
      weather() === 'rain'
        ? t('가상 그늘막 아래 보행로 ', 'Path under trial canopies ', '仮の日よけの下の歩道 ') +
          fmt(
            before
              ? 0
              : points.reduce(
                  (sum, p) =>
                    sum +
                    (sites.some(
                      (s) => s.type === 'shade' && dist(p, s) <= radius.shade,
                    )
                      ? p.m
                      : 0),
                  0,
                ),
          ) +
          t(' · 지붕면 가정', ' · assumed roof footprint', ' ・屋根の面を仮定')
        : daylight
          ? t('직사광 노출 ', 'Direct sun ', '直射日光 ') +
            fmt(totals.m - totals.shade - (before ? 0 : totals.added))
          : t('해가 진 시간', 'Sun below horizon', '日が沈んだ時間')
    $('WeatherNote').textContent += ' ' + extra
    $('Volume').textContent = volume ? '2D' : '3D'
    $('Grid').disabled = $('Metric').disabled = volume
    keep(
      link(
        id,
        role ||
          (local
            ? district.path
            : heat.flood
              ? 'flood'
              : heat.active
                ? 'heat'
                : undefined),
      ),
    )
    root.classList.toggle('localMode', local)
    $('Local').hidden = !local
    $('Discover').setAttribute('aria-pressed', local)
    if (local) {
      $('Explore').setAttribute('aria-pressed', 'false')
      district.update()
      if (location.hash !== link(id, district.path))
        history.replaceState(null, '', link(id, district.path))
      $('Scenario').textContent = district.badge()
    }
    $('Heat').hidden = !heat.active
    root.classList.toggle('overviewMode', !!role)
    $('Brief').hidden = !role
    $('Overview').setAttribute('aria-pressed', !!role)
    root.classList.toggle('rainMode', heat.flood)
    $('Rain').setAttribute('aria-pressed', heat.flood)
    $('Sun').setAttribute('aria-pressed', heat.active && !heat.flood)
    heat.update({ date: date(), hour: time(), daylight, sites })
    if (role) {
      if (workspace) $('Brief').replaceChildren()
      else
        renderBrief({
          points,
          wet: heat.isWet,
          sites,
          box: $('Brief'),
          role,
          t,
          name: names[id],
          totals,
          daylight,
          places,
          clock: date() + ' ' + $('Clock').textContent,
          flood: heat.rainSnapshot,
          choose: showBrief,
          go: runTask,
        })
      const flood = heat.rainSnapshot
      const settings = {
        transit: places.some((p) => p.kind === 'transit'),
        sunlight: daylight,
        wet: flood.afterM == null ? null : heat.isWet,
      }
      diagnosis = diagnose(points, settings)
      if (!workspace) {
        let resetTrial, priorView
        function selectTrial(key) {
          preview = null
          priorView = null
          resetTrial?.(diagnosis.top.find((r) => r.id === key))
        }
        highlight = diagnosis.top[0]?.id
        const reveal = explain(
          $('Brief'),
          diagnosis,
          t,
          (key) => {
            screening?.stop()
            highlight = key
            selectTrial(key)
            focus = cells.get(key)
            zoom = 4
            draw()
          },
          [
            names[id],
            date(),
            $('Clock').textContent,
            flood.rateMMh + ' mm/h × ' + flood.hours + ' h',
            Math.round(flood.thresholdM * 100) + ' cm',
            t('그늘막 ', 'Canopies ', '日よけ ') +
              sites.filter((s) => s.type === 'shade').length,
            t('배수 대책 ', 'Drainage ', '排水対策 ') + flood.sites.length,
          ].join(' · '),
        )
        if (diagnosis.top.length) {
          const cols = Math.ceil(width / 50)
          const rows = diagnosis.top.map(({ id }) => ({
            id,
            center: {
              x: ((id % cols) + 0.5) * 50 - width / 2,
              z: (Math.floor(id / cols) + 0.5) * 50 - width / 2,
            },
          }))
          resetTrial = cellTrial(
            $('Brief'),
            points,
            settings,
            t,
            heat.trialTank,
            (test, phase) => {
              screening?.stop()
              if (test) {
                priorView ??= { zoom, focus }
                focus = rows.find((r) => r.id === highlight).center
                zoom = 4
                preview = { ...test, phase }
              } else {
                if (priorView) {
                  zoom = priorView.zoom
                  focus = priorView.focus
                }
                priorView = preview = null
              }
              draw()
            },
          )
          selectTrial(highlight)
          screening = screeningTour(
            $('Brief'),
            rows,
            t,
            () => ({ x: focus.x, z: focus.z, zoom, id: highlight }),
            (view) => {
              focus = { x: view.x, z: view.z }
              zoom = view.zoom
              draw()
            },
            (key) => {
              highlight = key
              selectTrial(key)
              reveal(key)
            },
          )
        }
      } else {
        root.classList.add('roleMode')
        review = roleReview({
          box: $('Brief'),
          points,
          settings,
          trialTank: heat.trialTank,
          diagnosis,
          places,
          t,
          initial: workspace,
          when:
            date() +
            ' · ' +
            $('Clock').textContent +
            ' · ' +
            flood.rateMMh +
            ' mm/h × ' +
            flood.hours +
            ' h · ' +
            Math.round(flood.thresholdM * 100) +
            ' cm',
          route: (mode) => {
            workspace = mode
            const path = link(id, 'citizen/' + mode)
            history.replaceState(null, '', path)
            keep(path)
          },
          paint: (row, result) => {
            highlight = row.id
            preview = result
            focus = result?.marker || cells.get(row.id)
            zoom = stage.clientWidth < 700 || stage.clientHeight < 480 ? 4 : 3
            draw()
          },
        })
      }
    }
    const next = $('Next')
    next.hidden = !!role || heat.flood
    if (!next.hidden) {
      let action = heat.active
        ? ['shade', t('그늘막 설치 효과 비교', 'Try a canopy', '日よけの効果を比べる')]
        : policy && sites.length
          ? ['walk', t(
              '설치 후 그늘길 비교',
              'Compare walks after placement',
              '設置後の日陰の道を比べる',
            )]
          : policy
            ? ['suggest', t('첫 후보지 추가', 'Add a first site', '最初の候補地を追加')]
            : metric() === 'transit'
              ? ['public', t(
                  '편의시설 접근성 비교',
                  'Compare amenity access',
                  '生活施設への近さを比べる',
                )]
              : ['walk', t('그늘길 비교', 'Compare shade routes', '日陰の道を比べる')]
      if (policy && !sites.some((s) => s.type === tool))
        action = ['suggest', t('후보지 추가', 'Add a site', '候補地を追加')]
      if (policy && sites.some((s) => s.type === 'cool') && tool === 'cool')
        action = ['gap', t('쉼터 공백 확인', 'Review cooling gaps', '涼み所の空白を確かめる')]
      if (heat.summary?.layer === 'gap')
        action = ['cool', t('쉼터 배치 실험', 'Try a cooling center', '涼み所の配置を試す')]
      if (heat.summary?.layer === 'ndvi')
        action = ['lst', t(
          '지표 온도와 비교',
          'Compare surface temperature',
          '地表の温度と比べる',
        )]
      if (heat.summary?.layer === 'lst')
        action = ['ndvi', t('녹지와 비교', 'Compare greenery', '緑地と比べる')]
      if (
        !daylight &&
        (['shade', 'walk'].includes(action[0]) ||
          (action[0] === 'suggest' && tool === 'shade'))
      )
        action = ['noon', t('정오의 그늘 보기', 'Review noon shade', '正午の日陰を見る')]
      next.disabled = action[0] === 'suggest' && $('Suggest').disabled
      next.textContent = t('다음 · ', 'Next · ', '次・') + action[1] + ' →'
      next.onclick = () => runTask(action[0])
    }
    if (heat.flood) {
      const f = heat.floodStudy
      $('Scenario').textContent =
        t('가상 강우 ', 'Trial rain ', '仮の雨 ') +
        f.rateMMh +
        ' mm/h × ' +
        f.hours +
        ' h · ' +
        Math.round(f.thresholdM * 100) +
        ' cm'
    }
    $('Volume').disabled = heat.active
    $('Metric').disabled = $('Grid').disabled = volume || heat.active
    $('Title').hidden = $('Stats').hidden = heat.active
    if (heat.active) {
      $('Explore').setAttribute('aria-pressed', 'false')
      $('Focus').hidden = true
      $('Info').textContent = ''
    } else info()
    if (policy && !role && !local && !workspace && !heat.active) {
      const path = link()
      if (path !== location.hash) history.replaceState(null, '', path)
      keep(path)
    }
    draw()
  }
  function choose(type) {
    if (heat.active) heat.open('')
    before = false
    policy = true
    tool = type
    volume = false
    $('Metric').value = type
    refresh()
  }
  function add(p) {
    if (
      !p ||
      sites.length >= 12 ||
      sites.some((s) => s.type === tool && dist(s, p) < 1)
    ) {
      $('Info').textContent = t(
        '추가 가능한 지점이 없습니다.',
        'No available site.',
        '追加できる地点がありません。',
      )
      return
    }
    before = false
    focus = p
    sites.push({ type: tool, x: p.x, z: p.z })
    active = null
    selected = null
    refresh()
  }
  $('Before').onclick = () => {
    before = !before
    refresh()
  }
  $('Plus').onclick = () => {
    screening?.stop()
    zoom = Math.min(4, zoom * 2)
    draw()
  }
  $('Minus').onclick = () => {
    screening?.stop()
    zoom = Math.max(1, zoom / 2)
    draw()
  }
  $('Fit').onclick = () => {
    screening?.stop()
    focus = { x: 0, z: 0 }
    zoom = 1
    draw()
  }
  let drag,
    skip = false
  canvas.style.touchAction = 'none'
  canvas.onpointerdown = (e) => {
    screening?.stop()
    skip = false
    if (zoom > 1 && !volume) {
      canvas.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, initial: focus }
    }
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const dx = e.clientX - drag.x,
      dz = e.clientY - drag.y
    if (Math.hypot(dx, dz) < 5) return
    skip = true
    const limit = (f) => Math.max(-width / 2, Math.min(width / 2, f))
    focus = {
      x: limit(drag.initial.x - dx / scale),
      z: limit(drag.initial.z - dz / scale),
    }
    draw()
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  function showLocal(tab = 0) {
    role = null
    $('Explore').click()
    selected = active = null
    $('Fit').click()
    local = true
    district.open(tab)
  }
  $('Discover').onclick = () => showLocal()
  for (const tab of ['Explore', 'Policy', 'Rain', 'Sun'])
    $(tab).addEventListener('click', () => {
      if (local) {
        local = false
        $('Panel').scrollTop = 0
        history.replaceState(
          null,
          '',
          link(
            id,
            { Explore: 'civic', Policy: 'policy', Rain: 'flood', Sun: 'heat' }[
              tab
            ],
          ),
        )
      }
    })
  $('Rain').onclick = () => heat.open('flood')
  $('Sun').onclick = () => heat.open('walk')
  $('Explore').onclick = () => {
    if (heat.active) heat.open('')
    before = true
    tool = ''
    policy = false
    volume = false
    if (metric() === 'cool') $('Metric').value = 'shade'
    refresh()
  }
  $('Policy').onclick = () => choose('shade')
  $('Cool').onclick = () => choose('cool')
  $('Shade').onclick = () => choose('shade')
  $('Suggest').onclick = () => add(suggest(points, tool))
  $('Undo').onclick = () => {
    before = false
    sites.pop()
    refresh()
  }
  $('Clear').onclick = () => {
    before = false
    sites = []
    refresh()
  }
  $('Grid').onclick = () => {
    grid = !grid
    refresh()
  }
  $('Volume').onclick = () => {
    volume = !volume
    refresh()
  }
  $('Metric').onchange = () => {
    before = false
    if (metric() === 'cool' || (policy && metric() === 'shade')) {
      policy = true
      tool = metric()
    } else {
      policy = false
      before = true
      tool = ''
    }
    refresh()
  }
  $('Hour').oninput = recalc
  $('Date').onchange = () => {
    if (!$('Date').value || !$('Date').checkValidity()) $('Date').value = today
    recalc()
  }
  $('Weather').onchange = $('Start').onchange = $('Duration').onchange = refresh
  canvas.onclick = (e) => {
    if (volume || skip) return
    if (workspace)
      return review?.pick({
        x: (e.offsetX - cx) / scale,
        z: (e.offsetY - cy) / scale,
      })
    if (role) {
      const current = role
      role = null
      refresh()
      history.replaceState(
        null,
        '',
        link(id, current === 'response' ? 'flood' : 'civic'),
      )
      $('Panel').scrollTop = 0
    }
    const p = { x: (e.offsetX - cx) / scale, z: (e.offsetY - cy) / scale }
    if (local) {
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) <= width / 2) district.pick(p)
      return
    }
    if (heat.active) return heat.pick(p)
    const nearest = (list) =>
      list.reduce((a, b) => (!a || dist(b, p) < dist(a, p) ? b : a), null)
    if (tool) {
      const path = nearest(points)
      if (!path || dist(path, p) > Math.max(16, 11 / scale)) {
        $('Info').textContent = t(
          '표시된 선 가까이에 배치하세요.',
          'Place closer to a mapped path.',
          '表示された線の近くに配置してください。',
        )
        return
      }
      add(path)
      return
    }
    selected = nearest(places.filter((q) => visible.has(q.kind)))
    if (selected && dist(selected, p) * scale > 13) selected = null
    const col = Math.floor((p.x + width / 2) / 50),
      row = Math.floor((p.z + width / 2) / 50)
    active =
      selected || Math.max(Math.abs(p.x), Math.abs(p.z)) > width / 2
        ? null
        : cells.get(row * Math.ceil(width / 50) + col)
    refresh()
    if (!selected && !active)
      $('Info').textContent = t(
        '보행로 표본 없음 · 미평가',
        'No path sample · Unrated',
        '歩道の標本なし・未評価',
      )
  }
  function list() {
    const q = $('Search').value.trim().toLowerCase()
    for (const b of $('Layers').children)
      b.setAttribute('aria-pressed', visible.has(b.dataset.kind))
    const options = places.filter(
      (p) =>
        (q || visible.has(p.kind)) &&
        (p.name + ' ' + p.type + ' ' + cats[p.kind][0])
          .toLowerCase()
          .includes(q),
    )
    $('Results').textContent = options.length
      ? ''
      : t('자료 없음', 'No records', '資料なし')
    for (const p of options) {
      const b = document.createElement('button')
      b.textContent = (p.name || cats[p.kind][0]) + ' · ' + p.type
      b.onclick = () => {
        visible.add(p.kind)
        focus = p
        selected = p
        active = null
        volume = false
        list()
        refresh()
        $('Info').scrollIntoView({ block: 'nearest' })
      }
      $('Results').append(b)
    }
  }
  $('Search').oninput = list
  for (const b of $('Layers').children)
    b.onclick = () => {
      const k = b.dataset.kind
      if (visible.has(k)) visible.delete(k)
      else visible.add(k)
      selected = null
      list()
      refresh()
    }
  function report() {
    return {
      floodStudy: heat.floodStudy,
      heatStudy: heat.summary,
      district: names[id],
      date: date(),
      zone: region.zone,
      time: $('Clock').textContent,
      scenario: weather(),
      weatherNote: $('WeatherNote').textContent,
      daylight,
      event: $('Event').textContent,
      metric: metric(),
      radiusM: radius,
      sites: sites.map((s) => ({
        type: s.type,
        lat: +coords(s)[0],
        lon: +coords(s)[1],
      })),
      sampledM: totals.m,
      shadeBeforeM: daylight ? totals.shade : null,
      shadeAfterM: daylight ? totals.shade + totals.added : null,
      trialCenterM: totals.cool,
      gridM: 50,
      cells: [...cells.values()].map((c) => ({
        ...c,
        shade: daylight ? c.shade : null,
        added: daylight ? c.added : null,
        transit: points[0]?.transit === null ? null : c.transit,
        public: points[0]?.public === null ? null : c.public,
      })),
      source:
        '© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright · archived 2026-12-18',
      note: 'Scenario only. Local metres east/south of center. Geometric exposure and straight-line reach, not observed weather, population or verified access.',
      center: [lat, lon],
    }
  }
  $('Json').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            heat.flood
              ? {
                  district: names[id],
                  center: [lat, lon],
                  source:
                    'Mapzen Terrain Tiles / USGS, © OpenStreetMap contributors ODbL. Local metres east/south. Hypothetical only.',
                  floodStudy: heat.floodStudy,
                }
              : report(),
            null,
            2,
          ),
        ],
        {
          type: 'application/json',
        },
      ),
    )
    a.download =
      'Open-City-' + id + (heat.flood ? '-flood.json' : '-policy.json')
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }
  $('Print').onclick = () => {
    before = false
    zoom = 1
    volume = false
    refresh()
    const r = report(),
      sheet = document.createElement('article')
    document.getElementById('cvPaper')?.remove()
    sheet.id = 'cvPaper'
    sheet.innerHTML =
      '<h2>OPEN CITY　 /　' +
      r.district +
      '</h2>' +
      r.date +
      '　' +
      r.time +
      '　' +
      r.zone +
      '　' +
      $('Weather').selectedOptions[0].textContent +
      ' · ' +
      r.event +
      ' · ' +
      r.weatherNote +
      '<h3>' +
      $('Stats').innerText +
      '</h3><img alt=""><p>' +
      $('Key').textContent +
      '</p>' +
      $('Impact').innerHTML +
      '<ol>' +
      r.sites
        .map(
          (s) =>
            '<li>' +
            (s.type === 'cool'
              ? t('가상 쉼터 150m', 'Trial center 150m', '仮の涼み所 150 m')
              : t('가상 그늘막 6m', 'Canopy 6m', '仮の日よけ 6 m')) +
            ' · ' +
            s.lat +
            ', ' +
            s.lon +
            '</li>',
        )
        .join('') +
      '</ol><p>' +
      root.querySelector('details p').textContent +
      '</p>' +
      r.source
    document.body.append(sheet)
    const img = sheet.querySelector('img')
    img.src = canvas.toDataURL()
    img.decode().then(() => {
      window.addEventListener('afterprint', () => sheet.remove(), {
        once: true,
      })
      window.print()
    })
  }
  function showBrief(key) {
    role = null
    lastRole = key
    $('Explore').click()
    grid = true
    active = selected = null
    $('Fit').click()
    if (key === 'response') {
      heat.open('flood')
      root.querySelector('[data-step="1"]').click()
    } else {
      visible.clear()
      if (key === 'citizen') visible.add('transit')
      list()
      $('Metric').value = key === 'planner' ? 'shade' : 'transit'
      before = key !== 'planner'
    }
    role = key
    refresh()
    $('Panel').scrollTop = 0
    history.replaceState(
      null,
      '',
      link(id, workspace ? 'citizen/' + workspace : key),
    )
  }
  function runTask(task) {
    role = null
    if (['local', 'lines', 'walkzone', 'events'].includes(task))
      return showLocal(['local', 'lines', 'walkzone', 'events'].indexOf(task))
    if (['rain', 'measure', 'access'].includes(task)) {
      if (!heat.flood) heat.open('flood')
      root
        .querySelector(
          '[data-step="' + { rain: 1, access: 2, measure: 3 }[task] + '"]',
        )
        .click()
    } else if (['walk', 'daily', 'gap', 'lst', 'ndvi'].includes(task))
      heat.open(task)
    else if (task === 'suggest') $('Suggest').click()
    else if (task === 'shade' || task === 'cool') {
      choose(task)
      if (
        task === 'shade' &&
        !sites.some((s) => s.type === 'shade') &&
        !$('Suggest').disabled
      )
        $('Suggest').click()
    } else {
      $('Explore').click()
      if (task === 'noon') {
        $('Hour').value = 12
        recalc()
      }
      $('Metric').value =
        task === 'public'
          ? task
          : ['transit', 'places'].includes(task)
            ? 'transit'
            : 'shade'
      $('Metric').onchange()
      if (['public', 'transit', 'places'].includes(task)) {
        visible.clear()
        if (task === 'places') {
          for (const k of kinds) visible.add(k)
        } else visible.add(task)
        list()
      }
      if (['public', 'transit'].includes(task) && !$('Focus').hidden) {
        $('Focus').click()
        zoom = 2
      }
    }
    refresh()
    $('Panel').scrollTop = 0
    history.replaceState(
      null,
      '',
      link(id, heat.flood ? 'flood' : heat.active ? 'heat' : undefined),
    )
  }
  $('Overview').onclick = () => {
    if (workspace) {
      workspace = null
      review = null
      root.classList.remove('roleMode')
      keep(link(id, lastRole))
    }
    showBrief(lastRole)
  }
  window.addEventListener('themechange', draw)
  new ResizeObserver(draw).observe(stage)
  if (policy) {
    tool = 'shade'
    const [, , , , , list = '', day, hour] = location.hash.split('/')
    for (const item of list.split('_').slice(0, 12)) {
      const [type, x, z] = item.split('~')
      if (
        ['shade', 'cool'].includes(type) &&
        Math.max(Math.abs(x), Math.abs(z)) <= width / 2
      )
        sites.push({ type, x: +x, z: +z })
    }
    if (sites.length && /^\d{4}-\d\d-\d\d$/.test(day)) $('Date').value = day
    if (sites.length && hour) $('Hour').value = hour
    if (!$('Date').value) $('Date').value = today
  }
  list()
  const initialRole = role
  role = null
  recalc()
  if (initialRole) showBrief(initialRole)
  if (mode === 'local')
    showLocal(Math.max(0, localViews.indexOf(location.hash.split('/')[5])))
  if (mode === 'flood') heat.open('flood')
  if (mode === 'heat') heat.open('walk')
  if (mode === 'cinema') {
    const initial = location.hash.split('/')[5]
    enterCinema(
      [
        'transit',
        'walk',
        'event',
        'shade',
        'trees',
        'studio',
        'flood',
        'sky',
        'street',
        'print',
        'model',
        'night',
        'wash',
      ].includes(initial)
        ? initial
        : 'transit',
    )
  }
}
