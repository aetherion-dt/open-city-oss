import { workbench } from './workbench.js'
import { Vector3 } from 'three'
import { policyPieces } from './policyPieces.js'
import { closureSite, change, waterHeight } from './policyMetrics.js'
import { looks, readShot, shotPath, sceneTime } from './sceneLink.js'
import { promenades, dolly } from './promenade.js'
import { sun, blocked } from './analysis'
import { civicLayer } from './civicLayer.js'
import {
  routeChains,
  makeTracks,
  onTrack,
  historyOfRain,
  comparePhase,
} from './civicMotion.js'
import { basin } from './runoff.js'
import { dist, suggest } from './access.js'
import terrain from '../data/drainage.json'
import { exportDialog } from './record.js'

const mint = [0.12, 1, 0.76],
  amber = [1, 0.61, 0.18],
  red = [1, 0.22, 0.13],
  blue = [0.13, 0.68, 1],
  ice = [0.92, 0.99, 1]
const clock = (h) => {
  const m = Math.round(h * 60)
  return (
    String(Math.floor(m / 60) % 24).padStart(2, '0') +
    ':' +
    String(m % 60).padStart(2, '0')
  )
}
const fmt = (m) => Math.round(m).toLocaleString('en-US') + ' m'
const ease = (x) => x * x * (3 - 2 * x)
export function cinema({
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
  name,
  returnToMap,
}) {
  const { width, id } = region,
    U = model.U
  const box = document.createElement('section')
  box.id = 'cc'
  box.hidden = true
  box.setAttribute('translate', 'no')
  const streets = promenades(map)
  let routeIndex = 0,
    street = false

  const labels = [
    t('자연색', 'Natural', '自然色'),
    t('판화', 'Print', '版画'),
    t('모형', 'Model', '模型'),
    t('수채화', 'Wash', '水彩画'),
    t('야경', 'Night', '夜景'),
  ]
  let look = 0
  const modes = ['transit', 'walk', 'event', 'shade', 'flood', 'sky']
  const titles = [
    t('대중교통', 'Transit', '公共交通'),
    t('생활권', 'Walk', '生活圏'),
    t('행사', 'Event', 'イベント'),
    t('그늘', 'Shade', '日陰'),
    t('침수', 'Flood', '浸水'),
    t('비행·산책', 'Explore', '飛行・散歩'),
  ]
  // Every address change reloads the page, so an empty one is the first screen.
  const home = () =>
    location.hash ? (location.hash = '') : location.reload()
  const $ = (s) => box.querySelector('#cc' + s)
  box.innerHTML = `<div class="ccTop"><button id="ccHome">${t('← 처음으로', '← Home', '← 最初へ')}</button><button id="ccBack">${t('지도', 'Map', '地図')}</button><strong>${name}</strong><button id="ccLab">${t('정책 실험실', 'Policy studio', '政策ラボ')}</button><button id="ccLink">${t('장면 링크', 'Copy link', '場面のリンク')}</button><button id="ccSave">${t('영상 저장', 'Export', '動画を保存')} ↗</button></div>
 <div class="ccReview"><small id="ccPhase"></small><h2 id="ccValue"></h2><div id="ccDelta" hidden></div><div id="ccHint"></div><div id="ccLocal" hidden></div><button id="ccPlant" hidden>${t('나무 심어 보기', 'Try planting trees', '木を植えてみる')} ↗</button></div>
 <div class="ccDock"><div id="ccLayers">${modes.map((m, i) => '<button data-cc="' + m + '">' + titles[i] + '</button>').join('')}</div>
 <div id="ccPlan" hidden>
<button id="ccModel">${t('모형', 'Model', '模型')}</button>
<button id="ccFocus"></button>
<select id="ccCount" aria-label="${t('시설 수', 'Facility count', '施設の数')}"></select>
</div>
<div class="ccTools"><select id="ccLine" aria-label="${t('노선', 'Route', '路線')}"></select><select id="ccCamera" aria-label="${t('보는 각도', 'Camera', '見る角度')}"><option value="orbit">${t('궤도 비행', 'Orbit', '周回')}</option><option value="top">${t('상공', 'Overhead', '真上')}</option><option value="near">${t('근접', 'Close', '近くから')}</option></select>
 <button id="ccStreet"></button><button id="ccNext">${t('다음 거리', 'Next block', '次の通り')} →</button>
 <button id="ccCompare" ></button><button id="ccEdit">${t('조건 편집', 'Edit in 2D', '条件を編集')} ↗</button></div>
 <div id="ccLooks" role="group" aria-label="${t('표현 방식', 'Style', '表現')}">${looks.map((l, i) => `<button data-look="${l}" id="cc${i === 1 ? 'Ink' : l}"><i></i>${labels[i]}</button>`).join('')}</div>
 <div class="ccBar"><button id="ccFold" aria-label="${t('패널 접기·펴기', 'Toggle controls', 'パネルを開閉')}">⌄</button><button id="ccPlay"></button><input id="ccSeek" aria-label="${t('시간 이동', 'Timeline', '時間を動かす')}" type="range" min="0" max="1000" value="360"><output id="ccStamp"></output></div>
 <small id="ccNote"></small></div><a class="ccCredit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL · Mapzen · USGS</a>`
  root.append(box)
  let active = false,
    playing = false,
    exporting = false,
    layer,
    data,
    flood,
    date,
    sites,
    mode,
    after = true,
    time = 0.38,
    angle = 0,
    tilt = 0,
    zoom = 1,
    frame,
    last,
    drag,
    tracks,
    rain,
    canopies,
    shadowKey
  let headline, hint, stamp, phase, legend, pieces, retained
  let detail = '',
    trees = false,
    table = true,
    focus = -1,
    markers = [],
    limit = 0,
    effect = '',
    measure = null
  const bench = workbench({
    renderer,
    box,
    el,
    cam,
    t,
    name,
    paint: () => render(),
    center: () => {
      angle = tilt = 0
      zoom = 1
    },
    home,
    leave: () => {
      bench.close()
      choose('shade')
    },
  })
  function enterBench() {
    play(false)
    table = true
    focus = -1
    zoom = 1
    angle = tilt = 0
    time = 0.6
    street = false
    $('Camera').value = 'orbit'
    prepareRain()
    prepareShade()
    U.study.value = true
    U.edition.value = 2
    bench.open({
      map,
      source,
      places,
      width,
      id,
      points,
      b: rain.b,
      weather: flood,
      data,
      date,
      shadows: shadeAt(14),
      candidates: canopies.slice(0, 4),
    })
  }
  $('Lab').onclick = enterBench
  const onTable = () => bench.active || (comparable() && table)
  function badge(before, proposed, unit) {
    measure = change(before, proposed)
    const { from, to, delta } = measure
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
    effect =
      from.toLocaleString('en-US') +
      ' → ' +
      to.toLocaleString('en-US') +
      unit +
      '  ·  ' +
      sign +
      Math.abs(delta) +
      unit
  }
  function settings() {
    focus = -1
    markers = []
    if (mode === 'shade') {
      prepareShade()
      markers = canopies
    }
    if (mode === 'flood') {
      prepareRain()
      markers = rain.all.map((s) => ({ ...rain.b.cells[s.k], type: s.type }))
    }
    if (mode === 'event') markers = closureSite(data.flows[0].peak)
    limit = markers.length
    $('Plan').hidden = !comparable()
    $('Count').hidden = mode === 'event' || !limit
    $('Focus').disabled = !limit
    $('Compare').disabled = comparable() && !limit
    $('Count').replaceChildren()
    const types =
      mode === 'shade'
        ? [t('그늘막', 'Shade', '日よけ'), t('나무', 'Trees', '木')]
        : [t('시설', 'Sites', '施設')]
    types.forEach((type, j) => {
      for (let i = 1; i <= limit; i++)
        $('Count').add(new Option(type + ' × ' + i, (j ? 'tree-' : '') + i))
    })
    $('Count').value = (trees ? 'tree-' : '') + limit
    if (mode === 'flood') updateRain()
  }
  function updateRain() {
    if (rain.measures.length === limit) return
    rain.measures = rain.all.slice(0, limit)
    rain.frames[1] = historyOfRain(rain.b, flood, rain.measures)
  }
  const cache = new Map(),
    chains = new Map()
  function prepareRain() {
    if (rain) return
    const b = basin(width, terrain[id], map.w)
    const base = historyOfRain(b, flood, [])
    let measures = flood.sites
    if (!measures.length) {
      const scores = new Map()
      for (const p of points) {
        const k = b.index(p)
        if (base.at(-1)[k] >= flood.thresholdM)
          scores.set(k, (scores.get(k) || 0) + p.m)
      }
      measures = [...scores]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k]) => ({ k, type: 'tank' }))
    }
    rain = {
      b,
      all: measures,
      measures,
      frames: [base, historyOfRain(b, flood, measures)],
    }
  }
  function shadeAt(hour) {
    if (!cache.has(hour)) {
      const dir = sun(date, hour).map((x) => x * 4500)
      cache.set(
        hour,
        points.map((p) => dir[1] > 0 && blocked([p.x, 1.5, p.z], ...dir)),
      )
    }
    return cache.get(hour)
  }
  function prepareShade() {
    if (canopies) return
    canopies = sites.filter((s) => s.type === 'shade')
    if (!canopies.length) {
      const shadow = shadeAt(14),
        samples = points.map((p, i) => ({
          ...p,
          shade: shadow[i],
          added: false,
        }))
      for (let i = 0; i < 4; i++) {
        const q = suggest(samples, 'shade')
        if (!q) break
        canopies.push(q)
        for (const p of samples) if (dist(p, q) <= 6) p.added = true
      }
    }
  }
  function renderLayer(u, seconds, proposal) {
    layer.begin()
    pieces.begin(seconds)
    if (bench.active) {
      bench.draw(layer, pieces)
      pieces.end()
      return { hour: bench.hour, day: date }
    }
    detail = ''
    effect = ''
    measure = null
    if (onTable())
      for (let i = 0; i < limit; i++)
        pieces.mark(markers[i], trees ? 'trees' : mode, proposal, focus === i)
    const mini = onTable()
    const selected = mini && focus >= 0 ? markers[focus] : null
    const { line, dot, pin, quad } = layer
    const ix = +proposal
    let hour = 17.7,
      day = date
    phase =
      mode === 'sky' ? t(
        '도시 비행',
        'Flight',
        '街の飛行',
      ) : titles[modes.indexOf(mode)]
    const segment = (p, c, w = 3.2) =>
      line(
        p.x - p.dx / 2,
        p.z - p.dz / 2,
        p.x + p.dx / 2,
        p.z + p.dz / 2,
        w,
        c,
        mini && mode === 'flood' ? 10 : 3,
      )
    if (mode === 'transit') {
      hour = 6 + 15 * u
      const key = $('Line').value,
        main = data.lines[key]
      const supplement =
        data.link && data.link !== key
          ? data.link
          : Object.keys(data.lines).find(
              (k) =>
                data.lines[k].mode !== main.mode &&
                data.lines[k].segments.length &&
                data.lines[k].stops.length,
            )
      for (const k of [supplement, key]) {
        if (!k) continue
        const l = data.lines[k],
          c = k === key ? mint : amber
        for (const [x, z, a, b] of l.segments) {
          line(x, z, a, b, k === key ? 9 : 6, c, 5)
        }
        if (!chains.has(k)) chains.set(k, routeChains(l.segments))
        for (const path of chains.get(k)) {
          if (path.total < 12) continue
          for (let d = (seconds * 66) % 95; d < path.total; d += 95)
            dot(...onTrack(path, d), 14, ice, 7)
        }
        for (const s of l.stops) {
          const p = data.stops[s]
          pin(p.x, p.z, c)
        }
      }
      headline =
        $('Line').selectedOptions[0].textContent +
        ' · ' +
        main.stops.length +
        t(
          '개 정차점',
          main.stops.length === 1 ? ' stop' : ' stops',
          'か所の停車地点',
        )
      hint =
        t('민트 선택 노선', 'Mint selected', 'ミント＝選んだ路線') +
        (supplement
          ? '　/　' + t('주황 ', 'Gold ', 'オレンジ ') + data.lines[supplement].ref
          : '')
      legend = t(
        '06–21시 · OSM 노선 일부 · 빛의 이동은 연출이며 배차·운행 정보가 아닙니다.',
        '06–21 h · OSM segments. Moving lights illustrate routes, not service times.',
        '6～21時・OSMの一部の路線です。光の動きは演出で、時刻や運行の情報ではありません。',
      )
      stamp = clock(hour)
    } else if (mode === 'walk') {
      const { baseline: w } = data,
        budget = w.limit * u
      let count = 0
      for (const [a, d] of w.tree)
        for (const { to: b, m } of a.edges) {
          const left = budget - d.m - w.a.gap
          if (left <= 0) continue
          const f = Math.min(1, left / m),
            x = a.x + (b.x - a.x) * f,
            z = a.z + (b.z - a.z) * f
          const c =
            d.m / data.speed < 300
              ? mint
              : d.m / data.speed < 600
                ? blue
                : amber
          line(a.x, a.z, x, z, 4.6, c)
          if (f < 1) dot(x, z, 10, ice)
        }
      for (const r of w.results)
        if (r.m <= budget) {
          dot(r.p.x, r.p.z, 14, r.p.kind === 'transit' ? ice : amber, 9)
          count++
        }
      pin(data.chosen.x, data.chosen.z, ice)
      headline = count + t('곳 도달', ' places reached', 'か所に到達')
      hint = data.name + ' · ' + data.speed + ' m/s'
      stamp = (u * data.minutes).toFixed(1) + t('분', ' min', '分')
      legend = t(
        '민트 5분 이내 · 파랑 10분 · 주황 15분 · 직선 연결을 포함한 추정',
        'Mint ≤5 min · blue ≤10 · amber ≤15 · includes estimated connectors',
        'ミント5分以内・青10分・オレンジ15分・直線での接続を含む推定',
      )
    } else if (mode === 'event') {
      const { slot, flows } = data,
        f = flows[ix]
      day = slot.date || date
      const [h, m] = (slot.time || '18:00').split(':').map(Number)
      hour = h + m / 60 - ((1 - u) * slot.window) / 60
      if (hour < 0) {
        hour += 24
        day = new Date(Date.parse(day + 'T00:00Z') - 86400000)
          .toISOString()
          .slice(0, 10)
      }
      if (flows[0].peak) badge(flows[0].entries, flows[1].entries, t(
        '곳',
        '',
        'か所',
      ))
      if (selected)
        detail =
          t('통제 구간 · 기존 유입 ', 'Closed link · original flow ', '通行止め区間・元の流れ ') +
          Math.ceil(flows[0].peak.people / slot.window) +
          t('명/분', '/min', '人/分')
      const paths = tracks[ix]
      for (const e of f.edges)
        line(
          ...e.line,
          (mini ? 7 : 4) + (5 * e.people) / f.peak.people,
          e.people > 0.79 * f.peak.people ? red : amber,
        )
      if (proposal && flows[0].peak) {
        if (mini)
          for (const e of flows[0].edges)
            if (!retained.has(e.key)) line(...e.line, 4, [0.31, 0.38, 0.5], 3)
        line(...flows[0].peak.line, 10, mini ? red : [0.65, 0.65, 0.74], 4)
      }
      const n = Math.min(380, slot.count)
      if (paths.length)
        for (let i = 0; i < n; i++) {
          const track = paths[i % paths.length]
          const remaining = ((i + 0.5) / n - u) * slot.window * 60 * slot.speed
          if (remaining < 0 || remaining > track.total) continue
          const [x, z] = onTrack(track, track.total - remaining)
          dot(
            x + Math.sin(i * 72) * 2,
            z + Math.cos(i * 47) * 2,
            mini ? 12 : 5,
            ice,
            7,
          )
        }
      pin(data.chosen.x, data.chosen.z, mint)
      phase += proposal
        ? t(' · 주요 구간 통제', ' · Link closed', ' ・主な区間を通行止め')
        : t(' · 통제 전', ' · Open', ' ・通行止め前')
      headline =
        f.entries +
        t(
          '개 교통 연결점',
          f.entries === 1 ? ' access node' : ' access nodes',
          'か所の交通の接続点',
        )
      hint =
        slot.count +
        t('명 / ', ' people / ', '人 / ') +
        slot.window +
        t('분 · 구간 최대 ', ' min · peak ', '分・区間の最大 ') +
        (f.peak ? Math.ceil(f.peak.people / slot.window) : '—') +
        t('명/분', '/min', '人/分')
      stamp = clock(hour)
      legend = t(
        '가상 도착 흐름 · 점은 보행 표본 · 빨강은 통행 집중 · 대피 안내가 아닙니다.',
        'Trial arrivals · sample particles · red busy links · not for evacuation',
        '仮の到着の流れです。点は歩行者の標本、赤は混雑を表します。避難の案内ではありません。',
      )
    } else if (mode === 'flood') {
      prepareRain()
      const { b, measures, frames } = rain,
        k = Math.round(u * flood.hours * 60),
        depth = frames[ix][k]
      if (selected) {
        const depthAt = (i) => (frames[i][k][selected.k] * 100).toFixed(1)
        detail =
          (selected.type === 'pump' ? t('펌프', 'Pump', 'ポンプ') : t(
            '저류조',
            'Tank',
            '貯留槽',
          )) +
          t(' 지점 최고 수심 ', ' · peak depth ', ' 地点の最高水深 ') +
          depthAt(0) +
          ' → ' +
          depthAt(1) +
          ' cm'
      }
      let affected = 0,
        baseLength = 0,
        planLength = 0
      for (const c of b.cells) {
        const v = depth[c.k]
        if (v < 0.006) continue
        const s = b.step * (mini ? 0.995 : 0.98)
        if (mini) pieces.water(c, s, waterHeight(v), v >= flood.thresholdM)
        else
          quad(
            c.x - s / 2,
            c.z - s / 2,
            s,
            0,
            0,
            s,
            v >= flood.thresholdM ? [0.08, 0.41, 0.96] : [0.23, 0.71, 0.89],
            1.2,
          )
      }
      for (const p of points) {
        const j = b.index(p),
          before = frames[0][k][j] >= flood.thresholdM,
          planned = frames[1][k][j] >= flood.thresholdM
        if (before) baseLength += p.m
        if (planned) planLength += p.m
        if (proposal ? planned : before) {
          affected += p.m
          segment(p, red, mini ? 7 : 5)
        } else if (mini && proposal && before) segment(p, mint, 10)
      }
      badge(baseLength, planLength, ' m')
      if (proposal && !mini)
        for (const s of measures) {
          const p = b.cells[s.k]
          pin(p.x, p.z, mint)
        }
      phase += proposal
        ? t(' · 설치 후', ' · After', ' ・設置後')
        : t(' · 설치 전', ' · Before', ' ・設置前')
      headline = fmt(affected) + t(' 기준 이상', ' affected', ' 基準以上')
      hint =
        flood.rateMMh +
        ' mm/h · ' +
        Math.round(flood.thresholdM * 100) +
        ' cm · ' +
        (flood.sites.length
          ? t('사용자 배치', 'Your trial', '自分の配置')
          : t('저류 예시', 'Storage example', '貯留の例')) +
        ' × ' +
        measures.length
      stamp = '+' + k + t('분', ' min', '分')
      legend = t(
        '누적 최고 모의 수심 · 빨강 기준 이상 · 32m 격자 · 실제 예보가 아닙니다.',
        'Peak depth to date · red above threshold · ~32 m grid · simulation only',
        '計算上の最高水深です。赤は基準以上、格子は32 m。実際の予報ではありません。',
      )
    } else if (mode === 'shade') {
      prepareShade()
      hour = Math.round((8 + 10 * u) * 4) / 4
      const shadows = shadeAt(hour),
        light = sun(date, hour)[1] > 0
      let exposed = 0,
        baseLength = 0,
        planLength = 0
      const activeSites = canopies.slice(0, limit),
        radius = trees ? 4 : 6
      if (light)
        points.forEach((p, i) => {
          const added =
            !shadows[i] && activeSites.some((c) => dist(c, p) <= radius)
          if (!shadows[i]) baseLength += p.m
          if (!shadows[i] && !added) planLength += p.m
          const covered = shadows[i] || (proposal && added)
          if (!covered) exposed += p.m
          if (mini) {
            if (added) segment(p, proposal ? mint : amber, 9)
            else
              segment(p, covered ? [0.13, 0.32, 0.38] : [0.88, 0.57, 0.17], 2.6)
          } else segment(p, covered ? mint : amber)
        })
      if (light) {
        badge(baseLength, planLength, ' m')
        if (selected) {
          const local = points.reduce(
            (m, p, i) =>
              m + (!shadows[i] && dist(selected, p) <= radius ? p.m : 0),
            0,
          )
          detail =
            t(
              '반경 ' + radius + 'm 내 추가 그늘 ',
              'Added shade within ' + radius + ' m · ',
              '半径' + radius + ' m以内で増えた日陰 ',
            ) + fmt(local)
        }
      }
      if (proposal && !mini)
        for (const p of activeSites) {
          quad(
            p.x - radius,
            p.z - radius,
            2 * radius,
            0,
            0,
            2 * radius,
            mint,
            5,
          )
          pin(p.x, p.z, mint)
        }
      phase += proposal
        ? t(' · 설치 후', ' · After', ' ・設置後')
        : t(' · 설치 전', ' · Before', ' ・設置前')
      if (trees)
        phase =
          t('그늘', 'Shade', '日陰') +
          (proposal
            ? t(' · 식재 후', ' · Planted', ' ・植えた後')
            : t(' · 식재 전', ' · Before planting', ' ・植える前'))
      headline = light
        ? fmt(exposed) + t(' 직사광', ' sunlit', ' 直射日光')
        : t('일몰 후', 'No direct sun', '日没後')
      hint =
        date +
        ' · ' +
        (trees
          ? t('성목 가정 4m', 'Trial trees · 4 m', '成木を4 mと仮定')
          : sites.some((s) => s.type === 'shade')
            ? t('사용자 그늘막', 'Your canopies', '自分の日よけ')
            : t('그늘막 예시', 'Trial canopies', '日よけの例')) +
        ' × ' +
        activeSites.length
      stamp = clock(hour)
      legend = t(
        '민트 그늘 · 주황 햇빛 · 15분 간격 · 반경 ' + radius + 'm 가정',
        'Mint shade · gold sun · 15 min steps · ' + radius + ' m trial radius',
        'ミント＝日陰・オレンジ＝日なた・15分間隔・半径' + radius + ' mと仮定',
      )
    } else {
      hour = sceneTime(looks[look], u)
      headline = name
      hint =
        date +
        ' · ' +
        (look === 2
          ? t('축소 모형', 'Scale model', '縮小模型')
          : look === 4
            ? t('도시의 밤', 'After dark', '夜の街')
            : t('오후부터 야경까지', 'Afternoon into night', '午後から夜景まで'))
      stamp = clock(hour)
      legend =
        look === 2
          ? t(
              '드래그로 회전 · 두 손가락 또는 휠로 확대 · 거리 산책은 자연색으로 전환',
              'Drag to rotate · Pinch or scroll to zoom · Street uses Natural',
              'ドラッグで回転・2本指かホイールで拡大・通りの散歩は自然色になります',
            )
          : t(
              '지도 기반 건물 · 외벽과 원경은 연출입니다.',
              'Mapped buildings · illustrative materials and background',
              '地図にもとづく建物です。外壁と遠景は演出です。',
            )
    }
    if (street) {
      phase = t('거리 산책', 'Street view', '通りを散歩')
      headline = name + ' · ' + (routeIndex + 1) + ' / ' + streets.length
      hint = t(
        '지도 기반 · 가상 차량과 보행자',
        'Mapped corridor · simulated traffic',
        '地図にもとづく通り・車と歩行者は仮想です',
      )
      legend = t(
        '드래그로 둘러보기 · 재생으로 이동',
        'Drag to look around · Play to travel',
        'ドラッグで見回す・再生で移動',
      )
    }
    if (mode === 'sky') phase += ' · ' + labels[look]
    if (comparable()) {
      if (!limit) {
        effect = t('비교 가능한 지점 없음', 'No eligible site', '比べられる地点がありません')
        phase = titles[modes.indexOf(mode)]
      }
      if (mini) {
        if (mode === 'shade')
          legend = t(
            '주황 직사광 · 민트 추가 그늘 · 반경 ' + (trees ? 4 : 6) + 'm 가정',
            'Gold sun · mint added shade · ' + (trees ? 4 : 6) + ' m radius',
            'オレンジ＝直射日光・ミント＝増えた日陰・半径' +
              (trees ? 4 : 6) +
              ' mと仮定',
          )
        if (mode === 'flood')
          legend = t(
            '누적 최고 수심 · 높이 과장 · 빨강 기준 이상 · 민트 개선 · 예보 아님',
            'Peak depth exaggerated · red above threshold · mint improved · simulation',
            '計算上の最高水深・高さは誇張・赤＝基準以上・ミント＝改善・予報ではありません',
          )
        if (mode === 'event')
          legend = t(
            '빨강 집중 · 회색 사라진 경로 · 가상 보행 · 대피 안내 아님',
            'Red busy · grey lost paths · simulated arrivals only',
            '赤＝混雑・灰＝なくなった経路・仮の歩行・避難の案内ではありません',
          )
        if (limit)
          legend +=
            ' · ' +
            (selected
              ? t('단면 · 표식 확대', 'Cutaway · enlarged symbols', '断面・印を拡大')
              : t('표식 확대 표현', 'Symbols enlarged', '印を拡大して表示'))
      }
    }
    pieces.end()
    return { hour, day }
  }
  function comparable() {
    return ['event', 'shade', 'flood'].includes(mode)
  }
  function render(u = time, proposal = after, seconds = u * 18) {
    if (bench.street) return bench.renderStreet()
    U.inspection.value.set(0, 0, 0)
    const { hour, day } = renderLayer(u, seconds, proposal)
    const solar = sun(day, hour)
    U.sun.value.fromArray(solar)
    U.day.value = Math.max(
      -1,
      Math.min(0.98, solar[1] * 1.32 + (solar[1] < 0 ? solar[1] * 3 : 0)),
    )
    U.clock.value = bench.active ? bench.clock : seconds
    const key = day + Math.round(hour * 60)
    if (key !== shadowKey) {
      model.updateSun(null, true)
      shadowKey = key
    }
    const flight = mode === 'sky',
      close = $('Camera').value === 'near',
      top = $('Camera').value === 'top'
    const p = ease(u),
      phi =
        angle +
        (bench.focus?.orbit || 0) +
        (flight ? -1.1 + 1.94 * p : -0.66 + 1.15 * p)
    const target = ['walk', 'event'].includes(mode)
      ? data.chosen
      : { x: 0, z: 0 }
    const mobile = cam.aspect < 1,
      aspect = mobile ? Math.min(1.85, 1 / cam.aspect) : 1
    const radius =
      width *
      zoom *
      (close ? 0.51 : flight ? 1.43 : 1.17) *
      aspect *
      (1 - 0.12 * Math.sin(Math.PI * u))
    const pitch = Math.max(
      0.26,
      Math.min(
        1.53,
        (top
          ? 1.48
          : flight
            ? 0.42 + 0.12 * Math.cos(p * Math.PI)
            : close
              ? 0.74
              : 1.0) + tilt,
      ),
    )
    const tx = target.x * (close ? 0.91 : 0.46),
      tz = target.z * (close ? 0.91 : 0.46)
    cam.fov = flight ? 48 : 54
    cam.near = 1
    cam.far = 35000
    const y = flight ? Math.min(268, width * 0.289) : close ? 15 : 65
    cam.position.set(
      tx + radius * Math.sin(phi) * Math.cos(pitch),
      y + radius * Math.sin(pitch),
      tz + radius * Math.cos(phi) * Math.cos(pitch),
    )
    cam.lookAt(tx, y, tz)
    if (onTable() || (flight && look === 2 && !street)) {
      // Repeat the same camera move in both halves, independently of the scenario.
      const tour = exporting && onTable() && focus < 0 && limit > 0
      const spot =
        bench.focus ||
        (onTable()
          ? focus >= 0
            ? markers[focus]
            : tour
              ? markers[0]
              : null
          : null)
      const mix = bench.focus
        ? bench.focus.progress
        : spot
          ? tour
            ? ease(Math.min(1, Math.max(0, (u - 0.15) / 0.62)))
            : 1
          : 0
      if (spot)
        U.inspection.value.set(
          spot.x,
          spot.z,
          19 * ease(Math.max(0, (mix - 0.75) * 4)),
        )
      const cx = (spot?.x || 0) * mix,
        cz = (spot?.z || 0) * mix,
        cy = 8 * mix + width * 0.12 * (1 - mix)
      const elevation = top
        ? 1.48
        : Math.min(
            1.48,
            Math.max(0.48, (onTable() ? 0.89 + 0.28 * mix : 0.69) + tilt),
          )
      const distance =
        width *
        zoom *
        (spot?.zoom ?? 1) *
        ((close ? 1.68 : 2.94) * (1 - mix) + (bench.focus ? 1.04 : 0.4) * mix) *
        Math.max(1, (1 / cam.aspect) * 0.94)
      cam.fov = 32
      cam.position.set(
        cx + distance * Math.sin(phi) * Math.cos(elevation),
        cy + distance * Math.sin(elevation),
        cz + distance * Math.cos(phi) * Math.cos(elevation),
      )
      cam.lookAt(cx, cy, cz)
      cam.near = 12
    }
    if (street) {
      const d = dolly(streets[routeIndex], u, angle, tilt, zoom)
      cam.position.fromArray(d.eye)
      cam.lookAt(...d.aim)
      cam.fov = d.fov
      cam.near = 0.25
    }
    cam.updateProjectionMatrix()
    if (
      (onTable() || (flight && look === 2)) &&
      !street &&
      !exporting &&
      !box.classList.contains('folded') &&
      !bench.focus?.film
    ) {
      // Off-axis framing leaves room for the controls without moving the model.
      const side = box.clientWidth >= 1050 || box.clientHeight <= 520
      const m = cam.projectionMatrix
      if (side) m.elements[8] = -0.3
      else
        m.elements[9] = bench.focus?.editing
          ? -0.5
          : -(bench.focus?.lift ?? 0.23)
      cam.projectionMatrixInverse.copy(m).invert()
    }
    cam.updateMatrixWorld()
    layer.end(el.height, cam)
    paint()
    if (bench.active) {
      bench.drawPins()
      return
    }
    if (!exporting) {
      $('Compare').textContent =
        mode === 'event'
          ? after
            ? t('통제 전 보기', 'View open', '通行止め前を見る')
            : t('통제 후 보기', 'View closed', '通行止め後を見る')
          : trees
            ? after
              ? t('식재 전 보기', 'Before trees', '植える前を見る')
              : t('식재 후 보기', 'With trees', '植えた後を見る')
            : after
              ? t('설치 전 보기', 'View before', '設置前を見る')
              : t('설치 후 보기', 'View after', '設置後を見る')
      $('Local').hidden = !detail
      $('Local').textContent = detail
      $('Delta').hidden = !effect
      $('Delta').textContent = effect
      $('Delta').classList.toggle(
        'loss',
        !!measure && (mode === 'event' ? measure.delta < 0 : measure.delta > 0),
      )
      if (comparable()) {
        $('Focus').textContent = !limit
          ? t('지점 없음', 'No site', '地点なし')
          : focus < 0
            ? t('지점 확대', 'Inspect', '地点を拡大')
            : focus === limit - 1
              ? t('전체 보기', 'Overview', '全体を見る')
              : t('다음 ', 'Next ', '次へ ') + (focus + 2) + '/' + limit
        $('Focus').setAttribute(
          'aria-label',
          focus < 0
            ? t('첫 지점 확대', 'Inspect first site', '最初の地点を拡大')
            : focus === limit - 1
              ? t('전체 보기', 'Overview', '全体を見る')
              : t('다음 지점', 'Next site', '次の地点'),
        )
        $('Model').setAttribute('aria-pressed', String(table))
        $('Compare').setAttribute('aria-pressed', String(after))
      }
      $('Phase').textContent =
        phase + (focus >= 0 ? '  ·  ' + (focus + 1) + '/' + limit : '')
      $('Value').textContent = headline
      $('Hint').textContent = hint
      $('Stamp').textContent = stamp
      $('Note').textContent = legend
      $('Seek').value = Math.round(u * 1000)
    }
  }
  function resize() {
    if (!active || exporting) return
    const w = box.clientWidth,
      h = box.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(
      Math.min(1.6, devicePixelRatio, Math.sqrt(2600000 / (w * h))),
    )
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    render()
  }
  function play(state) {
    cancelAnimationFrame(frame)
    playing = state
    $('Play').textContent = state ? 'Ⅱ' : '▶'
    $('Play').setAttribute(
      'aria-label',
      state ? t('정지', 'Pause', '停止') : t('재생', 'Play', '再生'),
    )
    if (!state) return
    if (time >= 1) time = 0
    last = performance.now()
    function tick(now) {
      if (!playing || !active || exporting) return
      time = Math.min(1, time + Math.max(0, now - last) / 18000)
      last = now
      render()
      if (time >= 1) play(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  function choose(k, resumeAt) {
    play(false)
    street = k === 'street' && streets.length > 0
    if (k === 'street') k = 'sky'
    trees = k === 'trees'
    if (trees) k = 'shade'
    mode = k
    settings()
    $('Street').hidden = k !== 'sky' || !streets.length
    $('Street').textContent = street
      ? t('항공으로', 'Aerial', '空から見る')
      : t('거리 산책', 'Street', '通りを散歩')
    $('Next').hidden = !street
    $('Camera').hidden = street
    $('Looks').hidden = $('Link').hidden = k !== 'sky'
    style(look)
    for (const b of box.querySelectorAll('[data-cc]'))
      b.setAttribute('aria-pressed', b.dataset.cc === mode)
    $('Line').hidden = k !== 'transit'
    $('Compare').hidden = !comparable()
    $('Edit').hidden = k === 'sky'
    $('Save').textContent =
      comparable() && limit > 0
        ? t('전후 영상 저장', 'Export both', '前後の動画を保存')
        : t('영상 저장', 'Export', '動画を保存')
    after = k !== 'event' || data.slot.excluded
    $('Compare').setAttribute('aria-pressed', after)
    time =
      k === 'shade'
        ? 0.6
        : k === 'event'
          ? 0.74
          : k === 'flood'
            ? 1
            : k === 'walk'
              ? 1
              : 0.54
    zoom = 1
    angle = tilt = 0
    if (resumeAt !== undefined) time = resumeAt
    $('Camera').value = k === 'event' && !table ? 'near' : 'orbit'
    resize()
  }
  for (const b of box.querySelectorAll('[data-cc]'))
    b.onclick = () => choose(b.dataset.cc)
  function style(i) {
    look = i
    box.classList.toggle('tabletop', onTable() || (mode === 'sky' && i === 2))
    box.classList.toggle('policy', comparable())
    $('Plant').hidden = mode !== 'sky' || i !== 2 || street
    U.study.value = onTable()
    U.edition.value = onTable()
      ? 2
      : mode === 'sky'
        ? street && i === 2
          ? 0
          : i
        : 0
    for (const b of $('Looks').children)
      b.setAttribute('aria-pressed', String(b.dataset.look === looks[i]))
  }
  for (const b of $('Looks').children)
    b.onclick = () => {
      const i = looks.indexOf(b.dataset.look)
      if (street && i === 2) {
        const resume = playing
        look = i
        choose('sky', time)
        if (resume) play(true)
      } else {
        style(i)
        render()
      }
    }
  $('Street').onclick = () => {
    const resume = playing
    if (!street && look === 2) look = 0
    choose(street ? 'sky' : 'street', time)
    if (resume) play(true)
  }
  $('Next').onclick = () => {
    routeIndex = (routeIndex + 1) % streets.length
    angle = tilt = 0
    zoom = 1
    render()
  }
  $('Plant').onclick = () => {
    table = true
    choose('trees')
    if (limit) inspect(0)
  }
  $('Model').onclick = () => {
    table = !table
    focus = -1
    zoom = 1
    tilt = angle = 0
    style(look)
    render()
  }
  function inspect(index) {
    table = true
    focus = index
    zoom = 1
    angle = tilt = 0
    $('Camera').value = 'orbit'
    style(look)
    render()
  }
  $('Focus').onclick = () => {
    if (!limit) return
    inspect(focus + 1 >= limit ? -1 : focus + 1)
  }
  $('Count').onchange = () => {
    trees = $('Count').value.startsWith('tree-')
    limit = Number($('Count').value.replace('tree-', ''))
    if (focus >= limit) focus = -1
    if (mode === 'flood') updateRain()
    after = true
    render()
  }
  $('Compare').onclick = () => {
    play(false)
    after = !after
    $('Compare').setAttribute('aria-pressed', after)
    render()
  }
  $('Seek').oninput = () => {
    play(false)
    time = +$('Seek').value / 1000
    render()
  }
  $('Fold').onclick = () => {
    const folded = box.classList.toggle('folded')
    $('Fold').textContent = folded ? '⌃' : '⌄'
    $('Fold').setAttribute('aria-expanded', String(!folded))
    render()
  }
  $('Play').onclick = () => play(!playing)
  $('Camera').onchange = () => {
    angle = tilt = 0
    zoom = 1
    render()
  }
  $('Line').onchange = () => render()
  let tap = null
  function pickSite(x, y) {
    if (bench.active) return
    const rect = el.getBoundingClientRect()
    let best = 25,
      ix = -1
    for (let i = 0; i < limit; i++) {
      const p = markers[i],
        screen = new Vector3(p.x, 14, p.z).project(cam)
      if (Math.abs(screen.z) > 1) continue
      const d = Math.hypot(
        x - rect.left - (screen.x + 1) * rect.width * 0.5,
        y - rect.top - (1 - screen.y) * rect.height * 0.5,
      )
      if (d < best) {
        best = d
        ix = i
      }
    }
    if (ix >= 0) {
      play(false)
      inspect(focus === ix ? -1 : ix)
    }
  }
  const pointers = new Map()
  let pinch
  function separation() {
    const [a, b] = pointers.values()
    return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))
  }
  function endPointer(e) {
    if (!pointers.delete(e.pointerId)) return
    if (
      tap &&
      onTable() &&
      e.type === 'pointerup' &&
      Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 6
    )
      pickSite(e.clientX, e.clientY)
    tap = null
    const [p] = pointers.values()
    drag = p ? [...p, angle, tilt] : null
  }
  function down(e) {
    if (!bench.turning) return
    if (!active || exporting) return
    tap = pointers.size ? null : [e.clientX, e.clientY]
    if (pointers.size >= 2) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 2) pinch = separation() * zoom
    el.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY, angle, tilt]
  }
  function move(e) {
    if (!drag || !active || exporting || !pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 2) {
      zoom = Math.min(2, Math.max(0.56, pinch / separation()))
      render()
      return
    }
    angle = drag[2] - (e.clientX - drag[0]) * 0.006
    tilt = Math.max(
      -0.68,
      Math.min(0.68, drag[3] + (e.clientY - drag[1]) * 0.004),
    )
    render()
  }
  function wheel(e) {
    if (!active || exporting) return
    e.preventDefault()
    if (!bench.turning) return bench.wheel(e)
    zoom = Math.min(2, Math.max(0.56, zoom * Math.exp(e.deltaY * 0.001)))
    render()
  }
  el.addEventListener('dblclick', () => {
    if (active && !exporting) {
      angle = tilt = 0
      zoom = 1
      render()
    }
  })
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    el.addEventListener(type, endPointer)
  el.addEventListener('wheel', wheel, { passive: false })
  // The map page stays underneath, out of reach of the keyboard.
  const cover = (on) => {
    for (const el of root.querySelectorAll('.cvHead, .cvLayout')) el.inert = on
  }
  function close(edit = false) {
    if (bench.guiding) return bench.exitGuide()
    if (!active || exporting) return
    if (bench.active) {
      bench.close()
      choose('shade')
      return
    }
    play(false)
    pointers.clear()
    drag = null
    active = false
    layer.group.visible = false
    U.study.value = false
    U.edition.value = 0
    U.civicLens.value = 0
    box.hidden = true
    cover(false)
    stage.prepend(el)
    returnToMap(edit ? mode : null, $('Line').value)
  }
  $('Home').onclick = home
  $('Back').onclick = () => close()
  $('Edit').onclick = () => close(true)
  window.addEventListener('keydown', (e) => {
    if (active && !document.querySelector('#movie[open]') && e.key === 'Escape')
      if (!bench.stopShow()) close()
  })
  new ResizeObserver(resize).observe(box)
  let notice
  $('Link').onclick = async () => {
    play(false)
    const url = new URL(location.href)
    url.search = ''
    url.searchParams.set('lang', t('ko', 'en', 'ja'))
    url.hash = shotPath(id, {
      street,
      look,
      routeIndex,
      time,
      camera: $('Camera').value,
      angle,
      tilt,
      zoom,
      date,
    })
    try {
      await navigator.clipboard.writeText(url.href)
      $('Link').textContent = t('복사 완료', 'Copied', 'コピーしました')
      clearTimeout(notice)
      notice = setTimeout(() => {
        $('Link').textContent = t('장면 링크', 'Copy link', '場面のリンク')
      }, 1800)
    } catch {
      window.prompt(t('장면 링크 복사', 'Copy scene link', '場面のリンクをコピー'), url.href)
    }
  }
  $('Save').onclick = () => {
    play(false)
    const composite = document.createElement('canvas'),
      ctx = composite.getContext('2d')
    const compare = comparable() && limit > 0
    exportDialog({
      info: {
        title:
          name +
          '   /   ' +
          (mode === 'sky' ? phase : titles[modes.indexOf(mode)]) +
          ' · ' +
          t('모의실험', 'Simulation', 'シミュレーション') +
          (compare && onTable()
            ? t(
                ' · 단면 및 표식 크기 연출',
                ' · Cutaway and enlarged symbols',
                ' ・断面と印の大きさは演出',
              )
            : '') +
          (mode === 'flood'
            ? t(' · 최고 수심 과장', ' · Peak depth exaggerated', ' ・最高水深を誇張')
            : ''),
        terrain: mode === 'flood',
      },
      start(w, h) {
        exporting = true
        renderer.setPixelRatio(1)
        renderer.setSize(w, h, false)
        cam.aspect = w / h
        composite.width = w
        composite.height = h
      },
      render(s) {
        const q = comparePhase(s / 18, compare)
        // Hold the final measurement for the last second of each comparison.
        q.time = Math.min(1, q.time * (compare ? 9 / 8 : 432 / 431))
        render(q.time, q.after, compare ? q.time * 9 : s)
        const w = composite.width,
          h = composite.height,
          unit = Math.min(w, h) / 720
        ctx.drawImage(el, 0, 0, w, h)
        const top = ctx.createLinearGradient(0, 0, 0, h * 0.18)
        top.addColorStop(0, '#03142990')
        top.addColorStop(1, '#03142900')
        ctx.fillStyle = top
        ctx.fillRect(0, 0, w, h * 0.18)
        const shade = ctx.createLinearGradient(0, h * 0.63, 0, h)
        shade.addColorStop(0, '#03142900')
        shade.addColorStop(1, '#031429e6')
        ctx.fillStyle = shade
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#8ef9d8'
        ctx.font = 'bold ' + 18 * unit + 'px system-ui'
        ctx.fillText(
          phase + '   /   ' + stamp,
          w * 0.047,
          h - (mode === 'flood' ? 175 : 148) * unit,
          w * 0.88,
        )
        ctx.fillStyle = 'white'
        ctx.font = 'bold ' + 30 * unit + 'px system-ui'
        ctx.fillText(
          headline,
          w * 0.047,
          h - (mode === 'flood' ? 137 : 110) * unit,
          w * 0.88,
        )
        ctx.font = 16 * unit + 'px system-ui'
        ctx.fillText(
          hint,
          w * 0.047,
          h - (mode === 'flood' ? 106 : 82) * unit,
          w * 0.88,
        )
        if (compare && effect) {
          ctx.fillStyle = '#fff1ba'
          ctx.font = 'bold ' + 17 * unit + 'px system-ui'
          ctx.fillText(
            t('전후  ', 'Before / after  ', '前後  ') + effect,
            w * 0.047,
            h - (mode === 'flood' ? 80 : 57) * unit,
            w * 0.88,
          )
        }
        return composite
      },
      restore() {
        exporting = false
        resize()
      },
    })
  }
  return {
    get active() {
      return active
    },
    open(config) {
      if (!layer) {
        layer = civicLayer(model.city.parent)
        pieces = policyPieces(layer.group)
      }
      layer.group.visible = true
      box.classList.remove('folded')
      $('Fold').textContent = '⌄'
      $('Fold').setAttribute('aria-expanded', 'true')
      active = true
      data = config.data
      retained = new Set(data.flows[1].edges.map((e) => e.key))
      date = config.date
      sites = config.sites
      flood = config.flood
      rain = canopies = shadowKey = null
      cache.clear()
      tracks = [makeTracks(data.baseline), makeTracks(data.proposal)]
      U.civicLens.value = 1
      box.hidden = false
      cover(true)
      box.prepend(el)
      el.hidden = false
      $('Line').replaceChildren()
      for (const [k, l] of Object.entries(data.lines).sort(([a], [b]) =>
        b.localeCompare(a),
      ))
        $('Line').add(
          new Option(
            (l.mode === 'bus' ? t('버스 ', 'Bus ', 'バス ') : t(
              '지하철 ',
              'Metro ',
              '地下鉄 ',
            )) +
              l.ref,
            k,
          ),
        )
      $('Line').value = data.key
      if (config.mode === 'studio') {
        choose('shade')
        enterBench()
        const experiment = [
          'stop',
          'move',
          'market',
          'shade',
          'rain',
          'lamp',
        ].indexOf(location.hash.split('/')[6])
        if (location.hash.split('/')[6] === 'guide')
          bench.guide(location.hash.split('/')[7], true)
        if (location.hash.split('/')[6] === 'mix')
          bench.combine(location.hash.split('/')[7] === 'compare')
        if (experiment >= 0) bench.preview(experiment)
        return
      }
      look = Math.max(0, looks.indexOf(config.mode))
      routeIndex = 0
      const shot = readShot(location.hash, streets.length)
      if (shot && ['street', 'sky'].includes(config.mode)) {
        look = shot.look
        routeIndex = shot.routeIndex
        date = shot.date || date
        choose(shot.mode, shot.time)
        angle = shot.angle
        tilt = shot.tilt
        zoom = shot.zoom
        $('Camera').value = shot.camera
        render()
      } else
        choose(config.mode === 'print' ? 'street' : look ? 'sky' : config.mode)
    },
  }
}
