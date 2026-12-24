import homes from '../data/residences.json'
import { guideFrame } from './guideFrame.js'
import { residentRoutes } from './residentRoutes.js'
import { residentStreet } from './residentStreet.js'
import { fieldModel } from './fieldModel.js'

export function lifeGuide(ui, renderer, t, paint, mission, design, place) {
  const badge = document.createElement('div')
  badge.id = 'lfBadge'
  badge.hidden = true
  ui.append(badge)
  const before = t('변경 전', 'Before', '変更前'),
    changed = t('변경 후', 'After', '変更後')
  const people = t(
    ['지우 · 직장인', '민서 · 학생', '정희 · 은퇴자'],
    ['Jiwoo · Worker', 'Minseo · Student', 'Jeonghui · Retired'],
    ['ジウ · 会社員', 'ミンソ · 学生', 'チョンヒ · 退職者'],
  )
  const scenes = t(
    ['버스', '걷기', '축제', '결과'],
    ['Bus', 'Walk', 'Event', 'Recap'],
    ['バス', '徒歩', '祭り', '結果'],
  )
  const units = t(
    ['분', '초', '명/분'],
    [' min', ' s', ' people/min'],
    ['分', '秒', '人/分'],
  )
  const labels = t(
    ['버스를 기다리는 시간', '햇볕을 받는 시간', '가장 붐비는 길'],
    ['Wait for the bus', 'Time in direct sun', 'Busiest path'],
    ['バスを待つ時間', '日なたにいる時間', '最も混む道'],
  )
  const compare = t(
    '변경 전과 후를 눌러 비교하세요',
    'Press Before and After to compare',
    '変更前と変更後を比べてください',
  )
  const root = guideFrame(
    ui,
    'life',
    ['lfTitle', 'lfText', 'lfStep'],
    `<b>${t('시민의 하루', 'A resident’s day', '住民の一日')}</b> ${place}`,
    `<div id="lfSteps" class="gdRow"></div>
<div id="lfMetric" class="gdBox"></div>
<div class="gdRow" id="lfPair"><button id="lfBefore">${before}</button><button id="lfAfter">${changed}</button></div>
<div class="gdRow"><select id="lfPerson" aria-label="${t('시민 선택', 'Resident', '住民を選ぶ')}"></select><button id="lfView"></button></div>
<input id="lfSeek" type="range" min="0" max="7" step=".05" aria-label="${t('장면 탐색', 'Scrub scene', '場面を動かす')}">
<small id="lfNote"></small>
<button id="lfDesign">${t('직접 거리 바꾸기', 'Redesign the street yourself', '自分で通りを変えてみる')}</button>`,
    `<button id="lfBack" class="gdBack">${t('← 이전', '← Back', '← 戻る')}</button><button id="lfPlay" class="gdPlay"></button><button id="lfNext" class="fgMain"></button>`,
  )
  const $ = (k) => root.querySelector('#lf' + k)
  const bar = root.querySelector('progress')
  bar.max = 6
  people.forEach((p, i) => $('Person').add(new Option(p, i)))
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  let scene,
    route,
    crowd,
    step = 0,
    after = false,
    playing = false,
    held = false,
    eye = false,
    clock = 0,
    last,
    frame
  // A scene plays once. Only playback goes on to the next one.
  const moving = () =>
    playing || (!held && !reduced() && step < 3 && clock < 7)
  const person = () => +$('Person').value
  const who = () => people[person()].split(' · ')[0]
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
    const k = Math.min(step, 2),
      wait = values()[0][+after],
      time = clock - wait * 0.46
    const msg =
      k === 0
        ? time < 0
          ? t('도착까지 ', 'Bus in ', '到着まで ') +
            Math.ceil(-time / 0.46) +
            units[0]
          : time < 1.18
            ? t('탑승 중', 'Boarding', '乗車中')
            : t('탑승 완료', 'On board', '乗車完了')
        : labels[k] + ' ' + values()[k][+after] + units[k]
    const text = (after ? changed : before) + ' · ' + who() + ' · ' + msg
    if (badge.textContent !== text) badge.textContent = text

    $('Seek').value = clock
    bar.value = step === 3 ? 6 : step * 2 + Number(after) + clock / 7
  }
  function update() {
    const end = step === 3,
      [waits, suns, rates] = values(),
      m = Math.round(route.m),
      saved = Math.round(route.saved)
    $('Step').textContent = step + 1 + ' / 4'
    $('Design').hidden = !end
    $('Play').textContent = moving()
      ? t('Ⅱ 멈춤', 'Ⅱ Pause', 'Ⅱ 停止')
      : end
        ? t('↺ 처음부터', '↺ Replay', '↺ 最初から')
        : t('▶ 재생', '▶ Play', '▶ 再生')
    $('View').textContent = eye
      ? t('뒤에서 보기', 'View from behind', '後ろから見る')
      : t('눈높이로 보기', 'View at eye level', '目の高さで見る')
    $('Title').textContent = end
      ? t(
          '세 결과를 확인하고 직접 바꿔 보세요',
          'Check the results, then try it',
          '結果を見て、自分でも試してください',
        )
      : after
        ? compare
        : [
            t(
              '버스 간격을 12분에서 6분으로 줄여 보세요',
              'Run the bus every 6 min, not 12',
              'バスを6分間隔にしてください',
            ),
            t(
              '가게 가는 길에 그늘막을 설치해 보세요',
              'Add a canopy on the way to shop',
              '店までの道に日よけを置いてください',
            ),
            t(
              '입장 시간을 30분에서 60분으로 나눠 보세요',
              'Spread arrivals over 60 min, not 30',
              '入場を60分に分けてください',
            ),
          ][step]
    $('Text').textContent = end
      ? t(
          '아침과 오후는 한 사람의 변화, 저녁은 가장 붐비는 길의 인원입니다.',
          'Morning and afternoon follow one person, evening the busiest path.',
          '朝と午後は1人の変化、夜は最も混む道の人数です。',
        )
      : [
          after
            ? t(
                '버스가 6분마다 와서 ' + waits[1] + '분만 기다립니다.',
                'A bus comes every 6 min, so the wait is ' + waits[1] + ' min.',
                'バスが6分ごとに来て、待つのは' + waits[1] + '分です。',
              )
            : t(
                `${who()}가 08:0${minute()}에 정류장에 와서 ${waits[0]}분을 기다립니다.`,
                `${who()} reaches the stop at 08:0${minute()} and waits ${waits[0]} min.`,
                `${who()}は08:0${minute()}にバス停に着き、${waits[0]}分待ちます。`,
              ),
          after
            ? t(
                '그늘막이 ' + saved + ' m를 가립니다. 걷는 거리는 같습니다.',
                'The canopy shades ' + saved + ' m. The walk is as long.',
                '日よけが' + saved + ' mを覆います。歩く距離は同じです。',
              )
            : t(
                `14:00에 ${m} m를 걷고, 그중 ${suns[0]}초를 햇볕 아래에서 보냅니다.`,
                `At 14:00 the walk is ${m} m, with ${suns[0]} s of it in the sun.`,
                `14:00に${m} m歩き、そのうち${suns[0]}秒は日なたです。`,
              ),
          after
            ? t(
                '같은 길을 1분에 ' + rates[1] + '명이 지나갑니다.',
                'Now ' + rates[1] + ' people a minute use the same path.',
                '同じ道を1分に' + rates[1] + '人が通ります。',
              )
            : t(
                `3,000명이 30분 안에 도착해, 한 길에 1분에 ${rates[0]}명이 몰립니다.`,
                `3,000 people arrive in 30 min, ${rates[0]} a minute on one path.`,
                `3,000人が30分で着き、1本の道に1分で${rates[0]}人が集まります。`,
              ),
        ][step]
    const times = ['08:0' + minute(), '14:00', '19:00', '']
    Array.from($('Steps').children).forEach((b, i) => {
      b.textContent = (times[i] + ' ' + scenes[i]).trim()
      b.setAttribute('aria-pressed', step === i)
    })
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    // Each value appears once its change has been tried.
    $('Metric').replaceChildren()
    values().forEach(([a, b], i) => {
      const row = document.createElement('div'),
        label = document.createElement('span'),
        value = document.createElement('b')
      label.textContent = labels[i]
      value.textContent =
        i > step
          ? '–'
          : i < step || after
            ? a + ' → ' + b + units[i]
            : a + units[i]
      row.toggleAttribute('data-now', i === step)
      row.append(label, value)
      $('Metric').append(row)
    })
    $('Note').textContent = [
      t(
        '08:00 첫차를 기준으로 한 예시 시간표입니다. 타고 내리는 장면은 시간을 줄여 보여 줍니다.',
        'An example timetable from 08:00. Boarding is shown in shortened time.',
        '08:00の始発を基準にした例の時刻表です。乗り降りの場面は時間を縮めています。',
      ),
      t(
        `걷는 속도 ${speed()} m/s. 그늘막 아래는 모두 그늘로 계산합니다.`,
        `Walking at ${speed()} m/s. Everything under the canopy counts as shade.`,
        `歩く速さは${speed()} m/s。日よけの下はすべて日陰として計算します。`,
      ),
      t(
        '3,000명이 고르게 도착한다고 가정한 구간 통과 인원이며, 기다리는 시간이 아닙니다.',
        'Assumes 3,000 evenly spaced arrivals. It counts people passing, not waiting time.',
        '3,000人が均等に着くと仮定した通過人数で、待ち時間ではありません。',
      ),
      t(
        '예시 일정과 거리이며, 실제 배차나 인파를 예측한 값이 아닙니다.',
        'An illustrative day, not a forecast of service or crowds.',
        '例の一日で、実際の運行や人出の予測ではありません。',
      ),
    ][step]
    $('Back').disabled = !step && !after
    $('Next').textContent = end
      ? t('축제 미션 하기 →', 'Festival mission →', 'ミッションへ →')
      : !after
        ? [
            t('6분 간격으로 →', 'Every 6 min →', '6分間隔に →'),
            t('그늘막 설치 →', 'Add a canopy →', '日よけを設置 →'),
            t('60분으로 나누기 →', 'Use 60 min →', '60分に分ける →'),
          ][step]
        : step === 2
          ? t('하루 결과 보기 →', 'See the day →', '一日の結果へ →')
          : t('다음 장면 →', 'Next scene →', '次の場面 →')
    sync()
    paint()
  }
  // The last step keeps the evening street, so that Before and After still work.
  function go(i, on = i === 3, auto = false, keep = false) {
    step = i
    after = on
    playing = auto && i < 3
    held = keep
    last = performance.now()
    if (!keep) clock = i === 3 ? 3 : 0
    root.firstChild.scrollTop = 0
    update()
  }
  function advance() {
    if (step === 3) {
      close()
      mission()
      return
    }
    if (!after) go(step, true, playing, !playing && reduced())
    else go(step + 1, undefined, playing)
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (!moving() || document.hidden) {
      last = now
      return
    }
    if (now - last < 45) return
    clock += Math.min(0.25, (now - last) / 1000)
    last = now
    if (clock >= 7) {
      if (playing) return advance()
      clock = 7
      return update()
    }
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
  $('Next').onclick = advance
  $('Back').onclick = () =>
    step === 3 || !after ? go(step - 1, true) : go(step, false)
  $('Before').onclick = () => go(step, false, false, true)
  $('After').onclick = () => go(step, true, false, true)
  $('Seek').oninput = () => {
    playing = false
    held = true
    clock = +$('Seek').value
    update()
  }
  $('View').onclick = () => {
    eye = !eye
    update()
  }
  $('Play').onclick = () => {
    if (step === 3) return go(0, false, true)
    held = moving()
    playing = !held
    last = performance.now()
    update()
  }
  $('Person').onchange = () => go(step, after, false, true)
  return {
    open(input) {
      route = residentRoutes(input, homes[input.id])[2]
      crowd = fieldModel(input, 'crowd', t).test(0)
      scene = residentStreet(renderer, 'life', input, route.site)
      badge.hidden = false
      root.hidden = false
      ui.classList.add('tourMode', 'streetMode')
      go(0)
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
      const period = Math.min(step, 2)
      scene.draw(
        [1.62, 1.36, 1.5][person()],
        0,
        clock,
        after,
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
