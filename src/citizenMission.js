import { residentStreet } from './residentStreet.js'
import { fieldModel } from './fieldModel.js'
import { profiles, traffic } from './streetProfile.js'

export function citizenMission(ui, renderer, t, paint, finish) {
  const root = document.createElement('section')
  root.className = 'resident mission'
  root.hidden = true
  ui.append(root)
  root.innerHTML = `<div class="resRow"><b id="msScore"></b><button id="msPlay"></button><button id="msExit">${t('종료', 'Exit')}</button></div>
<h2>${t('축제 가는 길을 바꿔요', 'Plan a festival day')}</h2>
<p id="msHint" aria-live="polite"></p>
<div class="resRow"><select id="msCity" aria-label="${t('지역', 'District')}"></select><select id="msLight" aria-label="${t('거리 연출', 'Lighting')}"><option value="day">${t('낮', 'Day')}</option><option value="wet">${t('비 온 뒤', 'After rain')}</option><option value="night">${t('밤', 'Night')}</option></select></div>
<div class="resRow msRoad"><button id="msRoad"></button><span id="msPhase"></span></div>
<div class="msTask"><button id="msShade">${t('그늘막 설치', 'Add canopy')}</button><span id="msSun"></span></div>
<div class="msTask"><button id="msSpread">${t('입장 분산', 'Stagger entry')}</button><span id="msRate"></span></div>
<div class="resRow"><button id="msBase">${t('변경 전', 'Before')}</button><button id="msPlan">${t('내 계획', 'My plan')}</button></div>
<small>${t('지역 내 서로 다른 지점의 14시 그늘과 3천 명 도착 모형을 합친 예시 거리입니다. 조명은 연출입니다.', 'Illustration combining 14:00 shade and 3,000 arrivals at separate sites. Lighting is decorative.')}</small>
<div class="resRow"><button id="msReset">${t('초기화', 'Reset')}</button><button id="msFinish">${t('정책 추천안 비교 →', 'Compare plans →')}</button></div>`
  const $ = (k) => root.querySelector('#ms' + k)
  const locator = document.createElement('div')
  locator.className = 'missionMap'
  locator.hidden = true
  locator.innerHTML = '<canvas width="210" height="160"></canvas><span></span>'
  ui.append(locator)
  for (const [id, p] of Object.entries(profiles))
    $('City').add(new Option(t(p.name, p.en), id))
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
      t('참고 교차로', 'Junction') + ' · ' + j.width + ' m'
  }
  function update() {
    $('Road').textContent = crossing
      ? t('상점가로', 'Shopfronts')
      : t('교차로 보기', 'Crossing')
    $('Road').setAttribute('aria-pressed', crossing)
    const count = +shade + +spread
    $('Score').textContent = t('시민 미션 ', 'Mission ') + count + ' / 2'
    $('Play').textContent = playing
      ? t('Ⅱ 멈춤', 'Ⅱ Pause')
      : t('▶ 재생', '▶ Play')
    $('Hint').textContent = !after
      ? t(
          '변경 전입니다. 내 계획을 눌러 비교하세요.',
          'Baseline. Select My plan to compare.',
        )
      : count === 2
        ? t(
            '두 목표 달성! 변경 전과 비교해 보세요.',
            'Both goals met. Compare with Before.',
          )
        : !count
          ? t(
              '두 정책을 눌러 그늘을 늘리고 분당 인원을 절반으로 줄이세요.',
              'Try both policies to add shade and halve arrivals per minute.',
            )
          : shade
            ? t(
                '남은 목표 · 도착 시간을 30분에서 60분으로 나누세요.',
                'Next, spread arrivals over 60 minutes.',
              )
            : t(
                '남은 목표 · 그늘막으로 그늘길을 늘리세요.',
                'Next, add shaded paths with a canopy.',
              )
    for (const [id, value] of Object.entries({
      Shade: shade,
      Spread: spread,
      Base: !after,
      Plan: after,
    }))
      $(id).setAttribute('aria-pressed', value)
    $('Sun').textContent =
      (after && shade ? '✓ +' + Math.round(heat.plus) : '+0') +
      ' m ' +
      t('그늘', 'shade')
    $('Rate').textContent =
      (after && spread ? '✓ ' : '') +
      crowd.rates[0] +
      ' → ' +
      crowd.rates[+(after && spread)] +
      t('명/분', ' /min')
    $('Finish').hidden = count !== 2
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
  $('Exit').onclick = () => close()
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
        ? t('● 보행 신호', '● Walk')
        : t('● 차량 신호', '● Traffic')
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
