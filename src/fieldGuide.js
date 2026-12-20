import { formatFor, encodeTake } from './record.js'
import { Vector3 } from 'three'
import { fieldModel } from './fieldModel.js'
import { residentStreet } from './residentStreet.js'
import { waterHeight } from './policyMetrics.js'

export function fieldGuide(ui, renderer, cam, t, paint, edit) {
  const topics = ['heat', 'flood', 'bus', 'crowd']
  const labels = t(
    ['폭염', '침수', '버스 노선', '행사 인파'],
    ['Heat', 'Flood', 'Bus routes', 'Crowds'],
  )
  const stories = t(
    [
      [
        '한낮에 어디서 쉴까요?',
        '오후 2시 건물 그림자를 따라가 보세요. 주황색은 햇볕이 드는 길입니다.',
        '그늘막 추가',
        '그늘이 생긴 길',
        '그늘 반경 안의 보행로를 차광한 모형입니다. 기온 변화는 계산하지 않습니다.',
      ],
      [
        '빗물을 모으면 어떻게 될까요?',
        '파란 물이 고이는 곳에 500㎥ 저류조를 놓습니다. 강우량을 바꿔 보세요.',
        '저류조 설치',
        '설치 지점 최대 수심',
        '2시간 강우 모형 · 실제 침수 예보나 통행 판단에 사용할 수 없습니다.',
      ],
      [
        '버스가 다른 길로 가면?',
        '한 노선이 다른 노선의 정류장을 따라간다고 가정합니다. 파란 선은 현재 노선입니다.',
        '노선 변경',
        '정류장 150m 안의 길',
        '표시 지점은 예시 보행로입니다. 한 노선만 직선거리로 비교하며 배차·환승은 제외합니다.',
      ],
      [
        '3천 명이 함께 도착한다면?',
        '30분 동안 행사장으로 모이는 보행 흐름입니다. 굵은 길에 더 많은 사람이 모입니다.',
        '입장 시간 분산',
        '가장 붐비는 구간',
        '연결된 교통 거점별 균등 배분과 최단 경로 가정 · 실제 밀집도나 안전 기준이 아닙니다.',
      ],
    ],
    [
      [
        'Where can we rest in the heat?',
        'Orange paths are sunlit at 14:00. Test a canopy at the marked point.',
        'Add canopy',
        'Newly shaded paths',
        'Full shade inside the radius. No temperature estimate.',
      ],
      [
        'What if we store the rain?',
        'Blue water marks pooling. Add a 500 m³ tank and vary rainfall.',
        'Add tank',
        'Local peak depth',
        'Two-hour storm model. Not a flood forecast or travel advice.',
      ],
      [
        'What if the bus changes course?',
        'Replace one service with the stops of another. Blue shows the initial route.',
        'Switch route',
        'Paths within 150 m',
        'Straight-line distance for one service. Other lines, frequency and transfers excluded.',
      ],
      [
        'What if 3,000 arrive together?',
        'Arrivals over 30 minutes. Thicker lines carry more attendees.',
        'Stagger arrivals',
        'Busiest segment',
        'Equal shares across connected transit nodes and shortest walks. No density or safety estimate.',
      ],
    ],
  )
  const root = document.createElement('section')
  root.hidden = true
  root.className = 'resident field'
  ui.append(root)
  root.innerHTML = `<div class="resRow"><b id="fgStep"></b><button id="fgPlay"></button><button id="fgExit">${t('종료', 'Exit')}</button></div>
<progress max="4"></progress>
<div id="fgPath"></div>
<div class="resRow"><select id="fgTopic" aria-label="${t('주제', 'Topic')}"></select><select id="fgOption" aria-label="${t('조건', 'Scenario')}"></select></div>
<div aria-live="polite"><h2 id="fgTitle"></h2><p id="fgCopy"></p><strong id="fgValue"></strong><div id="fgExtra"></div></div>
<div class="resRow" id="fgPair"><button id="fgBefore">${t('변경 전', 'Before')}</button><button id="fgAfter">${t('변경 후', 'After')}</button></div>
<small id="fgNote"></small><div class="resRow"><button id="fgBack"></button><button id="fgNext"></button></div><div id="fgEnd" hidden><button id="fgMore"></button><button id="fgFilm"></button><button id="fgShare" hidden>${t('영상 공유', 'Share video')}</button></div>`
  const $ = (key) => root.querySelector('#fg' + key)
  labels.forEach((v, i) => $('Topic').add(new Option(v, topics[i])))
  let input,
    topic,
    model,
    result,
    step,
    after,
    playing,
    elapsed,
    motion,
    frame,
    last,
    scene
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const street = () => !root.hidden && (step === 1 || step === 2)
  const num = (n) => Math.round(n).toLocaleString('en-US')
  const stages = t(
    ['문제 발견', '현장 확인', '정책 적용', '결과 비교'],
    ['Explore', 'Visit', 'Apply', 'Compare'],
  )
  const stops = stages.map((label, i) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => go(i)
    $('Path').append(b)
    return b
  })
  const widths = [8, 7, 7, 1]
  let recording, clip
  const autoMode = () => {
    const mode = location.hash.split('/')[8]
    return mode === 'auto' || (mode !== 'guided' && !reduced())
  }
  function clearClip() {
    clip = null
    $('Share').hidden = true
    $('Film').textContent = t('전후 영상 ↓', 'Save film ↓')
  }
  $('More').onclick = () =>
    choose(topics[(topics.indexOf(topic) + 1) % topics.length], autoMode())
  $('Share').onclick = async () => {
    try {
      await navigator.share({ files: [clip] })
    } catch (e) {
      if (e.name !== 'AbortError')
        $('Share').textContent = t('공유 불가', 'Unavailable')
    }
  }
  $('Film').onclick = async () => {
    if (recording) {
      recording.abort()
      return
    }
    const job = (recording = new AbortController())
    const controls = [...root.querySelectorAll('button,select')].filter(
      (b) => !b.disabled && b !== $('Film') && b !== $('Exit'),
    )
    controls.forEach((b) => (b.disabled = true))
    const title =
      labels[topics.indexOf(topic)] +
      ' · ' +
      $('Option').selectedOptions[0].text
    const metric = $('Title').textContent + '   ' + $('Value').textContent
    $('Film').textContent = t('취소', 'Cancel')
    try {
      if (!clip) {
        const format = await formatFor(1280, 720, false)
        if (!format) throw Error()
        job.signal.throwIfAborted()
        scene ??= residentStreet(renderer, topic, input, result.site)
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
            scene.draw(
              1.54,
              Math.min(3, u * 0.45),
              u,
              time >= 9,
              result.radius ? 2 * result.radius : 24,
              1,
              result,
            )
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
            ctx.fillText(
              time >= 9 ? t('변경 후', 'After') : t('변경 전', 'Before'),
              1030,
              63,
            )
            ctx.font = 'bold 24px system-ui'
            ctx.fillText(metric, 490, 671, 740)
            ctx.fillStyle = 'white'
            ctx.font = '17px system-ui'
            ctx.fillText(
              t(
                '예시 거리 · 시나리오 모형',
                'Illustrative street · scenario model',
              ),
              490,
              700,
            )
            return sheet
          },
          (f) =>
            ($('Film').textContent =
              t('취소 ', 'Cancel ') + Math.round(f * 100) + '%'),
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
      $('Film').textContent = t('다시 저장 ↓', 'Save again ↓')
    } catch {
      $('Film').textContent = job.signal.aborted
        ? t('전후 영상 ↓', 'Save film ↓')
        : t('영상 생성 불가', 'Video unavailable')
    } finally {
      recording = null
      controls.forEach((b) => (b.disabled = false))
      if (!root.hidden) paint()
    }
  }
  function update() {
    $('End').hidden = step !== 3
    $('More').textContent =
      t('다음 투어 · ', 'Next · ') +
      labels[(topics.indexOf(topic) + 1) % topics.length]
    $('Next').toggleAttribute('data-guide', !playing && step !== 3)

    const [question, explain, action, title, limit] =
      stories[topics.indexOf(topic)]
    const r = result
    const value =
      topic === 'crowd'
        ? r.rates.map((n) => (n === null ? '—' : num(n))).join(' → ') +
          t('명/분', ' /min')
        : topic === 'flood'
          ? r.local.map((n) => n.toFixed(1)).join(' → ') + ' cm'
          : topic === 'heat'
            ? '+' + num(r.plus) + ' m'
            : [r.start, r.end].map(num).join(' → ') + ' m'
    const extra =
      topic === 'bus'
        ? t('추가 ', 'Gain ') +
          num(r.plus) +
          ' m · ' +
          t('제외 ', 'Loss ') +
          num(r.minus) +
          ' m'
        : topic === 'flood'
          ? t('수심 10cm 미만으로 바뀐 길 ', 'Newly below 10 cm ') +
            num(r.plus) +
            ' m'
          : topic === 'heat'
            ? t('전체 그늘길 ', 'Shaded ') +
              num(r.start) +
              ' → ' +
              num(r.end) +
              ' m'
            : $('Option').selectedOptions[0].text
    stops.forEach((b, i) => b.setAttribute('aria-pressed', i === step))
    $('Step').textContent =
      (playing ? t('자동 시연', 'Auto') : t('가이드', 'Guide')) +
      '   ' +
      (step + 1) +
      ' / 4'
    $('Play').hidden = step === 3
    $('Play').textContent = playing
      ? t('Ⅱ 멈춤', 'Ⅱ Pause')
      : t('▶ 자동', '▶ Play')
    $('Title').textContent = [
      question,
      t('거리에서 보기', 'Street view'),
      action,
      title,
    ][step]
    $('Copy').textContent =
      step === 0
        ? explain
        : step === 3 && !after
          ? t(
              '변경 전 지도입니다. 변경 후를 눌러 차이를 확인하세요.',
              'Baseline map. Choose After to see changes.',
            )
          : street()
            ? t(
                [
                  '보도에 생긴 그늘',
                  '10cm 간격 눈금의 수위',
                  '이 구역의 노선 접근성',
                  '같은 시간에 모이는 인원',
                ],
                [
                  'Pavement shadows',
                  'Water level in 10 cm bands',
                  'Service coverage here',
                  'People arriving together',
                ],
              )[topics.indexOf(topic)] +
              t(' · 전후 버튼으로 비교하세요.', ' · toggle before and after.')
            : topic === 'bus'
              ? t(
                  '민트는 새로 가까워진 길, 빨강은 멀어진 길입니다.',
                  'Mint shows coverage gained, red shows coverage lost.',
                )
              : topic === 'crowd'
                ? t(
                    '총인원은 그대로입니다. 같은 길에 도착 시간을 나눴습니다.',
                    'Same attendance, spread over a longer window.',
                  )
                : t(
                    '민트색은 조건이 개선된 보행로입니다.',
                    'Mint highlights improved paths.',
                  )
    $('Value').textContent = street()
      ? (after ? t('변경 후', 'After') : t('변경 전', 'Before')) +
        ' · ' +
        (topic === 'flood'
          ? r.local[+after].toFixed(1) + ' cm'
          : topic === 'crowd'
            ? (r.rates[+after] ?? '—') + t('명/분', ' /min')
            : topic === 'bus'
              ? r.lines[+after].ref +
                ' · ' +
                (!!r.gain.length === after
                  ? t('150m 이내', 'Within 150 m')
                  : t('150m 밖', 'Outside 150 m'))
              : num(after ? r.end : r.start) + ' m' + t(' 그늘길', ' shaded'))
      : (step === 3 ? '' : title + ' · ') + value
    $('Extra').textContent =
      street() && topic !== 'bus' ? title + ' · ' + value : extra
    $('Pair').hidden = step === 0
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    $('Note').textContent =
      (street() ? t('예시 거리 · 연출 장면. ', 'Illustrative street. ') : '') +
      limit
    $('Back').disabled = !step
    $('Back').textContent =
      step === 3 ? t('다시 보기', 'Replay') : t('이전', 'Back')
    $('Next').textContent = [
      t('거리로 →', 'Enter street →'),
      action + ' →',
      t('지도에서 결과 보기', 'Map results'),
      ['bus', 'crowd'].includes(topic)
        ? t('도시의 하루 열기', 'Open City Day')
        : t('직접 배치하기', 'Place on map'),
    ][step]
    root.querySelector('progress').value = step + 1
  }
  function go(i, auto = false, keep = false) {
    const previous = step
    step = i
    after = i >= 2
    playing = auto && i < 3
    last = performance.now()
    if (!(previous === 1 && i === 2) && !keep) motion = 0
    elapsed = 0
    ui.classList.toggle('streetMode', street())
    if (street() && !scene)
      scene = residentStreet(renderer, topic, input, result.site)
    update()
    paint()
  }
  function choose(key, auto) {
    scene?.dispose()
    scene = null
    topic = key
    $('Topic').value = key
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
    result = model.test(0)
    go(0, auto)
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (!playing || document.hidden) {
      last = now
      return
    }
    if (now - last < 45) return
    const delta = Math.min(0.25, (now - last) / 1000)
    elapsed += delta
    if (street() && !reduced()) motion += delta
    last = now
    if (elapsed >= widths[step]) return go(step + 1, true)
    root.querySelector('progress').value = step + elapsed / widths[step]
    if (street() && !reduced()) paint()
  }
  function close(redraw = true) {
    if (root.hidden) return
    recording?.abort()
    clearClip()
    cancelAnimationFrame(frame)
    root.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    scene?.dispose()
    scene = null
    if (redraw) paint()
  }
  $('Topic').onchange = () => choose($('Topic').value, autoMode())
  $('Option').onchange = () => {
    scene?.dispose()
    scene = null
    clearClip()
    result = model.test(+$('Option').value)
    go(step)
  }
  $('Play').onclick = () => {
    playing = !playing
    update()
  }
  $('Exit').onclick = () => close()
  function switchView(next) {
    if (step === 3) {
      after = next
      update()
      paint()
    } else go(next ? 2 : 1, false, true)
  }
  $('Before').onclick = () => switchView(false)
  $('After').onclick = () => switchView(true)
  $('Next').onclick = () => {
    if (step < 3) go(step + 1, playing)
    else {
      close()
      edit(topic)
    }
  }
  $('Back').onclick = () => go(step === 3 ? 0 : step - 1)
  const mint = [0.08, 1, 0.68],
    gold = [1, 0.48, 0.08],
    blue = [0.12, 0.55, 1],
    red = [1, 0.12, 0.18]
  return {
    topics,
    open(config, key) {
      input = config
      root.hidden = false
      ui.classList.add('tourMode')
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
    get hour() {
      return topic === 'crowd' ? 18 : 14
    },
    get focus() {
      if (root.hidden) return null
      return {
        ...result.site,
        progress: topic === 'bus' ? 0.15 : 0.72,
        zoom: topic === 'bus' ? 0.66 : 0.95,
      }
    },
    render() {
      const r = result
      scene.draw(
        1.54,
        Math.min(3, motion * 0.45),
        motion,
        after,
        r.radius ? 2 * r.radius : 24,
        1,
        r,
      )
    },
    draw(layer, pieces) {
      const r = result
      if (topic === 'crowd') {
        for (const e of r.flow.edges)
          layer.line(
            ...e.line,
            4 + ((18 * e.people) / 3000) * (after ? 30 / r.minutes : 1),
            after ? mint : gold,
            10,
          )
        return
      }
      if (topic === 'bus') {
        const line = r.lines[+after]
        for (const s of line.segments)
          layer.line(...s, 7, after ? mint : blue, 10)
        for (const p of line.stops) layer.dot(p.x, p.z, 12, blue, 12)
      }
      if (topic === 'flood')
        for (const c of input.b.cells) {
          const d = r.depth[+after][c.k]
          if (d > 0.006)
            pieces.water(c, input.b.step * 0.98, waterHeight(d), d >= 0.1)
        }
      if (after && topic !== 'bus')
        pieces.mark(r.site, topic === 'heat' ? 'shade' : 'flood', true, false)
      for (const [list, color, width] of [
        [r.miss, gold, 3],
        [r.kept, blue, 3],
        [r.loss, after ? red : blue, 8],
        [r.gain, after ? mint : gold, 9],
      ]) {
        if (list === r.miss && topic !== 'heat') continue
        for (const p of list)
          layer.line(
            p.x - p.dx / 2,
            p.z - p.dz / 2,
            p.x + p.dx / 2,
            p.z + p.dz / 2,
            width,
            color,
            8,
          )
      }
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
      if (topic === 'bus')
        for (const s of r.lines[+after].segments)
          line(s, after ? '#006764' : '#176ae7', 4)
      if (topic === 'crowd')
        for (const e of r.flow.edges)
          line(
            e.line,
            after ? '#067d71' : '#df5b22',
            2 + ((14 * e.people) / 3000) * (after ? 30 / r.minutes : 1),
          )
      if (after && topic !== 'crowd')
        for (const list of [r.gain, r.loss])
          for (const p of list)
            line(
              [p.x - p.dx / 2, p.z - p.dz / 2, p.x + p.dx / 2, p.z + p.dz / 2],
              list === r.gain ? '#15ffd0' : '#fa375b',
              5,
            )
      const [x, y] = xy(r.site.x, r.site.z)
      ctx.fillStyle = after ? '#70f9ce' : '#ffbb55'
      ctx.strokeStyle = '#102c3e'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(x, y, 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      const label =
        topic === 'bus'
          ? r.lines[+after].ref +
            ' · ' +
            (after === !!r.gain.length
              ? t('150m 이내', 'Within 150 m')
              : t('150m 밖', 'Outside 150 m'))
          : topic === 'crowd'
            ? (r.rates[+after] ?? '—') + t('명/분', ' /min')
            : topic === 'flood'
              ? r.local[+after].toFixed(1) + ' cm'
              : num(after ? r.end : r.start) + ' m'
      ctx.font = 'bold 14px system-ui'
      ctx.textAlign = 'center'
      const width = ctx.measureText(label).width + 24
      const center = Math.min(w - width / 2 - 5, Math.max(width / 2 + 5, x))
      ctx.fillStyle = '#102c3e'
      ctx.beginPath()
      ctx.roundRect(center - width / 2, y - 45, width, 29, 10)
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.fillText(label, center, y - 25)
    },
  }
}
