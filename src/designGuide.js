import homes from '../data/residences.json'
import { residentRoutes } from './residentRoutes.js'
import { residentStreet } from './residentStreet.js'
import { profiles } from './streetProfile.js'
import { prices, spent, placeStreet, streetOutcome } from './streetPlan.js'
import { formatFor, encodeTake } from './record.js'

const letters = 'ABCD'
const empty = () => [0, 0, 0, 0]
function save(file, blob) {
  const link = document.createElement('a')
  link.download = 'Open-City-' + file
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
export function designGuide(ui, renderer, t, paint) {
  const badge = document.createElement('div')
  badge.id = 'dsBadge'
  badge.hidden = true
  ui.append(badge)
  const root = document.createElement('section'),
    pins = document.createElement('div')
  root.className = 'resident design'
  pins.id = 'streetPins'
  root.hidden = pins.hidden = true
  ui.append(root, pins)
  const people = t(
    ['어린이', '고령자', '휠체어 이용자'],
    ['Child', 'Older adult', 'Wheelchair user'],
  )
  const names = t(
    ['지우기', '나무', '그늘막', '벤치', '정류장', '의견'],
    ['Erase', 'Tree', 'Canopy', 'Bench', 'Bus stop', 'Note'],
  )
  const stages = t(['아침', '오후', '저녁'], ['AM', 'PM', 'Dusk'])
  const labels = t(
    ['정류장까지 도보', '직사광 노출', '최장 무휴식 구간'],
    ['Walk to stop', 'Direct sun', 'Longest rest gap'],
  )
  const issues = t(
    ['햇볕이 강해요', '쉴 곳이 없어요', '정류장이 멀어요', '통행이 불편해요'],
    ['Too sunny', 'No rest area', 'Distant stop', 'Narrow passage'],
  )
  const assumptions = t(
    '예시 거리 · 나무 4m, 그늘막 한 구역 차광. 정류장은 추가 승차 지점입니다. B·D는 좁은 구역이며 통행 폭은 가정값입니다.',
    'Illustration · 4 m tree shade, one bay per canopy. Added boarding point. B/D have narrower assumed paths.',
  )
  const options = (list) =>
    list.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('')
  root.innerHTML = `<div class="resRow"><b id="dsCity"></b><button id="dsExit">${t('종료', 'Exit')}</button></div>
<h2 id="dsTitle"></h2>
<div class="resRow"><select id="dsPerson" aria-label="${t('시민', 'Resident')}">${options(people)}</select><select id="dsBudget" aria-label="${t('예산', 'Budget')}">${[40, 25, 60].map((x) => '<option value="' + x + '">' + t('예산 ', 'Budget ') + x + ' pt</option>').join('')}</select></div>
<div id="dsEdit">
<div id="dsTools"></div>
<select id="dsIssue" aria-label="${t('불편 유형', 'Concern')}">${options(issues)}<option value="4">${t('의견 삭제', 'Remove note')}</option></select>
<div class="resRow"><strong id="dsCost"></strong><button id="dsMove">${t('이동', 'Move')}</button><button id="dsUndo">${t('한 단계 취소', 'Undo')}</button><button id="dsClear">${t('초기화', 'Reset')}</button></div>
</div>
<div id="dsWatch"><div class="resRow" id="dsStages"></div>
<div class="resRow"><button id="dsBefore">${t('변경 전', 'Before')}</button><button id="dsAfter">${t('내 계획', 'My plan')}</button><button id="dsPlay"></button></div>
<input type="range" min="0" max="100" id="dsTime" aria-label="${t('이동', 'Walk')}"></div>
<p role="status" id="dsHint"></p><div id="dsResults"></div>
<small id="dsWarning"></small>
<div class="resRow"><button id="dsNext"></button><button id="dsCompare">${t('시민별 비교', 'Compare')}</button></div>
<div class="resRow"><button id="dsReport">${t('보고서 ↓', 'Report ↓')}</button><button id="dsFilm">${t('전후 영상 ↓', 'Movie ↓')}</button></div>`
  const $ = (key) => root.querySelector('#ds' + key)
  const button = (parent, text, fn) => {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = fn
    parent.append(b)
    return b
  }
  let moving = -1,
    plan,
    notes,
    history,
    scene,
    length,
    city,
    tool,
    watch,
    after,
    stage,
    progress,
    playing,
    frame,
    last,
    controller,
    compare
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const person = () => +$('Person').value
  const outcome = (on, i = person()) =>
    streetOutcome(length, on ? plan : empty(), i)
  const metrics = (r) => [
    Math.round(r.walk * 10) / 10 + ' m',
    r.sun + t('초', ' s'),
    Math.round(r.gap * 10) / 10 + ' m',
  ]
  const pair = (i, k) =>
    metrics(outcome(false, i))[k] + ' → ' + metrics(outcome(true, i))[k]
  const tools = [1, 2, 3, 4, 5, 0].map((k) =>
    button($('Tools'), names[k] + (prices[k] ? ' · ' + prices[k] : ''), () => {
      moving = -1
      tool = k
      update()
    }),
  )
  const spots = Array.from(letters, (_, i) => button(pins, '', () => change(i)))
  const steps = stages.map((v, i) =>
    button($('Stages'), v, () => {
      stage = i
      progress = 0.18
      playing = false
      update()
    }),
  )
  function change(i) {
    if (controller || watch) return
    if (tool === 6) {
      if (moving < 0) {
        if (!plan[i])
          return update(
            t(
              '먼저 시설이 있는 지점을 누르세요.',
              'Select an occupied bay first.',
            ),
          )
        moving = i
        return update(
          t(
            '옮길 곳을 누르세요. 기존 시설과 자리가 바뀝니다.',
            'Pick a destination to swap places.',
          ),
        )
      }
      history.push({ plan, notes })
      const swap = plan.slice()
      swap[i] = plan[moving]
      swap[moving] = plan[i]
      plan = swap
      moving = -1
      tool = 1
      return update(t('배치를 변경했습니다.', 'Layout updated.'))
    }
    const next =
      tool === 5 ? plan : placeStreet(plan, i, tool, +$('Budget').value)
    if (typeof next === 'string')
      return update(
        next === 'budget'
          ? t(
              '예산이 부족합니다. 기존 시설을 지우거나 예산을 바꾸세요.',
              'Over budget. Erase a facility or increase the budget.',
            )
          : t(
              '정류장은 한 곳만 가능합니다. 기존 정류장을 먼저 지우세요.',
              'Erase the existing stop before moving it.',
            ),
      )
    history.push({ plan, notes })
    if (tool === 5) {
      notes = notes.slice()
      notes[i] = +$('Issue').value
    } else plan = next
    update(
      letters[i] +
        ' · ' +
        (tool === 5
          ? issues[notes[i]] || t('의견 삭제', 'Note removed')
          : names[tool]),
    )
  }
  function table() {
    const data = [
      [
        t('시민', 'Resident'),
        t('직사광', 'Sun'),
        t('정류장', 'Stop'),
        t('좁은 곳', 'Narrow'),
      ],
      ...people.map((name, i) => [
        name,
        pair(i, 1),
        outcome(false, i).seconds +
          ' → ' +
          outcome(true, i).seconds +
          t('초', 's'),
        outcome(true, i).narrow,
      ]),
    ]
    return (
      '<table>' +
      data
        .map(
          (r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</table>'
    )
  }
  function update(message = '') {
    const r = outcome(true),
      cost = spent(plan)
    $('Title').textContent = watch
      ? t('내가 바꾼 하루', 'My new day')
      : t('우리 거리 바꾸기', 'Design a street')
    $('Cost').textContent = cost + ' / ' + $('Budget').value + ' pt'
    $('Edit').hidden = watch
    $('Watch').hidden = !watch
    pins.hidden = watch
    badge.hidden = !watch
    $('Issue').hidden = tool !== 5
    $('Move').setAttribute('aria-pressed', tool === 6)
    $('Undo').disabled = !history.length
    tools.forEach((b, i) =>
      b.setAttribute('aria-pressed', [1, 2, 3, 4, 5, 0][i] === tool),
    )
    steps.forEach((b, i) => b.setAttribute('aria-pressed', i === stage))
    spots.forEach((b, i) => {
      b.textContent =
        (notes[i] < 4 ? '! ' : '') +
        letters[i] +
        ' ' +
        (plan[i] ? names[plan[i]] : '＋')
      b.title = issues[notes[i]] || ''
      b.classList.toggle('built', !!plan[i])
    })
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    $('Time').value = progress * 100
    $('Play').textContent = playing ? t('멈춤', 'Pause') : t('재생', 'Play')
    $('Next').textContent = watch
      ? t('다시 배치', 'Edit plan')
      : t('하루 체험 →', 'Walk it →')
    $('Compare').setAttribute('aria-pressed', compare)
    $('Hint').textContent =
      message ||
      (watch
        ? [
            t(
              '정류장까지 걷는 거리를 비교하세요.',
              'Compare walks to the stop.',
            ),
            t('보도에 드리운 그늘을 비교하세요.', 'Compare sun and shade.'),
            t('벤치가 있으면 잠시 쉽니다.', 'Pause at each bench.'),
          ][stage]
        : tool === 6
          ? t('옮길 시설을 누르세요.', 'Pick a facility to move.')
          : tool === 5
            ? t(
                '불편 유형을 고르고 거리의 지점을 누르세요.',
                'Choose a concern and tap a bay.',
              )
            : t(
                '시설을 고르고 거리 위 A~D를 누르세요.',
                'Choose a tool and tap A–D on the street.',
              ))
    $('Results').innerHTML = compare
      ? table()
      : labels
          .map(
            (s, k) =>
              '<div><span>' +
              s +
              '</span><b>' +
              pair(person(), k) +
              '</b></div>',
          )
          .join('')
    $('Warning').textContent = r.narrow
      ? t('통행 폭 주의 · ', 'Narrow bays · ') +
        r.narrow +
        t('곳 · 이동으로 위치를 바꿔보세요', ' · try moving a facility')
      : t('모형 구간 ', 'Model segment ') +
        length.toFixed(1) +
        t('m · B와 D는 좁은 구역', ' m · B and D are narrow')
    if (!watch && tool === 5) {
      const list = notes.flatMap((v, i) =>
        v < 4 ? [letters[i] + ' ' + issues[v]] : [],
      )
      if (list.length) $('Warning').textContent = list.join(' · ')
    }
    paint()
  }
  function draw(
    on = after,
    k = stage,
    f = progress,
    edit = !watch,
    film = false,
  ) {
    const r = outcome(on),
      endpoint = k === 0 ? r.walk : length
    if (!film && watch) {
      const title =
        (on ? t('내 계획', 'My plan') : t('변경 전', 'Before')) +
        ' · ' +
        stages[k] +
        ' · ' +
        labels[k] +
        ' ' +
        metrics(r)[k]
      if (badge.textContent !== title) badge.textContent = title
    }
    const seats =
      on && k === 2
        ? plan.flatMap((v, i) => (v === 3 ? [((i + 0.5) * length) / 4] : []))
        : []
    let travel = f * (endpoint + seats.length * 4),
      resting = false
    for (const seat of seats) {
      if (travel < seat) break
      if (travel < seat + 4) {
        travel = seat
        resting = true
        break
      }
      travel -= 4
    }
    scene.draw(
      1.56,
      0,
      travel / 0.95,
      on,
      length,
      1,
      {
        period: 1,
        person: person(),
        speed: 1,
        eye: false,
        stage: k,
        travel,
        endpoint,
        drift: 0,
        resting: resting && person() !== 2,
        mapMode: edit,
        film,
        plan,
        marker(i, x, y) {
          spots[i].style.left = x + '%'
          spots[i].style.top = y + '%'
        },
      },
      k === 2 && !edit ? 'night' : 'day',
    )
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (!playing || document.hidden || controller) {
      last = now
      return
    }
    if (now - last < 50) return
    progress += Math.min(0.2, (now - last) / 1000) / 10
    last = now
    if (progress >= 1) {
      if (stage === 2) {
        progress = 1
        playing = false
        update(
          t(
            '하루를 마쳤습니다. 시민별 결과도 확인하세요.',
            'Day complete. Compare residents.',
          ),
        )
      } else {
        stage++
        progress = 0
        update()
      }
    } else {
      $('Time').value = progress * 100
      paint()
    }
  }
  $('Move').onclick = () => {
    moving = -1
    tool = tool === 6 ? 1 : 6
    update()
  }
  $('Person').onchange = () => update()
  $('Budget').onchange = () => {
    if (spent(plan) > +$('Budget').value) {
      $('Budget').value = [25, 40, 60].find((n) => n >= spent(plan))
      return update(
        t(
          '현재 비용보다 낮은 예산은 선택할 수 없습니다.',
          'Budget must cover current spending.',
        ),
      )
    }
    history = []
    update()
  }
  $('Clear').onclick = () => {
    history.push({ plan, notes })
    plan = empty()
    notes = empty().fill(4)
    update()
  }
  $('Undo').onclick = () => {
    ;({ plan, notes } = history.pop())
    update()
  }
  $('Compare').onclick = () => {
    compare = !compare
    update()
  }
  $('Next').onclick = () => {
    watch = !watch
    playing = watch && !reduced()
    after = true
    stage = 0
    progress = 0
    update()
  }
  $('Play').onclick = () => {
    if (progress >= 1) {
      stage = 0
      progress = 0
    }
    playing = !playing
    update()
  }
  $('Time').oninput = () => {
    progress = +$('Time').value / 100
    playing = false
    update()
  }
  for (const id of ['Before', 'After'])
    $(id).onclick = () => {
      after = id === 'After'
      playing = false
      update()
    }
  function capture(on, k, f) {
    draw(on, k, f, false, true)
    const src = renderer.domElement,
      c = document.createElement('canvas')
    c.width = 640
    c.height = 640
    const n = Math.min(src.width, src.height)
    c.getContext('2d').drawImage(
      src,
      (src.width - n) / 2,
      (src.height - n) / 2,
      n,
      n,
      0,
      0,
      640,
      640,
    )
    return c
  }
  $('Report').onclick = () => {
    const images = stages
      .map(
        (stage, i) =>
          '<section><h3>' +
          stage +
          ' · ' +
          labels[i] +
          ' ' +
          pair(person(), i) +
          '</h3>' +
          [false, true]
            .map(
              (on) =>
                '<img width="48%" src="' +
                capture(on, i, i === 2 ? 0.61 : 0.36).toDataURL(
                  'image/jpeg',
                  0.9,
                ) +
                '">',
            )
            .join(' ') +
          '</section>',
      )
      .join('')
    const details = plan
      .map(
        (v, i) =>
          letters[i] +
          ' · ' +
          (v ? names[v] + ' ' + prices[v] + ' pt' : '—') +
          ' · ' +
          (issues[notes[i]] || ''),
      )
      .join('<br>')
    const text =
      '<!doctype html><meta charset=utf-8><title>Open City</title><style>body{max-width:860px;margin:4% auto;padding:2%;font:16px/1.6 system-ui;color:#183747}section{break-inside:avoid} td{padding:4px 12px;border-bottom:1px solid #aac}</style><h1>Open City · ' +
      city +
      '</h1>' +
      people[person()] +
      ' · ' +
      spent(plan) +
      ' / ' +
      $('Budget').value +
      ' pt · ' +
      length.toFixed(1) +
      ' m<p>' +
      details +
      '</p>' +
      t('왼쪽 변경 전 · 오른쪽 내 계획', 'Left baseline · right proposal') +
      '<br>' +
      images +
      '<p>' +
      labels.map((v, k) => v + ' ' + pair(person(), k)).join(' · ') +
      '</p>' +
      table() +
      '<p>' +
      assumptions +
      '</p>© OpenStreetMap contributors · ODbL · openstreetmap.org/copyright'
    save('Street.html', new Blob([text], { type: 'text/html;charset=utf-8' }))
    paint()
  }
  $('Film').onclick = async () => {
    if (controller) {
      controller.abort()
      return
    }
    const task = (controller = new AbortController())
    playing = false
    const controls = [
      ...root.querySelectorAll('button,select,input'),
      ...spots,
    ].filter((b) => b !== $('Film') && b !== $('Exit') && !b.disabled)
    controls.forEach((b) => (b.disabled = true))
    $('Film').textContent = t('취소', 'Cancel')
    let msg = ''
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const format = await formatFor(1280, 720, false)
      if (!format) throw Error()
      const sheet = canvas.cloneNode(),
        ctx = sheet.getContext('2d')

      const movie = await encodeTake(
        canvas,
        format,
        (time) => {
          const k = Math.min(2, Math.floor(time / 6)),
            f = (time % 6) / 6

          ctx.fillStyle = '#0a2230'
          ctx.fillRect(0, 0, 1280, 720)
          for (const i of [0, 1]) {
            ctx.drawImage(capture(!!i, k, f), i * 640, 0)
            ctx.fillStyle = '#0a2230dd'
            ctx.fillRect(i * 640, 0, 640, 94)
            ctx.fillStyle = i ? '#8cebd0' : 'white'
            ctx.font = 'bold 24px system-ui'
            ctx.fillText(
              i ? t('내 계획', 'My plan') : t('변경 전', 'Before'),
              i * 640 + 480,
              55,
            )
          }
          ctx.fillStyle = 'white'
          ctx.fillText(
            stages[k] + ' · ' + labels[k] + '   ' + pair(person(), k),
            480,
            681,
            780,
          )
          return sheet
        },
        (p) => {
          $('Hint').textContent =
            t('영상 제작 ', 'Encoding ') + Math.round(p * 100) + '%'
        },
        task.signal,
        { title: city + ' · ' + people[person()] },
      )
      save('Street.' + format.extension, movie)
      msg = t('영상 저장 완료', 'Movie ready')
    } catch {
      msg = task.signal.aborted
        ? t('제작 취소', 'Cancelled')
        : t(
            '영상 제작을 지원하는 브라우저가 필요합니다.',
            'Video export unavailable in this browser.',
          )
    } finally {
      if (controller === task) {
        controls.forEach((b) => (b.disabled = false))
        controller = null
        $('Film').textContent = t('전후 영상 ↓', 'Movie ↓')
        if (!root.hidden) update(msg)
      }
    }
  }
  function close(redraw = true) {
    if (root.hidden) return
    controller?.abort()
    controller = null
    root
      .querySelectorAll('button,select,input')
      .forEach((b) => (b.disabled = false))
    spots.forEach((b) => (b.disabled = false))
    $('Film').textContent = t('전후 영상 ↓', 'Movie ↓')
    cancelAnimationFrame(frame)
    badge.hidden = root.hidden = pins.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    scene.dispose()
    scene = null
    if (redraw) paint()
  }
  $('Exit').onclick = () => close()
  return {
    open(input) {
      const route = residentRoutes(input, homes[input.id])[2]
      length = route.saved
      city = t(profiles[input.id].name, profiles[input.id].en)
      scene = residentStreet(renderer, 'build', input, route.site)
      moving = -1
      plan = empty()
      notes = empty().fill(4)
      history = []
      tool = 1
      stage = 1
      progress = 0
      playing = watch = compare = false
      after = true
      $('City').textContent = city
      root.hidden = false
      ui.classList.add('tourMode', 'streetMode')
      last = performance.now()
      update()
      frame = requestAnimationFrame(tick)
    },
    close,
    get active() {
      return !root.hidden
    },
    get street() {
      return !root.hidden
    },
    render: () => draw(),
  }
}
