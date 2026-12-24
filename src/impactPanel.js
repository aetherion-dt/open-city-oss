import { Vector3 } from 'three'
import { impactModel, whole } from './impact.js'
import { treeNote } from './fieldStory.js'
import { snap } from './mobility.js'
import { waterHeight } from './policyMetrics.js'

export function impactPanel(ui, cam, paint, t, capture, name) {
  const panel = document.createElement('div')
  panel.className = 'wbPanel impactPanel'
  panel.hidden = true
  ui.append(panel)
  const titles = t(
    [
      '정류장 신설',
      '정류장 이전',
      '보행자 거리',
      '폭염 · 그늘막',
      '폭우 · 저류조',
      '야간 조명',
    ],
    ['New stop', 'Move stop', 'Car-free', 'Canopy', 'Storage tank', 'Lighting'],
    ['バス停を新設', 'バス停を移す', '歩行者天国', '日よけ', '貯留槽', '夜の照明'],
  )
  const prompts = t(
    [
      '정류장을 놓을 곳을 누르세요',
      '정류장을 옮길 곳을 누르세요',
      '차 없는 거리로 바꿀 곳을 누르세요',
      '그늘막을 놓을 곳을 누르세요',
      '저류조를 놓을 곳을 누르세요',
      '조명을 놓을 곳을 누르세요',
    ],
    [
      'Tap where the stop should go',
      'Tap where the stop should move',
      'Tap the street to close to cars',
      'Tap where the canopy should go',
      'Tap where the tank should go',
      'Tap where the lamp should go',
    ],
    [
      'バス停を置く場所を押してください',
      'バス停を移す場所を押してください',
      '歩行者天国にする場所を押してください',
      '日よけを置く場所を押してください',
      '貯留槽を置く場所を押してください',
      '照明を置く場所を押してください',
    ],
  )
  const details = t(
    [
      '지도에 표시된 버스 노선 위에 가상 정류장을 놓습니다. 정류장에서 직선으로 150 m 안에 있는 길의 길이를 비교합니다.',
      '옮길 정류장을 고르고 새 위치를 누르세요. 모든 정류장을 기준으로 직선 150 m 안의 길을 비교합니다.',
      '누른 곳에서 길을 따라 100 m까지를 장터 거리로 바꿉니다. 30 m 안의 상점을 표시합니다. 차량 우회와 매출은 계산하지 않습니다.',
      '오후 2시 건물 그림자에 반경 12 m의 가상 그늘을 더합니다. 기온 변화는 계산하지 않습니다.',
      '한 시간에 90 mm씩 두 시간 내리는 비에 500 m³ 저류조를 더합니다. 가장 깊을 때 물이 10 cm 미만인 길을 비교합니다.',
      '반경 35 m 조명 한 개가 닿는 길입니다. 이미 있는 조명과 벽에 가리는 빛은 계산하지 않습니다.',
    ],
    [
      'Snaps a proposed stop to a mapped bus route. Compares paths within 150 m straight-line of any stop.',
      'Choose a stop, then tap its new location. Compares paths within 150 m straight-line of any stop.',
      'Turns the streets within 100 m on foot into a market walk. Shops within 30 m are highlighted. No traffic or sales forecast.',
      'Adds a 12 m shade radius to building shadows at 2 pm. No temperature estimate.',
      'Adds a 500 m³ tank to a two-hour storm of 90 mm an hour. Compares paths that stay below 10 cm at the peak.',
      'Paths within 35 m of one lamp. Existing lighting and light blocked by walls are left out.',
    ],
    [
      '地図のバス路線上に仮のバス停を置きます。バス停から直線150 m以内の道の長さを比べます。',
      '移すバス停を選び、新しい場所を押してください。すべてのバス停から直線150 m以内の道を比べます。',
      '押した場所から道沿いに100 mまでを市場の通りにします。30 m以内の店を示します。車の迂回や売上は計算しません。',
      '午後2時の建物の影に半径12 mの仮の日陰を加えます。気温の変化は計算しません。',
      '1時間90 mmの雨が2時間続く場合に500 m³の貯留槽を加えます。最大の水深が10 cm未満の道を比べます。',
      '半径35 mの照明1つが届く道です。今ある照明や壁でさえぎられる光は計算しません。',
    ],
  )
  const near = t('정류장 150 m 안의 길', 'Path near a stop', 'バス停150 m以内の道')
  const labels = [
    near,
    near,
    t('장터 거리', 'Market walk', '市場の通り'),
    t('그늘진 길', 'Shaded path', '日陰の道'),
    t('물 10 cm 미만인 길', 'Path below 10 cm', '10 cm未満の道'),
    t('조명이 닿는 길', 'Lit path', '照明が届く道'),
  ]
  // What else is drawn on the map, in the colours of paths() and water().
  const rest = {
    3: ['sun', t('햇볕이 드는 길', 'Path in the sun', '日なたの道')],
    4: ['deep', t('물 10 cm 이상인 곳', '10 cm or more', '水が10 cm以上の場所')],
  }
  const $ = (id) => panel.querySelector('#im' + id)
  const btn = (id, title) => '<button id="im' + id + '">' + title + '</button>'
  panel.innerHTML = `<h2 id="imTitle"></h2>
 <p id="imHelp" role="status"></p>
 <select id="imOld" aria-label="${t('옮길 정류장', 'Stop to move', '移すバス停')}"></select>
 <section id="imResult" aria-live="polite"></section>
 <div class="wbRow">${btn('Before', t('변경 전', 'Before', '変更前'))}${btn('After', t('변경 후', 'After', '変更後'))}</div>
 <div class="wbRow">${btn('Auto', t('추천 위치', 'Suggested', 'おすすめ'))}${btn('Undo', t('되돌리기', 'Undo', '元に戻す'))}${btn('Focus', '')}</div>
 <h3>${t('다른 시설로 바꾸기', 'Try something else', 'ほかの施設に変える')}</h3>
 <div id="imModes">${titles.map((s, i) => btn(i, s)).join('')}</div>
 ${btn('Card', t('전후 비교 이미지 저장', 'Save a comparison image', '前後の比較画像を保存'))}
 <p id="imDetails"></p>`
  const mint = [0.02, 1, 0.68],
    red = [1, 0.13, 0.18]
  let model,
    input,
    mode,
    result,
    before,
    down,
    progress = 0,
    raf,
    zoom = false,
    auto,
    previous
  const count = (v) => Math.round(v).toLocaleString('en-US')
  const m = (v) => count(v) + ' m'
  const signed = (sign, v) => (Math.round(v) ? sign : '') + m(v)
  function closer(on) {
    zoom = on
    $('Focus').textContent = on
      ? t('전체 보기', 'Overview', '全体を見る')
      : t('가까이 보기', 'Close-up', '近くで見る')
    $('Focus').setAttribute('aria-pressed', on)
  }
  function focus(on) {
    closer(on)
    cancelAnimationFrame(raf)
    const start = performance.now(),
      from = progress
    const tick = (now) => {
      const f = matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 1
        : Math.min(1, (now - start) / 850)
      progress = from + (Number(on) - from) * f * f * (3 - 2 * f)
      paint()
      if (f < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }
  function display() {
    $('Before').setAttribute('aria-pressed', before)
    $('After').setAttribute('aria-pressed', !before)
    // The button keeps its place, so nothing below it moves after a tap.
    $('Undo').disabled = !previous
    const r = result
    const row = (label, value, tone = '') =>
      `<div${tone && ` class="${tone}"`}><span>${label}</span><b>${value}</b></div>`
    // Nothing is served before a new facility of these two kinds.
    const fresh = mode === 2 || mode === 5
    const sum = whole(r)
    $('Result').innerHTML = [
      r.local &&
        row(
          t('이곳의 가장 깊은 물', 'Deepest water here', 'この場所の最大の水深'),
          r.local.map((v) => v.toFixed(1)).join(' → ') + ' cm',
        ),
      row(
        labels[mode],
        count(sum.start) + ' → ' + m(sum.end),
        fresh ? 'gain' : 'kept',
      ),
      !fresh && row(t('늘어난 길', 'Gained', '増えた道'), m(sum.plus), 'gain'),
      mode === 1 &&
        row(t('줄어든 길', 'Lost', '減った道'), m(sum.minus), 'loss'),
      r.shops &&
        row(t('주변 상점', 'Nearby shops', '近くの店'), r.shops.length),
      rest[mode] && row(rest[mode][1], '', rest[mode][0]),
    ]
      .filter(Boolean)
      .join('')
    $('Help').textContent = auto
      ? t(
          '지금은 모형이 추천한 자리입니다. 지도의 다른 곳을 누르면 옮겨집니다.',
          'This is the spot the model suggests. Tap elsewhere on the map to move it.',
          '今はモデルがすすめる場所です。地図の別の場所を押すと移ります。',
        )
      : t(
          '누른 자리로 옮겼습니다. 다시 눌러 다른 자리와 비교해 보세요.',
          'Moved to where you tapped. Tap again to compare another spot.',
          '押した場所に移しました。もう一度押して別の場所と比べてください。',
        )
    paint()
  }
  function choose(i) {
    cancelAnimationFrame(raf)
    progress = 0
    closer(false)
    mode = i
    $('Title').textContent = prompts[i]
    $('Details').textContent = details[i] + (i === 3 ? ' ' + treeNote(t) : '')
    before = false
    previous = null
    auto = true
    titles.forEach((_, j) => $(j).setAttribute('aria-pressed', j === i))
    $('Old').hidden = i !== 1
    result = model.suggest(i, model.stops[$('Old').selectedIndex])
    display()
  }
  function close() {
    cancelAnimationFrame(raf)
    progress = 0
    down = null
    model = null
    result = null
    input = null
    panel.hidden = true
    ui.classList.remove('impactMode')
  }
  titles.forEach((_, i) => ($(i).onclick = () => choose(i)))
  $('Card').onclick = () => {
    const prior = before
    const paper = document.createElement('canvas')
    paper.width = 1800
    paper.height = 1150
    const ctx = paper.getContext('2d')
    ctx.fillStyle = '#0b2130'
    ctx.fillRect(0, 0, 1800, 1150)
    const text = (s, x, y, size, color = '#e8f4f5') => {
      ctx.fillStyle = color
      ctx.font = '600 ' + size + 'px system-ui'
      ctx.fillText(s, x, y, 1710)
    }
    text(
      'AETHERION    /    OPEN CITY     ·     ' +
        name +
        '     /     ' +
        titles[mode],
      40,
      58,
      32,
      '#8cf4d6',
    )
    try {
      for (const i of [0, 1]) {
        before = !i
        paint()
        const x = 40 + 870 * i
        ctx.drawImage(capture(true), x, 126, 850, 850)
        text(
          (i
            ? t('변경 후', 'After', '変更後')
            : t('변경 전', 'Before', '変更前')) +
            '     ' +
            labels[mode] +
            '   ' +
            m(i ? result.end : result.start),
          x,
          107,
          27,
        )
      }
    } finally {
      before = prior
      paint()
    }
    text(
      Array.from($('Result').children)
        .filter((row) => row.lastChild.textContent)
        .map((row) => [...row.children].map((c) => c.textContent).join(' '))
        .join('     '),
      40,
      1030,
      31,
    )
    text(
      mode === 1
        ? t(
            '정류장 1곳 이전 · 모든 버스 정류장에서 직선 150 m 안의 길 · 민트는 늘어난 길, 빨강은 줄어든 길',
            'Move one stop · paths within 150 m of any bus stop · mint gained, red lost',
            'バス停1か所を移動 · すべてのバス停から直線150 m以内の道 · 緑は増えた道、赤は減った道',
          )
        : details[mode],
      40,
      1080,
      23,
    )
    text(
      'Illustrative scenario    ·    © OpenStreetMap contributors / ODbL    ·    Mapzen    ·    USGS    ·    OpenFreeMap    ·    © OpenMapTiles    ·    city.atrn.ai',
      40,
      1124,
      19,
      '#b9cfd8',
    )
    const a = document.createElement('a')
    a.download = 'Open-City-' + input.id + '-' + mode + '.jpg'
    a.href = paper.toDataURL('image/jpeg', 0.94)
    a.click()
  }

  $('Undo').onclick = () => {
    result = previous.result
    auto = previous.auto
    previous = null
    before = false
    display()
  }
  $('Focus').onclick = () => focus(!zoom)
  $('Auto').onclick = $('Old').onchange = () => choose(mode)
  $('Before').onclick = () => {
    before = true
    display()
  }
  $('After').onclick = () => {
    before = false
    display()
  }
  function pointer(e, target) {
    if (e.type === 'pointerdown')
      down = down ? null : [e.clientX, e.clientY, e.pointerId]
    if (e.type === 'pointercancel') down = null
    if (e.type !== 'pointerup' || !down || down[2] !== e.pointerId) return
    const [x, y] = down
    down = null
    if (Math.hypot(x - e.clientX, y - e.clientY) > 6) return
    const p = target(e)
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > input.width / 2) return
    const q = mode === 4 || mode < 2 ? p : snap(model.points, p).node
    const next = model.test(mode, q, model.stops[$('Old').selectedIndex])
    if (!next) {
      $('Help').textContent = t(
        '물 위에는 놓을 수 없습니다. 땅을 눌러 주세요.',
        'It cannot stand on water. Tap a spot on land.',
        '水の上には置けません。陸地を押してください。',
      )
      return
    }
    previous = { result, auto }
    result = next
    auto = false
    before = false
    display()
  }
  function draw(layer, pieces) {
    const r = result
    const paths = (list, w, color, h) => {
      for (const p of list)
        layer.line(
          p.x - p.dx / 2,
          p.z - p.dz / 2,
          p.x + p.dx / 2,
          p.z + p.dz / 2,
          w,
          color,
          h,
        )
    }
    if (mode < 2) {
      for (const s of model.segments) layer.line(...s, 2, [0.15, 0.45, 0.88], 4)
      for (const p of model.stops)
        if (before || p !== r.old) layer.dot(p.x, p.z, 10, [0.45, 0.84, 1], 10)
    }
    if (mode === 4) {
      for (const c of input.b.cells) {
        const d = r.depth[+!before][c.k]
        if (d > 0.006)
          pieces.water(c, input.b.step * 0.98, waterHeight(d), d >= 0.1)
      }
    }
    paths(r.kept, 4, [0.28, 0.59, 0.82], 6)
    paths(r.miss, 3, mode === 3 ? [1, 0.51, 0.1] : [0.34, 0.39, 0.5], 5)
    paths(r.loss, 9, before ? [0.28, 0.59, 0.82] : red, 10)
    paths(
      r.gain,
      before ? 3 : 10,
      before ? (mode === 3 ? [1, 0.51, 0.1] : [0.34, 0.39, 0.5]) : mint,
      11,
    )
    if (r.old) layer.pin(r.old.x, r.old.z, before ? mint : red)
    if (before) return
    const { x, z } = r.site
    if (mode === 3 || mode === 4)
      pieces.mark(r.site, mode === 3 ? 'shade' : 'flood', true, false)
    else if (mode < 2) pieces.busStop(x, z)
    else layer.pin(x, z, mint)
    if (mode === 2) {
      for (const p of r.shops) pieces.stall(p)
      r.gain.forEach((p, i) => {
        if (i % 4 === 0) pieces.person(p.x, p.z, [1, 0.65, 0.17])
      })
    }
    if (mode === 5) pieces.lamp(x, z)
  }
  function overlay(ctx, w, h) {
    const project = (p, y = 6) => {
      const v = new Vector3(p.x, y, p.z).project(cam)
      return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]
    }
    ctx.save()
    const r = result
    const ribbon = (list, c) => {
      ctx.beginPath()
      for (const p of list) {
        const [x, y] = project({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 })
        ctx.moveTo(x, y)
        ctx.lineTo(...project({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }))
      }
      ctx.strokeStyle = c
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.globalAlpha = 0.72
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    function tag(p, text, c, offset) {
      const [x, y] = project(p)
      if (x < 0 || x > w || y < 0 || y > h) return
      ctx.font = 'bold 13px system-ui'
      const size = ctx.measureText(text).width + 22
      const a = Math.max(size / 2 + 4, Math.min(w - size / 2 - 4, x))
      const ceiling =
        w < 1050 && h > 520
          ? panel.getBoundingClientRect().top -
            ui.getBoundingClientRect().top -
            18
          : h - 22
      const b = Math.max(22, Math.min(ceiling, y + offset))
      ctx.strokeStyle = c
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(a, b)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, Math.PI * 2)
      ctx.fillStyle = c
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(a - size / 2, b - 14, size, 28, 12)
      ctx.fillStyle = '#082533'
      ctx.fill()
      ctx.stroke()
      ctx.textAlign = 'center'
      ctx.fillStyle = c
      ctx.fillText(text, a, b + 5)
    }
    if (!before) {
      ribbon(r.gain, '#36ffbc')
      ribbon(r.loss, '#ff5266')
      if (mode === 5) {
        const [x, y] = project(r.site)
        const radius = Math.abs(
          project({ x: r.site.x + 35, z: r.site.z })[0] - x,
        )
        const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, radius))
        g.addColorStop(0, '#ffe291ce')
        g.addColorStop(1, '#ffc05c00')
        ctx.fillStyle = g
        ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
      }
      if (r.old)
        tag(
          r.old,
          t('기존', 'Old', '前の場所') + ' ' + signed('−', r.minus),
          '#ff98a3',
          45,
        )
      tag(
        r.site,
        r.local
          ? r.local.map((v) => v.toFixed(1)).join(' → ') + ' cm'
          : titles[mode] + ' ' + signed('+', r.plus),
        '#74ffcf',
        -48,
      )
    } else
      tag(
        r.old || r.site,
        t('변경 전', 'Before', '変更前') + ' · ' + m(r.start),
        '#bbdeff',
        -46,
      )
    ctx.restore()
  }
  return {
    get active() {
      return !!model
    },
    get hour() {
      return mode === 5 ? 22 : 14
    },
    get focus() {
      if (!model) return null
      const lift = Math.max(0, panel.offsetHeight - 90) / ui.clientHeight
      return { ...result.site, progress, zoom: 0.8 - 0.3 * progress, lift }
    },
    pointer,
    overlay,
    draw,
    close,
    open(config, initial = 0) {
      input = config
      model = impactModel(input)
      $('Old').replaceChildren(
        ...model.stops.map(
          (s, i) => new Option(i + 1 + ' · ' + (s.name || s.ref), i),
        ),
      )
      panel.hidden = false
      ui.classList.add('impactMode')
      panel.scrollTop = 0
      choose(initial)
    },
  }
}
