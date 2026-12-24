import homes from '../data/residences.json'
import { residentRoutes } from './residentRoutes.js'
import { residentStreet } from './residentStreet.js'
import { guideFrame, keepIn, keptIn, showResult } from './guideFrame.js'
import { prices, spent, placeStreet, streetOutcome } from './streetPlan.js'
import { formatFor, encodeTake } from './record.js'

const letters = 'ABCD'
const empty = () => [0, 0, 0, 0]
function save(file, blob) {
  const link = document.createElement('a')
  link.download = 'Open-City-' + file
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
export function designGuide(ui, renderer, t, paint, city) {
  const badge = document.createElement('div')
  badge.id = 'dsBadge'
  badge.hidden = true
  ui.append(badge)
  const before = t('변경 전', 'Before', '変更前'),
    mine = t('내 계획', 'My plan', '自分の計画'),
    movieLabel = t('전후 영상 ↓', 'Movie ↓', '動画 ↓')
  const people = t(
    ['어린이', '고령자', '휠체어 이용자'],
    ['Child', 'Older adult', 'Wheelchair user'],
    ['子ども', '高齢者', '車いす利用者'],
  )
  const names = t(
    ['지우기', '나무', '그늘막', '벤치', '정류장', '의견'],
    ['Erase', 'Tree', 'Canopy', 'Bench', 'Stop', 'Note'],
    ['消す', '木', '日よけ', 'ベンチ', 'バス停', '意見'],
  )
  const stages = t(
    ['아침', '오후', '저녁'],
    ['Morning', 'Afternoon', 'Evening'],
    ['朝', '午後', '夕方'],
  )
  const labels = t(
    ['정류장까지 걷는 거리', '햇볕을 받는 시간', '쉬지 않고 걷는 거리'],
    ['Walk to the bus stop', 'Time in direct sun', 'Walk without a seat'],
    ['バス停まで歩く距離', '日なたにいる時間', '休まずに歩く距離'],
  )
  const issues = t(
    ['햇볕이 강해요', '쉴 곳이 없어요', '정류장이 멀어요', '지나가기 불편해요'],
    ['Too sunny', 'No place to rest', 'Bus stop is far', 'Hard to pass'],
    ['日ざしが強い', '休む所がない', 'バス停が遠い', '通りにくい'],
  )
  const assumptions = t(
    '예시 거리입니다. 나무 한 그루는 4 m, 그늘막은 한 구역을 가린다고 계산합니다. 정류장은 버스를 탈 수 있는 지점을 하나 더 두는 것이고, B와 D는 보도가 좁다고 가정했습니다.',
    'An illustration. One tree shades 4 m and one canopy a whole bay. A bus stop adds one more place to board. B and D are assumed to have a narrower pavement.',
    '例の通りです。木1本は4 m、日よけは1区画を覆うと計算します。バス停は乗れる場所を1つ増やすもので、BとDは歩道が狭いと仮定しています。',
  )
  const options = (list) =>
    list.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('')
  const root = guideFrame(
    ui,
    'design',
    ['dsTitle', 'dsHint', 'dsCost'],
    `<b>${t('우리 거리 바꾸기', 'Redesign a street', '通りを変えてみる')}</b> ${city}`,
    `<div class="gdSwap"><div id="dsEdit"><div id="dsTools" class="gdTools"></div></div>
<div id="dsWatch"><div class="gdRow" id="dsStages"></div><div class="gdRow"><button id="dsBefore">${before}</button><button id="dsAfter">${mine}</button></div></div></div>
<div class="gdBox gdSwap"><div id="dsResults"></div><div id="dsTable" hidden></div></div>
<div class="gdRow"><select id="dsPerson" aria-label="${t('시민', 'Resident', '歩く人')}">${options(people)}</select><div class="gdSwap"><select id="dsBudget" aria-label="${t('예산', 'Budget', '予算')}">${[40, 25, 60].map((x) => '<option value="' + x + '">' + t('예산 ', 'Budget ', '予算 ') + x + ' pt</option>').join('')}</select><select id="dsIssue" aria-label="${t('불편 유형', 'Concern', '困りごと')}">${options(issues)}<option value="4">${t('의견 삭제', 'Remove the note', '意見を消す')}</option></select><input type="range" min="0" max="100" id="dsTime" aria-label="${t('걷는 위치', 'Position on the walk', '歩く位置')}"></div></div>
<div class="gdRow"><button id="dsCompare">${t('시민별 비교', 'All residents', '人ごとに比較')}</button><button id="dsReport">${t('보고서 ↓', 'Report ↓', '報告書 ↓')}</button><button id="dsFilm">${movieLabel}</button></div>
<small id="dsWarning"></small>`,
    `<div class="gdSwap gdBack"><button id="dsClear">${t('초기화', 'Reset', '初期化')}</button><button id="dsBack">${t('← 이전', '← Back', '← 戻る')}</button></div><button id="dsPlay" class="gdPlay"></button><button id="dsNext" class="fgMain"></button>`,
  )
  const bar = root.querySelector('progress')
  const pins = document.createElement('div')
  pins.id = 'streetPins'
  pins.hidden = true
  ui.append(pins)
  const $ = (key) => root.querySelector('#ds' + key)
  const button = (parent, text, fn) => {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = fn
    parent.append(b)
    return b
  }
  let moving = -1,
    plan,
    notes,
    history,
    scene,
    length,
    tool,
    watch,
    after,
    stage,
    progress,
    playing,
    frame,
    last,
    controller,
    compare
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const person = () => +$('Person').value
  const outcome = (on, i = person()) =>
    streetOutcome(length, on ? plan : empty(), i)
  const metrics = (r) => [
    Math.round(r.walk * 10) / 10 + ' m',
    r.sun + t('초', ' s', '秒'),
    Math.round(r.gap * 10) / 10 + ' m',
  ]
  const pair = (i, k) =>
    metrics(outcome(false, i))[k] + ' → ' + metrics(outcome(true, i))[k]
  const tools = [1, 2, 3, 4, 5, 0].map((k) =>
    button($('Tools'), names[k] + (prices[k] ? ' ' + prices[k] : ''), () => {
      moving = -1
      tool = k
      update()
    }),
  )
  const move = button($('Tools'), t('이동', 'Move', '移動'), () => {
    moving = -1
    tool = tool === 6 ? 1 : 6
    update()
  })
  move.id = 'dsMove'
  const undo = button($('Tools'), t('취소', 'Undo', '元に戻す'), () => {
    ;({ plan, notes } = history.pop())
    update()
  })
  undo.id = 'dsUndo'
  const spots = Array.from(letters, (_, i) => button(pins, '', () => change(i)))
  const steps = stages.map((v, i) =>
    button($('Stages'), v, () => {
      stage = i
      progress = 0.18
      playing = false
      update()
    }),
  )
  function change(i) {
    if (controller || watch) return
    if (tool === 6) {
      if (moving < 0) {
        if (!plan[i])
          return update(
            t(
              '이 지점에는 옮길 시설이 없습니다.',
              'There is nothing to move here.',
              'この地点には移動できる施設がありません。',
            ),
          )
        moving = i
        return update()
      }
      history.push({ plan, notes })
      const swap = plan.slice()
      swap[i] = plan[moving]
      swap[moving] = plan[i]
      plan = swap
      moving = -1
      tool = 1
      return update(
        t(
          '자리를 바꿨습니다.',
          'The two spots were swapped.',
          '場所を入れ替えました。',
        ),
      )
    }
    const next =
      tool === 5 ? plan : placeStreet(plan, i, tool, +$('Budget').value)
    if (typeof next === 'string')
      return update(
        next === 'budget'
          ? t(
              '예산이 모자랍니다. 놓은 시설을 지우거나 예산을 늘리세요.',
              'Over budget. Erase an item or raise the budget.',
              '予算が足りません。施設を消すか予算を増やしてください。',
            )
          : t(
              '정류장은 한 곳만 놓을 수 있습니다. 먼저 놓은 곳을 지우세요.',
              'Only one bus stop fits. Erase the first one.',
              'バス停は1か所だけです。先に置いた方を消してください。',
            ),
      )
    const { narrow } = outcome(true)
    history.push({ plan, notes })
    if (tool === 5) {
      notes = notes.slice()
      notes[i] = +$('Issue').value
    } else plan = next
    update(
      letters[i] +
        ' · ' +
        (tool === 5
          ? issues[notes[i]] ||
            t('의견을 지웠습니다', 'Note removed', '意見を消しました')
          : tool
            ? names[tool]
            : t('비웠습니다', 'Cleared', '空にしました')) +
        (outcome(true).narrow > narrow
          ? t(
              ' · 보도가 너무 좁아집니다',
              ' · leaves too little room to pass',
              ' ・ 歩道が狭くなりすぎます',
            )
          : ''),
    )
    if (tool !== 5) showResult(root, $('Results').lastElementChild)
  }
  function table() {
    const data = [
      [
        t('시민', 'Resident', '歩く人'),
        t('햇볕', 'Sun', '日なた'),
        t('정류장', 'Stop', 'バス停'),
        t('좁은 곳', 'Narrow', '狭い所'),
      ],
      ...people.map((name, i) => [
        name,
        pair(i, 1),
        outcome(false, i).seconds +
          ' → ' +
          outcome(true, i).seconds +
          t('초', ' s', '秒'),
        outcome(true, i).narrow,
      ]),
    ]
    return (
      '<table>' +
      data
        .map(
          (r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</table>'
    )
  }
  function update(message = '') {
    const r = outcome(true),
      budget = +$('Budget').value,
      cost = spent(plan),
      noting = !watch && tool === 5
    $('Cost').textContent = cost + ' / ' + budget + ' pt'
    bar.max = budget
    bar.value = cost
    $('Edit').hidden = $('Clear').hidden = watch
    $('Watch').hidden = $('Time').hidden = $('Back').hidden = !watch
    pins.hidden = watch
    badge.hidden = !watch
    $('Issue').hidden = !noting
    $('Budget').hidden = watch || noting
    move.setAttribute('aria-pressed', tool === 6)
    undo.disabled = !history.length
    $('Clear').disabled = !cost && notes.every((v) => v > 3)
    tools.forEach((b, i) =>
      b.setAttribute('aria-pressed', [1, 2, 3, 4, 5, 0][i] === tool),
    )
    steps.forEach((b, i) => b.setAttribute('aria-pressed', i === stage))
    spots.forEach((b, i) => {
      b.textContent =
        (notes[i] < 4 ? '! ' : '') +
        letters[i] +
        ' ' +
        (plan[i] ? names[plan[i]] : '＋')
      b.title = issues[notes[i]] || ''
      b.classList.toggle('built', !!plan[i])
    })
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    $('Time').value = progress * 100
    $('Play').disabled = !watch
    $('Play').textContent = playing
      ? t('Ⅱ 멈춤', 'Ⅱ Pause', 'Ⅱ 停止')
      : t('▶ 재생', '▶ Play', '▶ 再生')
    $('Next').textContent = !watch
      ? t('하루 걸어 보기 →', 'Walk the day →', '一日歩いてみる →')
      : [
          t('오후 보기 →', 'See afternoon →', '午後を見る →'),
          t('저녁 보기 →', 'See evening →', '夕方を見る →'),
          t('다시 배치하기', 'Edit the plan', '配置を直す'),
        ][stage]
    $('Compare').setAttribute('aria-pressed', compare)
    $('Title').textContent = watch
      ? [
          t(
            '정류장까지 걷는 거리를 비교하세요',
            'Compare the walk to the bus stop',
            'バス停まで歩く距離を比べてください',
          ),
          t(
            '보도에 드리운 그늘을 비교하세요',
            'Compare shade on the pavement',
            '歩道の日陰を比べてください',
          ),
          t(
            '쉬지 않고 걷는 거리를 비교하세요',
            'Compare the walk without a seat',
            '休まずに歩く距離を比べてください',
          ),
        ][stage]
      : tool === 6
        ? moving < 0
          ? t(
              '거리에서 옮길 시설을 누르세요',
              'Tap the item to move',
              '通りで移動する施設を押してください',
            )
          : t(
              '옮길 곳을 누르세요. 두 지점이 서로 바뀝니다',
              'Tap where it goes; the two swap',
              '入れ替える地点を押してください',
            )
        : tool === 5
          ? t(
              '불편을 고르고 거리의 A~D를 누르세요',
              'Choose a concern, then tap A to D',
              '困る点を選びA～Dを押してください',
            )
          : tool
            ? t(
                '시설을 고르고 거리의 A~D를 누르세요',
                'Choose an item, then tap A to D',
                '施設を選んでA～Dを押してください',
              )
            : t(
                '거리에서 지울 시설을 누르세요',
                'Tap the item to remove',
                '通りで消す施設を押してください',
              )
    $('Hint').textContent =
      message ||
      (watch
        ? [
            t(
              '정류장을 놓은 지점이 가까울수록 짧아집니다.',
              'It gets shorter when the stop you placed is closer.',
              '置いたバス停が近いほど短くなります。',
            ),
            t(
              '나무와 그늘막 아래에서는 햇볕을 받지 않습니다.',
              'Trees and canopies keep the walker out of the sun.',
              '木と日よけの下では日ざしを受けません。',
            ),
            t(
              '벤치가 있으면 잠시 쉬었다가 갑니다.',
              'The walker pauses at each bench.',
              'ベンチがあると少し休んでから進みます。',
            ),
          ][stage]
        : t(
            '한 지점에 하나씩 놓습니다. B와 D는 보도가 좁습니다.',
            'One item per spot. The pavement is narrower at B and D.',
            '1つの地点に1つ置けます。BとDは歩道が狭い所です。',
          ))
    if (message) root.firstChild.scrollTop = 0
    $('Results').hidden = compare
    $('Table').hidden = !compare
    $('Results').innerHTML = labels
      .map(
        (s, k) =>
          `<div${watch && k === stage ? ' data-now' : ''}><span>${s}</span><b>${pair(person(), k)}</b></div>`,
      )
      .join('')
    $('Table').innerHTML = table()
    const said = notes.flatMap((v, i) =>
      v < 4 ? [letters[i] + ' ' + issues[v]] : [],
    )
    $('Warning').textContent =
      noting && said.length
        ? said.join(' · ')
        : r.narrow
          ? t(
              `통행 폭이 좁아지는 곳이 ${r.narrow}곳 있습니다. ‘이동’으로 자리를 바꿔 보세요.`,
              `Too little room to pass at ${r.narrow} of 4 spots. Try Move.`,
              `歩道が狭くなる所が${r.narrow}か所あります。「移動」で場所を変えてください。`,
            )
          : t(
              `모형 거리 ${length.toFixed(1)} m를 네 구역으로 나눈 예시입니다.`,
              `An illustration of a ${length.toFixed(1)} m street in four bays.`,
              `${length.toFixed(1)} mの通りを4つに分けた例です。`,
            )
    keepIn('build', 8, cost ? plan.join('') + '-' + budget : '')
    paint()
  }
  function draw(
    on = after,
    k = stage,
    f = progress,
    edit = !watch,
    film = false,
  ) {
    const r = outcome(on),
      endpoint = k === 0 ? r.walk : length
    if (!film && watch) {
      const title =
        (on ? mine : before) +
        ' · ' +
        stages[k] +
        ' · ' +
        labels[k] +
        ' ' +
        metrics(r)[k]
      if (badge.textContent !== title) badge.textContent = title
    }
    const seats =
      on && k === 2
        ? plan.flatMap((v, i) => (v === 3 ? [((i + 0.5) * length) / 4] : []))
        : []
    let travel = f * (endpoint + seats.length * 4),
      resting = false
    for (const seat of seats) {
      if (travel < seat) break
      if (travel < seat + 4) {
        travel = seat
        resting = true
        break
      }
      travel -= 4
    }
    scene.draw(
      1.56,
      0,
      travel / 0.95,
      on,
      length,
      1,
      {
        period: 1,
        person: person(),
        speed: 1,
        eye: false,
        stage: k,
        travel,
        endpoint,
        drift: 0,
        resting: resting && person() !== 2,
        mapMode: edit,
        film,
        plan,
        marker(i, x, y) {
          spots[i].style.left = x + '%'
          spots[i].style.top = `min(${y}%, var(--low, 100%))`
        },
      },
      k === 2 && !edit ? 'night' : 'day',
    )
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (!playing || document.hidden || controller) {
      last = now
      return
    }
    if (now - last < 50) return
    progress += Math.min(0.2, (now - last) / 1000) / 10
    last = now
    if (progress >= 1) {
      if (stage === 2) {
        progress = 1
        playing = false
        update(
          t(
            '하루가 끝났습니다. 시민별 결과도 비교해 보세요.',
            'The day is over. Compare all residents too.',
            '一日が終わりました。人ごとの結果も比べてください。',
          ),
        )
      } else {
        stage++
        progress = 0
        update()
      }
    } else {
      $('Time').value = progress * 100
      paint()
    }
  }
  $('Person').onchange = () => update()
  $('Budget').onchange = () => {
    if (spent(plan) > +$('Budget').value) {
      $('Budget').value = [25, 40, 60].find((n) => n >= spent(plan))
      return update(
        t(
          '이미 쓴 비용보다 낮은 예산은 고를 수 없습니다.',
          'The budget cannot be lower than what is spent.',
          'すでに使った費用より低い予算は選べません。',
        ),
      )
    }
    history = []
    update()
  }
  $('Clear').onclick = () => {
    history.push({ plan, notes })
    plan = empty()
    notes = empty().fill(4)
    update()
  }
  $('Compare').onclick = () => {
    compare = !compare
    update()
  }
  function show(k) {
    watch = k >= 0
    playing = watch && !reduced()
    stage = Math.max(0, k)
    progress = 0
    root.firstChild.scrollTop = 0
    update()
  }
  $('Next').onclick = () => {
    if (!watch) after = true
    show(!watch ? 0 : stage < 2 ? stage + 1 : -1)
  }
  $('Back').onclick = () => show(stage - 1)
  $('Play').onclick = () => {
    if (progress >= 1) {
      stage = 0
      progress = 0
    }
    playing = !playing
    update()
  }
  $('Time').oninput = () => {
    progress = +$('Time').value / 100
    playing = false
    update()
  }
  for (const id of ['Before', 'After'])
    $(id).onclick = () => {
      after = id === 'After'
      playing = false
      update()
    }
  function capture(on, k, f) {
    draw(on, k, f, false, true)
    const src = renderer.domElement,
      c = document.createElement('canvas')
    c.width = 640
    c.height = 640
    const n = Math.min(src.width, src.height)
    c.getContext('2d').drawImage(
      src,
      (src.width - n) / 2,
      (src.height - n) / 2,
      n,
      n,
      0,
      0,
      640,
      640,
    )
    return c
  }
  $('Report').onclick = () => {
    const images = stages
      .map(
        (stage, i) =>
          '<section><h3>' +
          stage +
          ' · ' +
          labels[i] +
          ' ' +
          pair(person(), i) +
          '</h3>' +
          [false, true]
            .map(
              (on) =>
                '<img width="48%" src="' +
                capture(on, i, i === 2 ? 0.61 : 0.36).toDataURL(
                  'image/jpeg',
                  0.9,
                ) +
                '">',
            )
            .join(' ') +
          '</section>',
      )
      .join('')
    const details = plan
      .map(
        (v, i) =>
          letters[i] +
          ' · ' +
          (v ? names[v] + ' ' + prices[v] + ' pt' : '—') +
          ' · ' +
          (issues[notes[i]] || ''),
      )
      .join('<br>')
    const text =
      '<!doctype html><meta charset=utf-8><title>Open City</title><style>body{max-width:860px;margin:4% auto;padding:2%;font:16px/1.6 system-ui;color:#183747}section{break-inside:avoid} td{padding:4px 12px;border-bottom:1px solid #aac}</style><h1>Open City · ' +
      city +
      '</h1>' +
      people[person()] +
      ' · ' +
      spent(plan) +
      ' / ' +
      $('Budget').value +
      ' pt · ' +
      length.toFixed(1) +
      ' m<p>' +
      details +
      '</p>' +
      t(
        '왼쪽 변경 전 · 오른쪽 내 계획',
        'Left: before · right: my plan',
        '左：変更前 ・ 右：自分の計画',
      ) +
      '<br>' +
      images +
      '<p>' +
      labels.map((v, k) => v + ' ' + pair(person(), k)).join(' · ') +
      '</p>' +
      table() +
      '<p>' +
      assumptions +
      '</p>© OpenStreetMap contributors · ODbL · openstreetmap.org/copyright'
    save('Street.html', new Blob([text], { type: 'text/html;charset=utf-8' }))
    paint()
  }
  $('Film').onclick = async () => {
    if (controller) {
      controller.abort()
      return
    }
    const task = (controller = new AbortController())
    playing = false
    const controls = [
      ...root.querySelectorAll('button,select,input'),
      ...spots,
    ].filter((b) => b !== $('Film') && !b.disabled)
    controls.forEach((b) => (b.disabled = true))
    $('Film').textContent = t('취소', 'Cancel', 'キャンセル')
    let msg = ''
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const format = await formatFor(1280, 720, false)
      if (!format) throw Error()
      const sheet = canvas.cloneNode(),
        ctx = sheet.getContext('2d')

      const movie = await encodeTake(
        canvas,
        format,
        (time) => {
          const k = Math.min(2, Math.floor(time / 6)),
            f = (time % 6) / 6

          ctx.fillStyle = '#0a2230'
          ctx.fillRect(0, 0, 1280, 720)
          for (const i of [0, 1]) {
            ctx.drawImage(capture(!!i, k, f), i * 640, 0)
            ctx.fillStyle = '#0a2230dd'
            ctx.fillRect(i * 640, 0, 640, 94)
            ctx.fillStyle = i ? '#8cebd0' : 'white'
            ctx.font = 'bold 24px system-ui'
            ctx.fillText(
              i ? mine : before,
              i * 640 + 480,
              55,
            )
          }
          ctx.fillStyle = 'white'
          ctx.fillText(
            stages[k] + ' · ' + labels[k] + '   ' + pair(person(), k),
            480,
            681,
            780,
          )
          return sheet
        },
        (p) => {
          $('Hint').textContent =
            t('영상 만드는 중 ', 'Making the movie ', '動画を作成中 ') +
            Math.round(p * 100) +
            '%'
        },
        task.signal,
        { title: city + ' · ' + people[person()] },
      )
      save('Street.' + format.extension, movie)
      msg = t(
        '영상을 저장했습니다.',
        'The movie was saved.',
        '動画を保存しました。',
      )
    } catch {
      msg = task.signal.aborted
        ? t('취소했습니다.', 'Cancelled.', 'キャンセルしました。')
        : t(
            '이 브라우저에서는 영상을 만들 수 없습니다.',
            'This browser cannot make the movie.',
            'このブラウザーでは動画を作成できません。',
          )
    } finally {
      if (controller === task) {
        controls.forEach((b) => (b.disabled = false))
        controller = null
        $('Film').textContent = movieLabel
        if (!root.hidden) update(msg)
      }
    }
  }
  function close(redraw = true) {
    if (root.hidden) return
    controller?.abort()
    controller = null
    root
      .querySelectorAll('button,select,input')
      .forEach((b) => (b.disabled = false))
    spots.forEach((b) => (b.disabled = false))
    $('Film').textContent = movieLabel
    cancelAnimationFrame(frame)
    badge.hidden = root.hidden = pins.hidden = true
    ui.classList.remove('tourMode', 'streetMode')
    scene.dispose()
    scene = null
    if (redraw) paint()
  }
  return {
    open(input) {
      const route = residentRoutes(input, homes[input.id])[2]
      length = route.saved
      scene = residentStreet(renderer, 'build', input, route.site)
      moving = -1
      plan = empty()
      $('Budget').value = 40
      const [, items, budget] =
        keptIn('build', 8).match(/^([0-4]{4})-(25|40|60)$/) || []
      if (items) {
        $('Budget').value = budget
        ;[...items].forEach((item, i) => {
          const next = placeStreet(plan, i, +item, +budget)
          if (typeof next !== 'string') plan = next
        })
      }
      notes = empty().fill(4)
      history = []
      tool = 1
      stage = 1
      progress = 0
      playing = watch = compare = false
      after = true
      root.hidden = false
      ui.classList.add('tourMode', 'streetMode')
      last = performance.now()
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
    render: () => draw(),
  }
}
