import { Vector3 } from 'three'
import { residentStreet } from './residentStreet.js'
import { dist } from './access.js'
import { profiles } from './streetProfile.js'
import { formatFor, encodeTake } from './record.js'
import {
  coverage,
  impact,
  priorities,
  streetPick,
  blockEdit,
  costOf,
  response,
  service,
} from './blockPlan.js'

function save(filename, blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Open-City-' + filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, '0'),
  ).join('')
const colors = ['#69f8bd', '#ffbb50', '#80c8ff']
const n = (m) => Math.round(m).toLocaleString('en-US')
export function blockGuide(ui, renderer, cam, t, paint) {
  const el = renderer.domElement,
    root = document.createElement('section')
  root.className = 'resident block'
  root.hidden = true
  ui.append(root)
  const labels = t(
    ['그늘', '벤치 50m', '정류장 150m'],
    ['Shade', 'Bench 50m', 'Stop 150m'],
  )
  const names = t(
    ['거리 선택', '나무', '그늘막', '벤치', '정류장', '이동', '삭제'],
    ['Select street', 'Tree', 'Canopy', 'Bench', 'Stop', 'Move', 'Erase'],
  )
  const issues = t(
    ['그늘 부족', '쉴 곳 부족', '정류장 부족'],
    ['Need shade', 'Need seats', 'Need stops'],
  )
  root.innerHTML = `<div class="resRow"><strong id="bgCity"></strong><button id="bgExit">${t('종료', 'Exit')}</button></div>
 <h2>${t('우리 동네 설계', 'Design a district')}</h2>
 <div class="resRow" id="bgTabs"></div>
 <div id="bgBuild"><div id="bgTools"></div><div class="resRow"><button id="bgApply"></button><button id="bgUndo">${t('취소 ↶', 'Undo')}</button></div></div>
 <div id="bgVotes"><div class="resRow"><select id="bgIssue" aria-label="${t('의견', 'Issue')}"></select><button id="bgVote">${t('의견 표시', 'Mark issue')}</button></div>
 <div class="resRow"><button id="bgSave">${t('내 의견 ↓', 'Save vote')}</button><button id="bgLoad">${t('모아 열기', 'Import')}</button><button id="bgNew">${t('다음 시민', 'Next voter')}</button></div><input hidden id="bgFiles" type="file" accept=".json" multiple>
 <b id="bgCount"></b><div id="bgRank"></div></div>
 <p id="bgHint" role="status"></p>
 <div class="resRow" id="bgZoom"><button id="bgOut">${t('전체 지도', 'Overview')}</button><button id="bgNear">${t('선택지 확대', 'Zoom in')}</button><button id="bgWalk">${t('거리 보기', 'Street view')}</button></div>
 <div class="resRow" id="bgTravel"><button id="bgReturn">${t('지도 복귀', 'Map')}</button><input id="bgTime" type="range" min="0" max="30" value="8" aria-label="${t('보행 위치', 'Walk')}"></div>
 <div class="resRow"><button id="bgBefore">${t('변경 전', 'Before')}</button><button id="bgAfter">${t('내 계획', 'My plan')}</button><button id="bgScope"></button></div>
 <div id="bgMetrics"></div><small id="bgNote"></small>
 <div class="resRow"><button id="bgFilm">${t('도시 영상 ↓', 'City film ↓')}</button><button id="bgReport">${t('보고서 ↓', 'Report ↓')}</button></div>`
  const $ = (k) => root.querySelector('#bg' + k)
  const btn = (node, label, fn) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = fn
    node.append(b)
    return b
  }
  const tabs = t(
    ['거리 편집', '의견 · 순위'],
    ['Edit streets', 'Votes & rank'],
  ).map((v, i) =>
    btn($('Tabs'), v, () => {
      voting = !!i
      tool = 0
      moving = -1
      update()
    }),
  )
  issues.forEach((v, i) => $('Issue').add(new Option(v, i)))
  const tools = names.map((v, i) =>
    btn(
      $('Tools'),
      v + (i > 0 && i < 5 ? ' ' + [0, 10, 15, 8, 20][i] : ''),
      () => {
        tool = i
        moving = -1
        update()
      },
    ),
  )
  let input,
    base,
    plan,
    point,
    undo,
    stats,
    voting,
    tool,
    moving,
    after,
    local,
    zoom,
    street,
    walkScene,
    locations,
    ballots,
    own,
    ranking,
    controller,
    movie,
    city,
    drag
  function pick(p) {
    point = p
    zoom = 1
    update()
  }
  function edit(p, index = -1) {
    const next = blockEdit(plan, p, index)
    if (typeof next === 'string') {
      update(
        next === 'budget'
          ? t('80pt 예산 초과', 'Over the 80 pt budget')
          : t(
              '기존 시설에서 4m 이상 떨어뜨려 주세요.',
              'Keep facilities at least 4 m apart.',
            ),
      )
      return
    }
    undo.push(plan)
    plan = next
    moving = -1
    after = true
    point = p
    update(
      t(
        '배치 완료 · 민트, 금색, 파랑은 새로 혜택을 받는 길입니다.',
        'Placed. Mint, gold and blue show newly served paths.',
      ),
    )
  }
  function vote() {
    const kind = +$('Issue').value
    if (
      own.votes.length >= 32 ||
      own.votes.some((v) => kind === v.kind && dist(point, v) < 50)
    )
      return update(
        t(
          '같은 의견은 50m 안에서 한 번만, 한 사람당 최대 32개입니다.',
          'One per issue within 50 m, up to 32 marks.',
        ),
      )
    own.votes.push({ ...point, kind })
    update(t('이 브라우저에만 표시됩니다.', 'Marked in this session only.'))
  }
  function pointer(e) {
    if (controller || street) return
    if (e.type === 'pointerdown') {
      drag = [e.clientX, e.clientY]
      return
    }
    if (
      e.type !== 'pointerup' ||
      !drag ||
      Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 8
    )
      return
    drag = null
    const rect = el.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top
    const direction = new Vector3(
      (2 * x) / rect.width - 1,
      1 - (2 * y) / rect.height,
      0.5,
    )
      .unproject(cam)
      .sub(cam.position)
    const world = cam.position
      .clone()
      .addScaledVector(direction, (6 - cam.position.y) / direction.y)
    const hit = streetPick(input, world, zoom ? 14 : 48)
    if (!hit)
      return update(t('밝은 보행로를 눌러 주세요.', 'Tap a highlighted path.'))
    if (voting || !tool) {
      pick(hit)
      return
    }
    if ((tool === 5 && moving < 0) || tool === 6) {
      let i = -1,
        best = 32
      plan.forEach((p, j) => {
        const [u, v] = xy(p, rect.width, rect.height)
        const gap = Math.hypot(x - u, y - v)
        if (gap < best) {
          i = j
          best = gap
        }
      })
      if (i < 0)
        return update(
          t('번호가 있는 시설을 먼저 누르세요.', 'Select a numbered facility.'),
        )
      if (tool === 5) {
        moving = i
        return update(t('새 위치를 누르세요.', 'Tap its new position.'))
      }
      undo.push(plan)
      plan = plan.filter((_, j) => j !== i)
      update()
      return
    }
    edit({ ...hit, type: moving >= 0 ? plan[moving].type : tool }, moving)
  }
  function instructions() {
    if (street)
      return t(
        '선택 지점 앞뒤 18m를 펼친 예시입니다. 슬라이더로 걸어보세요.',
        'Illustration within 18 m either side. Slide to walk.',
      )
    if (voting)
      return t(
        '지도를 누른 뒤 의견을 표시하세요. 순위는 응답 수 × 추가 보행로 길이 ÷ 비용입니다.',
        'Tap map, then mark an issue. Rank = responses × new path length / cost.',
      )
    return !tool
      ? t(
          '밝은 길을 눌러 확대하고 시설을 고르세요.',
          'Tap a path to zoom, then choose a facility.',
        )
      : tool < 5
        ? t(
            '길을 누르면 배치됩니다. 또는 선택한 곳에 놓으세요.',
            'Tap a path to place, or use the selected point.',
          )
        : t('번호가 있는 시설을 누르세요.', 'Tap a numbered facility.')
  }
  function update(message = '') {
    stats = impact(base, plan, point)
    const votes = [...ballots, own].filter((b) => b.votes.length)
    ranking = priorities(votes, base, plan)
    $('Tabs').hidden = street
    $('Zoom').hidden = street
    $('Travel').hidden = !street
    $('Build').hidden = street || voting
    $('Votes').hidden = street || !voting
    $('Film').hidden = street
    $('City').textContent = city + ' · ' + costOf(plan) + ' / 80 pt'
    $('Undo').disabled = !undo.length
    $('Apply').disabled = tool < 1 || tool > 4
    $('Apply').textContent =
      tool > 0 && tool < 5
        ? names[tool] + t(' 여기 놓기', ' here')
        : t('시설을 선택하세요', 'Choose a facility')
    $('Hint').textContent = message || instructions()
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    tools.forEach((b, i) => b.setAttribute('aria-pressed', tool === i))
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === +voting))
    $('Scope').textContent = local
      ? t('반경 150m', '150m radius')
      : t('전체 지역', 'District')
    const g = local ? stats.local : stats.district
    $('Metrics').replaceChildren()
    labels.forEach((name, i) => {
      const line = document.createElement('div')
      line.style.color = colors[i]
      line.textContent =
        name +
        ' · ' +
        n(g.before[i]) +
        ' → ' +
        n(g.before[i] + g.gain[i]) +
        ' m  (+' +
        n(Math.round(g.before[i] + g.gain[i]) - Math.round(g.before[i])) +
        ')'
      $('Metrics').append(line)
    })
    $('Count').textContent =
      t('응답 ', 'Ballots ') +
      votes.length +
      t('건 · 우선순위', ' · Priorities')
    $('Rank').replaceChildren()
    ranking.slice(0, 3).forEach((v, i) =>
      btn(
        $('Rank'),
        i +
          1 +
          ' · ' +
          issues[v.kind] +
          ' × ' +
          v.count +
          ' · +' +
          n(v.gain) +
          'm',
        () => {
          voting = false
          tool = v.type
          pick(v)
        },
      ),
    )
    $('Note').textContent = voting
      ? t(
          '50m 이내 같은 의견을 모읍니다. 외부 전송 없이 JSON 파일로 합칩니다.',
          'Groups matching issues within 50 m. Import JSON locally.',
        )
      : t(
          '보행로 길이 · 14시 모형, 직선 반경 · 설치 가능성 미검증',
          'Path lengths · 14:00 model, straight-line radii · feasibility unverified',
        )
    paint()
  }
  $('Apply').onclick = () => edit({ ...point, type: tool })
  $('Undo').onclick = () => {
    plan = undo.pop()
    moving = -1
    update()
  }
  $('Out').onclick = () => {
    zoom = 0
    update()
  }
  $('Near').onclick = () => {
    zoom = zoom === 2 ? 1 : 2
    update()
  }
  $('Scope').onclick = () => {
    local = !local
    update()
  }
  $('Before').onclick = () => {
    after = false
    update()
  }
  $('After').onclick = () => {
    after = true
    update()
  }
  $('Vote').onclick = vote
  $('New').onclick = () => {
    if (ballots.length >= 100)
      return update(t('최대 100건', '100 ballot limit'))
    if (own.votes.length) ballots.push(own)
    own = { id: uid(), votes: [] }
    update()
  }
  $('Save').onclick = () => {
    if (!own.votes.length)
      return update(t('먼저 의견을 표시하세요.', 'Mark an issue first.'))
    save(
      'Vote-' + input.id + '.json',
      new Blob(
        [
          JSON.stringify({
            format: 'open-city-voice-1',
            district: input.id,
            id: own.id,
            votes: own.votes.map(({ segment, f, kind }) => ({
              segment,
              f,
              kind,
            })),
          }),
        ],
        { type: 'application/json' },
      ),
    )
  }
  $('Load').onclick = () => $('Files').click()
  $('Files').onchange = async () => {
    const files = [...$('Files').files],
      session = input
    $('Files').value = ''
    let accepted = 0
    for (const file of files) {
      if (file.size > 32768 || ballots.length >= 100) continue
      try {
        const b = response(session, JSON.parse(await file.text()))
        if (session !== input || root.hidden) return
        if (b && own.id !== b.id && !ballots.some((p) => p.id === b.id)) {
          ballots.push(b)
          accepted++
        }
      } catch {}
    }
    update(
      t('읽음 ', 'Loaded ') +
        accepted +
        t(' · 중복 또는 제외 ', ' · skipped ') +
        (files.length - accepted),
    )
  }
  $('Walk').onclick = () => {
    locations = plan
      .map((s) => ({
        type: s.type,
        d: 18 + (s.x - point.x) * point.ux + (s.z - point.z) * point.uz,
        offset: Math.abs(
          (s.x - point.x) * point.uz - (s.z - point.z) * point.ux,
        ),
      }))
      .filter((p) => p.d >= 0 && p.d <= 36 && p.offset <= 3)
    walkScene = residentStreet(renderer, 'build', input, point, locations.length)
    street = true
    ui.classList.add('streetMode')
    $('Time').value = 11
    update()
  }
  function returnMap() {
    street = false
    ui.classList.remove('streetMode')
    walkScene?.dispose()
    walkScene = null
  }
  $('Return').onclick = () => {
    returnMap()
    update()
  }
  $('Time').oninput = () => paint()
  function render() {
    const travel = +$('Time').value
    walkScene.draw(1.55, 0, travel, after, 36, 1, {
      period: 1,
      person: 1,
      speed: 1,
      stage: 1,
      travel,
      drift: 0,
      plan: locations.map((p) => p.type),
      positions: locations.map((p) => p.d),
    })
  }
  function xy(p, w, h) {
    const v = new Vector3(p.x, 6, p.z).project(cam)
    return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]
  }
  function overlay(ctx, w, h) {
    const dot = (p, label, color, size) => {
      const [x, y] = xy(p, w, h)
      ctx.fillStyle = color
      ctx.strokeStyle = '#132e41'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, size, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.font = 'bold 12px system-ui'
      ctx.fillStyle = '#0a2433'
      ctx.textAlign = 'center'
      ctx.fillText(label, x, y + 4)
    }
    if (!movie) {
      ctx.lineWidth = 2
      ctx.strokeStyle = '#fffde3df'
      ctx.beginPath()
      for (const p of input.points) {
        const a = xy({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 }, w, h),
          b = xy({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }, w, h)
        ctx.moveTo(...a)
        ctx.lineTo(...b)
      }
      ctx.stroke()
      if (local) {
        ctx.strokeStyle = '#fff9'
        ctx.setLineDash([6, 6])
        ctx.beginPath()
        for (let i = 0; i <= 80; i++) {
          const a = (i * Math.PI) / 40
          ctx.lineTo(
            ...xy(
              {
                x: point.x + 150 * Math.cos(a),
                z: point.z + 150 * Math.sin(a),
              },
              w,
              h,
            ),
          )
        }
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    if (after)
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        ctx.strokeStyle = colors[k]
        ctx.lineWidth = movie ? 4 : 5
        ctx.lineCap = 'round'
        for (const { p, mask } of stats.paths)
          if (mask & (1 << k)) {
            const a = xy({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 }, w, h),
              b = xy({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }, w, h)
            const shift = mask & (mask - 1) ? (k - 1) * 3 : 0
            ctx.moveTo(a[0] + shift, a[1])
            ctx.lineTo(b[0] + shift, b[1])
          }
        ctx.stroke()
      }
    if (!movie) {
      const [x, y] = xy(point, w, h)
      ctx.lineWidth = 3
      ctx.strokeStyle = '#ffdc67'
      ctx.beginPath()
      ctx.arc(x, y, 19, 0, Math.PI * 2)
      ctx.stroke()
      if (voting)
        for (const item of ranking) dot(item, '' + item.count, '#ff9b86', 12)
    }
    if (after)
      plan.forEach((p, i) => dot(p, '' + (i + 1), colors[service(p.type)], 12))
  }
  function draw(layer, pieces) {
    if (!after) return
    for (const site of plan) {
      if (site.type === 4) pieces.busStop(site.x, site.z)
      else if (site.type === 3) pieces.bench(site.x, site.z)
      else pieces.mark(site, site.type === 1 ? 'trees' : 'shade', true, false)
    }
  }
  function close(redraw = true) {
    if (root.hidden) return
    controller?.abort()
    returnMap()
    root.hidden = true
    ui.classList.remove('tourMode')
    if (redraw) paint()
  }
  $('Exit').onclick = () => close()
  $('Report').onclick = () => {
    const rows = [
      [t('분석 범위', 'Scope'), ...labels],
      ...['local', 'district'].map((k) => [
        k === 'local'
          ? t('반경 150m', '150 m radius')
          : t('전체 지역', 'District'),
        ...stats[k].before.map(
          (a, i) => n(a) + ' → ' + n(a + stats[k].gain[i]) + ' m',
        ),
      ]),
    ]
    const fmt = (p) => p.x.toFixed(2) + ', ' + p.z.toFixed(2)
    const text =
      '<!doctype html><meta charset=utf-8><title>Open City</title><style>body{font:16px/1.6 system-ui;max-width:800px;margin:5% auto;color:#15374a}td{padding:8px;border-bottom:1px solid #aaa}</style><h1>Open City · ' +
      city +
      '</h1>' +
      costOf(plan) +
      ' / 80 pt · 150 m @ ' +
      fmt(point) +
      '<table>' +
      rows
        .map(
          (row) =>
            '<tr>' + row.map((v) => '<td>' + v + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</table><ol>' +
      plan
        .map((p) => '<li>' + names[p.type] + ' · ' + fmt(p) + '</li>')
        .join('') +
      '</ol><h2>' +
      t('남은 의견 우선순위', 'Outstanding priorities') +
      '</h2><ol>' +
      ranking
        .map(
          (v) =>
            '<li>' +
            issues[v.kind] +
            ' × ' +
            v.count +
            ' · ' +
            fmt(v) +
            ' · +' +
            n(v.gain) +
            ' m</li>',
        )
        .join('') +
      '</ol>' +
      t(
        '지역 중심 기준 x,z(m). 반경 모형이며 현장 검증 전입니다.',
        'Local x,z in metres. Illustrative radii, no site validation.',
      ) +
      '<p>© OpenStreetMap contributors · ODbL · openstreetmap.org/copyright</p>'
    save(
      input.id + '-plan.html',
      new Blob([text], { type: 'text/html;charset=utf-8' }),
    )
  }
  $('Film').onclick = async () => {
    if (controller) {
      controller.abort()
      return
    }
    if (!plan.length)
      return update(t('먼저 시설을 배치하세요.', 'Place a facility first.'))
    const job = (controller = new AbortController()),
      original = after
    const controls = [...root.querySelectorAll('button,select')].filter(
      (b) => !b.disabled && b !== $('Film') && b !== $('Exit'),
    )
    controls.forEach((b) => (b.disabled = true))
    $('Film').textContent = t('취소', 'Cancel')
    let msg = ''
    try {
      const c = document.createElement('canvas')
      c.width = 1280
      c.height = 720
      const sheet = c.cloneNode(),
        ctx = sheet.getContext('2d'),
        format = await formatFor(1280, 720, false)
      if (!format) throw Error()
      const blob = await encodeTake(
        c,
        format,
        (time) => {
          const u = (time % 9) / 9,
            ease = u * u * (3 - 2 * u)
          after = time >= 9
          movie = {
            ...point,
            progress: 0.08 + 0.92 * ease,
            zoom: 0.73 - 0.48 * ease,
            orbit: (ease - 0.5) * 1.32,
            film: true,
          }
          paint()
          const w = el.width,
            h = el.height,
            src = Math.min(w, (h * 16) / 9),
            height = (src * 9) / 16
          for (const layer of [el, ui.querySelector('#wbPins')])
            ctx.drawImage(
              layer,
              (w - src) / 2,
              (h - height) / 2,
              src,
              height,
              0,
              0,
              1280,
              720,
            )
          ctx.fillStyle = '#082236e6'
          ctx.fillRect(0, 0, 1280, 96)
          ctx.fillRect(0, 632, 1280, 88)
          ctx.fillStyle = '#a5ffe7'
          ctx.font = 'bold 28px system-ui'
          ctx.fillText(
            after ? t('내 계획', 'After') : t('변경 전', 'Before'),
            1010,
            62,
          )
          ctx.font = 'bold 23px system-ui'
          ctx.fillText(
            after
              ? plan.map((s, i) => i + 1 + ' ' + names[s.type]).join('   ')
              : t(
                  '지역 전체 · 14시 보행로 모형',
                  'District · 14:00 walking paths',
                ),
            453,
            60,
            510,
          )
          ctx.font = 'bold 21px system-ui'
          ctx.fillText(
            labels
              .map(
                (v, i) =>
                  v +
                  ' ' +
                  n(
                    stats.district.before[i] +
                      (after ? stats.district.gain[i] : 0),
                  ) +
                  ' m',
              )
              .join('    '),
            492,
            681,
            740,
          )
          return sheet
        },
        (f) =>
          ($('Hint').textContent =
            t('제작 중 ', 'Encoding ') + Math.round(f * 100) + '%'),
        job.signal,
        { title: city },
      )
      job.signal.throwIfAborted()
      save(input.id + '-city.' + format.extension, blob)
      msg = t('영상 저장 완료', 'Saved')
    } catch {
      msg = job.signal.aborted
        ? t('제작 취소', 'Cancelled')
        : t(
            '영상 제작 불가 · WebCodecs 지원 확인',
            'Video unavailable · check WebCodecs',
          )
    } finally {
      controls.forEach((b) => (b.disabled = false))
      movie = controller = null
      if (!job.signal.aborted || !root.hidden) after = original
      $('Film').textContent = t('도시 영상 ↓', 'City film ↓')
      if (!root.hidden) update(msg)
    }
  }
  return {
    open(config) {
      input = config
      city = t(profiles[input.id].name, profiles[input.id].en)
      plan = []
      undo = []
      ballots = []
      own = { id: uid(), votes: [] }
      moving = -1
      zoom = tool = 0
      street = voting = false
      local = after = true
      base = coverage(input)
      point = streetPick(input, { x: 0, z: 0 }, Infinity)
      root.hidden = false
      ui.classList.add('tourMode')
      update()
    },
    get active() {
      return !root.hidden
    },
    get street() {
      return street
    },
    get focus() {
      return root.hidden
        ? null
        : movie || {
            ...point,
            editing: true,
            progress: zoom ? 1 : 0.06,
            zoom: [0.66, 0.58, 0.21][zoom],
          }
    },
    pointer,
    render,
    draw,
    overlay,
    close,
  }
}
