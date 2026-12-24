import { guideFrame } from './guideFrame.js'
import { places } from './homeCopy.js'
import { residentStreet } from './residentStreet.js'
import { fieldModel } from './fieldModel.js'
import { profiles, traffic } from './streetProfile.js'

export function citizenMission(ui, renderer, t, paint, finish, place) {
  const before = t('변경 전', 'Before', '変更前'),
    mine = t('내 계획', 'My plan', '自分の計画')
  const root = guideFrame(
    ui,
    'mission',
    ['msTitle', 'msHint', 'msScore'],
    `<b>${t('축제 미션', 'Festival mission', '祭りのミッション')}</b> ${place}`,
    `<div class="gdRow"><button id="msShade">${t('그늘막 설치', 'Add a canopy', '日よけを設置')}</button><span id="msSun"></span></div>
<div class="gdRow"><button id="msSpread">${t('입장 60분으로 나누기', 'Arrive over 60 min', '入場を60分に分ける')}</button><span id="msRate"></span></div>
<div class="gdRow"><button id="msBase">${before}</button><button id="msPlan">${mine}</button></div>
<div class="gdRow"><select id="msCity" aria-label="${t('지역', 'District', '地域')}"></select><select id="msLight" aria-label="${t('거리 연출', 'Lighting', '通りの見せ方')}"><option value="day">${t('낮', 'Day', '昼')}</option><option value="wet">${t('비 온 뒤', 'After rain', '雨上がり')}</option><option value="night">${t('밤', 'Night', '夜')}</option></select></div>
<div class="gdRow"><button id="msRoad"></button><span id="msPhase"></span></div>
<small>${t('같은 지역의 서로 다른 지점에서 계산한 14시 그늘과 3,000명 도착 모형을 한 거리에 합쳐 보여 주는 예시입니다. 낮과 밤, 비는 보기용 연출입니다.', 'An illustration that joins the 14:00 shade model and the 3,000-arrival model from two spots in the district. Day, night and rain only change the look.', '同じ地域の別々の地点で計算した14時の日陰と3,000人の到着モデルを、1つの通りにまとめた例です。昼夜と雨は見た目だけの演出です。')}</small>`,
    `<button id="msReset" class="gdBack">${t('초기화', 'Reset', '初期化')}</button><button id="msPlay" class="gdPlay"></button><button id="msFinish" class="fgMain">${t('추천안 비교 →', 'Compare plans →', 'おすすめ案へ →')}</button>`,
  )
  const $ = (k) => root.querySelector('#ms' + k)
  const bar = root.querySelector('progress')
  bar.max = 2
  const locator = document.createElement('div')
  locator.className = 'missionMap'
  locator.hidden = true
  locator.innerHTML = '<canvas width="210" height="160"></canvas><span></span>'
  ui.append(locator)
  const names = places[document.documentElement.lang] || places.en
  for (const id of Object.keys(profiles))
    $('City').add(new Option(names[id], id))
  let crossing = false,
    city,
    scene,
    shade,
    spread,
    after,
    heat,
    crowd,
    playing,
    frame,
    last,
    clock
  function mapView(input) {
    const j = scene.road
    if (!j.arms) {
      locator.hidden = true
      return
    }
    locator.hidden = false
    const c = locator.querySelector('canvas').getContext('2d')
    c.fillStyle = '#123040'
    c.fillRect(0, 0, 210, 160)
    c.save()
    c.translate(105, 80)
    c.scale(0.84, 0.84)
    c.translate(-j.x, -j.z)
    for (const [width, line] of input.map.t) {
      c.lineWidth = width
      c.strokeStyle = '#658b95'
      c.beginPath()
      for (let i = 0; i < line.length; i += 2) c.lineTo(line[i], line[i + 1])
      c.stroke()
    }
    for (const arm of j.arms) {
      c.strokeStyle = '#94f3d5'
      c.lineWidth = arm.w
      c.beginPath()
      c.moveTo(j.x, j.z)
      c.lineTo(j.x + 32 * Math.cos(arm.a), j.z + 32 * Math.sin(arm.a))
      c.stroke()
    }
    c.fillStyle = '#ffd27b'
    c.beginPath()
    c.arc(j.x, j.z, 6, 0, Math.PI * 2)
    c.fill()
    c.restore()
    locator.querySelector('span').textContent =
      t('기준 교차로', 'Junction used', '基準の交差点') +
      ' · ' +
      t('폭 ', '', '幅 ') +
      j.width +
      t(' m', ' m wide', ' m')
  }
  function update() {
    const count = +shade + +spread
    $('Road').textContent = crossing
      ? t('상점가로 돌아가기', 'Back to the shops', '商店街に戻る')
      : t('교차로 보기', 'See the crossing', '交差点を見る')
    $('Score').textContent = count + ' / 2'
    bar.value = count
    $('Play').textContent = playing
      ? t('Ⅱ 멈춤', 'Ⅱ Pause', 'Ⅱ 停止')
      : t('▶ 재생', '▶ Play', '▶ 再生')
    $('Title').textContent = !after
      ? t(
          '‘내 계획’을 눌러 바뀐 거리와 비교하세요',
          'Press My plan to see your changes',
          '「自分の計画」と比べてください',
        )
      : count === 2
        ? t(
            '목표 달성. 변경 전과 비교해 보세요',
            'Both goals met. Compare with Before',
            '目標達成。変更前と比べてください',
          )
        : !count
          ? t(
              '그늘막을 설치하고 입장 시간을 나눠 보세요',
              'Add a canopy, then spread arrivals',
              '日よけと入場時間を変えてください',
            )
          : shade
            ? t(
                '이제 입장 시간을 60분으로 나눠 보세요',
                'Now spread the arrivals over 60 min',
                '次は入場時間を60分に分けてください',
              )
            : t(
                '이제 그늘막을 설치해 그늘을 늘려 보세요',
                'Now add a canopy for more shade',
                '次は日よけを設置してください',
              )
    $('Hint').textContent = t(
      '목표는 두 가지입니다. 그늘을 늘리고, 가장 붐비는 길의 인원을 절반으로 줄입니다.',
      'Two goals: more shade, and half as many people on the busiest path.',
      '目標は2つです。日陰を増やし、最も混む道の人数を半分にします。',
    )
    for (const [id, value] of Object.entries({
      Shade: shade,
      Spread: spread,
      Base: !after,
      Plan: after,
    }))
      $(id).setAttribute('aria-pressed', value)
    const done = (ok) => (after && ok ? '✓ ' : '')
    $('Sun').textContent =
      done(shade) +
      t('그늘 +', 'Shade +', '日陰 +') +
      (after && shade ? Math.round(heat.plus) : 0) +
      ' m'
    $('Rate').textContent =
      done(spread) +
      (after && spread
        ? crowd.rates[0] + ' → ' + crowd.rates[1]
        : crowd.rates[0]) +
      t('명/분', ' people/min', '人/分')
    $('Finish').disabled = count !== 2
    paint()
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (!playing || document.hidden) {
      last = now
      return
    }
    if (now - last < 48) return
    clock += Math.min(0.2, (now - last) / 1000)
    last = now
    paint()
  }
  function close(redraw = true) {
    if (root.hidden) return
    cancelAnimationFrame(frame)
    locator.hidden = true
    root.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    scene.dispose()
    scene = null
    if (redraw) paint()
  }
  $('Finish').onclick = () => {
    close()
    finish()
  }
  $('Road').onclick = () => {
    crossing = !crossing
    update()
  }
  $('Play').onclick = () => {
    playing = !playing
    update()
  }
  $('Light').onchange = update
  $('City').onchange = () => {
    if (city !== $('City').value)
      location.hash =
        '#lab/7/12/' + $('City').value + '/cinema/studio/guide/mission'
  }
  $('Reset').onclick = () => {
    crossing = shade = spread = false
    clock = 0
    after = true
    update()
  }
  $('Shade').onclick = () => {
    shade = !shade
    after = true
    update()
  }
  $('Spread').onclick = () => {
    spread = !spread
    after = true
    update()
  }
  $('Base').onclick = () => {
    after = false
    playing = false
    update()
  }
  $('Plan').onclick = () => {
    after = true
    playing = false
    update()
  }
  return {
    open(input) {
      city = input.id
      $('City').value = city
      heat = fieldModel(input, 'heat', t).test(0)
      crowd = fieldModel(input, 'crowd', t).test(0)
      scene = residentStreet(renderer, 'mission', input, crowd.site)
      mapView(input)
      shade = spread = false
      after = true
      clock = 0
      playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
      last = performance.now()
      root.hidden = false
      ui.classList.add('tourMode', 'streetMode')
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
    render() {
      const phase = traffic(clock).walk
        ? t('● 보행 신호', '● Walk signal', '● 歩行者信号')
        : t('● 차량 신호', '● Traffic signal', '● 車両信号')
      if ($('Phase').textContent !== phase) $('Phase').textContent = phase
      scene.draw(
        1.55,
        0,
        clock,
        after,
        24,
        1,
        { ...crowd, minutes: spread ? 60 : 30, shade, crossing },
        $('Light').value,
      )
    },
  }
}
