import homes from '../data/residences.json'
import { residentRoutes } from './residentRoutes.js'
import { residentStreet } from './residentStreet.js'
import { fieldModel } from './fieldModel.js'
import { profiles } from './streetProfile.js'

export function lifeGuide(ui, renderer, t, paint, mission, design) {
  const badge = document.createElement('div')
  badge.id = 'lfBadge'
  badge.hidden = true
  ui.append(badge)
  const root = document.createElement('section')
  root.className = 'resident life'
  root.hidden = true
  ui.append(root)
  const people = t(
    ['지우 · 직장인', '민서 · 학생', '정희 · 은퇴자'],
    ['Jiwoo · Worker', 'Minseo · Student', 'Jeonghui · Retired'],
  )
  const titles = t(
    [
      '버스를 기다려요',
      '가게까지 걸어가요',
      '축제에 도착했어요',
      '달라진 하루',
    ],
    [
      'Waiting for the bus',
      'Walking to the shops',
      'Arriving at the festival',
      'A day compared',
    ],
  )
  const actions = t(
    ['배차 간격 12분 → 6분', '그늘막 설치', '입장 시간 30분 → 60분'],
    [
      'Service every 12 → 6 min',
      'Install a canopy',
      'Stagger arrivals over 60 min',
    ],
  )
  const units = t(['분', '초', '명/분'], [' min', ' s', ' /min'])
  const labels = t(
    ['버스 대기', '직사광 노출', '집중 구간'],
    ['Bus wait', 'Direct sun', 'Peak flow'],
  )
  root.innerHTML = `<div class="resRow"><b id="lfCity"></b><button id="lfPlay"></button><button id="lfExit">${t('종료', 'Exit')}</button></div>
<div class="resRow"><select id="lfPerson" aria-label="${t('시민 선택', 'Resident')}"></select><button id="lfView"></button></div>
<div id="lfSteps" class="resRow"></div><progress max="6"></progress>
<div aria-live="polite"><h2 id="lfTitle"></h2><p id="lfText"></p><div id="lfMetric"></div></div>
<div class="resRow" id="lfPair"><button id="lfBefore">${t('변경 전', 'Before')}</button><button id="lfAfter">${t('변경 후', 'After')}</button></div>
<input id="lfSeek" type="range" min="0" max="7" step=".05" aria-label="${t('장면 탐색', 'Scrub scene')}">
<small id="lfNote"></small>
<div class="resRow"><button id="lfBack"></button><button id="lfNext"></button></div><button id="lfDesign">${t('＋ 직접 거리 바꾸기', '＋ Design this street')}</button>`
  const $ = (k) => root.querySelector('#lf' + k)
  people.forEach((p, i) => $('Person').add(new Option(p, i)))
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  let scene,
    route,
    crowd,
    step = 0,
    after = false,
    playing = false,
    eye = false,
    clock = 0,
    last,
    frame
  const person = () => +$('Person').value
  const speed = () => [1.3, 1.08, 0.75][person()]
  const minute = () => [2, 4, 1][person()]
  const values = () => [
    [12 - minute(), 6 - minute()],
    [
      Math.round(route.sun / speed()),
      Math.round((route.sun - route.saved) / speed()),
    ],
    crowd.rates,
  ]
  function sync() {
    const wait = values()[0][+after],
      time = clock - wait * 0.46
    const msg =
      step === 0
        ? time < 0
          ? t('도착까지 ', 'Bus in ') + Math.ceil(-time / 0.46) + units[0]
          : time < 1.18
            ? t('탑승 중', 'Boarding')
            : t('탑승 완료', 'On board')
        : step === 3
          ? t('하루 결산', 'Recap')
          : labels[step] + ' ' + values()[step][+after] + units[step]
    const text =
      (step === 3
        ? t('완료', 'Done')
        : after
          ? t('변경 후', 'After')
          : t('변경 전', 'Before')) +
      ' · ' +
      people[person()].split(' · ')[0] +
      ' · ' +
      msg
    if (badge.textContent !== text) badge.textContent = text

    $('Seek').value = clock
    root.querySelector('progress').value =
      step === 3 ? 6 : step * 2 + Number(after) + clock / 7
  }
  function update() {
    const end = step === 3
    $('Design').hidden = !end
    $('Play').textContent = playing
      ? t('Ⅱ 멈춤', 'Ⅱ Pause')
      : t('▶ 재생', '▶ Play')
    $('View').textContent = eye
      ? t('뒤에서 보기', 'Follow')
      : t('눈높이 보기', 'Eye level')
    $('View').setAttribute('aria-pressed', eye)
    for (const key of ['Pair', 'Seek', 'View', 'Play']) $(key).hidden = end
    $('Title').textContent = titles[step]
    $('Text').textContent = end
      ? t(
          '아침과 오후는 개인의 변화, 저녁은 가장 붐비는 구간의 흐름입니다.',
          'Morning and afternoon are personal. Evening shows the event flow.',
        )
      : actions[step]
    const times = ['08:0' + minute(), '14:00', '19:00', t('결과', 'Recap')]
    Array.from($('Steps').children).forEach((b, i) => {
      b.textContent = times[i]
      b.setAttribute('aria-pressed', step === i)
    })
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    $('Metric').replaceChildren()
    values().forEach(([a, b], i) => {
      if (!end && i !== step) return
      const row = document.createElement('div')
      row.textContent = labels[i] + ' · ' + a + ' → ' + b + units[i]
      $('Metric').append(row)
    })
    $('Note').textContent = [
      t(
        '08:00 첫차 기준 가상 배차 · 승하차는 시간 압축 연출',
        'Example schedule from 08:00 · boarding shown in compressed time',
      ),
      Math.round(route.m) +
        ' m · ' +
        speed() +
        ' m/s · ' +
        Math.round(route.saved) +
        t('m 차광 가정', ' m assumed shade'),
      t(
        '3천 명 균등 도착 가정 · 개인 대기시간과 별개',
        '3,000 evenly spaced arrivals · segment rate, not wait time',
      ),
      t(
        '가상의 일정과 예시 거리 · 실제 배차나 인파 예측이 아닙니다.',
        'Illustrative itinerary, not service or crowd forecasts.',
      ),
    ][step]
    $('Back').textContent = end ? t('다시 보기', 'Replay') : t('이전', 'Back')
    $('Back').disabled = !step && !after
    $('Next').textContent = end
      ? t('시민 미션 도전 →', 'Festival mission →')
      : !after
        ? actions[step] + ' →'
        : step === 2
          ? t('하루 결산 →', 'Recap →')
          : t('다음 장면 →', 'Next scene →')
    sync()
    paint()
  }
  function go(i, on = false, auto = false, keep = false) {
    step = i
    after = on
    playing = auto && i < 3
    last = performance.now()
    if (!keep) clock = 0
    update()
  }
  function advance() {
    if (step === 3) {
      close()
      mission()
      return
    }
    if (!after) go(step, true, playing, !playing)
    else go(step + 1, false, playing)
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (!playing || document.hidden) {
      last = now
      return
    }
    if (now - last < 45) return
    clock += Math.min(0.25, (now - last) / 1000)
    last = now
    if (clock >= 7) return advance()
    sync()
    paint()
  }
  function close(redraw = true) {
    if (root.hidden) return
    cancelAnimationFrame(frame)
    badge.hidden = true
    root.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    scene.dispose()
    scene = null
    if (redraw) paint()
  }
  for (let i = 0; i < 4; i++) {
    const b = document.createElement('button')
    b.onclick = () => go(i)
    $('Steps').append(b)
  }
  $('Design').onclick = () => {
    close()
    design()
  }
  $('Exit').onclick = () => close()
  $('Next').onclick = advance
  $('Back').onclick = () =>
    step === 3
      ? go(0, false, !reduced())
      : after
        ? go(step)
        : go(step - 1, true)
  $('Before').onclick = () => go(step, false, false, true)
  $('After').onclick = () => go(step, true, false, true)
  $('Seek').oninput = () => {
    playing = false
    clock = +$('Seek').value
    update()
  }
  $('View').onclick = () => {
    eye = !eye
    update()
  }
  $('Play').onclick = () => {
    playing = !playing
    last = performance.now()
    update()
  }
  $('Person').onchange = () => go(0, false, !reduced())
  return {
    open(input) {
      route = residentRoutes(input, homes[input.id])[2]
      crowd = fieldModel(input, 'crowd', t).test(0)
      scene = residentStreet(renderer, 'life', input, route.site)
      const p = profiles[input.id]
      $('City').textContent = t(p.name, p.en)
      badge.hidden = false
      root.hidden = false
      ui.classList.add('tourMode', 'streetMode')
      go(0, false, !reduced())
      frame = requestAnimationFrame(tick)
    },
    close,
    get active() {
      return !root.hidden
    },
    get street() {
      return !root.hidden
    },
    render() {
      const period = Math.min(step, 2),
        sec = step === 3 ? 3 : clock
      scene.draw(
        [1.62, 1.36, 1.5][person()],
        0,
        sec,
        after || step === 3,
        route.saved,
        1,
        {
          ...crowd,
          period,
          person: person(),
          eye,
          speed: speed(),
          wait: values()[0][+after],
        },
        period === 2 ? 'night' : 'day',
      )
    },
  }
}
