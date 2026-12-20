import { Vector3 } from 'three'
import { impactModel } from './impact.js'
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
      '폭염 · 그늘',
      '폭우 · 저류',
      '야간 조명',
    ],
    ['New stop', 'Move stop', 'Car-free', 'Shade', 'Rain', 'Lighting'],
  )
  const details = t(
    [
      '지도에 표시된 버스 노선에 정류장을 가상 신설합니다. 정류장 직선 150m 이내 보행로 길이를 비교합니다.',
      '이전할 정류장을 선택하고 새 위치를 누르세요. 전체 정류장 기준 150m 접근성입니다.',
      '선택 지점 근처 보행망 노드에서 보행망을 따라 100m까지 장터 거리로 지정합니다. 30m 이내 상점을 표시합니다. 차량 우회·매출은 계산하지 않습니다.',
      '14시 건물 그림자에 반경 12m의 가상 그늘을 추가합니다. 기온 변화는 계산하지 않습니다.',
      '시간당 90mm 강우가 2시간 지속되는 모형에 500㎥ 저류조를 추가합니다. 최대 수심 10cm 미만 보행로를 비교합니다.',
      '반경 35m 조명 한 곳의 가상 도달 범위입니다. 기존 조명과 벽면 차폐는 제외합니다.',
    ],
    [
      'Snap a proposed stop to mapped bus geometry. Compare paths within 150 m straight-line of any stop.',
      'Select a stop and tap its new location. Coverage uses 150 m straight-line to any bus stop.',
      'Designate a market walk within 100 m along paths from the nearest path node. Shops within 30 m are highlighted. No traffic or sales forecast.',
      'Add a 12 m shade radius to building shadows at 14:00. No temperature estimate.',
      'Add a 500 m³ tank in a 90 mm/h two-hour storm. Compare paths below 10 cm peak depth.',
      'Illustrative 35 m lamp radius. Existing lighting and occlusion excluded.',
    ],
  )
  const labels = t(
    [
      '정류장 접근',
      '정류장 접근',
      '장터 거리',
      '그늘 구간',
      '10cm 미만',
      '조명 범위',
    ],
    [
      'Bus access',
      'Bus access',
      'Market walk',
      'Shaded',
      'Below 10 cm',
      'Lamp reach',
    ],
  )
  const $ = (id) => panel.querySelector('#im' + id)
  const btn = (id, title) => '<button id="im' + id + '">' + title + '</button>'
  panel.innerHTML = `<div class="wbRow">${btn('Back', t('← 정책', '← Plans'))}${btn('Focus', t('현장 확대', 'Close-up'))}</div>
 <div id="imModes">${titles.map((s, i) => btn(i, s)).join('')}</div>
 <select id="imOld" aria-label="${t('이전할 정류장', 'Stop to move')}"></select>
 <div class="wbRow">${btn('Before', t('현재', 'Before'))}${btn('After', t('변경 후', 'After'))}${btn('Auto', t('추천 위치', 'Suggest'))}</div>
 <section id="imResult" role="status"></section>
 <button id="imUndo">${t('이전 위치로', 'Undo placement')}</button>
 ${btn('Card', t('전후 비교 이미지 저장 ↓', 'Save comparison ↓'))}
 <p id="imHelp"></p><p id="imDetails"></p>
 <small>${t('독립 시안 · 대안 A/B에 저장되지 않습니다.', 'Separate preview · not saved in A/B.')}</small>`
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
  const m = (v) => Math.round(v).toLocaleString('en-US') + ' m'
  function focus(on) {
    zoom = on
    $('Focus').textContent = on
      ? t('전체 보기', 'Overview')
      : t('현장 확대', 'Close-up')
    $('Focus').setAttribute('aria-pressed', on)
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
    $('Undo').hidden = !previous
    const r = result
    $('Result').innerHTML =
      `<b>${labels[mode]} · ${m(r.start)} → ${m(r.end)}</b><div><strong>＋ ${m(r.plus)}</strong> <em>− ${m(r.minus)}</em></div>${r.shops ? t('주변 상점 ', 'Nearby shops ') + r.shops.length : ''}`
    if (r.local)
      $('Result').append(
        t('설치 지점 최대 수심 ', 'Local peak ') +
          r.local.map((v) => v.toFixed(1)).join(' → ') +
          ' cm',
      )
    $('Help').textContent =
      (auto ? t('추천 시안 · ', 'Suggested · ') : '') +
      t(
        '모형을 눌러 위치 변경 · 민트 추가 / 빨강 감소',
        'Tap model to relocate · mint gains / red losses',
      )
    $('Details').textContent = details[mode]
    paint()
  }
  function choose(i) {
    cancelAnimationFrame(raf)
    progress = 0
    zoom = false
    $('Focus').textContent = t('현장 확대', 'Close-up')
    $('Focus').setAttribute('aria-pressed', false)
    mode = i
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
  $('Back').onclick = () => {
    close()
    paint()
  }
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
          (i ? t('변경 후', 'After') : t('현재', 'Before')) +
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
    text($('Result').innerText.replaceAll('\n', '     '), 40, 1030, 31)
    text(
      mode === 1
        ? t(
            '정류장 1곳 이전 · 모든 버스 정류장 직선 150m 이내 보행로 길이 · 민트 추가 / 빨강 감소',
            'Move one stop · paths within 150 m of any bus stop · mint gains / red losses',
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
      $('Help').textContent = t('수면 밖의 지점을 선택하세요.', 'Choose land.')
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
      if (r.old) tag(r.old, t('기존', 'Old') + ' −' + m(r.minus), '#ff98a3', 45)
      tag(
        r.site,
        r.local
          ? r.local.map((v) => v.toFixed(1)).join(' → ') + ' cm'
          : titles[mode] + ' +' + m(r.plus),
        '#74ffcf',
        -48,
      )
    } else
      tag(
        r.old || r.site,
        t('현재', 'Before') + ' · ' + m(r.start),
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
      return model ? { ...result.site, progress } : null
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
