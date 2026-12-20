import homes from '../data/residences.json'
import { residentRoutes } from './residentRoutes.js'
import { residentStreet } from './residentStreet.js'
import { Vector3 } from 'three'

export function residentGuide(ui, renderer, cam, t, paint, compare) {
  const root = document.createElement('section')
  root.hidden = true
  root.className = 'resident'
  ui.append(root)
  const profiles = [
    [t('어린이', 'Child'), 0.9, 1.15],
    [t('성인', 'Adult'), 1.3, 1.62],
    [t('고령자', 'Older adult'), 0.75, 1.5],
    [t('휠체어 이용자', 'Wheelchair user'), 0.6, 1.12],
  ]
  const trips = [
    t('통학', 'School'),
    t('출근 · 역/정류장', 'Transit'),
    t('장보기', 'Shopping'),
    t('진료', 'Healthcare'),
  ]
  const options = (list) =>
    list.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('')
  root.innerHTML = `<div class="resRow"><b id="resStep"></b><button id="resAuto"></button><button id="resExit">${t('가이드 종료', 'Exit guide')}</button></div>
<progress max="5" value="1"></progress>
<div aria-live="polite"><h2 id="resTitle"></h2><p id="resCopy"></p></div>
<div class="resRow"><select id="resWho" aria-label="${t('시민', 'Resident')}">${options(profiles.map((p) => p[0]))}</select><select id="resTrip" aria-label="${t('이동 목적', 'Trip')}">${options(trips)}</select></div>
<div id="resStats"></div><div id="resBar"><i></i><i></i></div>
<div class="resRow" id="resSwitch"><button id="resBefore">${t('설치 전', 'Before')}</button><button id="resAfter">${t('그늘막 설치 후', 'With canopy')}</button></div>
<small id="resNote"></small>
<div class="resRow"><button id="resBack"></button><button id="resNext"></button></div><nav id="resMore"><a>${t('버스 노선 가이드', 'Bus guide')}</a><a>${t('침수 가이드', 'Flood guide')}</a></nav>`
  const $ = (s) => root.querySelector('#res' + s)
  let district,
    routes,
    r,
    step = 0,
    auto = false,
    after = false,
    scene,
    raf,
    last,
    elapsed = 0,
    walk = 0
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const street = () => !root.hidden && (step === 2 || step === 3)
  const profile = () => profiles[+$('Who').value]
  const durations = [8, 7, 9, 10, 1]
  function update() {
    const [, speed, eye] = profile()
    const a = Math.round(r.sun / speed),
      b = Math.round((r.sun - r.saved) / speed),
      unit = t('초', 's')
    const n = Math.round(r.saved) + 'm'
    $('Step').textContent = 'CITY WALK   ' + (step + 1) + ' / 5'
    $('Auto').hidden = step === 4
    $('Auto').textContent = auto
      ? t('Ⅱ 멈춤', 'Ⅱ Pause')
      : t('▶ 자동', '▶ Play')
    $('Title').textContent = [
      t('이 길에 그늘을 만든다면?', 'What if we added shade?'),
      t('햇볕이 이어지는 곳 찾기', 'Find a sunny stretch'),
      t('시민의 눈높이로 걷기', 'See the street at eye level'),
      t('같은 길, 달라진 그늘', 'Same walk, more shade'),
      t('직사광 ' + (a - b) + '초 감소', a - b + 's less in direct sun'),
    ][step]
    $('Copy').textContent = [
      t(
        '주황색 길은 햇볕에 노출돼요. 시민과 목적을 고르거나 그대로 따라가세요.',
        'Orange means direct sun. Pick a resident and trip or follow along.',
      ),
      t(
        '주황은 직사광, 파랑은 건물 그늘입니다. 표시한 ' +
          n +
          ' 구간에 그늘막을 놓아 볼까요?',
        'Orange shows sun, blue shows shade. Try a canopy along the marked ' +
          n +
          ' stretch.',
      ),
      t(
        '보도에 드리운 그림자를 보세요. 아래 버튼으로 같은 자리에서 비교할 수 있어요.',
        'Watch the pavement. Switch views below to compare from the same spot.',
      ),
      t(
        '민트색 지붕 아래를 지나갑니다. 이동 거리는 그대로, 햇볕을 받는 시간만 줄어요.',
        'The mint roof shades the walk. The distance stays the same.',
      ),
      t(
        '민트색이 새 그늘입니다. 다음은 예산을 정하고 도시 전체의 세 가지 추천안을 비교해 보세요.',
        'Mint marks new shade. Next, set a budget and compare three district plans.',
      ),
    ][step]
    $('Stats').textContent =
      Math.round(r.m) +
      'm · ' +
      speed +
      'm/s · ' +
      t('직사광 ', 'Sun ') +
      a +
      unit +
      (step >= 3 || after ? ' → ' + b + unit : '')
    $('More').hidden = step !== 4
    $('Bar').children[0].style.width =
      (100 * (r.sun - (after ? r.saved : 0))) / r.m + '%'
    $('Bar').children[1].style.width = (after ? (100 * r.saved) / r.m : 0) + '%'
    $('Switch').hidden = !street()
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    $('Note').textContent = street()
      ? t('눈높이 ', 'Eye level ') +
        eye +
        'm · ' +
        t(
          '경로를 직선으로 펼친 예시 거리 · 건물과 사람은 연출',
          'Illustrative straightened street with fictional buildings and people',
        )
      : t(
          '14시 모형 · 시설 인근 보행망 예시 · 그늘막 아래 전부 차광 가정 · 접근성 미검증',
          '14:00 model · sample path near facilities · full shade assumed · access unverified',
        )
    $('Back').textContent =
      step === 4 ? t('다시 보기', 'Replay') : t('이전', 'Back')
    $('Back').disabled = step === 0
    $('Next').textContent = [
      t('경로 살펴보기 →', 'Explore path →'),
      t('거리로 내려가기 →', 'Enter street →'),
      t('그늘막 설치하기 →', 'Add shade →'),
      t('결과 보기 →', 'See results →'),
      t('추천안 비교하기 →', 'Compare plans →'),
    ][step]
    root.querySelector('progress').value = step + 1
  }
  function go(i, playing = false) {
    step = i
    ui.classList.toggle('streetMode', street())
    auto = playing && step < 4
    elapsed = 0
    walk = 0
    after = i >= 3
    last = performance.now()
    if (street() && !scene)
      scene = residentStreet(renderer, 'heat', district, r.site)
    update()
    paint()
  }
  function tick(now) {
    raf = requestAnimationFrame(tick)
    if (!auto || document.hidden) {
      last = now
      return
    }
    if (now - last < 40) return
    const d = Math.min(0.25, (now - last) / 1000)
    last = now
    elapsed += d
    if (elapsed >= durations[step]) return go(step + 1, true)
    root.querySelector('progress').value = step + elapsed / durations[step]
    if (street()) {
      if (elapsed > 1.4 && !reduced()) walk += d
      paint()
    } else if (step === 1 && !reduced() && elapsed > 5) paint()
  }
  function close(redraw = true) {
    if (root.hidden) return
    cancelAnimationFrame(raf)
    root.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    scene?.dispose()
    scene = null
    if (redraw) paint()
  }
  $('Exit').onclick = () => close()
  $('Auto').onclick = () => {
    auto = !auto
    last = performance.now()
    update()
  }
  $('Next').onclick = () => {
    if (step === 4) {
      close()
      compare()
    } else go(step + 1, auto)
  }
  $('Back').onclick = () => go(step === 4 ? 0 : step - 1)
  $('Who').onchange = () => {
    auto = false
    update()
    paint()
  }
  $('Trip').onchange = () => {
    scene?.dispose()
    scene = null
    r = routes[+$('Trip').value]
    go(0)
  }
  for (const s of ['Before', 'After'])
    $(s).onclick = () => {
      after = s === 'After'
      auto = false
      step = after ? 3 : 2
      elapsed = Math.max(1.4, elapsed)
      update()
      paint()
    }
  return {
    open(input) {
      district = input
      Array.from($('More').children).forEach(
        (link, i) =>
          (link.href =
            '#lab/7/12/' +
            input.id +
            '/cinema/studio/' +
            (i ? 'guide/flood' : 'guide/bus')),
      )
      routes = residentRoutes(input, homes[input.id] || [])
      const first = routes.findIndex(Boolean)
      if (first < 0) {
        alert(t('연결된 예시 경로가 없습니다.', 'No connected sample walk.'))
        return
      }
      routes.forEach((p, i) => ($('Trip').options[i].disabled = !p))
      $('Who').value = first === 0 ? 0 : 1
      $('Trip').value = first
      r = routes[first]
      root.hidden = false
      ui.classList.add('tourMode')
      go(0, !reduced())
      raf = requestAnimationFrame(tick)
    },
    close,
    get active() {
      return !root.hidden
    },
    get street() {
      return street()
    },
    get focus() {
      if (root.hidden) return null
      const k =
        step === 1 && !reduced()
          ? Math.max(0, Math.min(1, (elapsed - 5) / 1.8))
          : 0
      return {
        ...r.site,
        progress: 0.85 + 0.15 * k * k * (3 - 2 * k),
        zoom: 1 - 0.76 * k * k * (3 - 2 * k),
      }
    },
    render() {
      const [, speed, eye] = profile()
      scene.draw(
        eye,
        walk * speed,
        walk,
        after,
        r.saved,
        step === 2 && !reduced() && elapsed > 0
          ? Math.min(1, elapsed / 1.4)
          : 1,
      )
    },
    draw(layer) {
      for (const p of r.samples)
        layer.line(
          p.x - p.dx / 2,
          p.z - p.dz / 2,
          p.x + p.dx / 2,
          p.z + p.dz / 2,
          after && r.covered.has(p) ? 13 : 7,
          after && r.covered.has(p)
            ? [0.1, 1, 0.68]
            : r.sunny.has(p)
              ? [1, 0.32, 0.04]
              : [0.1, 0.43, 1],
          8,
        )
    },
    overlay(ctx, w, h) {
      const xy = (p) => {
        const v = new Vector3(p.x, 8, p.z).project(cam)
        return [((1 + v.x) * w) / 2, ((1 - v.y) * h) / 2]
      }
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      for (const border of [true, false])
        for (const p of r.samples) {
          ctx.beginPath()
          ctx.moveTo(...xy({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 }))
          ctx.lineTo(...xy({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }))
          const marked = step > 0 && r.covered.has(p)
          if (border) {
            ctx.strokeStyle = '#133043'
            ctx.lineWidth = marked ? 14 : 9
            ctx.stroke()
            continue
          }
          ctx.strokeStyle =
            marked && after ? '#56ffd4' : r.sunny.has(p) ? '#ff8a27' : '#58afff'
          ctx.lineWidth = marked ? 9 : 4
          ctx.stroke()
        }
      ctx.font = 'bold 13px system-ui'
      ctx.textAlign = 'center'
      for (const [p, label] of [
        [r.start, t('출발', 'Start')],
        [r.node, trips[+$('Trip').value]],
        ...(step
          ? [
              [
                r.site,
                (after ? t('새 그늘 ', 'Shade ') : t('설치 후보 ', 'Site ')) +
                  Math.round(r.saved) +
                  'm',
              ],
            ]
          : []),
      ]) {
        const [x, y] = xy(p),
          b = ctx.measureText(label).width + 18
        ctx.fillStyle = '#102c3e'
        ctx.beginPath()
        ctx.roundRect(x - b / 2, y - 29, b, 25, 8)
        ctx.fill()
        ctx.fillStyle = 'white'
        ctx.fillText(label, x, y - 12)
      }
    },
  }
}
