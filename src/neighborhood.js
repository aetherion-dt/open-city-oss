import districts from '../data/neighborhood.json'
import { network } from './coolwalk.js'
import { dist } from './access.js'
import {
  overlaps,
  snap,
  walks,
  reachableEdges,
  demand,
  transfers,
  trip,
} from './mobility.js'

export const localViews = ['places', 'transit', 'walk', 'events']
const examples = {
  sel: [
    'way/73533846',
    '석촌호수 벚꽃축제 개막',
    'Lake Cherry Blossom opening',
    '石村湖 桜まつり 開幕',
    '2026-04-03',
    '18:00',
    'https://www.songpa.go.kr/culture/detailInfo.do?key=3800&resrceCd=CT0155-1000031&sc1=CT0155',
  ],
  tyo: [
    'node/2388566136',
    '도쿄 나이트 앤 라이트',
    'Tokyo Night & Light',
    '東京ナイト＆ライト',
    '',
    '20:00',
    'https://tokyoprojectionmappingproject.jp/',
  ],
  nyc: [
    'way/34633854',
    '엠파이어 스테이트 빌딩 계단 오르기',
    'Empire State Building Run-Up',
    'エンパイア・ステート・ビル 階段レース',
    '2025-10-08',
    '',
    'https://www.esbnyc.com/node/2626',
  ],
  sin: [
    'node/10310520680',
    '스펙트라',
    'Spectra',
    'スペクトラ',
    '',
    '20:00',
    'https://www.marinabaysands.com/content/dam/singapore/marinabaysands/master/main/home/company-information/media-centre/factsheets/spectra-light-and-water-show.pdf',
  ],
}
// The map data gives these two places in Tokyo a Korean name only.
const japanese = {
  'node/2388566136': '東京都庁 北展望室',
  'node/2388566137': '東京都庁 南展望室',
}
export function neighborhood({ box, id, source, points, t, refresh, zone }) {
  const data = districts[id],
    nodes = network(source, points),
    { spots, lines, stops } = data
  const [ref, ko, en, ja, day, start, url] = examples[id]
  const agenda = []
  const event = spots.find((p) => p.ref === ref)
  const entrance = snap(nodes, event)
  // Polygon centroids can fall in a lake or inside a building. Use a trial pedestrian meeting point.
  if (entrance.gap <= 120) {
    event.x = entrance.node.x
    event.z = entrance.node.z
  }

  const targets = source.places.map(([x, z, kind, ko, en, type, ref]) => ({
    x,
    z,
    kind,
    name: ko,
    en,
    type,
    ref,
  }))
  const all = [
    ...spots,
    ...targets.filter((p) => ['health', 'public', 'transit'].includes(p.kind)),
  ]
  const names = {
    park: t('공원', 'Park', '公園'),
    sight: t('명소', 'Sight', '名所'),
    culture: t('문화', 'Culture', '文化'),
    shop: t('쇼핑', 'Shopping', '買い物'),
    market: t('시장', 'Market', '市場'),
    transit: t('교통', 'Transit', '交通'),
    health: t('의료', 'Health', '医療'),
    public: t('편의시설', 'Amenities', '生活施設'),
    bus: t('버스', 'Bus', 'バス'),
    subway: t('지하철', 'Metro', '地下鉄'),
  }
  const name = (p) =>
    // The first name is the local one: Japanese in Tokyo.
    t(
      p.name,
      p.en,
      japanese[p.ref] || (id === 'tyo' ? p.name : p.en),
    ) ||
    p.name ||
    p.en ||
    {
      toilets: t('화장실', 'Toilets', 'トイレ'),
      bench: t('벤치', 'Bench', 'ベンチ'),
      drinking_water: t('음수대', 'Water', '水飲み場'),
      bus_stop: t('버스 정류장', 'Bus stop', 'バス停'),
      subway_entrance: t('지하철 입구', 'Metro entrance', '地下鉄の入口'),
      pharmacy: t('약국', 'Pharmacy', '薬局'),
    }[p.type] ||
    names[p.kind]
  const fmt = (m) => Math.round(m).toLocaleString('en-US') + ' m'
  const title = (k) => names[lines[k].mode] + ' ' + lines[k].ref
  const keys = Object.keys(lines).sort(
    (a, b) =>
      lines[b].mode.localeCompare(lines[a].mode) ||
      lines[b].stops.length - lines[a].stops.length,
  )
  let key = keys[0],
    mode = 0,
    chosen = event,
    minutes = 15,
    speed = 1.2,
    walk,
    edges = [],
    hits = [],
    focus = null,
    flow,
    original,
    link = null,
    filter = 'all',
    excluded = false
  const $ = (k) => box.querySelector('#nb' + k)
  const steps = [
    t('발견', 'Places', '発見'),
    t('노선', 'Transit', '路線'),
    t('생활권', 'Walk', '生活圏'),
    t('행사', 'Events', 'イベント'),
  ]
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  box.innerHTML = `<div id="nbSteps">${steps.map((s, i) => '<button data-nb="' + i + '">' + s + '</button>').join('')}</div>
 <h2 id="nbTitle"></h2><div id="nbMeta"></div>
 <div id="nbFilters"></div>
 <select id="nbLine" aria-label="${t('교통 노선', 'Transit route', '交通の路線')}"></select>
 <div id="nbEvent"><a href="${url}" target="_blank" rel="noopener">${t(ko, en, ja)} ↗</a>
 <p>${day ? t('과거 일정', 'Past listing', '過去の日程') + ' · ' + day : t('정기 공연 예시', 'Recurring example', '定期公演の例')} ${start} · ${t('현지 시각. 변경 여부는 주최 측 확인. 아래는 가상 일정입니다.', 'Local time. Check organizer for changes. Trial below.', '現地時刻です。変更の有無は主催者に確認してください。下は仮の日程です。')}</p>
 <b>${t('가상 행사 시작 · 참석자 · 도착 분산', 'Trial start · attendance · arrival window', '仮のイベントの開始・参加者・到着の分散')}</b><div class="cvPair"><input id="nbDate" aria-label="${t('가상 행사 날짜', 'Trial date', '仮のイベントの日付')}" type="date" value="${day || today}"><input id="nbTime" aria-label="${t('가상 행사 시작 시각', 'Trial time', '仮のイベントの開始時刻')}" type="time" value="${start || '18:00'}"></div>
 <div class="cvPair"><select id="nbPeople" aria-label="${t('가상 참석자', 'Trial attendees', '仮の参加者')}">${[300, 1000, 3000, 10000].map((n) => '<option value="' + n + '" ' + (n === 1000 ? 'selected' : '') + '>' + n + t('명', ' people', '人') + '</option>').join('')}</select>
 <select id="nbWindow" aria-label="${t('도착 분산', 'Arrival window', '到着の分散')}">${[15, 30, 60, 90].map((n) => '<option value="' + n + '" ' + (n === 30 ? 'selected' : '') + '>' + n + t('분간 도착', ' min arrivals', '分で到着') + '</option>').join('')}</select></div>
 <button id="nbReset">${t('행사 예시 위치로', 'Use example location', 'イベントの例の位置へ')}</button></div>
 <div id="nbRange"><div class="cvPair">${[5, 10, 15].map((n) => '<button data-min="' + n + '">' + n + t('분', ' min', '分') + '</button>').join('')}<select id="nbSpeed" aria-label="${t('걷는 속도', 'Walking speed', '歩く速さ')}"><option value="1.2">1.2 m/s</option><option value="0.8">0.8 m/s</option></select></div></div>
 <div id="nbResult" aria-live="polite"></div><div id="nbImpact"></div>
 <button id="nbClose"></button><div id="nbPlans"><button id="nbAdd">${t('가상 일정 추가', 'Add trial slot', '仮の日程を追加')}</button><div id="nbAgenda"></div><small>${t('이 화면에서만 유지 · JSON에 포함', 'Session only · included in JSON', 'この画面だけに残ります・JSONに含まれます')}</small></div><button id="nbNext"></button><div id="nbList"></div>
 <p id="nbNote"></p><div id="nbMarket"></div><button id="nbSave">JSON ↓</button>`
  const add = (box, txt, fn, sel = false) => {
    const b = document.createElement('button')
    b.textContent = txt
    b.onclick = fn
    b.setAttribute('aria-pressed', sel)
    box.append(b)
    return b
  }
  for (const k of keys)
    $('Line').add(
      new Option(
        title(k) + (lines[k].stops.length ? '' : t(
          ' · 선만',
          ' · line only',
          ' ・線のみ',
        )),
        k,
      ),
    )
  function open(i) {
    mode = i
    $('List').scrollTop = 0
    if (i === 1) {
      const nearest = Object.values(stops).sort(
        (a, b) => dist(a, chosen) - dist(b, chosen),
      )[0]
      if (nearest)
        key =
          nearest.lines.find((k) => lines[k].segments.length) ||
          nearest.lines[0]
    }
    focus = link = null
    excluded = false
    refresh()
    box.parentNode.scrollTop = 0
  }
  for (const b of box.querySelectorAll('[data-nb]'))
    b.onclick = () => open(+b.dataset.nb)
  for (const b of box.querySelectorAll('[data-min]'))
    b.onclick = () => {
      minutes = +b.dataset.min
      focus = null
      refresh()
    }
  $('Speed').onchange = () => {
    speed = +$('Speed').value
    focus = null
    refresh()
  }
  $('Line').onchange = () => {
    key = $('Line').value
    link = null
    refresh()
  }
  for (const k of ['Date', 'Time', 'People', 'Window']) $(k).onchange = refresh
  $('Close').onclick = () => {
    excluded = !excluded
    refresh()
  }
  const slot = () => ({
    date: $('Date').value,
    time: $('Time').value,
    window: +$('Window').value,
    count: +$('People').value,
    origin: chosen,
    minutes,
    speed,
    excluded,
  })
  $('Add').onclick = () => {
    if ($('Add').disabled) return
    agenda.push(slot())
    agenda.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    refresh()
  }
  function schedule() {
    const list = $('Agenda')
    list.replaceChildren()
    const slotNow = slot()
    $('Add').disabled =
      agenda.length >= 12 ||
      !slotNow.date ||
      !slotNow.time ||
      agenda.some(
        (s) =>
          s.date === slotNow.date &&
          s.time === slotNow.time &&
          s.origin.x === chosen.x &&
          s.origin.z === chosen.z,
      )
    for (const item of agenda) {
      const clash = agenda.some((s) => s !== item && overlaps(item, s))
      const row = document.createElement('div')
      const b = add(
        row,
        (clash ? t('도착 겹침 · ', 'Overlap · ', '到着の重なり・') : '') +
          item.date +
          ' ' +
          item.time +
          ' · ' +
          name(item.origin),
        () => {
          chosen = item.origin
          minutes = item.minutes
          speed = item.speed
          excluded = item.excluded
          focus = null
          for (const [k, v] of Object.entries({
            Speed: speed,
            Date: item.date,
            Time: item.time,
            People: item.count,
            Window: item.window,
          }))
            $(k).value = v
          refresh()
        },
      )
      b.title = b.textContent
      add(row, '×', () => {
        agenda.splice(agenda.indexOf(item), 1)
        refresh()
      }).setAttribute('aria-label', t('일정 삭제', 'Remove slot', '日程を削除'))
      list.append(row)
    }
  }
  $('Reset').onclick = () => {
    chosen = event
    excluded = false
    $('Date').value = day || today
    $('Time').value = start || '18:00'
    refresh()
  }
  $('Next').onclick = () => open([2, 2, 3, 0][mode])
  function select(p) {
    chosen = p
    focus = link = null
    excluded = false
    refresh()
  }
  function range(closure = null) {
    return walks(
      nodes,
      chosen,
      all.filter((p) => p !== chosen),
      minutes,
      speed,
      closure,
    )
  }
  const routeName = (p) => name(p) + ' · ' + fmt(dist(chosen, p))
  // The lists are written again, so the keyboard returns to the chosen row.
  function update() {
    const used = document.activeElement,
      group = ['List', 'Filters', 'Agenda'].map($).find((e) => e.contains(used)),
      rows = () => [...group.querySelectorAll('button')],
      at = group ? rows().indexOf(used) : -1
    write()
    if (at < 0) return
    const now = rows()
    ;(
      now.find((b) => b.getAttribute('aria-pressed') === 'true') ??
      now[Math.min(at, now.length - 1)]
    )?.focus({ preventScroll: true })
  }
  function write() {
    $('Impact').textContent = ''
    const list = $('List'),
      result = $('Result'),
      note = $('Note')
    list.replaceChildren()
    $('Filters').replaceChildren()
    $('Market').replaceChildren()
    for (const b of box.querySelectorAll('[data-nb]'))
      b.setAttribute('aria-pressed', +b.dataset.nb === mode)
    for (const b of box.querySelectorAll('[data-min]'))
      b.setAttribute('aria-pressed', +b.dataset.min === minutes)
    for (const [k, on] of Object.entries({
      Line: mode === 1,
      Filters: mode === 0,
      Event: mode === 3,
      Plans: mode === 3,
      Range: mode >= 2,
      Close: false,
    }))
      $(k).hidden = !on
    $('Title').textContent = mode === 1 ? title(key) : name(chosen)
    $('Title').title = name(chosen)
    $('Meta').textContent =
      mode === 1
        ? Object.values(lines).filter((l) => l.mode === 'bus').length +
          ' ' +
          names.bus +
          ' · ' +
          Object.values(lines).filter((l) => l.mode === 'subway').length +
          ' ' +
          names.subway
        : chosen === event
          ? t(
              'A · 가상 집결점, 지도에서 변경',
              'A · Trial meeting point, tap to move',
              'A・仮の集合地点、地図で変更',
            )
          : t('A · 지도에서 기준점 변경', 'A · Tap to change origin', 'A・地図で起点を変更')
    $('Next').textContent =
      [
        t('여기서 걸어보기', 'Walk from here', 'ここから歩く'),
        t('기준점 생활권', 'Walk from origin', '起点からの生活圏'),
        t('여기서 행사 실험', 'Test an event here', 'ここでイベントを試す'),
        t('다른 장소 찾기', 'Explore more', 'ほかの場所を探す'),
      ][mode] + ' →'
    if (mode === 0) {
      for (const k of ['all', 'park', 'culture', 'sight', 'shop', 'market'])
        add(
          $('Filters'),
          names[k] || t('전체', 'All', 'すべて'),
          () => {
            filter = k
            refresh()
          },
          filter === k,
        )
      const shown = spots.filter((p) => filter === 'all' || filter === p.kind)
      result.textContent =
        shown.length +
        t('곳 · 기준점에서 직선거리', ' places · straight-line distance', 'か所・起点からの直線距離')
      for (const p of shown.sort((a, b) => dist(chosen, a) - dist(chosen, b)))
        add(list, routeName(p), () => select(p), chosen === p)
      if (filter === 'market' && id === 'sel')
        $('Market').innerHTML =
          '<a target="_blank" rel="noopener" href="https://www.songpa.go.kr/www/detailInfo.do?key=4990&resrceCd=TR0179-1002539&sc1=TR0179">' +
          t(
            '인근 새마을시장 · 구역 밖 ↗',
            'Nearby Saemaeul Market · outside map ↗',
            '近くのセマウル市場・区域の外 ↗',
          ) +
          '</a>'
      note.textContent = t(
        'OSM에 이름이 있는 장소입니다. 0건은 지도 자료가 없는 경우도 있습니다.',
        'Named OSM features. Zero records can indicate missing data.',
        'OSMに名前のある場所です。0件は地図の資料がない場合もあります。',
      )
    } else if (mode === 1) {
      $('Line').value = key
      hits = transfers(data, key)
      result.textContent =
        lines[key].stops.length +
        t('개 정차점 · 환승 후보 ', ' mapped stops · nearby lines ', '停車地点・乗り換え候補 ') +
        hits.length
      for (const id of lines[key].stops) {
        const p = stops[id]
        add(list, routeName(p) + ' →', () => {
          select(p)
          open(2)
        })
      }
      for (const h of hits)
        add(
          list,
          '⇄ ' + title(h.k) + ' · ' + fmt(h.d),
          () => {
            link = h
            refresh()
          },
          link === h,
        )
      if (link) {
        result.textContent +=
          '\n' + title(key) + ' ⇄ ' + title(link.k) + ' · ' + fmt(link.d)
        const b = add(list, title(link.k) + ' →', () => {
          key = link.k
          link = null
          refresh()
        })
        list.prepend(b)
      }
      if (!link && lines[key].stops.length) {
        const closest = lines[key].stops
          .map((id) => stops[id])
          .sort((a, b) => dist(a, chosen) - dist(b, chosen))[0]
        $('Impact').textContent =
          t('A에서 가장 가까운 정차점 · ', 'Nearest stop to A · ', 'から最も近い停車地点・') +
          routeName(closest)
      }
      note.textContent = t(
        '정차점은 OSM 노선 멤버입니다. 150m 이내 환승 후보는 직선거리 기준이며 실제 출입구·시간표·운행 여부는 미확인입니다.',
        'OSM route members. Transfers within 150 m are proximity candidates. Entrances, timetables and service unverified.',
        '停車地点はOSMの路線の情報です。150 m以内の乗り換え候補は直線距離が基準で、実際の出入口、時刻表、運行の有無は未確認です。',
      )
    } else {
      walk = range()
      const count = +$('People').value,
        windowMin = +$('Window').value
      if (mode === 3) {
        const help = (w) =>
          w.results.filter(
            (r) => r.p.kind === 'health' || r.p.type === 'toilets',
          ).length
        const beforeHelp = help(walk)
        original = demand(walk, count)
        if (!original.peak) excluded = false
        if (excluded) walk = range(original.peak.key)
        flow = demand(walk, count)
        schedule()
        $('Close').hidden = !original.peak
        $('Close').textContent = excluded
          ? t('통제 해제', 'Reopen link', '通行止めを解除')
          : t('최다 이용 구간 통제 실험', 'Close busiest link', '最も混む区間を通行止めにする')
        const load = (f) =>
          f.peak ? Math.ceil(f.peak.people / windowMin) : '—'
        const stamp = $('Date').value + 'T' + $('Time').value
        const d = new Date(stamp + 'Z')
        const from = Number.isFinite(+d)
          ? new Date(+d - windowMin * 60000)
              .toISOString()
              .slice(0, 16)
              .replace('T', ' ')
          : '—'
        result.textContent =
          t('도착 시작 ', 'Arrivals from ', '到着の開始 ') +
          from +
          '\n' +
          t('최대 구간 ', 'Peak link ', '最大の区間 ') +
          load(original) +
          (excluded ? ' → ' + load(flow) : '') +
          t('명/분 · 교통 연결점 ', ' per min · access nodes ', '人/分・交通の接続点 ') +
          original.entries +
          (excluded ? ' → ' + flow.entries : '')
        $('Impact').textContent =
          (flow.entries === 0
            ? t(
                '연결된 교통 지점 없음 · 경로 재검토',
                'No connected transit nodes · review access',
                'つながる交通地点がありません・経路を見直してください',
              )
            : flow.entries === 1
              ? t(
                  '교통 연결점이 한 곳에 집중됩니다.',
                  'Only one transit access node.',
                  '交通の接続点が1か所に集中しています。',
                )
              : t(
                  '도착 시간을 두 배로 늘린 경우 최대 ',
                  'Double the arrival window · peak ',
                  '到着時間を2倍に延ばした場合の最大 ',
                ) +
                (flow.peak
                  ? Math.ceil(flow.peak.people / (2 * windowMin))
                  : '—') +
                t('명/분', ' per min', '人/分')) +
          ' · ' +
          t('의료·화장실 ', 'Health & toilets ', '医療・トイレ ') +
          beforeHelp +
          (excluded ? ' → ' + help(walk) : '')
        note.textContent = t(
          '가상 인원을 연결된 교통 지점에 균등 배분한 최단경로 실험입니다. 실제 혼잡도·대피 안내가 아닙니다. 행사 위치는 근처 대표점입니다.',
          'Trial arrivals split evenly across connected transit nodes along shortest paths. Approximate venue. No observed crowds or evacuation guidance.',
          '仮の人数を、つながる交通地点に均等に割り当てた最短経路の実験です。実際の混雑や避難の案内ではありません。イベントの位置は近くの代表点です。',
        )
      } else {
        edges = reachableEdges(walk)
        result.textContent = walk.tree.size
          ? walk.results.length +
            t('곳 도달 · 최대 ', ' reachable · budget ', 'か所に到達・最大 ') +
            fmt(walk.limit)
          : t('주변 보행로 연결 자료 부족', 'No nearby path connection', '周辺の歩道の接続資料が不足')
        note.textContent = t(
          'OSM 보행로와 직선 연결 추정입니다. 출발 120m, 목적지 60m 초과 연결은 제외합니다. 실내·계단·장벽과 지도 밖 경로는 확인되지 않습니다.',
          'OSM paths with straight connectors up to 120 m at origin and 60 m at destination. Barriers, stairs and off-map paths unverified.',
          'OSMの歩道と直線の接続による推定です。出発から120 m、目的地から60 mを超える接続は除きます。屋内、階段、障壁、地図の外の経路は未確認です。',
        )
      }
      const facilities = walk.results.filter(
        (r) => r.p.kind === 'public' || r.p.kind === 'health',
      )
      $('Meta').textContent =
        (chosen === event ? t('가상 집결점 · ', 'Trial point · ', '仮の集合地点・') : '') +
        t('보행로까지 ', 'Path offset ', '歩道まで ') +
        fmt(walk.a.gap) +
        t(' · 편의·의료 ', ' · amenities & health ', ' ・生活・医療 ') +
        facilities.length
      for (const r of mode === 3
        ? [...facilities, ...walk.results.filter((r) => r.p.kind === 'transit')]
        : walk.results) {
        const p = r.p
        add(
          list,
          name(p) +
            ' · ' +
            Math.ceil(r.m / speed / 60) +
            t('분 ', ' min ', '分 ') +
            fmt(r.m),
          () => {
            focus = p
            refresh()
          },
          focus === p,
        )
      }
    }
  }
  function draw({ g, coord, line, circle, label }) {
    const dot = (p, r, color) => circle(...coord(p.x, p.z), r, color, '#11273c')
    if (mode === 0)
      for (const p of spots)
        if (filter === 'all' || p.kind === filter)
          dot(
            p,
            6,
            {
              park: '#7bf8bf',
              culture: '#fbbc77',
              shop: '#c4aeff',
              sight: '#6abfff',
            }[p.kind] || 'white',
          )
    if (mode === 1) {
      for (const [k, l] of Object.entries(lines))
        if (k !== key)
          for (const seg of l.segments) line(seg, null, '#7d9fb533', 1)
      for (const k of [link?.k, key])
        if (k) {
          const l = lines[k],
            c = k === key ? '#60e0ff' : '#ffc161'
          for (const seg of l.segments) line(seg, null, c, 4)
          for (const s of l.stops) dot(stops[s], 6, c)
        }
      if (link) line([link.a.x, link.a.z, link.b.x, link.b.z], null, 'white', 2)
    } else if (mode === 2) {
      for (const e of edges) line(e, null, '#53dbc0', 3)
      for (const { p } of walk.results)
        dot(p, 4, p.kind === 'transit' ? '#73b9ff' : '#ffcc80')
    } else if (mode === 3) {
      for (const r of walk.results)
        if (r.p.kind === 'transit') dot(r.p, 4, '#6fc9ff')
      for (const e of [...flow.edges].reverse())
        line(
          e.line,
          null,
          e.people >= flow.peak.people * 0.8 ? '#ff7359' : '#ffcc69',
          2 + (5 * e.people) / flow.peak.people,
        )
      if (excluded) {
        g.save()
        g.setLineDash([4, 4])
        line(original.peak.line, null, 'white', 6)
        g.restore()
      }
    }
    if (mode >= 2) {
      const dest = walk.results.find((r) => r.p === focus)
      if (dest) {
        line(trip(walk, dest), null, '#fafcff', 4)
        g.save()
        g.setLineDash([3, 4])
        line([dest.node.x, dest.node.z, dest.p.x, dest.p.z], null, 'white', 2)
        g.restore()
        dot(dest.p, 7, 'white')
      }
      if (walk.tree.size) {
        g.save()
        g.setLineDash([3, 4])
        line(
          [chosen.x, chosen.z, walk.a.node.x, walk.a.node.z],
          null,
          '#ffedb9',
          2,
        )
        g.restore()
      }
    }
    dot(chosen, 10, '#fff4ce')
    label('A', ...coord(chosen.x, chosen.z), '#163047')
  }
  function pick(p) {
    const near = (
      mode === 1
        ? lines[key].stops.map((k) => stops[k])
        : spots.filter(
            (v) => mode !== 0 || filter === 'all' || filter === v.kind,
          )
    ).sort((a, b) => dist(a, p) - dist(b, p))[0]
    if (near && dist(near, p) < 20) select(near)
    else {
      select({ ...p, name: t(
        '선택 지점',
        'Selected point',
        '選んだ地点',
      ), kind: 'custom' })
    }
  }
  $('Save').onclick = () => {
    const a = document.createElement('a')
    const content = {
      district: id,
      zone,
      source:
        '© OpenStreetMap contributors · ODbL · local metres east/south · scenario only',
      origin: chosen,
      mode: steps[mode],
      ...(mode === 1 ? { line: key, transfers: hits } : {}),
      ...(mode >= 2
        ? {
            minutes,
            speed,
            reachable: walk.results.map(({ p, m }) => ({ p, m })),
          }
        : {}),
      ...(mode === 3
        ? {
            agenda,
            exampleSource: url,
            date: $('Date').value,
            time: $('Time').value,
            count: +$('People').value,
            arrivalMinutes: +$('Window').value,
            excluded,
            original,
            flow,
          }
        : {}),
    }
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(content, null, 2)], {
        type: 'application/json',
      }),
    )
    a.download = 'Open-City-' + id + '-local.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return {
    open,
    snapshot() {
      const a = range(),
        initial = demand(a, +$('People').value)
      const b = initial.peak ? range(initial.peak.key) : a
      return {
        mode,
        key,
        link: link?.k,
        lines,
        stops,
        chosen,
        name: name(chosen),
        minutes,
        speed,
        slot: slot(),
        baseline: a,
        proposal: b,
        flows: [initial, demand(b, +$('People').value)],
      }
    },
    get path() {
      return mode ? 'local/' + localViews[mode] : 'local'
    },
    update,
    draw,
    pick,
    badge: () =>
      [
        t(
          '동네 발견 · ',
          'Discover · ',
          '街の発見・',
        ) + spots.length + t('곳', ' places', 'か所'),
        title(key) + (link ? ' ⇄ ' + title(link.k) : ''),
        minutes +
          t('분 · ', ' min · ', '分・') +
          walk?.results.length +
          t('곳', ' places', 'か所'),
        t('가상 · 연결점 ', 'Trial · access ', '仮・接続点 ') +
          (excluded ? original?.entries + ' → ' : '') +
          flow?.entries +
          t('곳', ' nodes', 'か所'),
      ][mode],
    legend: () =>
      [
        t(
          '공원 · 문화 · 명소 · 쇼핑',
          'Parks · culture · sights · shops',
          '公園・文化・名所・買い物',
        ),
        t(
          '파랑 선택 노선 · 주황 환승 후보',
          'Blue selected · gold transfer',
          '青＝選んだ路線・オレンジ＝乗り換え候補',
        ),
        t('민트 도달 구간 · 파랑 교통', 'Mint reachable · blue transit', 'ミント＝到達区間・青＝交通'),
        t(
          '빨강 통행 집중 · 흰 점선 통제',
          'Red busy links · dashed closure',
          '赤＝通行の集中・白い点線＝通行止め',
        ),
      ][mode],
  }
}
