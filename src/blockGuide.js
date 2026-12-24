import { Vector3 } from 'three'
import { residentStreet } from './residentStreet.js'
import { dist } from './access.js'
import { guideFrame, keepIn, keptIn, showResult } from './guideFrame.js'
import { treeNote } from './fieldStory.js'
import { formatFor, encodeTake } from './record.js'
import {
  coverage,
  impact,
  position,
  priorities,
  streetPick,
  blockEdit,
  costOf,
  response,
  service,
} from './blockPlan.js'

function save(filename, blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Open-City-' + filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, '0'),
  ).join('')
const colors = ['#69f8bd', '#ffbb50', '#80c8ff']
const n = (m) => Math.round(m).toLocaleString('en-US')
export function blockGuide(ui, renderer, cam, t, paint, city) {
  const el = renderer.domElement
  const labels = t(
    ['그늘', '벤치 50 m 안', '정류장 150 m 안'],
    ['Shade', 'Bench in 50 m', 'Stop in 150 m'],
    ['日陰', 'ベンチ50 m内', 'バス停150 m内'],
  )
  const names = t(
    ['지점 고르기', '나무', '그늘막', '벤치', '정류장', '이동', '지우기'],
    ['Pick a spot', 'Tree', 'Canopy', 'Bench', 'Stop', 'Move', 'Erase'],
    ['地点選択', '木', '日よけ', 'ベンチ', 'バス停', '移動', '消す'],
  )
  const issues = t(
    ['그늘 부족', '쉴 곳 부족', '정류장 부족'],
    ['Need shade', 'Need seats', 'Need a bus stop'],
    ['日陰が足りない', '休む所が足りない', 'バス停が足りない'],
  )
  const before = t('변경 전', 'Before', '変更前'),
    mine = t('내 계획', 'My plan', '自分の計画'),
    filmLabel = t('영상 ↓', 'Movie ↓', '動画 ↓')
  const root = guideFrame(
    ui,
    'block',
    ['bgTitle', 'bgHint', 'bgCity'],
    `<b>${t('동네 설계', 'Neighbourhood design', '街の設計')}</b> ${city}`,
    `<div class="gdRow" id="bgTabs"></div>
<div class="gdSwap"><div id="bgBuild"><div id="bgTools" class="gdTools"></div></div>
<div id="bgVotes"><div class="gdRow"><select id="bgIssue" aria-label="${t('불편', 'Concern', '困りごと')}"></select><b id="bgCount"></b></div><div class="gdRow"><button id="bgSave">${t('내 의견 ↓', 'Save mine ↓', '自分の意見 ↓')}</button><button id="bgLoad">${t('모아 열기', 'Open files', 'まとめて開く')}</button><button id="bgNew">${t('다음 시민', 'Next person', '次の人')}</button></div><input hidden id="bgFiles" type="file" accept=".json" multiple></div>
<div id="bgTravel"><input id="bgTime" type="range" min="0" max="30" value="8" aria-label="${t('걷는 위치', 'Position on the walk', '歩く位置')}"></div></div>
<div class="gdSwap"><div id="bgResult"><div id="bgMetrics" class="gdBox"></div><div class="gdRow"><button id="bgBefore">${before}</button><button id="bgAfter">${mine}</button><button id="bgScope"></button></div></div><div id="bgRank"></div></div>
<div class="gdRow"><button id="bgOut">${t('전체 지도', 'Overview', '全体地図')}</button><button id="bgNear">${t('크게 보기', 'Zoom in', '拡大')}</button><button id="bgFilm">${filmLabel}</button><button id="bgReport">${t('보고서 ↓', 'Report ↓', '報告書 ↓')}</button></div>
<small id="bgNote"></small>`,
    `<div class="gdSwap gdSide"><button id="bgWalk">${t('거리 보기', 'Street view', '通りを見る')}</button><button id="bgReturn">${t('← 지도로', '← Map', '← 地図へ')}</button></div><div class="gdSwap fgMain"><button id="bgApply"></button><button id="bgVote">${t('이 지점에 표시하기', 'Mark this spot', 'この地点に記録')}</button></div>`,
  )
  const bar = root.querySelector('progress')
  bar.max = 80
  const $ = (k) => root.querySelector('#bg' + k)
  const btn = (node, label, fn) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = fn
    node.append(b)
    return b
  }
  const tabs = t(
    ['시설 놓기', '의견 모으기'],
    ['Place items', 'Collect opinions'],
    ['施設を置く', '意見を集める'],
  ).map((v, i) =>
    btn($('Tabs'), v, () => {
      voting = !!i
      tool = 0
      moving = -1
      update()
    }),
  )
  issues.forEach((v, i) => $('Issue').add(new Option(v, i)))
  const tools = names.map((v, i) =>
    btn(
      $('Tools'),
      v + (i > 0 && i < 5 ? ' ' + [0, 10, 15, 8, 20][i] : ''),
      () => {
        tool = i
        moving = -1
        update()
      },
    ),
  )
  const undoing = btn($('Tools'), t('취소', 'Undo', '元に戻す'), () => {
    plan = undo.pop()
    moving = -1
    update()
  })
  undoing.id = 'bgUndo'
  let input,
    base,
    plan,
    point,
    undo,
    stats,
    voting,
    tool,
    moving,
    after,
    local,
    zoom,
    street,
    walkScene,
    locations,
    ballots,
    own,
    ranking,
    controller,
    movie,
    drag
  function pick(p) {
    point = p
    zoom = 1
    update()
  }
  function edit(p, index = -1) {
    const next = blockEdit(plan, p, index)
    if (typeof next === 'string') {
      update(
        next === 'budget'
          ? t(
              '예산 80 pt를 넘습니다.',
              'That is over the 80 pt budget.',
              '予算80 ptを超えます。',
            )
          : t(
              '다른 시설에서 4 m 이상 떨어뜨려 주세요.',
              'Keep items at least 4 m apart.',
              'ほかの施設から4 m以上離してください。',
            ),
      )
      return
    }
    undo.push(plan)
    plan = next
    moving = -1
    after = true
    point = p
    update(
      t(
        '놓았습니다. 색칠된 길이 새로 늘어난 곳입니다.',
        'Placed. The coloured paths are the new ones.',
        '置きました。色の付いた道が新しく増えた所です。',
      ),
    )
    showResult(root, $('Metrics'))
  }
  function vote() {
    const kind = +$('Issue').value
    if (
      own.votes.length >= 32 ||
      own.votes.some((v) => kind === v.kind && dist(point, v) < 50)
    )
      return update(
        t(
          '같은 의견은 50 m 안에서 한 번만 표시합니다.',
          'The same concern counts once within 50 m.',
          '同じ意見は50 m以内で1回だけです。',
        ),
      )
    own.votes.push({ ...point, kind })
    update(
      t(
        '표시했습니다. 이 화면에만 남습니다.',
        'Marked, on this screen only.',
        '記録しました。この画面だけに残ります。',
      ),
    )
  }
  function pointer(e) {
    if (controller || street) return
    if (e.type === 'pointerdown') {
      drag = [e.clientX, e.clientY]
      return
    }
    if (
      e.type !== 'pointerup' ||
      !drag ||
      Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 8
    )
      return
    drag = null
    const rect = el.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top
    const direction = new Vector3(
      (2 * x) / rect.width - 1,
      1 - (2 * y) / rect.height,
      0.5,
    )
      .unproject(cam)
      .sub(cam.position)
    const world = cam.position
      .clone()
      .addScaledVector(direction, (6 - cam.position.y) / direction.y)
    const hit = streetPick(input, world, zoom ? 14 : 48)
    if (!hit)
      return update(
        t(
          '흰 선으로 표시된 길을 눌러 주세요.',
          'Tap one of the white lines.',
          '白い線の道を押してください。',
        ),
      )
    if (voting || !tool) {
      pick(hit)
      return
    }
    if ((tool === 5 && moving < 0) || tool === 6) {
      let i = -1,
        best = 32
      plan.forEach((p, j) => {
        const [u, v] = xy(p, rect.width, rect.height)
        const gap = Math.hypot(x - u, y - v)
        if (gap < best) {
          i = j
          best = gap
        }
      })
      if (i < 0)
        return update(
          t(
            '번호가 있는 시설을 눌러 주세요.',
            'Tap an item with a number.',
            '番号のある施設を押してください。',
          ),
        )
      if (tool === 5) {
        moving = i
        return update()
      }
      undo.push(plan)
      plan = plan.filter((_, j) => j !== i)
      update()
      return
    }
    edit({ ...hit, type: moving >= 0 ? plan[moving].type : tool }, moving)
  }
  // What to do now, and one line about what it means.
  function instructions() {
    if (street)
      return [
        t(
          '막대를 밀어 거리를 걸어 보세요',
          'Slide the bar to walk the street',
          'バーを動かして通りを歩いてください',
        ),
        t(
          '고른 지점 앞뒤 18 m를 곧게 편 예시입니다.',
          '18 m either side of your spot, straightened.',
          '選んだ地点の前後18 mをまっすぐにした例です。',
        ),
      ]
    if (voting)
      return [
        t(
          '길을 누르고 불편한 점을 표시하세요',
          'Tap a path, then mark a concern',
          '道を選び困りごとを記録してください',
        ),
        t(
          '순위 = 응답 수 × 늘어나는 길이 ÷ 비용',
          'Rank = responses × added length ÷ cost',
          '順位＝回答数×増える長さ÷費用',
        ),
      ]
    if (tool > 0 && tool < 5)
      return [
        t(
          `${names[tool]}: 지도에서 놓을 길을 누르세요`,
          `Tap the path for the ${names[tool].toLowerCase()}`,
          `${names[tool]}を置く道を押してください`,
        ),
        t(
          '아래 단추는 노란 원의 지점에 놓습니다.',
          'The button below uses the yellow ring.',
          '下のボタンは黄色い円の地点に置きます。',
        ),
      ]
    if (!tool)
      return [
        t(
          '지도에서 흰 선을 눌러 지점을 고르세요',
          'Tap a white line to pick a spot',
          '白い線を押して地点を選んでください',
        ),
        t(
          '그다음 놓을 시설을 고릅니다.',
          'Then choose what to place there.',
          '次に置く施設を選びます。',
        ),
      ]
    return [
      tool === 6
        ? t(
            '지도에서 지울 시설의 번호를 누르세요',
            'Tap the number of the item to remove',
            '消す施設の番号を押してください',
          )
        : moving < 0
          ? t(
              '지도에서 옮길 시설의 번호를 누르세요',
              'Tap the number of the item to move',
              '移動する施設の番号を押してください',
            )
          : t(
              '지도에서 새 위치를 누르세요',
              'Tap the new place on the map',
              '地図で新しい場所を押してください',
            ),
      plan.length
        ? t(
            `놓은 시설 ${plan.length}개`,
            `${plan.length} placed so far`,
            `置いた施設 ${plan.length}件`,
          )
        : t(
            '아직 놓은 시설이 없습니다.',
            'Nothing has been placed yet.',
            'まだ施設がありません。',
          ),
    ]
  }
  function update(message = '') {
    stats = impact(base, plan, point)
    const votes = [...ballots, own].filter((b) => b.votes.length)
    ranking = priorities(votes, base, plan)
    const [task, about] = instructions()
    $('Hint').textContent = message || about
    // A changed task, or an answer to a tap on the map, is shown from the top.
    if (message || $('Title').textContent !== task) root.firstChild.scrollTop = 0
    $('Title').textContent = task
    const cost = costOf(plan),
      placing = tool > 0 && tool < 5,
      polling = voting && !street
    $('City').textContent = cost + ' / 80 pt'
    bar.value = cost
    $('Travel').hidden = $('Return').hidden = !street
    $('Walk').hidden = street
    $('Build').hidden = street || voting
    $('Votes').hidden = $('Rank').hidden = $('Vote').hidden = !polling
    $('Result').hidden = $('Apply').hidden = polling
    undoing.disabled = !undo.length
    $('Out').disabled = $('Near').disabled = $('Film').disabled = street
    $('Apply').disabled = !placing
    $('Apply').textContent = placing
      ? t(
          `${names[tool]} 여기 놓기`,
          `Place the ${names[tool].toLowerCase()} here`,
          `${names[tool]}をここに置く`,
        )
      : t('놓을 시설을 고르세요', 'Choose an item', '施設を選んでください')
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    tools.forEach((b, i) => b.setAttribute('aria-pressed', tool === i))
    tabs.forEach((b, i) => {
      b.disabled = street
      b.setAttribute('aria-pressed', i === +voting)
    })
    $('Scope').textContent = local
      ? t('반경 150 m', 'In 150 m', '半径150 m')
      : t('전체 지역', 'Whole area', '地域全体')
    const g = local ? stats.local : stats.district
    $('Metrics').replaceChildren()
    labels.forEach((name, i) => {
      const cell = document.createElement('div'),
        label = document.createElement('span'),
        gain = document.createElement('b'),
        total = document.createElement('span')
      const from = Math.round(g.before[i]),
        to = Math.round(g.before[i] + g.gain[i])
      cell.style.setProperty('--tone', colors[i])
      label.textContent = name
      gain.textContent = '+' + n(to - from) + ' m'
      total.textContent = n(from) + ' → ' + n(to)
      cell.append(label, gain, total)
      $('Metrics').append(cell)
    })
    $('Count').textContent = t(
      `응답 ${votes.length}건`,
      `Responses: ${votes.length}`,
      `回答 ${votes.length}件`,
    )
    $('Rank').replaceChildren()
    if (!ranking.length)
      $('Rank').textContent = t(
        '표시한 의견이 여기에 순위로 나옵니다.',
        'The marked concerns are ranked here.',
        '記録した意見の順位がここに出ます。',
      )
    ranking.slice(0, 3).forEach((v, i) =>
      btn(
        $('Rank'),
        i +
          1 +
          ' · ' +
          issues[v.kind] +
          ' × ' +
          v.count +
          ' · +' +
          n(v.gain) +
          ' m',
        () => {
          voting = false
          tool = v.type
          pick(v)
        },
      ),
    )
    $('Note').textContent = voting
      ? t(
          '50 m 안의 같은 의견을 하나로 셉니다. 의견은 밖으로 보내지 않고, 저장한 JSON 파일을 모아 열어 합칩니다. 한 사람당 최대 32개입니다.',
          'The same concern within 50 m counts as one. Nothing is sent anywhere; open the saved JSON files together to combine them. Up to 32 marks per person.',
          '50 m以内の同じ意見は1つに数えます。意見は外部に送らず、保存したJSONファイルをまとめて開いて合わせます。1人32件までです。',
        )
      : t(
          '해당하는 보행로의 길이입니다. 그늘은 14시 모형, 벤치와 정류장은 직선 반경으로 계산했고 실제로 설치할 수 있는지는 확인하지 않았습니다.',
          'Length of path that qualifies. Shade uses the 14:00 model, benches and stops a straight-line radius. Whether they can be built was not checked.',
          '該当する歩道の長さです。日陰は14時のモデル、ベンチとバス停は直線の半径で計算し、実際に設置できるかは確認していません。',
        ) +
        ' ' +
        treeNote(t)
    // The path segment and the place along it name each item in the address.
    keepIn(
      'district',
      8,
      plan
        .map((p) => [p.type, p.segment, Math.round(p.f * 1e4)].join('-'))
        .join('_'),
    )
    paint()
  }
  $('Apply').onclick = () => {
    edit({ ...point, type: tool })
    // Seen from the street, the item appears where it was just placed.
    if (street) walk()
  }
  $('Out').onclick = () => {
    zoom = 0
    update()
  }
  $('Near').onclick = () => {
    zoom = zoom === 2 ? 1 : 2
    update()
  }
  $('Scope').onclick = () => {
    local = !local
    update()
  }
  $('Before').onclick = () => {
    after = false
    update()
  }
  $('After').onclick = () => {
    after = true
    update()
  }
  $('Vote').onclick = vote
  $('New').onclick = () => {
    if (ballots.length >= 100)
      return update(
        t(
          '응답은 100건까지 모읍니다.',
          'Up to 100 responses.',
          '回答は100件までです。',
        ),
      )
    if (own.votes.length) ballots.push(own)
    own = { id: uid(), votes: [] }
    update()
  }
  $('Save').onclick = () => {
    if (!own.votes.length)
      return update(
        t(
          '먼저 불편한 점을 표시하세요.',
          'Mark a concern first.',
          '先に困りごとを記録してください。',
        ),
      )
    save(
      'Vote-' + input.id + '.json',
      new Blob(
        [
          JSON.stringify({
            format: 'open-city-voice-1',
            district: input.id,
            id: own.id,
            votes: own.votes.map(({ segment, f, kind }) => ({
              segment,
              f,
              kind,
            })),
          }),
        ],
        { type: 'application/json' },
      ),
    )
  }
  $('Load').onclick = () => $('Files').click()
  $('Files').onchange = async () => {
    const files = [...$('Files').files],
      session = input
    $('Files').value = ''
    let accepted = 0
    for (const file of files) {
      if (file.size > 32768 || ballots.length >= 100) continue
      try {
        const b = response(session, JSON.parse(await file.text()))
        if (session !== input || root.hidden) return
        if (b && own.id !== b.id && !ballots.some((p) => p.id === b.id)) {
          ballots.push(b)
          accepted++
        }
      } catch {}
    }
    update(
      t(
        `${accepted}건을 읽고 ${files.length - accepted}건은 제외했습니다.`,
        `Read ${accepted}, skipped ${files.length - accepted}.`,
        `${accepted}件を読み込み、${files.length - accepted}件は除きました。`,
      ),
    )
  }
  function walk() {
    walkScene?.dispose()
    locations = plan
      .map((s) => ({
        type: s.type,
        d: 18 + (s.x - point.x) * point.ux + (s.z - point.z) * point.uz,
        offset: Math.abs(
          (s.x - point.x) * point.uz - (s.z - point.z) * point.ux,
        ),
      }))
      .filter((p) => p.d >= 0 && p.d <= 36 && p.offset <= 3)
    walkScene = residentStreet(renderer, 'build', input, point, locations.length)
    street = true
    ui.classList.add('streetMode')
    paint()
  }
  $('Walk').onclick = () => {
    walk()
    $('Time').value = 11
    update()
  }
  function returnMap() {
    street = false
    ui.classList.remove('streetMode')
    walkScene?.dispose()
    walkScene = null
  }
  $('Return').onclick = () => {
    returnMap()
    update()
  }
  $('Time').oninput = () => paint()
  function render() {
    const travel = +$('Time').value
    walkScene.draw(1.55, 0, travel, after, 36, 1, {
      period: 1,
      person: 1,
      speed: 1,
      stage: 1,
      travel,
      drift: 0,
      plan: locations.map((p) => p.type),
      positions: locations.map((p) => p.d),
    })
  }
  function xy(p, w, h) {
    const v = new Vector3(p.x, 6, p.z).project(cam)
    return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]
  }
  function overlay(ctx, w, h) {
    const dot = (p, label, color, size) => {
      const [x, y] = xy(p, w, h)
      ctx.fillStyle = color
      ctx.strokeStyle = '#132e41'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, size, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.font = 'bold 12px system-ui'
      ctx.fillStyle = '#0a2433'
      ctx.textAlign = 'center'
      ctx.fillText(label, x, y + 4)
    }
    if (!movie) {
      ctx.lineWidth = 2
      ctx.strokeStyle = '#fffde3df'
      ctx.beginPath()
      for (const p of input.points) {
        const a = xy({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 }, w, h),
          b = xy({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }, w, h)
        ctx.moveTo(...a)
        ctx.lineTo(...b)
      }
      ctx.stroke()
      if (local) {
        ctx.strokeStyle = '#fff9'
        ctx.setLineDash([6, 6])
        ctx.beginPath()
        for (let i = 0; i <= 80; i++) {
          const a = (i * Math.PI) / 40
          ctx.lineTo(
            ...xy(
              {
                x: point.x + 150 * Math.cos(a),
                z: point.z + 150 * Math.sin(a),
              },
              w,
              h,
            ),
          )
        }
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    if (after)
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        ctx.strokeStyle = colors[k]
        ctx.lineWidth = movie ? 4 : 5
        ctx.lineCap = 'round'
        for (const { p, mask } of stats.paths)
          if (mask & (1 << k)) {
            const a = xy({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 }, w, h),
              b = xy({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }, w, h)
            const shift = mask & (mask - 1) ? (k - 1) * 3 : 0
            ctx.moveTo(a[0] + shift, a[1])
            ctx.lineTo(b[0] + shift, b[1])
          }
        ctx.stroke()
      }
    if (!movie) {
      const [x, y] = xy(point, w, h)
      ctx.lineWidth = 3
      ctx.strokeStyle = '#ffdc67'
      ctx.beginPath()
      ctx.arc(x, y, 19, 0, Math.PI * 2)
      ctx.stroke()
      if (voting)
        for (const item of ranking) dot(item, '' + item.count, '#ff9b86', 12)
    }
    if (after)
      plan.forEach((p, i) => dot(p, '' + (i + 1), colors[service(p.type)], 12))
  }
  function draw(layer, pieces) {
    if (!after) return
    for (const site of plan) {
      if (site.type === 4) pieces.busStop(site.x, site.z)
      else if (site.type === 3) pieces.bench(site.x, site.z)
      else pieces.mark(site, site.type === 1 ? 'trees' : 'shade', true, false)
    }
  }
  function close(redraw = true) {
    if (root.hidden) return
    controller?.abort()
    returnMap()
    root.hidden = true
    ui.classList.remove('tourMode')
    if (redraw) paint()
  }
  $('Report').onclick = () => {
    const rows = [
      [t('분석 범위', 'Scope', '範囲'), ...labels],
      ...['local', 'district'].map((k) => [
        k === 'local'
          ? t('반경 150 m', 'Within 150 m', '半径150 m')
          : t('전체 지역', 'Whole area', '地域全体'),
        ...stats[k].before.map(
          (a, i) => n(a) + ' → ' + n(a + stats[k].gain[i]) + ' m',
        ),
      ]),
    ]
    const fmt = (p) => p.x.toFixed(2) + ', ' + p.z.toFixed(2)
    const text =
      '<!doctype html><meta charset=utf-8><title>Open City</title><style>body{font:16px/1.6 system-ui;max-width:800px;margin:5% auto;color:#15374a}td{padding:8px;border-bottom:1px solid #aaa}</style><h1>Open City · ' +
      city +
      '</h1>' +
      costOf(plan) +
      ' / 80 pt · 150 m @ ' +
      fmt(point) +
      '<table>' +
      rows
        .map(
          (row) =>
            '<tr>' + row.map((v) => '<td>' + v + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</table><ol>' +
      plan
        .map((p) => '<li>' + names[p.type] + ' · ' + fmt(p) + '</li>')
        .join('') +
      '</ol><h2>' +
      t('남은 의견의 순위', 'Remaining concerns, ranked', '残った意見の順位') +
      '</h2><ol>' +
      ranking
        .map(
          (v) =>
            '<li>' +
            issues[v.kind] +
            ' × ' +
            v.count +
            ' · ' +
            fmt(v) +
            ' · +' +
            n(v.gain) +
            ' m</li>',
        )
        .join('') +
      '</ol>' +
      t(
        '좌표는 지역 중심에서 잰 x, z(m)입니다. 직선 반경 모형이며 현장에서 확인하지 않았습니다.',
        'Coordinates are x, z in metres from the centre. Straight-line radii, not checked on site.',
        '座標は地域の中心からのx、z（m）です。直線の半径によるモデルで、現地では確認していません。',
      ) +
      '<p>© OpenStreetMap contributors · ODbL · openstreetmap.org/copyright</p>'
    save(
      input.id + '-plan.html',
      new Blob([text], { type: 'text/html;charset=utf-8' }),
    )
  }
  $('Film').onclick = async () => {
    if (controller) {
      controller.abort()
      return
    }
    if (!plan.length)
      return update(
        t(
          '먼저 시설을 놓아 주세요.',
          'Place an item first.',
          '先に施設を置いてください。',
        ),
      )
    const job = (controller = new AbortController()),
      original = after
    const controls = [...root.querySelectorAll('button,select')].filter(
      (b) => !b.disabled && b !== $('Film'),
    )
    controls.forEach((b) => (b.disabled = true))
    $('Film').textContent = t('취소', 'Cancel', 'キャンセル')
    let msg = ''
    try {
      const c = document.createElement('canvas')
      c.width = 1280
      c.height = 720
      const sheet = c.cloneNode(),
        ctx = sheet.getContext('2d'),
        format = await formatFor(1280, 720, false)
      if (!format) throw Error()
      const blob = await encodeTake(
        c,
        format,
        (time) => {
          const u = (time % 9) / 9,
            ease = u * u * (3 - 2 * u)
          after = time >= 9
          movie = {
            ...point,
            progress: 0.08 + 0.92 * ease,
            zoom: 0.73 - 0.48 * ease,
            orbit: (ease - 0.5) * 1.32,
            film: true,
          }
          paint()
          const w = el.width,
            h = el.height,
            src = Math.min(w, (h * 16) / 9),
            height = (src * 9) / 16
          for (const layer of [el, ui.querySelector('#wbPins')])
            ctx.drawImage(
              layer,
              (w - src) / 2,
              (h - height) / 2,
              src,
              height,
              0,
              0,
              1280,
              720,
            )
          ctx.fillStyle = '#082236e6'
          ctx.fillRect(0, 0, 1280, 96)
          ctx.fillRect(0, 632, 1280, 88)
          ctx.fillStyle = '#a5ffe7'
          ctx.font = 'bold 28px system-ui'
          ctx.fillText(
            after ? mine : before,
            1010,
            62,
          )
          ctx.font = 'bold 23px system-ui'
          ctx.fillText(
            after
              ? plan.map((s, i) => i + 1 + ' ' + names[s.type]).join('   ')
              : t(
                  '지역 전체 · 14시 보행로 모형',
                  'Whole area · 14:00 walking paths',
                  '地域全体・14時の歩道モデル',
                ),
            453,
            60,
            510,
          )
          ctx.font = 'bold 21px system-ui'
          ctx.fillText(
            labels
              .map(
                (v, i) =>
                  v +
                  ' ' +
                  n(
                    stats.district.before[i] +
                      (after ? stats.district.gain[i] : 0),
                  ) +
                  ' m',
              )
              .join('    '),
            492,
            681,
            740,
          )
          return sheet
        },
        (f) =>
          ($('Hint').textContent =
            t('영상 만드는 중 ', 'Making the movie ', '動画を作成中 ') +
            Math.round(f * 100) +
            '%'),
        job.signal,
        { title: city },
      )
      job.signal.throwIfAborted()
      save(input.id + '-city.' + format.extension, blob)
      msg = t(
        '영상을 저장했습니다.',
        'The movie was saved.',
        '動画を保存しました。',
      )
    } catch {
      msg = job.signal.aborted
        ? t('취소했습니다.', 'Cancelled.', 'キャンセルしました。')
        : t(
            '이 브라우저에서는 영상을 만들 수 없습니다.',
            'This browser cannot make the movie.',
            'このブラウザーでは動画を作成できません。',
          )
    } finally {
      controls.forEach((b) => (b.disabled = false))
      movie = controller = null
      if (!job.signal.aborted || !root.hidden) after = original
      $('Film').textContent = filmLabel
      if (!root.hidden) update(msg)
    }
  }
  return {
    open(config) {
      input = config
      plan = []
      undo = []
      ballots = []
      own = { id: uid(), votes: [] }
      moving = -1
      zoom = tool = 0
      street = voting = false
      local = after = true
      base = coverage(input)
      point = streetPick(input, { x: 0, z: 0 }, Infinity)
      for (const item of keptIn('district', 8).split('_')) {
        const [type, segment, f] = item.split('-').map(Number)
        const p = position(input, segment, f / 1e4)
        if (!p || ![1, 2, 3, 4].includes(type)) continue
        const next = blockEdit(plan, { ...p, type })
        if (typeof next !== 'string') plan = next
      }
      root.hidden = false
      ui.classList.add('tourMode')
      update()
    },
    get active() {
      return !root.hidden
    },
    get street() {
      return street
    },
    get focus() {
      return root.hidden
        ? null
        : movie || {
            ...point,
            editing: true,
            progress: zoom ? 1 : 0.06,
            zoom: [0.66, 0.58, 0.21][zoom],
          }
    },
    pointer,
    render,
    draw,
    overlay,
    close,
  }
}
