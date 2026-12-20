import { floodLab } from './flood.js'
import thermal from '../data/thermal.json'
import { network, compareWalk, demoWalk } from './coolwalk.js'
import { blocked, sun } from './analysis'
import { dist } from './access'
import { mountForecast } from './forecast.js'

export function heatLab({
  box,
  region,
  map,
  source,
  points,
  t,
  apply,
  refresh,
  reset,
  info,
  frame,
  save,
}) {
  const { id, width } = region
  const tile = thermal[id]
  const nodes = network(source, points)
  let layer = '',
    pair = [],
    routes,
    dailyDate = '',
    last,
    active = false,
    shadeTest,
    summary
  const anchors = {
    sel: [
      '357631365',
      t(
        '송파구청 · 서울시 2025 구청사 개방 계획',
        'Songpa office · Seoul 2025 district office plan',
      ),
      'https://news.seoul.go.kr/safe/archives/516679',
    ],
    tyo: [
      '89877471',
      t(
        '도쿄도청 45층 · 신주쿠구 지정',
        'Tokyo City Hall 45F · Shinjuku listing',
      ),
      'https://www.city.shinjuku.lg.jp/kankyo/cooling.shelter_35to5.html',
    ],
  }
  const anchor = anchors[id],
    building = anchor && map.b.find((b) => b[0] === anchor[0])
  const center = building ? { x: building[2], z: building[3] } : null
  const title = t('여름 도시 분석', 'Urban heat')
  const $ = (k) => box.querySelector('#ht' + k)
  box.innerHTML = `<div class="htTools">${[
    ['daily', t('누적 햇빛', 'Sun hours')],
    ['lst', t('지표 온도', 'Surface °C')],
    ['ndvi', t('녹지·나무', 'Greenery')],
    ['gap', t('쉼터 공백', 'Cooling gaps')],
    ['walk', t('그늘 경로', 'Shade route')],
  ]
    .map(([k, s]) => '<button data-heat="' + k + '">' + s + '</button>')
    .join('')}</div>
 <div id="htBody" hidden><strong id="htTitle"></strong><div id="htResult"></div><div id="htWalk"><button id="htPick">${t('출발·도착 선택', 'Set A and B')}</button><button id="htDemo">${t('예시 경로', 'Example')}</button></div><p id="htNote"></p><button id="htSave">JSON ↓</button> <button id="htBack">${t('기본 지도로 돌아가기', 'Return to base map')}</button></div><div id="htWeather"></div>`
  const panel = document.createElement('div')
  panel.id = 'floodLab'
  box.append(panel)
  const rain = floodLab({
    box: panel,
    frame,
    region,
    map,
    nodes,
    points,
    t,
    refresh,
    save,
  })
  mountForecast($('Weather'), region, t, apply)
  function select(key) {
    layer = key
    active = !!key
    reset()
    refresh()
    frame(key === 'walk' ? pair : [])
  }
  for (const b of box.querySelectorAll('[data-heat]'))
    b.onclick = () => select(layer === b.dataset.heat ? '' : b.dataset.heat)
  $('Save').onclick = save
  $('Back').onclick = () => select('')
  $('Pick').onclick = () => {
    pair = []
    routes = null
    last = 'pick'
    refresh()
  }
  $('Demo').onclick = () => {
    pair = demoWalk(nodes, shadeTest) || []
    last = 'demo'
    refresh()
    frame(pair)
  }
  function solarDay(date) {
    if (date === dailyDate) return
    const directions = []
    for (let i = 0; i < 48; i++) {
      const s = sun(date, (i + 0.5) / 2)
      if (s[1] > 0) directions.push(s.map((v) => 4500 * v))
    }
    for (const p of points) {
      p.hours = 0
      for (const d of directions)
        if (!blocked([p.x, 1.5, p.z], ...d)) p.hours += 0.5
    }
    dailyDate = date
  }
  const fmt = (m) => Math.round(m).toLocaleString('en-US') + ' m'
  const values = tile.lst.filter((v) => v != null)
  const lo = Math.min(...values),
    hi = Math.max(...values)
  const sourceLink =
    '<a href="https://planetarycomputer.microsoft.com/api/stac/v1/collections/landsat-c2-l2/items/' +
    tile.scene +
    '" target="_blank" rel="noopener">USGS Landsat ↗</a> · ' +
    tile.utc.slice(0, 10)
  function update({ date, hour, daylight, sites }) {
    panel.hidden = layer !== 'flood'
    box.querySelector('.htTools').hidden = layer === 'flood'
    $('Weather').hidden = layer === 'flood'
    $('Body').hidden = !active || layer === 'flood'
    if (layer === 'flood') return rain.update()
    for (const b of box.querySelectorAll('[data-heat]'))
      b.setAttribute('aria-pressed', layer === b.dataset.heat)
    if (!active) return
    const result = $('Result'),
      note = $('Note')
    const covered = (p) =>
      sites.some((s) => s.type === 'shade' && dist(s, p) <= 6)
    shadeTest = (p) => !daylight || p.shade || covered(p)
    $('Walk').hidden = layer !== 'walk'
    $('Title').textContent =
      title +
      '　/　' +
      date +
      ' · ' +
      String(Math.floor(hour)).padStart(2, '0') +
      ':' +
      String((hour % 1) * 60).padStart(2, '0')
    summary = { layer, date, hour }
    if (layer === 'walk') {
      if (!last && daylight) {
        pair = demoWalk(nodes, shadeTest) || []
        last = 'demo'
      }
      routes =
        daylight && pair.length === 2 ? compareWalk(...pair, shadeTest) : null
      const row = (name, r) =>
        '<div>' +
        name +
        '　' +
        fmt(r.m) +
        ' · ' +
        t('햇빛 ', 'Sun ') +
        fmt(r.sun) +
        '</div>'
      result.innerHTML = !daylight
        ? t(
            '야간에는 햇빛 비교를 제공하지 않습니다.',
            'Sun comparison unavailable at night.',
          )
        : routes?.short
          ? row(t('최단', 'Shortest'), routes.short) +
            row(t('그늘 우선', 'Prefer shade'), routes.shade) +
            '<b>' +
            t('햇빛 노출 감소 ', 'Sun avoided ') +
            fmt(routes.short.sun - routes.shade.sun) +
            '</b>'
          : pair.length === 2
            ? t(
                '이어지는 보행로 없음 · 다른 지점을 선택하세요.',
                'Disconnected paths. Choose new points.',
              )
            : pair.length
              ? t('도착 지점을 누르세요.', 'Select destination.')
              : t('출발 지점을 누르세요.', 'Select starting point.')
      note.textContent = t(
        '지도에서 두 지점을 선택합니다. 햇빛 구간은 4배 비용으로 계산합니다. 계단 포함 · 공사·통행 제한 미반영 · 연구용입니다.',
        'Tap two points. Sunlit distance costs 4×. Includes steps. Closures unknown. Research only.',
      )
      if (routes?.short && daylight) {
        summary.routes = routes
        if (sites.some((s) => s.type === 'shade')) {
          summary.baseline = compareWalk(...pair, (p) => p.shade)
          result.innerHTML +=
            '<div>' +
            t('설치 전 그늘길 햇빛 ', 'Sun on baseline shade route ') +
            fmt(summary.baseline.shade.sun) +
            '</div>'
        }
      }
    } else if (layer === 'lst' || layer === 'ndvi') {
      const green = layer === 'ndvi'
      result.textContent = green
        ? 'NDVI · ' + t('나무 기록 ', 'Tree records ') + source.trees.length
        : lo.toFixed(1) + ' – ' + hi.toFixed(1) + ' °C'
      note.innerHTML =
        sourceLink +
        '<br>' +
        t(
          '과거 30m 격자 · 기온이나 실시간 영상이 아닙니다. 빈칸은 결측.',
          'Historical 30 m grid, not air temperature or live imagery. Gaps mean missing data.',
        ) +
        (green
          ? t(
              ' 점은 OSM 나무, 녹색은 식생 지수입니다. 나무 기록이 없어도 실제 나무는 있을 수 있습니다.',
              ' Dots are OSM trees. Green shows vegetation. Tree records are incomplete.',
            )
          : '')
      $('Title').textContent = t('위성 촬영일 기준', 'Satellite snapshot')
      summary = { layer, scene: tile.scene, utc: tile.utc }
    } else {
      solarDay(date)
      let sum = 0,
        total = 0,
        outside = 0,
        priority = 0
      for (const p of points) {
        p.daily = covered(p) ? 0 : p.hours
        const existing = center && dist(center, p) <= 150
        p.gap =
          !existing &&
          !sites.some((s) => s.type === 'cool' && dist(s, p) <= 150)
        sum += p.m * p.daily
        total += p.m
        if (p.daily >= 6) {
          priority += p.m
          if (p.gap) outside += p.m
        }
      }
      summary.meanSunHours = sum / total
      summary.sixHourM = priority
      if (layer === 'daily') {
        result.textContent =
          t('길이 가중 평균 ', 'Length-weighted mean ') +
          (sum / total).toFixed(1) +
          ' h · ≥6 h ' +
          fmt(priority)
        note.textContent = t(
          '30분 간격으로 맑은 날의 직사광 노출 시간을 계산합니다. 건물과 가상 그늘막 반영 · 수목과 구름 제외.',
          'Clear-sky sunlight sampled every 30 min. Includes buildings and trial canopies. Trees and clouds excluded.',
        )
      } else {
        summary.outsideM = center ? outside : null
        summary.reference = center ? anchor[2] : null
        summary.exposedM = priority
        result.textContent = center
          ? t('6시간 이상 노출 · 150m 밖 ', '≥6 h sun · beyond 150 m ') +
            fmt(outside) +
            ' / ' +
            fmt(priority)
          : t(
              '공식 시설 자료 없음 · 판정 보류',
              'No facility reference · unrated',
            )
        note.innerHTML = center
          ? '<a href="' +
            anchor[2] +
            '" target="_blank" rel="noopener">' +
            anchor[1] +
            ' ↗</a><br>' +
            t(
              '참고 건물 1곳과 가상 쉼터만 적용. 건물 중심 직선거리 · 현재 개방 미확인. 전체 시설 부족이나 인구 위험을 뜻하지 않습니다.',
              'One reference building plus trial sites. Straight-line reach. Opening unverified. No population risk estimate.',
            )
          : ''
      }
    }
  }
  function draw({ g, coord, scale, line, circle, label }) {
    const mint = '#51ffe3',
      pink = '#ff5069'
    if (layer === 'lst' || layer === 'ndvi') {
      const green = layer === 'ndvi'
      g.save()
      g.globalAlpha = 0.72
      tile[layer].forEach((v, i) => {
        if (v == null) return
        const [x, y] = coord(
          -width / 2 + (i % tile.n) * 30,
          -width / 2 + Math.floor(i / tile.n) * 30,
        )
        const f = Math.max(
          0,
          Math.min(1, green ? v / 0.65 : (v - lo) / (hi - lo || 1)),
        )
        g.fillStyle = green
          ? 'hsl(' + (40 + 115 * f) + ' 60% ' + (30 + 22 * f) + '%)'
          : 'hsl(' + 195 * (1 - f) ** 2 + ' 90% 58%)'
        g.fillRect(x, y, 30 * scale + 0.2, 30 * scale + 0.2)
      })
      g.restore()
      if (green)
        for (const [x, z] of source.trees)
          circle(...coord(x, z), 3, '#cdfca3', '#106943')
    } else if (layer === 'walk') {
      if (routes?.short) {
        line(routes.short.line, null, pink, 8)
        line(routes.shade.line, null, mint, 4)
      }
      pair.forEach((p, i) => {
        const [x, y] = coord(p.x, p.z)
        circle(x, y, 11, 'white', '#143352')
        label(i ? 'B' : 'A', x, y, '#143352')
      })
    } else {
      for (const p of points) {
        if (layer === 'gap' && (!center || p.daily < 6 || !p.gap)) continue
        line(
          [p.x - p.dx / 2, p.z - p.dz / 2, p.x + p.dx / 2, p.z + p.dz / 2],
          null,
          layer === 'gap' || p.daily >= 6
            ? pink
            : p.daily >= 3
              ? '#ffc05a'
              : mint,
          Math.max(2, scale * 3),
        )
      }
      if (layer === 'gap' && center) {
        circle(...coord(center.x, center.z), 150 * scale, '#5ae4ff24', mint)
        circle(...coord(center.x, center.z), 8, mint, 'white')
      }
    }
  }
  function pick(p) {
    if (layer === 'lst' || layer === 'ndvi') {
      const i = Math.floor((p.x + width / 2) / 30),
        j = Math.floor((p.z + width / 2) / 30)
      const v =
        i >= 0 && i < tile.n && j >= 0 ? tile[layer][j * tile.n + i] : null
      info(
        v == null
          ? t('결측', 'No data')
          : layer === 'lst'
            ? v + ' °C'
            : 'NDVI ' + v,
      )
      return
    }
    const q = (layer === 'walk' ? nodes : points).reduce(
      (a, b) => (!a || dist(p, b) < dist(p, a) ? b : a),
      null,
    )
    if (!q || dist(p, q) > 30)
      return info(
        t('보행로에 더 가까운 곳을 누르세요.', 'Tap closer to a path.'),
      )
    if (layer !== 'walk') return info(t('햇빛 ', 'Sun ') + q.daily + ' h')
    pair = pair.length === 1 && pair[0] !== q ? [pair[0], q] : [q]
    last = 'pick'
    refresh()
  }
  const legend = () =>
    ({
      walk: t(
        '분홍 최단 · 민트 그늘 우선',
        'Pink shortest · Mint shade priority',
      ),
      daily: t(
        '햇빛  민트 <3h · 주황 3–6h · 분홍 ≥6h',
        'Sun  mint <3h · orange 3–6h · pink ≥6h',
      ),
      gap: center
        ? t('분홍 검토 구간 · 원 150m', 'Pink study segments · radius 150 m')
        : t('자료 부족', 'Unrated'),
      lst: t(
        '낮음 청록 → 빨강 높음 · 눌러서 확인',
        'Cool cyan → hot red · tap for °C',
      ),
      ndvi: t(
        '갈색 → 녹색 식생 증가 · 점 나무',
        'Brown → green vegetation · tree dots',
      ),
    })[layer]
  return {
    update,
    draw: (args) => (layer === 'flood' ? rain.draw(args) : draw(args)),
    pick: (p) => (layer === 'flood' ? rain.pick(p) : pick(p)),
    legend: () => (layer === 'flood' ? rain.legend() : legend()),
    get flood() {
      return layer === 'flood'
    },
    isWet: rain.isWet,
    trialTank: rain.trialTank,
    get rainSnapshot() {
      if (!rain.summary) rain.update()
      return rain.summary
    },
    get floodStudy() {
      return layer === 'flood' ? rain.summary : null
    },
    open: select,
    get active() {
      return active
    },
    get summary() {
      return active && layer !== 'flood' ? summary : null
    },
  }
}
