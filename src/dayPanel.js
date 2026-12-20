import homes from '../data/residences.json'
import { activity, samples, busRoutes, animateDay } from './dayCycle.js'
import { makeTracks } from './civicMotion.js'
import { dist } from './access.js'

export function dayPanel(ui, t, paint) {
  const root = document.createElement('div')
  root.className = 'wbPanel dayPanel'
  root.hidden = true
  ui.append(root)
  const $ = (id) => root.querySelector('#day' + id)
  const phases = [
    t('출근', 'Commute'),
    t('상권', 'Shopping'),
    t('행사', 'Event'),
    t('귀가', 'Return'),
  ]
  root.innerHTML = `<div class="wbRow"><button id="dayBack">${t('← 정책', '← Plans')}</button><button id="dayPlay"></button></div>
 <h3 id="dayTime"></h3><input id="dayHour" type="range" min="7" max="23" step="0.25" aria-label="${t('시각', 'Hour')}">
 <div class="wbRow">${phases.map((v, i) => '<button id="dayPhase' + i + '">' + v + '</button>').join('')}</div>
 <p id="dayPopulation"></p>
 <label>${t('버스', 'Bus')} <select id="dayBus"></select></label><p id="dayStops"></p>
 <div id="dayTravel"></div>
 <label>${t('행사 인원', 'Event size')} <select id="dayCount">${[0, 500, 1000, 3000].map((n) => '<option>' + n + '</option>').join('')}</select></label>
 <label><input type="checkbox" id="dayClosed"> ${t('최다 이용 보행 구간 통제', 'Close busiest path')}</label>
 <p id="dayLoad"></p><details><summary>${t('표현과 한계', 'Model limits')}</summary>
 ${t('파랑은 OSM 버스 노선, 민트는 주거지 연결, 금색은 행사 이동입니다. 차량·인물은 확대 연출입니다. 정류장 순서와 운행 시각은 검증하지 않았습니다. 주거 건물 표본에서 시속 4.32km로 10분 내 연결되는 가장 가까운 상점 또는 정류장을 찾습니다. 행사 인원은 30분간 연결 거점에 균등 배분합니다. 실제 유동인구·안전 예측이 아닙니다.', 'Blue bus routes from OSM, mint residential links, gold event flows. Enlarged illustrative vehicles and people. No stop order or schedule verified. Nearest shop or stop within 10 min at 1.2 m/s from sampled homes. Event flow evenly split among connected entries over 30 min. Not observed demand or safety guidance.')}
 </details>`
  let state = null,
    clock = 0,
    playing = false,
    raf,
    last,
    elapsed
  const hours = [8, 13, 18.5, 22]
  function update() {
    const { data, id, trips, buses } = state
    const hour = state.hour,
      bus = (state.bus = buses[+$('Bus').value])
    const walk = $('Closed').checked ? data.proposal : data.baseline
    const { phase, rate, flow, crowd } = (state.activity = activity(
      hour,
      +$('Count').value,
      walk,
    ))
    state.tracks = makeTracks(walk)
    state.closed = $('Closed').checked ? data.flows[0].peak?.line : null
    $('Hour').value = hour
    $('Time').textContent =
      String(Math.floor(hour)).padStart(2, '0') +
      ':' +
      String(Math.round((hour % 1) * 60)).padStart(2, '0') +
      ' · ' +
      phases[phase]
    phases.forEach((_, i) =>
      $('Phase' + i).setAttribute('aria-pressed', i === phase),
    )
    $('Population').textContent =
      id === 'sel'
        ? t('송파구 생활인구 · 2025 평균 ', 'Songpa presence · 2025 mean ') +
          (hour >= 9 && hour < 19
            ? t('주간 752,801명', 'day 752,801')
            : t('야간 736,172명', 'night 736,172'))
        : t('시간대 인구 자료 없음', 'No local population profile')
    $('Stops').textContent = bus
      ? t('수록 정류장 ', 'Mapped stops ') +
        bus.stops.length +
        ' · ' +
        bus.stops
          .slice(0, 3)
          .map((p) => t(p.name, p.en) || p.name || p.ref)
          .join(' / ')
      : '—'
    const kind = phase === 1 ? 'shop' : 'bus'
    const reached = trips.filter((q) => q[kind])
    const avg = reached.length
      ? Math.round(
          reached.reduce((n, q) => n + q[kind].m, 0) / reached.length,
        ) + ' m'
      : '—'
    $('Travel').textContent =
      t('주거 표본 ↔ ', 'Homes ↔ ') +
      (phase === 1
        ? t('상점', 'shops')
        : t('전체 정류장 중 최근접', 'any stop')) +
      ' · ' +
      reached.length +
      '/' +
      trips.length +
      ' · ' +
      avg
    if (id === 'sel' && bus) {
      const market = { x: 1357, z: 339 }
      const gap = Math.min(...bus.stops.map((p) => dist(p, market)))
      $('Travel').textContent +=
        t(
          ' · 방이시장까지 선택 노선 수록 정류장 최단 직선 ',
          ' · Bangi Market to nearest listed stop on route ',
        ) +
        Math.round(gap) +
        ' m'
    }
    $('Load').textContent =
      phase < 2
        ? t(
            '17시부터 행사 이동을 표시합니다.',
            'Event movement starts at 17:00.',
          )
        : data.name +
          ' · ' +
          flow.entries +
          t('개 연결 · ', ' links · ') +
          (crowd
            ? rate == null
              ? t('경로 없음', 'No route')
              : rate + t('명/분 · 집중 구간', '/min on busiest link')
            : t('행사 없음', 'No event'))
    if (state.closed && crowd) {
      const before = activity(hour, crowd, data.baseline)
      $('Load').textContent +=
        t(' · 통제 전 ', ' · Before closure ') +
        before.flow.entries +
        t('개 연결 ', ' links ') +
        (before.rate ?? '—') +
        t('명/분', '/min')
    }
    paint()
  }
  function play(on) {
    playing = on
    cancelAnimationFrame(raf)
    $('Play').textContent = on
      ? t('일시정지', 'Pause')
      : t('하루 재생', 'Play day')
    if (!on) return
    last = performance.now()
    elapsed = 0
    function tick(now) {
      if (!playing || !state) return
      if (now - last >= 65) {
        const delta = Math.min(300, now - last) / 1000
        last = now
        clock += delta
        elapsed += delta
        if (elapsed >= 0.4) {
          elapsed -= 0.4
          state.hour = state.hour >= 23 ? 7 : state.hour + 0.25
          update()
        } else paint()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }
  function close() {
    play(false)
    state = null
    root.hidden = true
    ui.classList.remove('dayMode')
  }
  $('Back').onclick = () => {
    close()
    paint()
  }
  $('Hour').oninput = () => {
    play(false)
    state.hour = +$('Hour').value
    update()
  }
  phases.forEach(
    (_, i) =>
      ($('Phase' + i).onclick = () => {
        play(false)
        state.hour = hours[i]
        update()
      }),
  )
  $('Count').onchange = () => {
    if (state.hour < 17) state.hour = 18
    update()
  }
  $('Closed').onchange = $('Bus').onchange = update
  $('Play').onclick = () => play(!playing)
  return {
    get hour() {
      return state?.hour ?? 14
    },
    get clock() {
      return state ? clock : 10.8
    },
    get active() {
      return !!state
    },
    close,
    draw(layer, pieces) {
      animateDay(layer, pieces, state, clock)
    },
    open({ source, id, points, places, data }, plan) {
      const buses = busRoutes(data)
      state = {
        buses,
        plan,
        data,
        id,
        hour: 8,
        trips: samples(source, points, homes[id], places),
      }
      clock = 0
      $('Bus').replaceChildren(...buses.map((b, i) => new Option(b.ref, i)))
      $('Count').value = 1000
      $('Closed').checked = false
      $('Closed').disabled = !data.flows[0].peak
      ui.classList.add('dayMode')
      root.hidden = false
      root.scrollTop = 0
      update()
      play(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    },
  }
}
