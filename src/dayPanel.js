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
    t('출근', 'To work', '出勤'),
    t('장보기', 'Shops', '買い物'),
    t('행사', 'Event', 'イベント'),
    t('귀가', 'Return', '帰宅'),
  ]
  const key = (tone, label) => `<span><i class="${tone}"></i>${label}</span>`
  root.innerHTML = `<h2>${t('하루 동안 오가는 길', 'Movement over a day', '1日の人の動き')}</h2>
 <p id="dayKey">${key('bus', t('버스 노선', 'Bus route', 'バス路線'))}${key('walk', t('집에서 정류장·상점까지', 'Home to stop or shop', '家から停留所・店まで'))}${key('event', t('행사장 가는 길', 'Way to the event', '会場への道'))}</p>
 <div class="wbRow"><h3 id="dayTime"></h3><button id="dayPlay"></button></div>
 <input id="dayHour" type="range" min="7" max="23" step="0.25" aria-label="${t('시각', 'Hour', '時刻')}">
 <div class="wbRow">${phases.map((v, i) => '<button id="dayPhase' + i + '">' + v + '</button>').join('')}</div>
 <p id="dayLoad"></p>
 <p id="dayTravel"></p>
 <label><span>${t('버스', 'Bus', 'バス')}</span><select id="dayBus"></select></label><p id="dayStops"></p>
 <label><span>${t('행사에 오는 사람', 'People at the event', 'イベントに来る人')}</span><select id="dayCount">${[
   0, 500, 1000, 3000,
 ]
   .map(
     (n) =>
       `<option value="${n}">${n ? t(n + '명', n, n + '人') : t('행사 없음', 'No event', 'イベントなし')}</option>`,
   )
   .join('')}</select></label>
 <label class="check"><input type="checkbox" id="dayClosed"><span>${t('가장 붐비는 길 막기', 'Close the busiest path', 'いちばん混む道を閉じる')}</span></label>
 <p id="dayBefore" role="status"></p>
 <p id="dayPopulation"></p>
 <details><summary>${t('계산 방법과 한계', 'Method and limits', '計算方法と限界')}</summary>
 ${t('버스 노선은 OpenStreetMap 자료이며 정류장 순서와 운행 시각은 확인하지 않았습니다. 주거 건물 표본에서 시속 4.32 km로 걸어 10분 안에 닿는 가장 가까운 정류장이나 상점을 찾습니다. 행사에 오는 사람은 30분 동안 정류장과 역에 똑같이 나누었습니다. 차량과 사람은 크게 그린 연출입니다. 실제 유동 인구나 안전을 예측하지 않습니다.', 'Bus routes come from OpenStreetMap; stop order and schedules are not verified. Finds the nearest stop or shop within a 10 minute walk at 1.2 m/s from sampled homes. Event visitors are split evenly among stops and stations over 30 minutes. Vehicles and people are drawn enlarged. Not observed demand or safety guidance.', 'バス路線はOpenStreetMapの資料で、停留所の順番と運行時刻は確認していません。住宅の標本から時速4.32 kmで歩いて10分以内に着く最寄りの停留所や店を探します。イベントに来る人は30分間、停留所と駅に均等に分けます。車と人は大きく描いた演出です。実際の人出や安全の予測ではありません。')}
 </details>`
  let state = null,
    clock = 0,
    playing = false,
    raf,
    last,
    elapsed
  const hours = [8, 13, 18.5, 22]
  const count = (n) => Math.round(n).toLocaleString('en-US')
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
        ? t(
            '송파구 생활인구 2025년 평균 ',
            'Songpa presence, 2025 mean: ',
            '松坡区の生活人口 2025年平均 ',
          ) +
          (hour >= 9 && hour < 19
            ? t('낮 752,801명', 'day 752,801', '昼 752,801人')
            : t('밤 736,172명', 'night 736,172', '夜 736,172人'))
        : t(
            '시간대별 인구 자료가 없습니다.',
            'No population by hour for this area.',
            '時間帯別の人口資料はありません。',
          )
    const listed = bus
      ? [
          ...new Set(
            bus.stops.map(
              (p) =>
                t(p.name, p.en, id === 'tyo' ? p.name : p.en) ||
                p.name ||
                p.ref,
            ),
          ),
        ]
      : []
    const rest = listed.length - 3
    $('Stops').textContent = listed.length
      ? listed.slice(0, 3).join(', ') +
        (rest > 0
          ? t(` 외 ${rest}곳`, ` and ${rest} more`, ` ほか${rest}か所`)
          : '')
      : '—'
    const kind = phase === 1 ? 'shop' : 'bus'
    const reached = trips.filter((q) => q[kind])
    const average =
      reached.length &&
      Math.round(reached.reduce((n, q) => n + q[kind].m, 0) / reached.length)
    const goal =
      phase === 1
        ? t('상점', 'a shop', '店')
        : t('정류장', 'a bus stop', '停留所')
    $('Travel').textContent =
      t(
        `주거 건물 ${trips.length}곳 중 ${reached.length}곳에서 10분 안에 ${goal}까지 걸어갑니다.`,
        `${reached.length} of ${trips.length} sampled homes reach ${goal} within a 10 minute walk.`,
        `住宅${trips.length}か所のうち${reached.length}か所から10分以内に${goal}まで歩けます。`,
      ) +
      (average
        ? t(
            ` 평균 ${average} m입니다.`,
            ` ${average} m on average.`,
            `平均${average} mです。`,
          )
        : '')
    if (id === 'sel' && bus) {
      const market = { x: 1357, z: 339 }
      const gap = count(Math.min(...bus.stops.map((p) => dist(p, market))))
      $('Stops').textContent += t(
        ` · 방이시장까지 직선 ${gap} m`,
        ` · ${gap} m straight to Bangi Market`,
        ` · 芳荑市場まで直線${gap} m`,
      )
    }
    const crossing = (entries, n) =>
      n == null
        ? t(
            '걸어갈 길이 없습니다.',
            'No walking route is left.',
            '歩いて行ける道がありません。',
          )
        : t(
            `정류장과 역 ${entries}곳에서 걸어오고, 가장 붐비는 길은 1분에 ${n}명입니다.`,
            `People walk from ${entries} stops and stations; the busiest path has ${n} a minute.`,
            `停留所と駅${entries}か所から歩き、いちばん混む道は1分に${n}人です。`,
          )
    $('Load').textContent =
      phase < 2
        ? t(
            '행사장으로 가는 길은 17시부터 나타납니다.',
            'The way to the event appears from 17:00.',
            '会場への道は17時から表示します。',
          )
        : crowd
          ? data.name + ' · ' + crossing(flow.entries, rate)
          : t(
              '행사가 없는 날입니다.',
              'No event on this day.',
              'イベントのない日です。',
            )
    // Below the switch, so the switch stays under the finger.
    const open = state.closed && crowd && activity(hour, crowd, data.baseline)
    $('Before').textContent = open
      ? t('막기 전: ', 'Before closing: ', '閉じる前: ') +
        crossing(open.flow.entries, open.rate)
      : ''
    paint()
  }
  function play(on) {
    playing = on
    cancelAnimationFrame(raf)
    $('Play').textContent = on
      ? t('Ⅱ 멈춤', 'Ⅱ Pause', 'Ⅱ 一時停止')
      : t('▶ 하루 재생', '▶ Play the day', '▶ 1日を再生')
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
    // Centre the district above the panel on narrow screens.
    get focus() {
      if (!state) return null
      const lift = Math.max(0, root.offsetHeight - 90) / ui.clientHeight
      return { x: 0, z: 0, progress: 0, zoom: 0.8, lift }
    },
    get active() {
      return !!state
    },
    close,
    draw(layer, pieces) {
      animateDay(layer, pieces, state, clock)
    },
    // With `people`, start at the event that the visitor has just looked at.
    open({ source, id, points, places, data }, plan, people) {
      const buses = busRoutes(data)
      state = {
        buses,
        plan,
        data,
        id,
        hour: people ? hours[2] : hours[0],
        trips: samples(source, points, homes[id], places),
      }
      clock = 0
      $('Bus').replaceChildren(...buses.map((b, i) => new Option(b.ref, i)))
      $('Count').value = people || 1000
      $('Closed').checked = false
      $('Closed').disabled = !data.flows[0].peak
      ui.classList.add('dayMode')
      root.hidden = false
      root.scrollTop = 0
      update()
      play(
        !people && !matchMedia('(prefers-reduced-motion: reduce)').matches,
      )
    },
  }
}
