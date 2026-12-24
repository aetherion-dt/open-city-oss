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
        '松坡区庁・ソウル市2025年の区庁舎開放計画',
      ),
      'https://news.seoul.go.kr/safe/archives/516679',
    ],
    tyo: [
      '89877471',
      t(
        '도쿄도청 45층 · 신주쿠구 지정',
        'Tokyo City Hall 45F · Shinjuku listing',
        '東京都庁45階・新宿区の指定',
      ),
      'https://www.city.shinjuku.lg.jp/kankyo/cooling.shelter_35to5.html',
    ],
  }
  const anchor = anchors[id],
    building = anchor && map.b.find((b) => b[0] === anchor[0])
  const center = building ? { x: building[2], z: building[3] } : null
  const title = t('여름 도시 분석', 'Urban heat', '夏の街の分析')
  const $ = (k) => box.querySelector('#ht' + k)
  box.innerHTML = `<div class="htTools">${[
    ['daily', t('누적 햇빛', 'Sun hours', '日照の累積')],
    ['lst', t('지표 온도', 'Surface °C', '地表の温度')],
    ['ndvi', t('녹지·나무', 'Greenery', '緑地・樹木')],
    ['gap', t('쉼터 공백', 'Cooling gaps', '涼み所の空白')],
    ['walk', t('그늘 경로', 'Shade route', '日陰の経路')],
  ]
    .map(([k, s]) => '<button data-heat="' + k + '">' + s + '</button>')
    .join('')}</div>
 <div id="htBody" hidden><strong id="htTitle"></strong><div id="htResult"></div><div id="htWalk"><button id="htPick">${t('출발·도착 선택', 'Set A and B', '出発と到着を選ぶ')}</button><button id="htDemo">${t('예시 경로', 'Example', '経路の例')}</button></div><p id="htNote"></p><button id="htSave">JSON ↓</button> <button id="htBack">${t('기본 지도로 돌아가기', 'Return to base map', '基本の地図に戻る')}</button></div><div id="htWeather"></div>`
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
        t('햇빛 ', 'Sun ', '日なた ') +
        fmt(r.sun) +
        '</div>'
      result.innerHTML = !daylight
        ? t(
            '야간에는 햇빛 비교를 제공하지 않습니다.',
            'Sun comparison unavailable at night.',
            '夜間は日なたの比較ができません。',
          )
        : routes?.short
          ? row(t('최단', 'Shortest', '最短'), routes.short) +
            row(t('그늘 우선', 'Prefer shade', '日陰を優先'), routes.shade) +
            '<b>' +
            t('햇빛 노출 감소 ', 'Sun avoided ', '日なたの減少 ') +
            fmt(routes.short.sun - routes.shade.sun) +
            '</b>'
          : pair.length === 2
            ? t(
                '이어지는 보행로 없음 · 다른 지점을 선택하세요.',
                'Disconnected paths. Choose new points.',
                'つながる歩道がありません。別の地点を選んでください。',
              )
            : pair.length
              ? t('도착 지점을 누르세요.', 'Select destination.', '到着地点を押してください。')
              : t('출발 지점을 누르세요.', 'Select starting point.', '出発地点を押してください。')
      note.textContent = t(
        '지도에서 두 지점을 선택합니다. 햇빛 구간은 4배 비용으로 계산합니다. 계단 포함 · 공사·통행 제한 미반영 · 연구용입니다.',
        'Tap two points. Sunlit distance costs 4×. Includes steps. Closures unknown. Research only.',
        '地図で2つの地点を選びます。日なたの区間は4倍の費用で計算します。階段を含み、工事や通行制限は含みません。研究用です。',
      )
      if (routes?.short && daylight) {
        summary.routes = routes
        if (sites.some((s) => s.type === 'shade')) {
          summary.baseline = compareWalk(...pair, (p) => p.shade)
          result.innerHTML +=
            '<div>' +
            t('설치 전 그늘길 햇빛 ', 'Sun on baseline shade route ', '設置前の日陰の道の日なた ') +
            fmt(summary.baseline.shade.sun) +
            '</div>'
        }
      }
    } else if (layer === 'lst' || layer === 'ndvi') {
      const green = layer === 'ndvi'
      result.textContent = green
        ? 'NDVI · ' + t(
            '나무 기록 ',
            'Tree records ',
            '樹木の記録 ',
          ) + source.trees.length
        : lo.toFixed(1) + ' – ' + hi.toFixed(1) + ' °C'
      note.innerHTML =
        sourceLink +
        '<br>' +
        t(
          '과거 30m 격자 · 기온이나 실시간 영상이 아닙니다. 빈칸은 결측.',
          'Historical 30 m grid, not air temperature or live imagery. Gaps mean missing data.',
          '過去の30 m格子です。気温やリアルタイムの映像ではありません。空欄は欠測です。',
        ) +
        (green
          ? t(
              ' 점은 OSM 나무, 녹색은 식생 지수입니다. 나무 기록이 없어도 실제 나무는 있을 수 있습니다.',
              ' Dots are OSM trees. Green shows vegetation. Tree records are incomplete.',
              ' 点はOSMの樹木、緑は植生指数です。記録がなくても実際の樹木はあることがあります。',
            )
          : '')
      $('Title').textContent = t('위성 촬영일 기준', 'Satellite snapshot', '衛星の撮影日が基準')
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
          t('길이 가중 평균 ', 'Length-weighted mean ', '長さで重み付けした平均 ') +
          (sum / total).toFixed(1) +
          ' h · ≥6 h ' +
          fmt(priority)
        note.textContent = t(
          '30분 간격으로 맑은 날의 직사광 노출 시간을 계산합니다. 건물과 가상 그늘막 반영 · 수목과 구름 제외.',
          'Clear-sky sunlight sampled every 30 min. Includes buildings and trial canopies. Trees and clouds excluded.',
          '晴れた日の直射日光を30分間隔で計算します。建物と仮の日よけを含み、樹木と雲は含みません。',
        )
      } else {
        summary.outsideM = center ? outside : null
        summary.reference = center ? anchor[2] : null
        summary.exposedM = priority
        result.textContent = center
          ? t(
              '6시간 이상 노출 · 150m 밖 ',
              '≥6 h sun · beyond 150 m ',
              '6時間以上の日なた・150 m以上 ',
            ) +
            fmt(outside) +
            ' / ' +
            fmt(priority)
          : t(
              '공식 시설 자료 없음 · 판정 보류',
              'No facility reference · unrated',
              '公式の施設資料なし・判定を保留',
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
              '参考の建物1か所と仮の涼み所だけで計算します。建物の中心からの直線距離で、現在開いているかは未確認です。地域全体の施設不足や人口の危険を表すものではありません。',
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
          ? t('결측', 'No data', '欠測')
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
        t('보행로에 더 가까운 곳을 누르세요.', 'Tap closer to a path.', '歩道のもっと近くを押してください。'),
      )
    if (layer !== 'walk') return info(t('햇빛 ', 'Sun ', '日なた ') + q.daily + ' h')
    pair = pair.length === 1 && pair[0] !== q ? [pair[0], q] : [q]
    last = 'pick'
    refresh()
  }
  const legend = () =>
    ({
      walk: t(
        '분홍 최단 · 민트 그늘 우선',
        'Pink shortest · Mint shade priority',
        'ピンク＝最短・ミント＝日陰を優先',
      ),
      daily: t(
        '햇빛  민트 <3h · 주황 3–6h · 분홍 ≥6h',
        'Sun  mint <3h · orange 3–6h · pink ≥6h',
        '日なた  ミント <3h ・オレンジ 3–6h ・ピンク ≥6h',
      ),
      gap: center
        ? t(
            '분홍 검토 구간 · 원 150m',
            'Pink study segments · radius 150 m',
            'ピンク＝検討区間・円 150 m',
          )
        : t('자료 부족', 'Unrated', '資料不足'),
      lst: t(
        '낮음 청록 → 빨강 높음 · 눌러서 확인',
        'Cool cyan → hot red · tap for °C',
        '低い＝青緑 → 高い＝赤・押して確認',
      ),
      ndvi: t(
        '갈색 → 녹색 식생 증가 · 점 나무',
        'Brown → green vegetation · tree dots',
        '茶色 → 緑は植生の増加・点は樹木',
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
