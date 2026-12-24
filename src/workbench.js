import { blockGuide } from './blockGuide.js'
import { designGuide } from './designGuide.js'
import { lifeGuide } from './lifeGuide.js'
import { citizenMission } from './citizenMission.js'
import { fieldGuide } from './fieldGuide.js'
import { residentGuide } from './residentGuide.js'
import { portfolioPanel } from './portfolioPanel.js'
import { impactPanel } from './impactPanel.js'
import { dayPanel } from './dayPanel.js'
import { neighborhood, tally } from './districtLinks.js'
import { access, rank, project, restore } from './districtReview.js'
import { Vector3 } from 'three'
import { prices, cost, recommend, trial, place, seedTrials } from './trials.js'
import { dist } from './access.js'
import { waterHeight } from './policyMetrics.js'

export function workbench({
  renderer,
  box,
  el,
  cam,
  t,
  name,
  paint,
  center,
  home,
  leave,
}) {
  const ui = document.createElement('section')
  ui.id = 'wb'
  ui.hidden = true
  box.append(ui)
  const names = {
    trees: t('나무', 'Tree'),
    shade: t('그늘막', 'Canopy'),
    tank: t('저류조', 'Tank'),
    pump: t('펌프', 'Pump'),
  }
  const keys = Object.keys(names),
    labels = [t('기준', 'Base'), 'A', 'B']
  const views = [
    t('복합', 'All'),
    t('직사광', 'Sun'),
    t('침수', 'Flood'),
    t('행사', 'Event'),
  ]
  const titles = [
    t('현재 조건', 'Baseline'),
    t('대안 A', 'Plan A'),
    t('대안 B', 'Plan B'),
    t('결과 비교', 'Compare'),
  ]
  const instructions = t(
    '도구 선택 후 모형을 누르세요. 표식은 끌어 이동하고 눌러 삭제합니다.',
    'Choose a tool and tap the model. Drag to move, tap to remove.',
  )
  const esc = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  const button = (id, title) =>
    '<button id="wb' + id + '">' + title + '</button>'
  const $ = (id) => ui.querySelector('#wb' + id)
  ui.innerHTML = `<header>${button('Top', t('← 처음으로', '← Home', '← 最初へ'))}${button('Exit', t('3D 도시', '3D city', '3D都市'))}<strong>AETHERION / ${t('정책 실험실', 'Policy studio')}</strong>${button('Compare', t('비교', 'Compare'))}${button('Show', t('발표', 'Present'))}${button('Report', t('제안서 저장', 'Save proposal'))}</header>
 <div class="wbPanel"><small>${esc(name)}</small><h2 id="wbTitle"></h2>
 ${button('Guide', t('▶ 시민의 하루 따라가기', '▶ Follow a resident'))}
 ${button('Mix', t('복합 정책 · 함께 배치하기', 'Combine policies'))}
 <div class="wbRow">${button('Impact', t('지도에 배치', 'Map edits'))}${button('Day', t('도시의 하루 ▶', 'City day ▶'))}</div>
 <div class="wbRow" id="wbTabs">${labels.map((x, i) => button('Tab' + i, x)).join('')}</div>
 <div class="wbRow" id="wbReview">${button('Files', t('저장·열기', 'Files'))}${button('Access', t('형평성', 'Equity'))}${button('Rank', t('추천', 'Rank'))}${button('Participate', t('참여용 ↓', 'Poll ↓'))}</div>
 <div class="wbRow" id="wbExplore">${button('District', t('생활권', 'District'))}${button('Replay', t('변화 재생', 'Replay'))}${button('Responses', t('의견 집계', 'Feedback'))}</div>
 <div id="wbEditor"  ><label>${t('공통 가상 예산', 'Shared trial budget')} <select id="wbBudget">${[40, 60, 80, 100, 150, 200].map((n) => '<option ' + (n === 60 ? 'selected' : '') + '>' + n + '</option>').join('')}</select> pt</label>
 <div id="wbSpend"></div><progress id="wbBar"></progress>
 <div id="wbTools">${keys.map((k, i) => button('Tool' + i, names[k] + ' <b>' + prices[k] + '</b>')).join('')}</div>
 <div class="wbRow">${button('Suggest', t('추천 추가', 'Suggest'))}${button('Undo', t('되돌리기', 'Undo'))}${button('Copy', t('복제', 'Copy'))}${button('Clear', t('비우기', 'Clear'))}</div></div>
 <div id="wbMessage"  role="status"></div>
 <div id="wbStep">${button('Prev', '←')}<b id="wbPage"></b>${button('Next', '→')}</div>
 <div id="wbTable"></div><details><summary>${t('계산 조건과 한계', 'Assumptions')}</summary><p id="wbNotes"></p></details></div>
 <canvas id="wbPins" aria-hidden="true"></canvas><div id="wbPair" hidden></div>
 <footer><select id="wbWeather" aria-label="${t('복합 조건', 'Scenario')}"><option value="0"></option><option value="1"></option><option value="2"></option></select><div class="wbRow">${views.map((x, i) => button('View' + i, x)).join('')}</div><div id="wbLegend"></div></footer>
 <div id="wbGhost" hidden></div>`
  let setup,
    active = false,
    input,
    plans,
    selected = 1,
    view = 0,
    tool = -1,
    slide = -1,
    budget = 60,
    drag,
    history
  function scenario(i) {
    const { weather, data } = setup
    return {
      ...setup,
      weather: {
        ...weather,
        rateMMh: i === 0 ? weather.rateMMh : i === 1 ? 30 : 90,
      },
      data: {
        ...data,
        slot: {
          ...data.slot,
          count: i === 0 ? data.slot.count : i === 1 ? 500 : 3000,
        },
      },
    }
  }
  $('Weather').onchange = () => {
    input = scenario(+$('Weather').value)
    plans = plans.map((r) => trial(input, r.plan))
    update()
  }
  const stageInfo = document.createElement('div')
  stageInfo.id = 'wbStageInfo'
  stageInfo.hidden = true
  stageInfo.setAttribute('role', 'status')
  ui.append(stageInfo)
  let frame = null,
    timer
  function resetReplay() {
    clearTimeout(timer)
    frame = null
    stageInfo.hidden = true
    $('Replay').textContent = t('변화 재생', 'Replay')
  }
  ui.addEventListener(
    'click',
    (e) => {
      if (frame && e.target !== $('Replay')) update()
    },
    true,
  )
  const current = () => plans[selected]
  const mix = portfolioPanel(ui, cam, paint, t, capture, name)
  const walkGuide = residentGuide(ui, renderer, cam, t, paint, () => {
    mix.open(input)
    mix.advise()
  })
  // One way out of every guide: the first screen when a link opened it, or the
  // studio when it was started from there.
  let linked = false
  const wayOut = document.createElement('button')
  wayOut.id = 'wbHome'
  wayOut.onclick = exitGuide
  ui.append(wayOut)
  function from(link) {
    linked = link
    wayOut.textContent = linked
      ? t('← 처음으로', '← Home', '← 最初へ')
      : t('← 정책 실험실', '← Policy studio', '← 政策ラボ')
  }
  function exitGuide() {
    if (linked) return home()
    tour.close(false)
    impact.close()
    day.close()
    paint()
  }
  const field = fieldGuide(ui, renderer, cam, t, paint, {
    place: name,
    home,
    center,
    edit(topic, { people }) {
      if (topic === 'heat' || topic === 'flood')
        impact.open(input, topic === 'heat' ? 3 : 4)
      else day.open(input, current().plan, people)
    },
  })
  const mission = citizenMission(ui, renderer, t, paint, () => {
    mix.open(input)
    mix.advise()
  })
  const life = lifeGuide(
    ui,
    renderer,
    t,
    paint,
    () => guide('mission'),
    () => guide('build'),
  )
  const designer = designGuide(ui, renderer, t, paint)
  const district = blockGuide(ui, renderer, cam, t, paint)
  let tour = walkGuide
  // The map credit sits just above whichever panel is open.
  const heights = new ResizeObserver((entries) => {
    for (const { target } of entries)
      if (target.offsetHeight)
        box.style.setProperty('--sheet', target.offsetHeight + 'px')
  })
  function guide(topic, link = linked) {
    from(link)
    tour =
      topic === 'district'
        ? district
        : topic === 'build'
          ? designer
          : topic === 'day'
            ? life
            : topic === 'mission'
              ? mission
              : field.topics.includes(topic)
                ? field
                : walkGuide
    tour.open(input, topic)
  }
  $('Guide').onclick = () => guide(undefined, false)
  $('Mix').onclick = () => mix.open(input)
  const impact = impactPanel(ui, cam, paint, t, capture, name)
  $('Impact').onclick = () => {
    from(false)
    impact.open(input)
  }
  const day = dayPanel(ui, t, paint)
  $('Day').onclick = () => {
    from(false)
    day.open(input, current().plan)
  }
  for (const panel of ui.querySelectorAll('.resident, .impactPanel, .dayPanel'))
    heights.observe(panel)
  const fmt = (n) => (n == null ? '—' : Math.round(n).toLocaleString('en-US'))
  const explanation = () =>
    input.date +
    ' 14:00 · ' +
    input.weather.rateMMh +
    ' mm/h × ' +
    input.weather.hours +
    ' h · ' +
    Math.round(input.weather.thresholdM * 100) +
    ' cm · ' +
    input.data.slot.count +
    t('명', ' attendees') +
    ' / ' +
    input.data.slot.window +
    t('분', ' min') +
    ' · ' +
    input.data.minutes +
    t('분', ' min') +
    ' · ' +
    input.data.speed +
    ' m/s. ' +
    t(
      '같은 구역의 오후 직사광과 강우 후 누적 최고 수심을 겹친 가정입니다. 기준 수심 이상인 길을 제외해 교통 거점에서 행사장으로 다시 연결합니다. 도착 인원 균등 분배, 연결 도보망에서 1인당 햇빛 노출 거리로 계산합니다. 나무 4m·그늘막 6m 반경. 인구·기온·실제 비용이나 대피 안전을 평가하지 않습니다.',
      'Overlays afternoon sun with peak simulated rainfall depth. Routes from transit to the venue avoid paths meeting the threshold. Equal arrivals per connected node. Sun per arrival uses network metres only. Tree radius 4 m, canopy 6 m. No population, temperature, actual cost or safety estimate.',
    )
  function table() {
    const rows = [
      [t('비용 · pt', 'Cost · pt'), (r) => r.cost],
      [t('직사광 m', 'Sunlit m'), (r) => fmt(r.sun)],
      [t('침수 기준 이상 m', 'Above threshold m'), (r) => fmt(r.water)],
      [t('연결 거점', 'Access nodes'), (r) => r.flow.entries],
      [
        t('집중 구간 명/분', 'Peak/min'),
        (r) =>
          r.flow.peak
            ? Math.ceil(r.flow.peak.people / input.data.slot.window)
            : '—',
      ],
      [t('인당 직사광 m', 'Sun m/arrival'), (r) => fmt(r.burden)],
      [
        t('추가 그늘 m/pt', 'Shade m/pt'),
        (r) => (r.cost ? ((plans[0].sun - r.sun) / r.cost).toFixed(2) : '—'),
      ],
      [
        t('침수 감소 m/pt', 'Flood Δ m/pt'),
        (r) =>
          r.cost ? ((plans[0].water - r.water) / r.cost).toFixed(2) : '—',
      ],
    ]
    return (
      '<table><thead><tr><th>' +
      t('지표', 'Metric') +
      '</th>' +
      labels.map((x) => '<th>' + x + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          ([label, value]) =>
            '<tr><td>' +
            label +
            '</td>' +
            plans
              .map(
                (r, i) =>
                  '<td class="' +
                  (i === selected ? 'chosen' : '') +
                  '">' +
                  value(r) +
                  '</td>',
              )
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table>'
    )
  }
  function drawPins() {
    if (day.active) return
    const canvas = $('Pins'),
      rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const ratio = el.width / rect.width
    if (canvas.width !== el.width || canvas.height !== el.height) {
      canvas.width = el.width
      canvas.height = el.height
    }
    const ctx = canvas.getContext('2d')
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, rect.width, rect.height)
    if (tour.active) return tour.overlay(ctx, rect.width, rect.height)
    if (mix.active) return mix.overlay(ctx, rect.width, rect.height)
    if (impact.active) return impact.overlay(ctx, rect.width, rect.height)
    const used = []
    const pins = (frame || current()).plan.map((p, i) => {
      const v = new Vector3(p.x, 15, p.z).project(cam)
      if (Math.abs(v.z) > 1) return
      const x = (v.x + 1) * rect.width * 0.5,
        y = (1 - v.y) * rect.height * 0.5
      let a = x,
        b = y
      for (let j = 0; j < 100; j++) {
        a = x + (22 + j * 0.78) * Math.sin(j * 2.4)
        b = y - (22 + j * 0.78) * Math.cos(j * 2.4)
        if (used.every((q) => Math.hypot(q.a - a, q.b - b) > 23)) break
      }
      const pin = {
        a,
        b,
        x,
        y,
        i: i + 1,
        color: {
          shade: '#ffe79b',
          trees: '#9cffb0',
          tank: '#95eaff',
          pump: '#dbaeff',
        }[p.type],
      }
      used.push(pin)
      ctx.strokeStyle = '#0a273a'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(a, b)
      ctx.stroke()
      return pin
    })
    canvas.labels = pins
    for (const p of pins)
      if (p) {
        ctx.fillStyle = '#092336'
        ctx.strokeStyle = p.color
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(p.a, p.b, 10, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = p.color
        ctx.font = 'bold 12px system-ui'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(p.i, p.a, p.b)
      }
  }
  function capture(asCanvas = false) {
    const copy = document.createElement('canvas')
    const size = Math.min(el.width, el.height)
    copy.width = copy.height = Math.min(960, size)
    const side = box.clientWidth >= 1050 || box.clientHeight <= 520
    const x = Math.min(
      el.width - size,
      Math.max(0, el.width * (side ? 0.65 : 0.5) - size / 2),
    )
    const y = Math.min(
      el.height - size,
      Math.max(0, el.height * (side ? 0.5 : 0.385) - size / 2),
    )
    copy
      .getContext('2d')
      .drawImage(el, x, y, size, size, 0, 0, copy.width, copy.height)
    copy
      .getContext('2d')
      .drawImage($('Pins'), x, y, size, size, 0, 0, copy.width, copy.height)
    if (asCanvas === true) return copy
    return copy.toDataURL('image/jpeg', 0.92)
  }
  function pair() {
    $('Pair').hidden = slide !== 3
    if (slide !== 3) return
    const previous = selected
    try {
      $('Pair').innerHTML = [1, 2]
        .map((i) => {
          selected = i
          paint()
          const items = keys
            .map((k) => [
              names[k],
              plans[i].plan.filter((p) => p.type === k).length,
            ])
            .filter((pair) => pair[1])
            .map((pair) => pair.join(' × '))
            .join(' · ')
          return (
            '<figure><img alt="' +
            titles[i] +
            '" src="' +
            capture() +
            '"><figcaption>' +
            titles[i] +
            ' · ' +
            plans[i].cost +
            ' pt<br>' +
            items +
            '</figcaption></figure>'
          )
        })
        .join('')
    } finally {
      selected = previous
    }
  }
  function update(msg = '') {
    resetReplay()
    $('Impact').hidden = slide >= 0
    $('Mix').hidden = slide >= 0
    $('Day').hidden = slide >= 0
    $('Explore').hidden = slide >= 0
    $('Replay').disabled = !selected || !current().plan.length

    const r = current()
    $('Compare').textContent =
      slide === 3 ? t('닫기', 'Close') : t('비교', 'Compare')
    $('Suggest').disabled = tool < 0
    $('Title').textContent = titles[slide === 3 ? 3 : selected]
    $('Review').hidden = slide >= 0
    $('Rank').disabled = !selected
    $('Editor').hidden = !selected || slide >= 0
    $('Step').hidden = slide < 0
    $('Page').textContent = slide + 1 + ' / 4'
    $('Show').textContent = slide < 0 ? t('발표', 'Present') : t('편집', 'Edit')
    $('Spend').textContent =
      r.cost +
      ' / ' +
      budget +
      ' pt · ' +
      (r.cost > budget
        ? t('예산 초과', 'Over budget')
        : t('잔여 ', 'Left ') + (budget - r.cost))
    $('Bar').max = budget
    $('Bar').value = r.cost
    $('Budget').value = budget
    $('Copy').textContent = labels[3 - selected] + t('에서 복사', ' → here')
    $('Undo').disabled = !selected || !history[selected].length
    $('Clear').disabled = !r.plan.length
    $('Message').textContent =
      msg ||
      (slide >= 0
        ? summary(r)
        : selected
          ? r.cost === budget
            ? t(
                '예산을 올리거나 표식을 눌러 삭제하세요. 끌면 이동합니다.',
                'Raise the budget or tap a marker to remove it. Drag to move.',
              )
            : instructions
          : t(
              '기준은 고정입니다. A 또는 B를 선택하세요.',
              'Baseline is locked. Choose A or B.',
            ))
    $('Table').innerHTML = table()
    $('Notes').textContent =
      explanation() +
      ' ' +
      t(
        '추천은 직사광 표본 최대 600곳 또는 침수 보행로가 긴 8개 격자에서 한 곳을 찾습니다. 새로고침하면 초기화됩니다.',
        'Suggest tests up to 600 sunny path samples or eight cells ranked by affected length. Reload clears edits.',
      )
    $('Legend').textContent = [
      t(
        '주황 직사광 · 민트 개선 · 빨강 침수 · 보라 행사',
        'Gold sun · mint gains · red flood · purple event',
      ),
      t('주황 직사광 · 민트 신규 그늘', 'Gold sun · mint new shade'),
      t(
        '파랑 최고 수심 · 빨강 기준 이상 · 민트 개선',
        'Blue peak · red affected · mint improved',
      ),
      t('보라 접근 경로 · 노랑 행사장', 'Purple routes · gold venue'),
    ][view]
    for (const [id, list, index] of [
      ['Tab', labels, selected],
      ['Tool', keys, tool],
      ['View', views, view],
    ])
      list.forEach((_, i) =>
        $(id + i).setAttribute('aria-pressed', String(i === index)),
      )
    ui.classList.toggle('present', slide >= 0)
    ui.querySelector('.wbPanel').scrollTop = 0
    pair()
    paint()
  }
  function summary(r) {
    return (
      t('추가 그늘 ', 'Extra shade ') +
      fmt(plans[0].sun - r.sun) +
      ' m · ' +
      t('침수 감소 ', 'Flood reduction ') +
      fmt(plans[0].water - r.water) +
      ' m · ' +
      r.cost +
      '/' +
      budget +
      ' pt'
    )
  }
  $('Compare').onclick = () => {
    if (slide === 3) {
      slide = -1
      select(selected)
    } else {
      slide = 3
      tool = -1
      update()
    }
  }
  $('Suggest').onclick = () => {
    const next = recommend(input, current(), keys[tool], budget)
    if (!next)
      update(
        t(
          '검토한 후보에서 추가 개선 지점을 찾지 못했습니다.',
          'No further improvement among sampled sites.',
        ),
      )
    else commit(next)
  }
  function select(i) {
    selected = i
    tool = -1
    if (slide >= 0) slide = i
    update()
  }
  labels.forEach((_, i) => ($('Tab' + i).onclick = () => select(i)))
  keys.forEach(
    (_, i) =>
      ($('Tool' + i).onclick = () => {
        tool = tool === i ? -1 : i
        update(
          tool < 0
            ? ''
            : names[keys[i]] +
                ' · ' +
                t('모형 위를 눌러 추가', 'Tap the model to add'),
        )
      }),
  )
  views.forEach(
    (_, i) =>
      ($('View' + i).onclick = () => {
        view = i
        update()
      }),
  )
  function commit(next) {
    if (typeof next === 'string') {
      update(
        next === 'budget'
          ? t(
              '예산 부족 · 시설 수를 줄이거나 예산을 높이세요.',
              'Insufficient points. Remove items or raise budget.',
            )
          : t('기존 시설과 겹칩니다.', 'Site already occupied.'),
      )
      return
    }
    history[selected].push(current().plan)
    if (history[selected].length > 40) history[selected].shift()
    plans[selected] = trial(input, next)
    update(summary(current()))
  }
  $('Undo').onclick = () => {
    plans[selected] = trial(input, history[selected].pop())
    update()
  }
  $('Copy').onclick = () => commit(plans[3 - selected].plan.slice())
  $('Clear').onclick = () => commit([])
  $('Budget').onchange = () => {
    const n = +$('Budget').value
    if (plans.some((r) => r.cost > n)) {
      update(
        t(
          '두 대안의 비용보다 낮출 수 없습니다.',
          'Both plans must fit. Clear items first.',
        ),
      )
      return
    }
    budget = n
    history.forEach((h, i) => (history[i] = h.filter((p) => cost(p) <= budget)))
    update()
  }
  function step(i) {
    slide = (i + 4) % 4
    selected = slide === 3 ? 2 : slide
    tool = -1
    update()
  }
  $('Show').onclick = () => {
    if (slide < 0) step(0)
    else {
      slide = -1
      select(1)
    }
  }
  $('Prev').onclick = () => step(slide - 1)
  $('Next').onclick = () => step(slide + 1)
  window.addEventListener('keydown', (e) => {
    if (active && slide >= 0 && ['ArrowLeft', 'ArrowRight'].includes(e.key))
      step(slide + (e.key === 'ArrowLeft' ? -1 : 1))
  })
  $('Top').onclick = home
  $('Exit').onclick = () => leave()
  function target(e) {
    const rect = el.getBoundingClientRect()
    const d = new Vector3(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
      0.5,
    )
      .unproject(cam)
      .sub(cam.position)
    return cam.position.clone().addScaledVector(d, -cam.position.y / d.y)
  }
  function nearest(e) {
    const rect = el.getBoundingClientRect()
    const label = $('Pins').labels?.find(
      (p) =>
        p &&
        Math.hypot(e.clientX - rect.left - p.a, e.clientY - rect.top - p.b) <
          12,
    )
    if (label) return label.i - 1
    let best = 14,
      index = -1
    current().plan.forEach((p, i) => {
      const v = new Vector3(p.x, 15, p.z).project(cam)
      const gap = Math.hypot(
        (v.x + 1) * rect.width * 0.5 + rect.left - e.clientX,
        (1 - v.y) * rect.height * 0.5 + rect.top - e.clientY,
      )
      if (gap < best) {
        best = gap
        index = i
      }
    })
    return index
  }
  function pointer(e) {
    if (tour.active) return tour.pointer?.(e)
    if (mix.active) return mix.pointer(e, target)
    if (impact.active) return impact.pointer(e, target)
    if (frame || day.active) return
    if (!active || !selected || slide >= 0) return
    if (e.type === 'pointerdown') {
      const ix = nearest(e)
      if (ix < 0 && tool < 0) return
      drag = {
        x: e.clientX,
        y: e.clientY,
        ix,
        id: e.pointerId,
        type: ix < 0 ? keys[tool] : current().plan[ix].type,
      }
      el.setPointerCapture(e.pointerId)
    }
    if (!drag || drag.id !== e.pointerId) return
    e.stopImmediatePropagation()
    const ghost = $('Ghost')
    ghost.hidden = false
    ghost.textContent = names[drag.type]
    ghost.style.left = e.clientX + 'px'
    ghost.style.top = e.clientY + 'px'
    if (e.type === 'pointermove' || e.type === 'pointerdown') return
    const { type, ix, x, y } = drag
    drag = null
    ghost.hidden = true
    if (e.type !== 'pointerup') return
    if (ix >= 0 && Math.hypot(x - e.clientX, y - e.clientY) < 5) {
      commit(current().plan.filter((_, i) => i !== ix))
      return
    }
    const p = target(e)
    if (
      !Number.isFinite(p.x + p.z) ||
      Math.max(Math.abs(p.x), Math.abs(p.z)) > input.width / 2
    ) {
      update(t('모형 안에 놓아 주세요.', 'Drop inside the district.'))
      return
    }
    let site
    if (type === 'tank' || type === 'pump') {
      const cell = input.b.cells[input.b.index(p)]
      if (!cell.water) site = { x: cell.x, z: cell.z, k: cell.k, type }
    } else {
      let gap = 45
      for (const q of input.points) {
        const m = dist(p, q)
        if (m < gap) {
          gap = m
          site = { x: q.x, z: q.z, type }
        }
      }
    }
    if (!site) {
      update(t('보행로 가까운 육지를 선택하세요.', 'Choose land near a path.'))
      return
    }
    commit(place(current().plan, site, ix, budget))
  }
  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ])
    el.addEventListener(type, pointer, true)
  const dialog = document.createElement('dialog')
  dialog.id = 'districtReview'
  document.body.append(dialog)
  dialog.onkeydown = (e) => e.stopPropagation()
  function show(title, html) {
    dialog.innerHTML = `<button id="reviewClose" style="float:right">${t('닫기', 'Close')}</button><small>OPEN CITY / ${esc(name)}</small><h2>${title}</h2>${html}<p role="status"></p>`
    dialog.querySelector('button').onclick = () => dialog.close()
    dialog.showModal()
  }
  const find = (s) => dialog.querySelector(s)
  const snapshot = () => project(input, plans, budget, +$('Weather').value)
  $('District').onclick = () => {
    const { places, id } = input
    const num = (v) => Math.round(v) + ' m'
    show(
      t('생활권 연결', 'Local connections'),
      `<label>${t('정류장 기준 직선 반경', 'Radius from bus stops')} <select id="reachRadius"><option selected>150</option><option>300</option><option>500</option></select> m</label><div id="reachList"></div>`,
    )
    const radius = find('#reachRadius')
    radius.onchange = () => {
      const { buses, shops, services, connected, links, nearest } =
        neighborhood(places, +radius.value)
      const link = links
        .filter((l) => l.service && l.shop)
        .sort(
          (a, b) =>
            Math.max(a.shop.m, a.service.m) - Math.max(b.shop.m, b.service.m),
        )[0]
      const label = (p) => esc(p.name || p.type)
      let extra = ''
      if (id === 'sel') {
        const market = {
          x:
            (127.117866 - 127.1025) *
            111320 *
            Math.cos((37.513 * Math.PI) / 180),
          z: (37.513 - 37.509952) * 111320,
        }
        const stop = nearest(market, buses)
        extra = `<hr><b>${t('방이전통시장 · 모형 밖', 'Bangi Market · outside model')}</b><p>${stop ? label(stop.q) + ' · ' + num(stop.m) : '—'} · ${t('수록 정류장 중 가장 가까운 곳과 시장 간 직선거리', 'Straight line to nearest included stop')}</p><hr>${songpa()}`
      }
      find('#reachList').innerHTML =
        `<p>${t('버스 정류장', 'Bus stops')} ${buses.length} · ${t('상점', 'Shops')} ${shops.length} · ${t('공공시설', 'Public amenities')} ${services.length}</p><section><b>${t('상점과 공공시설 모두 가까운 정류장', 'Stops near both shops and public amenities')}</b><h2>${buses.length && shops.length && services.length ? connected.length + ' / ' + buses.length : '—'}</h2>${link ? t('두 곳 모두 가기 좋은 예시', 'Shortest combined reach') + ' · ' + label(link.p) + '<p>' + label(link.shop.q) + ' ' + num(link.shop.m) + '<br>' + label(link.service.q) + ' ' + num(link.service.m) + '</p>' : ''}</section><p>${t('지도에 수록된 지점 기준입니다. 노선·운행 여부와 실제 보행 경로는 반영하지 않습니다. — 자료 부족', 'Mapped points only. Routes, schedules and walking barriers excluded. — insufficient data.')}</p>${extra}`
    }
    radius.onchange()
  }
  function songpa() {
    return `<b>${t('송파구 전체 · 2025', 'Songpa-gu · 2025')}</b><p>${t('주민등록인구 643,350명 · 일평균 생활인구', '643,350 registered residents · average daily presence')}</p>${[
      ['09–18', 752801],
      ['19–08', 736172],
    ]
      .map(
        ([h, v]) =>
          h +
          ' h · ' +
          v.toLocaleString('en-US') +
          '<meter aria-label="' +
          h +
          '" max="800000" value="' +
          v +
          '"></meter>',
      )
      .join(
        '',
      )}<p>${t('잠실 모형에 인구를 배분하지 않습니다.', 'No allocation to model blocks.')}</p><a target="_blank" rel="noopener" href="https://www.songpa.go.kr/chief/selectBbsNttView.do?bbsNo=376&key=5716&nttNo=19274734">Songpa</a> · <a target="_blank" rel="noopener" href="https://www.datakorea.io/profile/region/11710">Seoul · KT / DataKorea</a>`
  }
  $('Responses').onclick = () => {
    const target = snapshot()
    show(
      t('시민 의견 집계', 'Resident feedback'),
      `<p>${t('참여용 페이지에서 받은 동일 프로젝트의 JSON 파일을 한 번에 선택하세요. 기기에서만 처리합니다.', 'Select response JSON files from this project together. Local processing only.')}</p><input type=file accept=".json" multiple aria-label="JSON"><section id="counts"></section><p>${t('같은 응답 ID는 한 번만 셉니다. 개인별 중복은 판별할 수 없습니다. 이전 버전은 ID 없이 집계됩니다.', 'Repeated response IDs count once. No identity checks. Legacy responses lack IDs.')}</p>`,
    )
    const field = find('input'),
      panel = find('#counts')
    field.onchange = async () => {
      const files = [...field.files]
      if (!files.length) return
      if (files.length > 500) {
        panel.textContent = t('최대 500개', 'Up to 500 files')
        return
      }
      field.disabled = true
      const raw = await Promise.all(
        files.map((f) => (f.size <= 32768 ? f.text().catch(() => '') : '')),
      )
      field.disabled = false
      const { votes, n, sun, duplicates, rejected, legacy } = tally(raw, target)
      panel.innerHTML = `<h2>${t('유효 응답', 'Accepted')} ${n}</h2>${Object.entries(
        votes,
      )
        .map(
          ([k, v]) =>
            (k === 'neither' ? t('보류', 'Neither') : k) +
            ' · ' +
            v +
            '<meter aria-label="' +
            k +
            '" max="' +
            (n || 1) +
            '" value="' +
            v +
            '"></meter>',
        )
        .join(
          '',
        )}<p>${n ? t('직사광 / 침수 평균 비중', 'Mean sun / flood weight') + ' · ' + sun + '% / ' + (100 - sun) + '%' : '—'}</p>${t('중복', 'Duplicates')} ${duplicates} · ${t('제외', 'Rejected')} ${rejected} · ${t('ID 없음', 'No ID')} ${legacy}`
    }
  }
  $('Replay').onclick = () => {
    if (frame) {
      update()
      return
    }
    const plan = plans[selected].plan
    let i = 0
    const tick = () => {
      frame =
        i === 0
          ? plans[0]
          : i === plan.length
            ? plans[selected]
            : trial(input, plan.slice(0, i))
      $('Replay').textContent = t('정지', 'Stop') + ' ' + i + '/' + plan.length
      $('Message').textContent = summary(frame)
      stageInfo.hidden = false
      stageInfo.textContent =
        labels[selected] +
        ' · ' +
        i +
        '/' +
        plan.length +
        ' · ' +
        (i ? names[plan[i - 1].type] : labels[0]) +
        ' · ' +
        summary(frame)
      paint()
      i++
      timer = setTimeout(i > plan.length ? () => update() : tick, 1300)
    }
    tick()
  }

  $('Files').onclick = () => {
    const key = 'open-city.plan.1.' + input.id
    show(
      t('정책 프로젝트', 'Policy project'),
      `<p>${t('지역마다 이 브라우저에 한 건씩 저장합니다. 불러오면 편집 중인 두 안과 실행 취소 기록이 교체됩니다.', 'One local slot per district. Loading replaces both plans and undo history.')}</p><button id="savePlan">${t('기기 저장', 'Save locally')}</button> <button id="loadPlan">${t('불러오기', 'Load')}</button><hr><button id="exportPlan">JSON ↓</button> <button id="importPlan">JSON ↑</button><input type=file hidden accept=".json">`,
    )
    const status = find('[role=status]')
    const error = () =>
      (status.textContent = t(
        '저장소 권한과 파일의 지역·날짜·조건·시설을 확인하세요.',
        'Check storage access, district, date, scenario and sites.',
      ))
    const content = () => JSON.stringify(snapshot())
    find('#savePlan').onclick = () => {
      try {
        if (
          localStorage.getItem(key) &&
          !confirm(t('저장한 두 안을 교체할까요?', 'Replace saved plans?'))
        )
          return
        localStorage.setItem(key, content())
        status.textContent = t('저장 완료', 'Saved')
      } catch {
        error()
      }
    }
    function load(text) {
      const result = restore(JSON.parse(text), scenario)
      input = result.input
      budget = result.budget
      plans = result.plans
      $('Weather').value = result.preset
      history = [[], [], []]
      slide = -1
      dialog.close()
      select(1)
    }
    find('#loadPlan').onclick = () => {
      try {
        if (!localStorage.getItem(key)) {
          status.textContent = t('저장 내역 없음', 'No saved plans')
          return
        }
        load(localStorage.getItem(key))
      } catch {
        error()
      }
    }
    find('#exportPlan').onclick = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([content()], { type: 'application/json' }),
      )
      a.download = 'Open-City-' + input.id + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    }
    const file = find('input')
    find('#importPlan').onclick = () => file.click()
    file.onchange = async () => {
      const f = file.files[0]
      file.value = ''
      if (!f) return
      try {
        if (f.size > 32768) throw Error()
        const text = await f.text()
        if (file.isConnected && dialog.open) load(text)
      } catch {
        error()
      }
    }
  }
  $('Access').onclick = () => {
    const rows = access(input.points, current())
    const pct = (q, k) =>
      q.m && q[k] != null ? ((100 * q[k]) / q.m).toFixed(1) + '%' : '—'
    const shares = rows
      .filter((q) => q.m && q.public != null)
      .map((q) => (100 * q.public) / q.m)
    show(
      labels[selected] + ' · ' + t('보행로 형평성', 'Path equity'),
      `<p>${t('공공시설 근접률 격차', 'Public service proximity gap')} <b>${shares.length > 1 ? (Math.max(...shares) - Math.min(...shares)).toFixed(1) + ' pp' : '—'}</b></p><div class="quadrants">${rows.map((q) => `<section><strong>${q.id} · ${Math.round(q.m)} m</strong><p>${t('공공시설', 'Public')} ${pct(q, 'public')}<br>${t('대중교통', 'Transit')} ${pct(q, 'transit')}</p><meter min="0" max="${q.m || 1}" value="${q.public || 0}" aria-label="${q.id} ${t('공공시설', 'Public')}"></meter><p>${t('직사광', 'Sun')} ${pct(q, 'sun')}<br>${t('침수', 'Flood')} ${pct(q, 'water')}</p></section>`).join('')}</div>
<p>${t('북쪽이 위입니다. 지도 중심을 나눈 각 구역의 보행로 중 시설 직선 150m 이내 또는 노출된 길이 비율입니다. — 는 자료 부족입니다.', 'North up. Each quadrant shows the share of path length within 150 m straight-line of mapped sites or exposed. — means unavailable.')}</p>
${input.id === 'sel' ? songpa() : input.id === 'nyc' ? t('뉴욕 카운티 전체 · 2025년 7월 추정 인구 1,664,862명. 18세 미만 12.9%, 65세 이상 18.7%, 65세 미만 중 무보험 5.2%. 구역별 계산에서 제외합니다.', 'New York County · July 2025 population estimate 1,664,862. Under 18 12.9%, age 65+ 18.7%, uninsured under 65 5.2%. Context only.') + ' <a href="https://www.census.gov/quickfacts/fact/table/newyorkcountynewyork/AGE295223" target="_blank" rel="noopener">US Census QuickFacts ↗</a>' : t('이 지역의 인구·연령 자료는 아직 연결되지 않았습니다.', 'Population and age data unavailable here.')}`,
    )
  }
  $('Rank').onclick = () => {
    show(
      labels[selected] + ' · ' + t('다음 시설 추천', 'Next site'),
      `<label>${t('직사광 비중', 'Sun weight')} <output>50%</output><input type=range value=50 step=10></label><label><input type=checkbox checked> ${t('공공시설 근접률 최저 구역 2배', 'Double weight for lowest public proximity')}</label><p>${t('나머지 비중은 침수입니다. 시설별 표본 후보 중 1pt당 가중 노출 감소(m)를 비교합니다.', 'Remaining weight goes to flood. Sampled sites ranked by weighted metres reduced per point.')}</p><div id="choices"></div>`,
    )
    const slider = find('input'),
      priority = find('[type=checkbox]'),
      list = find('#choices')
    slider.oninput = () => {
      find('output').value = slider.value + '%'
      list.replaceChildren()
    }
    slider.onchange = priority.onchange = () => {
      const options = rank(
        input,
        current(),
        budget,
        +slider.value,
        priority.checked,
      )
      list.textContent = options.length
        ? ''
        : t(
            '예산을 늘리거나 가중치를 바꿔보세요.',
            'Raise the budget or change weights.',
          )
      if (budget - current().cost < 30 && budget < 200) {
        const amount =
          [60, 80, 100, 150, 200].find(
            (n) => n >= current().cost + 30 && n > budget,
          ) || 200
        const raise = document.createElement('button')
        raise.textContent =
          t('공통 예산 올리기', 'Raise shared budget') +
          ' · ' +
          budget +
          ' → ' +
          amount +
          ' pt'
        raise.onclick = () => {
          $('Budget').value = amount
          $('Budget').onchange()
          slider.onchange()
        }
        list.append(raise)
      }
      for (const o of options) {
        const b = document.createElement('button')
        b.textContent =
          '+ ' +
          names[o.type] +
          ' · ' +
          o.zone +
          ' · ' +
          prices[o.type] +
          ' pt · ' +
          o.score.toFixed(2) +
          ' m/pt — ' +
          t('직사광 ', 'Sun ') +
          o.sun.toFixed(1) +
          ' m / ' +
          t('침수 ', 'Flood ') +
          o.water.toFixed(1) +
          ' m'
        b.onclick = () => {
          dialog.close()
          commit(o.plan)
        }
        list.append(b)
      }
    }
    slider.onchange()
  }
  $('Participate').onclick = () => report(true)
  $('Report').onclick = () => report(false)
  function report(participate) {
    const ballot = participate
      ? `<section style="background:#e5f6ef;padding:18px;border-radius:16px"><h2>${t('내가 중요하게 보는 변화', 'My priorities')}</h2><label>${t('침수', 'Flood')} <input id="weight" type="range" value="50"> ${t('직사광', 'Sun')}</label><p id="scores"></p>
<label>${t('내 선택', 'My choice')} <select id="vote"><option>A</option><option>B</option><option value="neither">${t('둘 다 보류', 'Neither')}</option></select></label>
<button id="reply">${t('의견 파일 저장', 'Save response')}</button><p>${t('자동 전송되지 않습니다. 저장한 JSON 파일을 주최자에게 직접 전달하세요.', 'No automatic submission. Return the JSON file to the organizer.')}</p>
<script>
const slider=document.getElementById('weight'),plans=${JSON.stringify(plans.slice(1).map((r) => [plans[0].sun - r.sun, plans[0].water - r.water]))}
slider.oninput=()=>{const w=+slider.value;document.getElementById('scores').textContent=(100-w)+'% / '+w+'% · ${t('가중 노출 감소', 'Weighted reduction')} · '+plans.map(([s,f],i)=>(i?'B ':'A ')+((s*w+f*(100-w))/100).toFixed(1)+' m').join(' · ')}
slider.oninput()
document.getElementById('reply').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({id:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),project:${JSON.stringify(snapshot()).replaceAll('<', '\\u003c')},sunWeight:+slider.value,choice:document.getElementById('vote').value})],{type:'application/json'}));a.download='response.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
</script></section>`
      : ''

    const prev = selected,
      old = view
    const figures = []
    try {
      view = 0
      for (selected = 1; selected <= 2; selected++) {
        paint()
        const r = current()
        const list = r.plan
          .map(
            (p, j) =>
              j +
              1 +
              '. ' +
              names[p.type] +
              ' · ' +
              Math.round(p.x) +
              ', ' +
              Math.round(p.z),
          )
          .join(' / ')
        figures.push(
          '<article><h2>' +
            titles[selected] +
            '</h2><img src="' +
            capture() +
            '"><p>' +
            summary(r) +
            '</p><small>' +
            list +
            '</small></article>',
        )
      }
    } finally {
      selected = prev
      view = old
      paint()
    }
    const shaded = plans[1].sun < plans[2].sun ? 'A' : 'B',
      dry = plans[1].water < plans[2].water ? 'A' : 'B'
    const recommendation = [
      Math.abs(plans[1].sun - plans[2].sun) > 0.5
        ? t(
            '직사광 노출 길이 최소화에는 ' + shaded + '안이 유리합니다.',
            shaded + ' has less sun-exposed path.',
          )
        : t('직사광 노출 길이가 유사합니다.', 'Similar sun exposure.'),
      Math.abs(plans[1].water - plans[2].water) > 0.5
        ? t(
            '침수 기준 이상 구간은 ' + dry + '안이 짧습니다.',
            dry + ' has less path above the flood threshold.',
          )
        : t(
            '침수 기준 이상 구간 길이가 유사합니다.',
            'Similar affected lengths.',
          ),
      t(
        '사업 전 현장 여건과 실제 비용을 확인하세요.',
        'Check site feasibility and actual costs before implementation.',
      ),
    ].join(' ')
    const html =
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Aetherion · ' +
      esc(name) +
      '</title><style>body{font:15px system-ui;max-width:960px;margin:4% auto;padding:0 3%;color:#123441}main{display:flex;gap:3%}article{width:48%}img,table{width:100%}img{display:block;max-width:360px;margin:auto} @media print{body{font-size:11px;margin:0}img{max-width:280px}td,th{padding:3px}}td,th{padding:6px;text-align:right;border-bottom:1px solid #c3d4d9}td:first-child,th:first-child{text-align:left}small{color:#47616c}h1{color:#106350}@media(max-width:600px){main{display:block}article{width:auto}}</style><b>AETHERION / OPEN CITY</b><h1>' +
      esc(name) +
      t(' · 정책 대안 제안서', ' · Policy proposal') +
      '</h1><p>' +
      recommendation +
      '</p><p>' +
      t('공통 예산 ', 'Shared budget ') +
      budget +
      ' pt · ' +
      keys.map((k) => names[k] + ' ' + prices[k]).join(' / ') +
      '</p><main>' +
      figures.join('') +
      '</main>' +
      ballot +
      '<p>' +
      t(
        '시설 좌표는 모형 중심 기준 동·남 방향 거리(m)입니다.',
        'Site coordinates in metres east and south of centre.',
      ) +
      '</p>' +
      table() +
      '<p>' +
      explanation() +
      '</p><small>© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright · Mapzen · USGS · OpenFreeMap · © OpenMapTiles</small>'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([html], { type: 'text/html;charset=utf-8' }),
    )
    a.download =
      'Open-City-' + input.id + (participate ? '-poll.html' : '-proposal.html')
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  return {
    get active() {
      return active
    },
    drawPins,
    open(config) {
      active = true
      box.classList.add('working')
      ui.hidden = false
      setup = config
      for (let i = 0; i < 3; i++) {
        const q = scenario(i)
        $('Weather').options[i].textContent =
          [t('기본', 'Base'), t('소규모', 'Small'), t('대규모', 'Large')][i] +
          ' · ' +
          q.weather.rateMMh +
          ' mm/h · ' +
          q.data.slot.count +
          t('명', ' people')
      }
      input = scenario(+$('Weather').value)
      if (!plans) {
        plans = seedTrials(input, config.candidates)
        history = [[], [], []]
        selected = 1
      } else plans = plans.map((r) => trial(input, r.plan))
      tool = -1
      slide = -1
      update()
    },
    combine(auto = false) {
      mix.open(input)
      if (auto) mix.advise()
    },
    preview(mode) {
      from(true)
      impact.open(input, mode)
    },
    get focus() {
      return tour.focus || mix.focus || impact.focus || day.focus
    },
    guide,
    get guiding() {
      return tour.active || impact.active || day.active
    },
    get turning() {
      return !tour.active || !!tour.free
    },
    wheel: (e) => tour.wheel?.(e),
    exitGuide,
    get street() {
      return tour.street
    },
    renderStreet: () => tour.render(),
    get hour() {
      if (tour.active) return tour.hour ?? 14
      if (mix.active) return mix.hour
      if (impact.active) return impact.hour
      return day.hour
    },
    get clock() {
      return mix.active ? mix.clock : day.clock
    },
    close() {
      tour.close(false)
      day.close()
      mix.close()
      impact.close()
      resetReplay()
      dialog.close()
      active = false
      drag = null
      ui.hidden = true
      $('Ghost').hidden = true
      box.classList.remove('working')
    },
    draw(layer, pieces) {
      if (tour.active) return tour.draw(layer, pieces)
      if (mix.active) return mix.draw(layer, pieces)
      if (impact.active) return impact.draw(layer, pieces)
      if (day.active) return day.draw(layer, pieces)
      const r = frame || current(),
        base = plans[0]
      const { line, pin } = layer
      const mint = [0.06, 1, 0.65],
        red = [1, 0.18, 0.08]
      if (view === 0 || view === 2)
        for (const c of input.b.cells) {
          const d = r.depth[c.k]
          if (d > 0.006)
            pieces.water(c, input.b.step * 0.98, waterHeight(d), r.wet(c))
        }
      for (const p of input.points) {
        let color
        if (view === 0 || view === 1)
          color = r.exposed.has(p)
            ? [1, 0.64, 0.11]
            : base.exposed.has(p)
              ? mint
              : null
        if (view === 0 || view === 2)
          color = r.wet(p) ? red : base.wet(p) ? mint : color
        if (color)
          line(
            p.x - p.dx / 2,
            p.z - p.dz / 2,
            p.x + p.dx / 2,
            p.z + p.dz / 2,
            color === mint ? 10 : 4,
            color,
            10,
          )
      }
      if (view === 0 || view === 3) {
        for (const e of r.flow.edges) line(...e.line, 8, [0.62, 0.23, 1], 12)
        pin(input.data.chosen.x, input.data.chosen.z, [1, 0.86, 0.09])
      }
      for (const p of r.plan)
        pieces.mark(
          p,
          p.type === 'trees' ? 'trees' : p.type === 'shade' ? 'shade' : 'flood',
          true,
          false,
        )
    },
  }
}
