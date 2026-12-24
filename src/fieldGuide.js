import { Vector3 } from 'three'
import { fieldModel } from './fieldModel.js'
import { action, names, stages, story, tones, topics } from './fieldStory.js'
import { waterHeight } from './policyMetrics.js'
import { formatFor, encodeTake } from './record.js'
import { residentStreet } from './residentStreet.js'

// How long each step stays on screen in automatic playback.
export const seconds = [8, 7, 7]
// Map framing as [approach, zoom]: the question shows the district, the result
// comes as close as the changed paths allow.
const wide = {
  heat: [0.72, 0.95],
  flood: [0.72, 0.95],
  bus: [0.15, 0.66],
  crowd: [0.6, 0.9],
}
const result3 = { ...wide, heat: [1, 0.34], flood: [1, 0.5] }
const low = [1, 0.13]
const reach = 14
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (u) => u * u * (3 - 2 * u)

export function fieldGuide(
  ui,
  renderer,
  cam,
  t,
  paint,
  { place, edit, home, center },
) {
  const was = t('변경 전', 'Before', '変更前'),
    now = t('변경 후', 'After', '変更後')
  const root = document.createElement('section')
  root.hidden = true
  root.className = 'resident field'
  root.setAttribute('aria-labelledby', 'fgName')
  const bar = (key, label) =>
    `<button id="fg${key}"><span>${label}</span><i><u></u></i><b></b></button>`
  root.innerHTML = `<div class="fgHead"><p><small id="fgPlace"></small><b id="fgName"></b></p><button id="fgPlay"></button></div>
<div id="fgPath" role="group" aria-label="${t('단계', 'Steps', 'ステップ')}"></div>
<div class="fgBody"><div aria-live="polite"><h2 id="fgTitle"></h2><p id="fgCopy"></p><p id="fgFigure"><strong id="fgValue"></strong> <span id="fgUnit"></span></p></div>
<div id="fgPair" role="group" aria-label="${t('지도에 표시할 상태', 'State shown on the map', '地図に表示する状態')}">${bar('Before', was)}${bar('After', now)}</div>
<label id="fgCase"><span>${t('조건', 'Setting', '条件')}</span><select id="fgOption"></select></label>
<p id="fgDetail"></p>
<small id="fgNote"></small>
<div id="fgEnd"><button id="fgEdit"></button><button id="fgFilm"></button><button id="fgShare" hidden>${t('영상 공유', 'Share video', '動画を共有')}</button></div></div>
<div class="fgFoot"><button id="fgBack"></button><button id="fgNext"></button></div>`
  // Everything drawn over the open part of the scene, beside or above the panel.
  const over = document.createElement('div')
  over.hidden = true
  over.id = 'fgView'
  over.innerHTML = `<p id="fgKey"></p><div><b id="fgWas">${was}</b></div><div><b id="fgNow">${now}</b></div><p id="fgHint">${t('↔ 끌어서 둘러보기 · ↕ 끌어서 걷기', '↔ Drag to look · ↕ Drag to walk', '↔ ドラッグで見回す · ↕ ドラッグで歩く')}</p><i id="fgLine"></i><input id="fgSplit" type="range" min="0" max="100" aria-label="${t('변경 전과 후 비교', 'Compare before and after', '変更前と後を比べる')}">`
  ui.append(over, root)
  const parts = Object.fromEntries(
    [root, over].flatMap((box) =>
      Array.from(box.querySelectorAll('[id]'), (el) => [el.id.slice(2), el]),
    ),
  )
  const $ = (key) => parts[key]
  let input,
    topic,
    model,
    result,
    facts,
    step,
    after,
    playing,
    elapsed,
    motion,
    frame,
    last,
    scene,
    ready,
    from,
    fly = null,
    share = 1,
    turn = 0,
    walked = 0,
    drag = null,
    stale = false,
    moved = false,
    late = 0
  const seen = new Set()
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const below = (i) => i === 1 || i === 2
  const street = () => !root.hidden && below(step) && fly?.kind !== 'dive'
  const put = (el, value = '') => {
    el.hidden = !value
    if (el.textContent !== value) el.textContent = value
  }
  const stops = stages(t).map((label, i) => {
    const b = document.createElement('button')
    b.innerHTML = '<i></i><span></span>'
    b.lastChild.textContent = label
    b.onclick = () => go(i)
    $('Path').append(b)
    return b
  })
  const autoMode = () => {
    const mode = location.hash.split('/')[8]
    return mode === 'auto' || (mode !== 'guided' && !reduced())
  }
  const next = () => {
    const i = topics.indexOf(topic)
    return [1, 2, 3]
      .map((n) => topics[(i + n) % topics.length])
      .find((key) => !seen.has(key))
  }

  let recording, clip
  const filmLabel = () => t('전후 영상 저장', 'Save the film', '前後の動画を保存')
  function clearClip() {
    clip = null
    $('Share').hidden = true
    $('Film').textContent = filmLabel()
  }
  $('Share').onclick = async () => {
    try {
      await navigator.share({ files: [clip] })
    } catch (e) {
      if (e.name !== 'AbortError')
        $('Share').textContent = t(
          '공유할 수 없습니다',
          'Sharing is unavailable',
          '共有できません',
        )
    }
  }
  $('Film').onclick = async () => {
    if (recording) {
      recording.abort()
      return
    }
    const job = (recording = new AbortController())
    const controls = [...root.querySelectorAll('button,select')].filter(
      (b) => !b.disabled && b !== $('Film'),
    )
    controls.forEach((b) => (b.disabled = true))
    const title =
      names(t)[topic] + ' · ' + $('Option').selectedOptions[0].text
    const metric = $('Title').textContent
    const cancel = t('취소', 'Cancel', 'キャンセル')
    $('Film').textContent = cancel
    try {
      if (!clip) {
        const format = await formatFor(1280, 720, false)
        if (!format) throw Error()
        job.signal.throwIfAborted()
        build()
        const c = document.createElement('canvas')
        c.width = 1280
        c.height = 720
        const sheet = c.cloneNode(),
          ctx = sheet.getContext('2d'),
          el = renderer.domElement
        const blob = await encodeTake(
          c,
          format,
          (time) => {
            const u = time % 9
            shot(time >= 9, Math.min(3, u * 0.45), u)
            const w = el.width,
              h = el.height,
              sw = Math.min(w, (h * 16) / 9),
              sh = (sw * 9) / 16
            ctx.drawImage(
              el,
              (w - sw) / 2,
              (h - sh) / 2,
              sw,
              sh,
              0,
              0,
              1280,
              720,
            )
            ctx.fillStyle = '#061f32ed'
            ctx.fillRect(0, 0, 1280, 100)
            ctx.fillRect(0, 630, 1280, 90)
            ctx.fillStyle = '#a8ffe0'
            ctx.font = 'bold 30px system-ui'
            ctx.fillText(time >= 9 ? now : was, 1030, 63)
            ctx.font = 'bold 24px system-ui'
            ctx.fillText(metric, 490, 671, 740)
            ctx.fillStyle = 'white'
            ctx.font = '17px system-ui'
            ctx.fillText(
              t(
                '예시로 그린 거리 · 모형으로 계산한 값',
                'Illustrative street · simulated values',
                '例として描いた通り · モデルの計算値',
              ),
              490,
              700,
            )
            return sheet
          },
          (f) =>
            ($('Film').textContent = cancel + ' ' + Math.round(f * 100) + '%'),
          job.signal,
          { title },
        )
        job.signal.throwIfAborted()
        clip = new File(
          [blob],
          'Open-City-' + input.id + '-' + topic + '.' + format.extension,
          { type: 'video/' + format.extension },
        )
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(clip)
      a.download = clip.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      $('Share').hidden = !navigator.canShare?.({ files: [clip] })
      $('Film').textContent = t('다시 저장', 'Save again', 'もう一度保存')
    } catch {
      $('Film').textContent = job.signal.aborted
        ? filmLabel()
        : t(
            '영상을 만들 수 없습니다',
            'Video is unavailable',
            '動画を作成できません',
          )
    } finally {
      recording = null
      controls.forEach((b) => (b.disabled = false))
      if (!root.hidden) {
        update()
        paint()
      }
    }
  }

  function legend(list = [], state = '') {
    const items = list.map(([tone, label]) => {
      const item = document.createElement('span'),
        chip = document.createElement('i')
      chip.style.background = tones[tone]
      chip.className = tone
      item.append(chip, label)
      return item
    })
    if (state) {
      const head = document.createElement('b')
      head.textContent = state
      items.unshift(head)
    }
    $('Key').replaceChildren(...items)
    $('Key').hidden = !items.length
  }
  function update() {
    const s = story(t, topic, result, step, { ...facts, after })
    $('Place').textContent =
      place + ' · ' + t('시뮬레이션', 'Simulation', 'シミュレーション')
    $('Name').textContent = names(t)[topic]
    $('Play').hidden = step === 3
    $('Play').textContent = playing
      ? t('Ⅱ 멈춤', 'Ⅱ Pause', 'Ⅱ 一時停止')
      : t('▶ 자동 재생', '▶ Play', '▶ 自動再生')
    stops.forEach((b, i) => {
      b.toggleAttribute('data-done', i < step || (i === step && !playing))
      if (i === step) b.setAttribute('aria-current', 'step')
      else b.removeAttribute('aria-current')
      b.style.setProperty('--p', 0)
    })
    put($('Title'), s.title)
    put($('Copy'), s.bars ? '' : s.copy)
    put($('Detail'), s.bars ? s.copy : '')
    $('Figure').hidden = !s.figure
    put($('Value'), s.figure?.[0])
    put($('Unit'), s.figure?.[1])
    $('Pair').hidden = $('Case').hidden = $('End').hidden = !s.bars
    if (s.bars) {
      const top = Math.max(s.bars.before.value, s.bars.after.value) || 1
      for (const [key, bar] of [
        ['Before', s.bars.before],
        ['After', s.bars.after],
      ]) {
        const [, track, value] = $(key).children
        track.firstChild.style.width = (100 * bar.value) / top + '%'
        value.textContent = bar.label
        $(key).setAttribute('aria-pressed', after === (key === 'After'))
      }
    }
    put(
      $('Note'),
      s.note ||
        (below(step)
          ? t(
              '예시로 그린 거리입니다. 실제 건물과 사람이 아닙니다.',
              'An illustrated street, not the actual buildings or people.',
              '例として描いた通りです。実際の建物や人ではありません。',
            )
          : ''),
    )
    legend(s.legend, step === 3 ? (after ? now : was) : '')
    for (const [key, label, side] of [
      ['Was', was, s.sides?.[0]],
      ['Now', now, s.sides?.[1]],
    ])
      put($(key), label + (side ? ' · ' + side : ''))
    $('Was').hidden = !below(step)
    $('Hint').hidden = moved || step !== 1
    for (const key of ['Now', 'Line', 'Split']) $(key).hidden = step !== 2
    $('Back').textContent =
      step === 3
        ? t('다시 보기', 'Replay', 'もう一度見る')
        : t('이전', 'Back', '前へ')
    $('Back').disabled = !step
    const key = next()
    $('Next').textContent =
      step < 3
        ? s.next
        : key
          ? t('다음: ', 'Next: ', '次: ') + action(t, key) + '\u00a0→'
          : t('처음 화면으로', 'Back to the start', '最初の画面へ')
    $('Next').toggleAttribute('data-guide', !playing)
    $('Edit').textContent = ['heat', 'flood'].includes(topic)
      ? t('직접 배치하기', 'Place it yourself', '自分で置いてみる')
      : t('하루 이동 살펴보기', 'See a day of movement', '1日の動きを見る')
    mark()
    more()
  }
  const body = root.querySelector('.fgBody')
  // Show that the panel continues below its fold.
  const more = () =>
    body.toggleAttribute(
      'data-more',
      body.scrollHeight - body.scrollTop - body.clientHeight > 8,
    )
  body.addEventListener('scroll', more, { passive: true })
  new ResizeObserver(more).observe(body)
  // Keep the slider, its line and its spoken value on the same number.
  function mark() {
    const v = Math.round(share * 100)
    $('Split').value = v
    $('Split').setAttribute(
      'aria-valuetext',
      `${was} ${v}%, ${now} ${100 - v}%`,
    )
    over.style.setProperty('--at', share)
  }
  function build() {
    clearTimeout(ready)
    scene ??= residentStreet(renderer, topic, input, result.site)
  }
  function drop() {
    clearTimeout(ready)
    scene?.dispose()
    scene = null
  }
  // Prepare the street while the first map is being read.
  function prepare() {
    clearTimeout(ready)
    ready = setTimeout(() => !root.hidden && build(), 500)
  }
  function fresh() {
    ui.classList.toggle('streetMode', street())
    over.classList.toggle('fgStreet', street())
  }
  function start(kind, length) {
    fly = { kind, length, u: 0 }
    if (kind === 'wipe') share = 1
  }
  function advance(delta) {
    fly.u = Math.min(1, fly.u + delta / fly.length)
    if (fly.kind === 'wipe') {
      share = 1 - 0.5 * ease(fly.u)
      mark()
    }
    if (fly.u < 1) return
    const { kind } = fly
    fly = null
    if (kind === 'dive') start('land', 0.9)
    else if (kind === 'land' && step === 2) start('wipe', 1.1)
    fresh()
  }
  function go(i, auto = false) {
    from = step
    step = i
    after = i >= 2
    playing = auto && i < 3
    elapsed = 0
    last = performance.now()
    drag = fly = null
    if (!below(from)) motion = turn = walked = 0
    // The result opens on its own framing, whatever was turned before.
    if (from === undefined || below(from)) center()
    if (below(i)) build()
    share = i === 2 && reduced() ? 0.5 : 1
    if (!reduced() && from !== undefined && from !== i) {
      if (below(i) && !below(from)) start('dive', 0.75)
      else if (!below(i) && below(from)) start('lift', 0.9)
      else if (i === 2) start('wipe', 1.1)
    }
    body.scrollTop = 0
    fresh()
    update()
    paint()
  }
  function choose(key, auto) {
    drop()
    topic = key
    seen.add(key)
    late = 0
    step = undefined
    model = fieldModel(input, key, t)
    const path = location.hash.split('/')
    if (path[6] === 'guide' && path[7] !== key) {
      path[7] = key
      history.replaceState(null, '', path.join('/'))
    }
    $('Option').replaceChildren(
      ...model.options.map((v, i) => new Option(v, i)),
    )
    clearClip()
    test(0)
    go(0, auto)
    prepare()
  }
  function test(i) {
    const site = result?.site
    result = model.test(i)
    facts = {
      date: input.date,
      total: input.points.reduce((sum, p) => sum + p.m, 0),
    }
    if (site !== result.site) drop()
  }
  function tick(time) {
    frame = requestAnimationFrame(tick)
    const live = street() && !reduced() && late < 5
    if (
      document.hidden ||
      recording ||
      !(live || fly || playing || stale || drag)
    ) {
      last = time
      return
    }
    const gap = time - last
    if (gap < 30) return
    last = time
    const delta = Math.min(0.25, gap / 1000)
    // On a device that cannot keep up, hold the scene still and stay responsive.
    if (live) late = gap > 180 ? late + 1 : 0
    const redraw = live || fly || stale
    stale = false
    if (live) motion += delta
    if (fly) advance(delta)
    if (playing) {
      elapsed += delta
      if (elapsed >= seconds[step]) return go(step + 1, true)
      stops[step].style.setProperty('--p', elapsed / seconds[step])
    }
    if (redraw) paint()
  }
  function close(redraw = true) {
    if (root.hidden) return
    recording?.abort()
    clearClip()
    cancelAnimationFrame(frame)
    root.hidden = over.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    drop()
    if (redraw) paint()
  }
  $('Option').onchange = () => {
    clearClip()
    test(+$('Option').value)
    update()
    paint()
    prepare()
  }
  $('Play').onclick = () => {
    playing = !playing
    update()
  }
  for (const key of ['Before', 'After'])
    $(key).onclick = () => {
      after = key === 'After'
      update()
      paint()
    }
  $('Next').onclick = () => {
    if (step < 3) return go(step + 1, playing)
    const key = next()
    if (key) choose(key, autoMode())
    else home()
  }
  $('Edit').onclick = () => {
    const shown = result
    close()
    edit(topic, shown)
  }
  $('Back').onclick = () => go(step === 3 ? 0 : step - 1)
  $('Split').oninput = () => {
    if (fly?.kind === 'wipe') fly = null
    if (playing) {
      playing = false
      update()
    }
    share = $('Split').value / 100
    mark()
    stale = true
  }
  function move(side, forward) {
    $('Hint').hidden = moved = true
    turn = clamp(turn + side, -1, 1)
    walked = clamp(walked + forward, 0, reach)
    stale = true
  }
  window.addEventListener('keydown', (e) => {
    if (!street() || e.target.closest?.('input,select,dialog')) return
    const [side, forward] =
      {
        ArrowLeft: [0.1, 0],
        ArrowRight: [-0.1, 0],
        ArrowUp: [0, 0.5],
        ArrowDown: [0, -0.5],
      }[e.key] || []
    if (side === undefined) return
    e.preventDefault()
    move(side, forward)
  })
  // One street camera for the screen, the comparison and the saved film.
  const shot = (changed, distance, time, down = 1, side = 0) =>
    scene.draw(
      1.54,
      distance,
      time,
      changed,
      result.radius ? 2 * result.radius : 24,
      down,
      result,
      'day',
      side,
    )
  const mint = [0.08, 1, 0.68],
    gold = [1, 0.48, 0.08],
    blue = [0.12, 0.55, 1],
    red = [1, 0.12, 0.18]
  const ends = (p) => [
    p.x - p.dx / 2,
    p.z - p.dz / 2,
    p.x + p.dx / 2,
    p.z + p.dz / 2,
  ]
  return {
    topics,
    open(config, key) {
      input = config
      root.hidden = over.hidden = false
      ui.classList.add('tourMode')
      seen.clear()
      choose(key, autoMode())
      frame = requestAnimationFrame(tick)
    },
    close,
    get active() {
      return !root.hidden
    },
    get street() {
      return street()
    },
    // The map can be turned and zoomed while a step is being read.
    get free() {
      return !below(step) && !fly
    },
    get hour() {
      return topic === 'crowd' ? 18 : 14
    },
    get focus() {
      if (root.hidden) return null
      const frameOf = (i) => (i === 3 ? result3 : wide)[topic]
      let [progress, zoom] = below(step) ? low : frameOf(step)
      if (fly && fly.kind !== 'wipe') {
        const [a, b] =
          fly.kind === 'dive' ? [frameOf(from), low] : [low, frameOf(step)]
        const u = ease(fly.u)
        progress = a[0] + (b[0] - a[0]) * u
        zoom = a[1] * (b[1] / a[1]) ** u
      }
      // Centre the site between the legend and the panel.
      const lift = Math.max(0, root.offsetHeight - 90) / ui.clientHeight
      return { ...result.site, progress, zoom, lift }
    },
    pointer(e) {
      if (!street() || recording) return
      if (e.type === 'pointerdown') {
        if (drag) return
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
        renderer.domElement.setPointerCapture(e.pointerId)
      } else if (drag?.id === e.pointerId) {
        if (e.type !== 'pointermove') return (drag = null)
        move((e.clientX - drag.x) * 0.0032, (e.clientY - drag.y) * 0.025)
        drag.x = e.clientX
        drag.y = e.clientY
      }
    },
    wheel(e) {
      if (street()) move(0, clamp(-e.deltaY * 0.006, -1, 1))
    },
    render() {
      const down = fly?.kind === 'land' ? fly.u : 1
      const draw = (changed) =>
        shot(
          changed,
          Math.min(3, motion * 0.45) + walked,
          motion,
          down,
          turn,
        )
      if (step !== 2) return draw(false)
      const box = over.getBoundingClientRect(),
        el = renderer.domElement.getBoundingClientRect()
      const x =
        share > 0.995
          ? el.width
          : share < 0.005
            ? 0
            : Math.round(box.left - el.left + 26 + (box.width - 52) * share)
      renderer.setScissorTest(true)
      try {
        for (const [left, right, changed] of [
          [0, x, false],
          [x, el.width, true],
        ])
          if (right > left) {
            renderer.setScissor(left, 0, right - left, el.height)
            draw(changed)
          }
      } finally {
        renderer.setScissorTest(false)
        renderer.setScissor(0, 0, el.width, el.height)
      }
    },
    draw(layer, pieces) {
      const r = result
      if (topic === 'crowd') {
        for (const e of r.flow.edges)
          layer.line(
            ...e.line,
            4 + ((18 * e.people) / r.people) * (after ? 30 / r.minutes : 1),
            after ? mint : gold,
            10,
          )
        return
      }
      if (topic === 'flood')
        for (const c of input.b.cells) {
          const d = r.depth[+after][c.k]
          if (d > 0.006)
            pieces.water(c, input.b.step * 0.98, waterHeight(d), d >= 0.1)
        }
      if (after && topic !== 'bus')
        pieces.mark(r.site, topic === 'heat' ? 'shade' : 'flood', true, false)
      // Before the change every path has the same weight, so the map does not
      // give away which ones will differ.
      const rows = {
        heat: [
          [r.miss, gold],
          [r.kept, blue],
          [r.gain, after ? mint : gold],
        ],
        flood: [[r.gain, after ? mint : null]],
        bus: [
          [r.kept, blue],
          [r.loss, after ? red : blue],
          [r.gain, after ? mint : null],
        ],
      }[topic]
      for (const [list, color] of rows)
        if (color)
          for (const p of list)
            layer.line(...ends(p), color === mint || color === red ? 8 : 4, color, 8)
    },
    overlay(ctx, w, h) {
      const r = result
      const xy = (x, z) => {
        const v = new Vector3(x, 10, z).project(cam)
        return [((1 + v.x) * w) / 2, ((1 - v.y) * h) / 2]
      }
      function line(s, color, size) {
        ctx.strokeStyle = color
        ctx.lineWidth = size
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(...xy(s[0], s[1]))
        ctx.lineTo(...xy(s[2], s[3]))
        ctx.stroke()
      }
      function flag(p, label, color, under = false) {
        const [x, y] = xy(p.x, p.z),
          top = under ? y + 16 : y - 45
        ctx.fillStyle = color
        ctx.strokeStyle = '#102c3e'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.font = 'bold 14px system-ui'
        ctx.textAlign = 'center'
        const width = ctx.measureText(label).width + 24
        const center = clamp(x, width / 2 + 5, w - width / 2 - 5)
        ctx.fillStyle = '#102c3e'
        ctx.beginPath()
        ctx.roundRect(center - width / 2, top, width, 29, 10)
        ctx.fill()
        ctx.fillStyle = 'white'
        ctx.fillText(label, center, top + 20)
      }
      if (topic === 'bus') {
        for (const [color, size] of [
          ['#ffffffd0', 7],
          [tones.dark, 4],
        ])
          for (const s of r.lines[+after].segments) line(s, color, size)
        ctx.fillStyle = tones.stop
        ctx.strokeStyle = tones.dark
        ctx.lineWidth = 3
        for (const p of r.lines[+after].stops) {
          ctx.beginPath()
          ctx.arc(...xy(p.x, p.z), 6, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        }
      }
      if (topic === 'crowd')
        for (const e of r.flow.edges)
          line(
            e.line,
            after ? '#067d71' : '#df5b22',
            2 + ((14 * e.people) / r.people) * (after ? 30 / r.minutes : 1),
          )
      if (after && topic !== 'crowd')
        for (const [list, color] of [
          [r.gain, tones.mint],
          [r.loss, tones.red],
        ])
          for (const p of list) line(ends(p), color, 5)
      if (topic === 'crowd')
        flag(input.data.chosen, t('행사장', 'Venue', '会場'), '#fff', true)
      flag(
        r.site,
        story(t, topic, r, step, { ...facts, after }).pin || '',
        after ? '#70f9ce' : '#ffbb55',
      )
    },
  }
}
