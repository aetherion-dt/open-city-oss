import homes from '../data/residences.json'
import { guideFrame } from './guideFrame.js'
import { residentRoutes } from './residentRoutes.js'
import { residentStreet } from './residentStreet.js'
import { treeNote } from './fieldStory.js'
import { Vector3 } from 'three'

export function residentGuide(ui, renderer, cam, t, paint, compare, place) {
  const profiles = [
    [t('어린이', 'Child', '子ども'), 0.9, 1.15],
    [t('성인', 'Adult', '大人'), 1.3, 1.62],
    [t('고령자', 'Older adult', '高齢者'), 0.75, 1.5],
    [t('휠체어 이용자', 'Wheelchair user', '車いす利用者'), 0.6, 1.12],
  ]
  const trips = [
    t('통학', 'School', '通学'),
    t('출근 · 역/정류장', 'Transit', '通勤・駅/バス停'),
    t('장보기', 'Shopping', '買い物'),
    t('진료', 'Healthcare', '診療'),
  ]
  const options = (list) =>
    list.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('')
  const root = guideFrame(
    ui,
    'walk',
    ['resTitle', 'resCopy', 'resStep'],
    `<b>${t('그늘길 걷기', 'Shade walk', '日陰の道を歩く')}</b> ${place}`,
    `<div class="gdBox"><div><span>${t('햇볕을 받는 시간', 'Time in direct sun', '日なたにいる時間')}</span><b id="resStats"></b></div><div id="resBar"><i></i><i></i></div></div>
<div class="gdRow" id="resSwitch"><button id="resBefore">${t('설치 전', 'Before', '設置前')}</button><button id="resAfter">${t('설치 후', 'After', '設置後')}</button></div>
<div class="gdRow"><select id="resWho" aria-label="${t('시민', 'Resident', '歩く人')}">${options(profiles.map((p) => p[0]))}</select><select id="resTrip" aria-label="${t('이동 목적', 'Trip', '行き先')}">${options(trips)}</select></div>
<small id="resNote"></small>
<div id="resMore"><a>${t('버스 노선 가이드', 'Bus guide', 'バス路線ガイド')}</a><a>${t('침수 가이드', 'Flood guide', '浸水ガイド')}</a></div>`,
    `<button id="resBack" class="gdBack">${t('← 이전', '← Back', '← 戻る')}</button><button id="resAuto" class="gdPlay"></button><button id="resNext" class="fgMain"></button>`,
  )
  const $ = (s) => root.querySelector('#res' + s)
  const bar = root.querySelector('progress')
  bar.max = 5
  let district,
    routes,
    r,
    step = 0,
    auto = false,
    held = false,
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
  // A step plays its own motion once. Only automatic playback goes on from it.
  const moving = () =>
    auto ||
    (!held &&
      !reduced() &&
      step > 0 &&
      step < 4 &&
      elapsed < durations[step])
  function update() {
    const [, speed, eye] = profile()
    const a = Math.round(r.sun / speed),
      b = Math.round((r.sun - r.saved) / speed),
      unit = t('초', ' s', '秒'),
      n = Math.round(r.saved)
    $('Step').textContent = step + 1 + ' / 5'
    $('Auto').textContent = moving()
      ? t('Ⅱ 멈춤', 'Ⅱ Pause', 'Ⅱ 停止')
      : step === 4
        ? t('↺ 처음부터', '↺ Replay', '↺ 最初から')
        : t('▶ 자동 재생', '▶ Play', '▶ 自動再生')
    $('Title').textContent = [
      t(
        '누가 어디로 걸을지 고르세요',
        'Choose who walks and where',
        '歩く人と行き先を選んでください',
      ),
      t(
        '햇볕이 이어지는 구간을 확인하세요',
        'Find the marked sunny stretch',
        '日なたが続く区間を確かめてください',
      ),
      t(
        '이 보도에 그늘막을 설치해 보세요',
        'Add a canopy to this pavement',
        'この歩道に日よけを設置してください',
      ),
      t(
        '설치 전과 후를 눌러 비교하세요',
        'Press Before and After to compare',
        '設置前と設置後を比べてください',
      ),
      t(
        a - b + '초 줄었습니다. 다른 안도 비교하세요',
        a - b + ' s less sun. Now compare plans',
        a - b + '秒短縮。次は案を比べてください',
      ),
    ][step]
    $('Copy').textContent = [
      t(
        '주황색은 햇볕이 드는 길, 파란색은 건물 그늘입니다.',
        'Orange paths are in the sun, blue ones in building shade.',
        'オレンジは日なた、青は建物の日陰です。',
      ),
      t(
        '굵게 표시한 ' + n + ' m가 그늘막을 놓을 후보입니다.',
        'A canopy could stand along the thick line, ' + n + ' m long.',
        '太い線の ' + n + ' m が日よけの候補です。',
      ),
      t(
        '지금은 햇볕이 보도에 그대로 닿습니다.',
        'For now the sun reaches the whole pavement.',
        '今は日ざしが歩道にそのまま当たります。',
      ),
      t(
        '걷는 거리는 같고, 햇볕을 받는 시간만 줄어듭니다.',
        'The walk is as long as before, with less time in the sun.',
        '歩く距離は同じで、日なたの時間だけが減ります。',
      ),
      t(
        '민트색이 새 그늘입니다. 다음은 정류장과 조명 등도 넣은 세 가지 안입니다.',
        'Mint marks the new shade. Next: three plans that add stops, lamps and more.',
        'ミント色が新しい日陰です。次はバス停や照明なども含む3つの案です。',
      ),
    ][step]
    $('Stats').textContent =
      a + unit + (step >= 3 || after ? ' → ' + b + unit : '')
    $('More').hidden = step !== 4
    $('Bar').children[0].style.width =
      (100 * (r.sun - (after ? r.saved : 0))) / r.m + '%'
    $('Bar').children[1].style.width = (after ? (100 * r.saved) / r.m : 0) + '%'
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    const walkInfo = Math.round(r.m) + ' m · ' + speed + ' m/s · '
    $('Note').textContent =
      walkInfo +
      (street()
        ? t(
            '눈높이 ' +
              eye +
              ' m. 경로를 곧게 편 예시 거리이며 건물과 사람은 연출입니다.',
            'eye level ' +
              eye +
              ' m. The path is straightened; buildings and people are made up.',
            '目の高さ ' +
              eye +
              ' m。経路をまっすぐに伸ばした例で、建物と人は演出です。',
          )
        : t(
            '14시 모형의 예시 경로입니다. 그늘막 아래는 모두 그늘로 계산했고, 실제로 지나갈 수 있는지는 확인하지 않았습니다.',
            'a sample path in the 14:00 model. Full shade is assumed under the canopy, and access was not checked.',
            '14時のモデルによる例の経路です。日よけの下はすべて日陰として計算し、実際に通れるかは確認していません。',
          ) +
          ' ' +
          treeNote(t))
    $('Back').disabled = step === 0
    $('Next').textContent = [
      t('햇볕 구간 찾기 →', 'Find the sun →', '日なたを探す →'),
      t('거리로 내려가기 →', 'Go to the street →', '通りに下りる →'),
      t('그늘막 설치하기 →', 'Add the canopy →', '日よけを設置 →'),
      t('결과 보기 →', 'See the result →', '結果を見る →'),
      t('추천안 비교 →', 'Compare plans →', 'おすすめ案へ →'),
    ][step]
    bar.value = step + 1
  }
  function go(i, playing = false) {
    step = i
    ui.classList.toggle('streetMode', street())
    auto = playing && step < 4
    held = false
    // The marked stretch is read before the map comes closer to it.
    elapsed = i === 1 && !auto ? 3.5 : 0
    walk = 0
    after = i >= 3
    last = performance.now()
    root.firstChild.scrollTop = 0
    if (street() && !scene)
      scene = residentStreet(renderer, 'heat', district, r.site)
    update()
    paint()
  }
  function tick(now) {
    raf = requestAnimationFrame(tick)
    if (!moving() || document.hidden) {
      last = now
      return
    }
    if (now - last < 40) return
    const d = Math.min(0.25, (now - last) / 1000)
    last = now
    elapsed += d
    if (elapsed >= durations[step]) return auto ? go(step + 1, true) : update()
    if (auto) bar.value = step + elapsed / durations[step]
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
  $('Auto').onclick = () => {
    if (step === 4) return go(0, true)
    held = moving()
    auto = !held
    if (step === 0) elapsed = durations[0] - 2
    last = performance.now()
    update()
  }
  $('Next').onclick = () => {
    if (step === 4) {
      close()
      compare()
    } else go(step + 1, auto)
  }
  $('Back').onclick = () => go(step - 1)
  $('Who').onchange = () => {
    auto = false
    held = true
    update()
    paint()
  }
  $('Trip').onchange = () => {
    scene?.dispose()
    scene = null
    r = routes[+$('Trip').value]
    go(step)
  }
  for (const s of ['Before', 'After'])
    $(s).onclick = () => {
      after = s === 'After'
      auto = false
      held = true
      // On the street the two states are the third and fourth step.
      if (street()) {
        step = after ? 3 : 2
        elapsed = Math.max(1.4, elapsed)
      }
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
        alert(
          t(
            '연결된 예시 경로가 없습니다.',
            'No connected sample walk.',
            'つながった例の経路がありません。',
          ),
        )
        return
      }
      routes.forEach((p, i) => ($('Trip').options[i].disabled = !p))
      $('Who').value = first === 0 ? 0 : 1
      $('Trip').value = first
      r = routes[first]
      root.hidden = false
      ui.classList.add('tourMode')
      go(0)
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
      const u = Math.max(0, Math.min(1, (elapsed - 5) / 1.8)),
        k = step === 1 && !reduced() ? u * u * (3 - 2 * u) : 0
      return {
        ...r.site,
        progress: 0.85 + 0.15 * k,
        zoom: 1 - 0.76 * k,
        lift: Math.max(0, root.offsetHeight - 90) / ui.clientHeight,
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
          const marked = (step > 0 || after) && r.covered.has(p)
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
      const used = []
      for (const [p, label] of [
        [r.start, t('출발', 'Start', '出発')],
        [r.node, trips[+$('Trip').value]],
        ...(step || after
          ? [
              [
                r.site,
                (after
                  ? t('새 그늘 ', 'New shade ', '新しい日陰 ')
                  : t('설치 후보 ', 'Site ', '設置候補 ')) +
                  Math.round(r.saved) +
                  ' m',
              ],
            ]
          : []),
      ]) {
        const [x, y] = xy(p),
          b = ctx.measureText(label).width + 18
        if (x < 0 || x > w || y < 0 || y > h) continue
        // Above the point, or the next free place below or above it.
        const top =
          [y - 34, y + 10, y - 62, y + 38].find((top) =>
            used.every(
              (q) =>
                Math.abs(q.x - x) > (q.b + b) / 2 + 3 ||
                Math.abs(q.top - top) > 27,
            ),
          ) ?? y - 34
        used.push({ x, b, top })
        ctx.fillStyle = '#102c3e'
        ctx.beginPath()
        ctx.roundRect(x - b / 2, top, b, 25, 8)
        ctx.fill()
        ctx.fillStyle = 'white'
        ctx.fillText(label, x, top + 17)
      }
    },
  }
}
