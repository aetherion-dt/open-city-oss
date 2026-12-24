import { comparePaths, lengthOf, recommendations } from './alternatives.js'
import { Vector3 } from 'three'
import { impactModel } from './impact.js'
import { costs, placement, validate, portfolio, zone } from './portfolio.js'
import { dist } from './access.js'
import { waterHeight } from './policyMetrics.js'

export function portfolioPanel(ui, cam, paint, t, capture, name) {
  const panel = document.createElement('div')
  panel.className = 'wbPanel portfolio'
  panel.hidden = true
  ui.append(panel)
  const $ = (s) => ui.querySelector('#pf' + s)
  const button = (id, title) =>
    '<button id="pf' + id + '">' + title + '</button>'
  const names = t(
    ['정류장', '이전', '장터', '그늘', '저류조', '조명'],
    ['Stop', 'Move', 'Market', 'Shade', 'Tank', 'Lamp'],
    ['バス停', '移転', '市場', '日陰', '貯留槽', '照明'],
  )
  const zones = t(
    ['북서', '북동', '남서', '남동'],
    ['NW', 'NE', 'SW', 'SE'],
    ['北西', '北東', '南西', '南東'],
  )
  const m = (v) => Math.round(v).toLocaleString('en-US') + ' m'
  panel.innerHTML = `<div class="wbRow">${button('Back', t('← 정책', '← Plans', '← 政策'))}${button('Play', t('영상 재생', 'Play film', '動画を再生'))}${button('Film', t('영상 저장', 'Record', '動画を保存'))}</div>
 ${button('SuggestMix', t('세 가지 정책안 자동 추천 →', 'Compare three strategies →', '3つの政策案を自動で提案 →'))}
 <section id="pfSummary" ></section>
 <div class="wbRow">${button('Base', t('현재', 'Before', '現在'))}${button('After', t('복합안', 'After', '複合案'))}${button('Night', t('야경', 'Night', '夜景'))}</div>
 <div id="pfGroup"></div>
 <div id="pfBudget"><label>${t('공통 예산', 'Budget', '共通の予算')} <select id="pfCap">${[60, 80, 100, 120, 150, 200].map((n) => '<option>' + n + '</option>').join('')}</select></label><b id="pfSpend"></b></div>
 <div id="pfTools">${names.map((v, i) => button(i, v + ' · ' + costs[i])).join('')}</div>
 <select id="pfOld" aria-label="${t('기존 정류장', 'Existing stop', '今あるバス停')}"></select>
 <p id="pfTip" role="status"></p>
 <div class="wbRow">${button('Undo', t('되돌리기', 'Undo', '元に戻す'))}${button('Clear', t('비우기', 'Clear', '空にする'))}${button('Save', t('기기 저장', 'Save', '端末に保存'))}${button('Load', t('불러오기', 'Load', '読み込む'))}</div>
 <div id="pfZones"></div><div id="pfList"></div>
 <details><summary>${t('예산과 효과 산정', 'Method', '予算と効果の計算方法')}</summary>${t('가상 점수로 시설 위치에 비용을 배분합니다. 구역별 %는 전체 보행로 중 개선 길이의 비율입니다. 정류장 150m, 장터 보행망 100m, 14시 그늘 12m, 조명 35m 기준입니다. 저류조는 500㎥씩 함께 계산하며 시간당 90mm, 2시간 강우에서 최대 수심 10cm 미만으로 바뀐 길을 셉니다. 실제 비용이나 수혜 인구 추정이 아닙니다.', 'Trial costs are assigned by site. Percentages measure improved path length per quadrant. Stop radius 150 m, market network 100 m, shade at 14:00 within 12 m, lamp 35 m. Tanks of 500 m³ run jointly at 90 mm/h for two hours. Count paths falling below 10 cm peak depth. No actual costs or population estimates.', '仮の点数で施設の位置ごとに費用を割り当てます。区域ごとの%は、歩道全体のうち改善した長さの割合です。基準はバス停150 m、市場は歩道網で100 m、14時の日陰12 m、照明35 mです。貯留槽は500 m³ずつまとめて計算し、毎時90 mmの雨が2時間続くとき、最高水深が10 cm未満になった道を数えます。実際の費用や利用人口の推計ではありません。')}</details>`
  let input,
    model,
    solve,
    project,
    output,
    visible,
    history,
    tool,
    night,
    before,
    down,
    frame,
    recorder,
    playing = false,
    focus = null,
    clock = 0,
    stage = '',
    key
  let selectedGroup = null
  const advice = document.createElement('div')
  advice.className = 'wbPanel advice'
  advice.hidden = true
  ui.append(advice)
  const pair = document.createElement('div')
  pair.id = 'pfPair'
  pair.hidden = true
  ui.append(pair)
  const goals = t(
    ['효율', '형평', '안전', '현재'],
    ['Efficiency', 'Equity', 'Safety', 'Before'],
    ['効率', '公平', '安全', '現在'],
  )
  const reasons = t(
    [
      '중복을 빼고 1점당 새로 개선되는 길을 우선합니다.',
      '구역별 보행로 개선율이 낮을수록 같은 변화에 더 큰 가중치를 줍니다.',
      '침수 구간 수심을 낮추는 저류조 후보 1곳을 우선하고 그늘을 배치합니다.',
    ],
    [
      'Prioritize new path coverage per point.',
      'Give more weight to quadrants with lower coverage.',
      'Prioritize one effective tank if available, then shade.',
    ],
    [
      '重なりを除き、1ポイント当たりで新しく改善する道の長さを優先します。',
      '歩道の改善率が低い区域ほど、同じ変化を重く見ます。',
      '浸水区間の水深を下げる貯留槽の候補1か所を優先し、残りで日よけを置きます。',
    ],
  )
  const options = goals
    .map((v, i) => '<option value="' + i + '">' + v + '</option>')
    .join('')
  advice.innerHTML = `<div class="wbRow">${button('Return', t('← 편집', '← Edit', '← 編集'))}${button('Risk', t('취약 구간', 'Gaps', '弱い区間'))}${button('Split', t('분할 비교', 'Compare', '並べて比較'))}</div>
<div id="pfLimit"><b>${t('추천 예산', 'Limit', '予算の上限')}</b> <select id="pfLimitValue" aria-label="${t('추천 예산', 'Budget limit', '予算の上限')}">${[60, 80, 100, 120, 150, 200].map((n) => '<option>' + n + '</option>').join('')}</select> pt</div>
<p class="pfScope">${t('그늘, 정류장, 장터, 저류조, 조명에서 고른 세 안입니다.', 'Three plans that choose among shade, bus stops, markets, tanks and lamps.', '日陰、バス停、市場、貯留槽、照明から選んだ3つの案です。')}</p>
<div id="pfGoals" class="wbRow">${goals
    .slice(0, 3)
    .map((v, i) => button('Goal' + i, v))
    .join('')}</div>
<div id="pfSelectors"><select id="pfLeft" aria-label="A">${options}</select> ↔ <select id="pfRight" aria-label="B">${options}</select></div>
<div id="pfFindings" aria-live="polite"></div>
<div id="pfActions">${button('Use', t('이 안으로 편집', 'Use plan', 'この案で編集'))}${button('Zoom', t('현장 확대', 'Zoom', '現場を拡大'))}</div>
<div class="wbRow">${button('Brief', t('브리핑 재생', 'Briefing', '説明を再生'))}${button('Record', t('영상 저장', 'Record', '動画を保存'))}</div>
<details><summary>${t('선정 기준과 한계', 'Limits', '選び方と限界')}</summary>${t('지도 표본을 순차 탐색한 예시입니다. 수혜 인구·실제 비용·위험 확률은 추정하지 않습니다. 형평 격차는 4구역 개선율의 최대 차이입니다. 분할 비교의 공통 길은 효과 종류가 다를 수 있습니다.', 'Greedy sample search. No population, real costs or risk probabilities. Gap is the range of quadrant improvement rates. Shared paths may have different benefits.', '地図の標本を順に探した例です。利用人口、実際の費用、危険の確率は推計しません。格差は4区域の改善率の最大差です。並べた比較の共通の道は、効果の種類が異なることがあります。')}</details>`
  let engine,
    plans,
    goal = 0,
    split = false,
    riskView = false,
    zoomed = false,
    side = null,
    briefing = false
  const palette = ['#56ffd1', '#ffc653', '#88bfff', '#fc7763']
  const gapOf = (r) => {
    const rates = r.rows
      .filter((q) => q.total)
      .map((q) => (100 * q.gain) / q.total)
    return rates.length > 1
      ? (Math.max(...rates) - Math.min(...rates)).toFixed(1) +
        t('%p', ' pp', 'ポイント')
      : '—'
  }
  function tint(ctx, w, h, items) {
    const v = new Vector3()
    const pos = (p, k) => {
      v.set(p.x + k * p.dx, 10, p.z + k * p.dz).project(cam)
      return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]
    }
    ctx.save()
    for (const [list, c, size] of items) {
      ctx.beginPath()
      for (const p of list) {
        ctx.moveTo(...pos(p, -0.5))
        ctx.lineTo(...pos(p, 0.5))
      }
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#081c35aa'
      ctx.lineWidth = size + 2
      ctx.stroke()
      ctx.strokeStyle = c
      ctx.lineWidth = size
      ctx.stroke()
    }
    ctx.restore()
  }
  function highlight(ctx, w, h, p, text, color) {
    if (!p) return
    const v = new Vector3(p.x, 10, p.z).project(cam)
    const x = ((v.x + 1) * w) / 2,
      y = ((1 - v.y) * h) / 2
    if (x < 0 || y < 0 || x > w || y > h) return
    ctx.save()
    ctx.font = 'bold 13px system-ui'
    const span = ctx.measureText(text).width + 22
    const a = Math.max(span / 2 + 4, Math.min(w - span / 2 - 4, x))
    const b = Math.max(18, y - 55)
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(a, b)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(a - span / 2, b - 14, span, 28, 12)
    ctx.fillStyle = '#082438'
    ctx.fill()
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.fillText(text, a, b + 5)
    ctx.restore()
  }
  function showPair() {
    const a = +$('Left').value,
      b = +$('Right').value
    const [one, common, two] = comparePaths(plans[a], plans[b])
    const current = a === 3 || b === 3
    const anchor = one[0] || two[0] || common[0]
    if (zoomed && anchor) focus = { ...anchor, progress: 0.66 }
    pair.replaceChildren()
    for (const [i, k] of [a, b].entries()) {
      const r = plans[k]
      visible = r
      side = [
        [common, palette[1], 5],
        [i ? two : one, i ? palette[2] : palette[0], 8],
      ]
      paint()
      const figure = document.createElement('figure')
      figure.innerHTML =
        '<b>' +
        goals[k] +
        ' · ' +
        r.cost +
        ' pt</b><figcaption>' +
        t('개선 ', 'Gain ', '改善 ') +
        m(r.gain) +
        ' · ' +
        t('격차 ', 'Gap ', '格差 ') +
        (k === 3 ? '—' : gapOf(r)) +
        '</figcaption>'
      const snap = capture(true)
      figure.append(snap)
      const label = document.createElement('strong')
      label.textContent =
        k === 3
          ? t('현재 조건', 'Baseline', '現在の条件')
          : (current
              ? t('새로 개선 ', 'Gain ', '新しく改善 ')
              : t(
                  '이 안에서만 ',
                  'Only here ',
                  'この案だけ ',
                )) + m(lengthOf(i ? two : one))
      figure.append(label)
      if (k !== 3) {
        const inspect = document.createElement('button')
        inspect.textContent = goals[k] + t('안 보기 ↗', ' details ↗', '案を見る ↗')
        inspect.onclick = () => {
          goal = k
          split = riskView = zoomed = false
          refreshAdvice()
        }
        figure.append(inspect)
      }
      pair.append(figure)
    }
    side = null
    $('Findings').innerHTML = current
      ? '<b>' +
        t(
          '같은 시점 · 현재와 추천안',
          'Matched view · before and after',
          '同じ視点・現在とおすすめ案',
        ) +
        '</b>'
      : '<div class="pfDifferences">' +
        [one, common, two]
          .map(
            (pts, i) =>
              '<b style="color:' +
              palette[i] +
              '">' +
              [
                goals[a] + t('만', ' only', 'だけ'),
                t('공통', 'Both', '共通'),
                goals[b] + t('만', ' only', 'だけ'),
              ][i] +
              ' · ' +
              m(lengthOf(pts)) +
              '</b>',
          )
          .join('') +
        '</div>'
    if (!current) {
      const diff = Math.round(plans[a].gain) - Math.round(plans[b].gain)
      if (diff)
        $('Findings').innerHTML +=
          '<p>' +
          goals[diff > 0 ? a : b] +
          t('안이 ', ' adds ', '案は ') +
          m(Math.abs(diff)) +
          t(' 더 개선합니다.', ' more.', ' 多く改善します。') +
          '</p>'
    }
    $('Findings').innerHTML +=
      '<p>' +
      t(
        '개선된 보행로 기준 · 같은 위치와 배율',
        'Improved path lengths · matched scale',
        '改善した歩道の長さ・同じ位置と縮尺',
      ) +
      '</p>'
  }
  function refreshAdvice() {
    const r = plans[goal]
    $('Selectors').hidden = !split
    $('Goals').hidden = split
    $('Actions').hidden = false
    $('Use').hidden = riskView || split
    $('Risk').setAttribute('aria-pressed', riskView)
    $('Split').setAttribute('aria-pressed', split)
    $('Zoom').textContent = zoomed
      ? t('전체 보기', 'Overview', '全体を見る')
      : split
        ? t('두 지도 함께 확대', 'Zoom both maps', '2つの地図を一緒に拡大')
        : t('현장 확대', 'Zoom', '現場を拡大')
    for (let i = 0; i < 3; i++)
      $('Goal' + i).setAttribute('aria-pressed', !riskView && goal === i)
    pair.hidden = !split
    focus = null
    if (split) {
      showPair()
      return
    }
    const hit = engine.clusters[0]
    const anchor = riskView ? hit?.points[0] : r.sites[0]
    if (zoomed && anchor) focus = { ...anchor, progress: 0.76 }
    visible = riskView ? engine.base : r
    if (riskView) {
      const pts = engine.clusters.flatMap((c) => c.points)
      $('Findings').innerHTML =
        '<b>' +
        t('두 조건 이상 겹친 길 ', '2+ gaps ', '2つ以上重なる道 ') +
        m(lengthOf(pts)) +
        '</b><p>' +
        t(
          '정류장 150m 밖 · 14시 직사광 · 모의 수심 10cm 이상',
          'Beyond 150 m of bus stops · 14:00 sun · simulated depth ≥10 cm',
          'バス停から150 m以上・14時の直射日光・計算上の水深10 cm以上',
        ) +
        '</p>' +
        [2, 3]
          .map(
            (n) =>
              '<span style="color:' +
              palette[n === 2 ? 1 : 3] +
              '">' +
              n +
              t('개 조건 ', ' gaps ', 'つの条件 ') +
              m(lengthOf(pts.filter((p) => engine.risk.get(p).n === n))) +
              '</span>',
          )
          .join(' / ') +
        (hit
          ? '<p>' +
            t('최다 겹침 100m 격자 · ', 'Top 100 m cell · ', '最も重なる100 m格子・') +
            zones[zone(hit.points[0])] +
            ' · ' +
            m(hit.m) +
            '</p>'
          : '')
    } else {
      const tank = r.sites.find((s) => s.mode === 4)
      const wetGain = tank
        ? input.points.reduce((sum, p) => {
            const k = input.b.index(p)
            return (
              sum +
              (engine.base.depth[k] >= 0.1 &&
              engine.base.depth[k] - r.depth[k] >= 0.01
                ? p.m
                : 0)
            )
          }, 0)
        : 0
      const counts = names
        .map((v, i) => [v, r.sites.filter((s) => s.mode === i).length])
        .filter(([, n]) => n)
      const riskLength = lengthOf(
        r.links
          .filter((l) => l.count && engine.risk.get(l.p).n >= 2)
          .map((l) => l.p),
      )
      $('Findings').innerHTML =
        `<b>${goals[goal]} · ${r.cost} / ${$('LimitValue').value} pt</b>
 <p>${reasons[goal]}</p>
 <strong>${t('개선 ', 'Gain ', '改善 ')}${m(r.gain)}</strong><br>${t('이 시설들로 조건이 나아진 길의 길이', 'Length of path improved by these sites', 'これらの施設で条件がよくなった道の長さ')}<br>${t('취약 구간 중 개선 ', 'Within gaps ', '弱い区間のうち改善 ')}${m(riskLength)}<br>${t('네 구역 개선율의 최대 차이 ', 'Widest gap between the four areas ', '4区域の改善率の最大差 ')}${gapOf(r)}
 <p>${tank ? t('설치 지점 최대 수심 ', 'Tank cell peak ', '設置地点の最高水深 ') + [engine.base.depth, r.depth].map((d) => (d[tank.k] * 100).toFixed(1)).join(' → ') + ' cm<br>' + t('침수 구간 중 1cm 이상 감소 ', 'Wet paths down ≥1 cm ', '浸水区間のうち1 cm以上減少 ') + m(wetGain) + '<br>' : ''}${counts.map(([v, n]) => v + ' × ' + n).join(' · ')}</p>
 ${r.rows.map((q, i) => '<div class="pfBar">' + zones[i] + ' <meter min="0" max="' + (q.total || 1) + '" value="' + q.gain + '"></meter> ' + (q.total ? ((100 * q.gain) / q.total).toFixed(1) + '%' : '—') + '</div>').join('')}`
    }
    paint()
  }
  function calculate() {
    plans = [...engine.plans(+$('LimitValue').value), engine.base]
    zoomed = false
    refreshAdvice()
  }
  function advise() {
    selectedGroup = focus = null
    before = night = riskView = split = zoomed = false
    goal = 0
    panel.hidden = true
    advice.hidden = false
    advice.scrollTop = 0
    $('LimitValue').value = project.budget
    $('Left').value = 0
    $('Right').value = 1
    engine ??= recommendations(input, model, solve)
    calculate()
  }
  function exitAdvice() {
    riskView = split = zoomed = false
    focus = side = null
    advice.hidden = pair.hidden = true
    panel.hidden = false
    drawUI()
  }
  $('SuggestMix').onclick = advise
  $('Return').onclick = exitAdvice
  $('LimitValue').onchange = calculate
  for (let i = 0; i < 3; i++)
    $('Goal' + i).onclick = () => {
      goal = i
      riskView = zoomed = false
      refreshAdvice()
    }
  $('Split').onclick = () => {
    split = !split
    riskView = zoomed = false
    refreshAdvice()
  }
  $('Risk').onclick = () => {
    riskView = !riskView
    split = zoomed = false
    refreshAdvice()
  }
  $('Zoom').onclick = () => {
    zoomed = !zoomed
    refreshAdvice()
  }
  for (const id of ['Left', 'Right'])
    $(id).onchange = () => {
      if ($('Left').value === $('Right').value)
        $(id === 'Left' ? 'Right' : 'Left').value = (+$(id).value + 1) % 4
      refreshAdvice()
    }
  $('Use').onclick = () => {
    exitAdvice()
    apply(plans[goal].sites, +$('LimitValue').value)
  }
  $('Brief').onclick = () => movie(false, true)
  $('Record').onclick = () => movie(true, true)

  const groupOf = ({ flags }) =>
    flags
      .map((v, i) => (v ? [names[0], ...names.slice(2)][i] : null))
      .filter(Boolean)
      .join(' + ')
  function inspect(group) {
    selectedGroup = group
    focus = group ? { ...group.p, progress: 0.83 } : null
    before = false
    drawUI(
      group
        ? t(
            '금색 선은 선택한 조합입니다.',
            'Gold shows this combination.',
            '金色の線は選んだ組み合わせです。',
          )
        : normal(),
    )
  }
  const normal = () =>
    t(
      '시설 선택 후 모형을 누르세요. 목록에서 개별 삭제할 수 있습니다.',
      'Choose a tool, tap the model. Remove sites below.',
      '施設を選んで模型を押してください。一覧から1つずつ削除できます。',
    )
  function drawUI(msg = normal()) {
    const { gain, multi, loss, mixed, cost, rows, sites, totals } = output
    const groups = new Map()
    for (const l of output.links)
      if (l.count > 1) {
        const key = groupOf(l)
        if (!groups.has(key)) groups.set(key, { key, p: l.p, m: 0 })
        groups.get(key).m += l.p.m
      }
    $('Group').replaceChildren()
    if (groups.size) {
      const title = document.createElement('button')
      title.id = 'pfInspect'
      title.textContent = selectedGroup
        ? t('전체 보기 ↗', 'Overview ↗', '全体を見る ↗')
        : t('◆ 복합 구간 확대', '◆ Explore overlap', '◆ 重なる区間を拡大')
      const ranked = [...groups.values()].sort((a, b) => b.m - a.m)
      title.onclick = () => inspect(selectedGroup ? null : ranked[0])
      $('Group').append(title)
      if (selectedGroup)
        for (const group of ranked) {
          const b = document.createElement('button')
          b.textContent = group.key + ' · ' + m(group.m)
          b.setAttribute('aria-pressed', group.key === selectedGroup.key)
          b.onclick = () => inspect(group)
          $('Group').append(b)
        }
    }

    $('Summary').innerHTML =
      `<b>${t('개선 보행로', 'Improved paths', '改善した歩道')} · ${m(gain)}</b><br><span>◆ ${t('복합', 'Multiple', '複合')} ${m(multi)}</span>　<em>− ${t('손실', 'Loss', '悪化')} ${m(loss)}</em>${mixed ? ' · ' + t('득실 동시 ', 'Mixed ', '改善と悪化が両方 ') + m(mixed) : ''}`
    $('Spend').textContent = cost + ' / ' + project.budget + ' pt'
    $('Cap').value = project.budget
    $('Old').hidden = tool !== 1
    $('Undo').disabled = !history.length
    for (const id of ['Clear', 'Play', 'Film']) $(id).disabled = !sites.length
    names.forEach((_, i) => $(i).setAttribute('aria-pressed', i === tool))
    for (const [k, v] of [
      ['Night', night],
      ['Base', before],
      ['After', !before],
    ])
      $(k).setAttribute('aria-pressed', v)
    $('Tip').textContent = msg
    const rates = rows
      .filter((r) => r.total)
      .map((r) => (100 * r.gain) / r.total)
    $('Zones').innerHTML =
      '<b>' +
      t('구역별 배정 · 개선율', 'Allocation · coverage', '区域ごとの配分・改善率') +
      (rates.length > 1
        ? t(' · 격차 ', ' · gap ', ' ・格差 ') +
          (Math.max(...rates) - Math.min(...rates)).toFixed(1) +
          t('%p', ' pp', 'ポイント')
        : '') +
      '</b>' +
      rows
        .map(
          (r, i) =>
            `<div>${zones[i]} <meter aria-label="${zones[i]}" value="${r.gain}" max="${r.total || 1}"></meter> ${r.cost} pt · ${r.total ? ((100 * r.gain) / r.total).toFixed(1) + '%' : '—'}</div>`,
        )
        .join('')
    $('List').innerHTML =
      '<p>' +
      totals
        .map((v, i) => [names[0], ...names.slice(2)][i] + ' ' + m(v))
        .join(' · ') +
      '</p>'
    sites.forEach((s, i) => {
      const b = document.createElement('button')
      b.textContent =
        i + 1 + ' ' + names[s.mode] + ' · ' + zones[zone(s)] + ' ×'
      b.onclick = () => apply(sites.filter((_, j) => j !== i))
      $('List').append(b)
    })
    visible = before
      ? solve([])
      : selectedGroup
        ? {
            ...output,
            links: output.links.filter((l) => groupOf(l) === selectedGroup.key),
            multi: selectedGroup.m,
            loss: 0,
          }
        : output
    paint()
  }
  function apply(sites, budget = project.budget) {
    try {
      const next = validate(input, model, { ...project, sites, budget })
      history.push(project)
      if (history.length > 40) history.shift()
      selectedGroup = focus = null
      project = next
      output = solve(project.sites)
      before = false
    } catch {
      $('Cap').value = project.budget
      $('Tip').textContent = t(
        '예산과 중복 위치, 이전할 정류장을 확인하세요.',
        'Check budget, duplicate sites or relocated stop.',
        '予算、重なる位置、移すバス停を確認してください。',
      )
      return
    }
    drawUI()
  }
  names.forEach(
    (_, i) =>
      ($(i).onclick = () => {
        tool = i
        drawUI(names[i] + ' · ' + t(
          '모형을 눌러 추가',
          'Tap model to add',
          '模型を押して追加',
        ))
      }),
  )
  $('Cap').onchange = () => apply(project.sites, +$('Cap').value)
  $('Clear').onclick = () => apply([])
  $('Undo').onclick = () => {
    selectedGroup = focus = null
    project = history.pop()
    output = solve(project.sites)
    before = false
    drawUI()
  }
  $('Base').onclick = () => {
    before = true
    drawUI()
  }
  $('After').onclick = () => {
    before = false
    drawUI()
  }
  $('Night').onclick = () => {
    night = !night
    drawUI()
  }
  $('Save').onclick = () => {
    try {
      if (
        localStorage.getItem(key) &&
        !confirm(t(
          '저장된 복합안을 교체할까요?',
          'Replace saved portfolio?',
          '保存した複合案を置き換えますか？',
        ))
      )
        return
      localStorage.setItem(key, JSON.stringify(project))
      $('Tip').textContent = t(
        '이 기기에 복합안 저장 완료',
        'Saved on this device',
        'この端末に複合案を保存しました',
      )
    } catch {
      $('Tip').textContent = t(
        '저장 권한 확인',
        'Storage unavailable',
        '保存の許可を確認してください',
      )
    }
  }
  $('Load').onclick = () => {
    try {
      const next = validate(input, model, JSON.parse(localStorage.getItem(key)))
      apply(next.sites, next.budget)
    } catch {
      $('Tip').textContent = t(
        '유효한 저장본이 없습니다.',
        'No valid local project.',
        '有効な保存データがありません。',
      )
    }
  }
  function pointer(e, target) {
    if (!advice.hidden) return
    if (playing) return
    if (e.type === 'pointerdown')
      down = down ? null : [e.clientX, e.clientY, e.pointerId]
    if (e.type === 'pointercancel') down = null
    if (e.type !== 'pointerup' || !down || down[2] !== e.pointerId) return
    const [x, y] = down
    down = null
    if (Math.hypot(x - e.clientX, y - e.clientY) > 6) return
    try {
      const s = placement(input, model, tool, target(e), $('Old').selectedIndex)
      apply([...project.sites, s])
    } catch {
      $('Tip').textContent = t(
        '모형 안의 육지를 선택하세요.',
        'Choose land within the model.',
        '模型の中の陸地を選んでください。',
      )
    }
  }
  function open(config) {
    selectedGroup = focus = null
    input = config
    model = impactModel(input)
    solve = portfolio(input, model)
    key = 'open-city.mix.1.' + input.id
    const stop = model.suggest(0)
    const center = stop.gain.length
      ? stop.gain.reduce((a, p) =>
          dist(a, stop.site) < dist(p, stop.site) ? a : p,
        )
      : input.points[0]
    const market = model.suggest(2)
    const sites = [
      placement(input, model, 0, stop.site),
      placement(input, model, 2, market.site),
      placement(input, model, 3, center),
      placement(input, model, 5, center),
    ]
    project = { id: input.id, version: 1, budget: 120, sites }
    tool = 4
    night = before = false
    history = []
    down = null
    output = solve(sites)
    $('Old').replaceChildren(
      ...model.stops.map(
        (s, i) => new Option(i + 1 + ' · ' + (s.name || s.ref), i),
      ),
    )
    panel.hidden = false
    ui.classList.add('mixMode')
    panel.scrollTop = 0
    drawUI(
      t(
        '예시 4곳 · 저류조를 추가하거나 시설을 선택하세요.',
        'Four example sites. Tap to add a tank or choose a tool.',
        '例の4か所です。貯留槽を追加するか、施設を選んでください。',
      ),
    )
  }
  function draw(layer, pieces) {
    const { sites, links } = visible
    if (
      !side &&
      (advice.hidden && !briefing ? output.sites : sites).some(
        (s) => s.mode < 2,
      )
    ) {
      for (const seg of model.segments)
        layer.line(...seg, 2, [0.18, 0.45, 0.76], 4)
      model.stops.forEach((p, i) => {
        if (!sites.some((s) => s.old === i))
          layer.dot(p.x, p.z, 9, [0.4, 0.8, 1], 6)
      })
    }
    if (
      !side &&
      (playing || !advice.hidden ? sites : output.sites).some(
        (s) => s.mode === 4,
      )
    )
      for (const c of input.b.cells) {
        const d = visible.depth[c.k]
        if (d > 0.006)
          pieces.water(c, input.b.step * 0.98, waterHeight(d), d >= 0.1)
      }
    for (const { p, count, lost } of links) {
      layer.line(
        p.x - p.dx / 2,
        p.z - p.dz / 2,
        p.x + p.dx / 2,
        p.z + p.dz / 2,
        count > 1 ? 12 : 7,
        lost ? [1, 0.14, 0.23] : count > 1 ? [1, 0.67, 0.05] : [0.05, 1, 0.68],
        9,
      )
    }
    for (const s of sites) {
      if (s.mode < 2) {
        pieces.busStop(s.x, s.z)
        if (s.mode === 1) {
          const o = model.stops[s.old]
          layer.pin(o.x, o.z, [1, 0.2, 0.16])
        }
      }
      if (s.mode === 2) {
        const walk = visible.walks.get(s)
        walk.forEach((p, i) => {
          if (i % 16 === 0) pieces.stall(p)
          else if (i % 5 === 0) pieces.person(p.x, p.z, [1, 0.53, 0.16])
        })
      }
      if (s.mode === 3 || s.mode === 4)
        pieces.mark(s, s.mode === 3 ? 'shade' : 'flood', true, false)
      if (s.mode === 5) pieces.lamp(s.x, s.z)
    }
  }
  const colors = ['#56ffd1', '#ffd461', '#ff6776', '#ff95ed']
  function overlay(ctx, w, h) {
    if (side) {
      tint(ctx, w, h, side)
      const first = visible.sites[0]
      if (first)
        highlight(
          ctx,
          w,
          h,
          first,
          t('1순위 · ', 'First · ', '1位・') + names[first.mode],
          side[1][1],
        )
      return
    }
    if (!advice.hidden || briefing) {
      if ((riskView && !briefing) || visible === engine.base) {
        const pts = engine.clusters.flatMap((c) => c.points)
        tint(ctx, w, h, [
          [pts.filter((p) => engine.risk.get(p).n === 2), palette[1], 4],
          [pts.filter((p) => engine.risk.get(p).n === 3), palette[3], 6],
        ])
        const peak = engine.clusters[0]
        if (peak)
          highlight(
            ctx,
            w,
            h,
            peak.points[0],
            t('집중 구간 ', 'Hotspot ', '混雑区間 ') + m(peak.m),
            palette[1],
          )
      } else {
        tint(ctx, w, h, [
          [
            visible.links.filter((l) => l.count === 1).map((l) => l.p),
            palette[0],
            4,
          ],
          [
            visible.links.filter((l) => l.count > 1).map((l) => l.p),
            palette[1],
            6,
          ],
        ])
        const first = visible.sites[0]
        if (first)
          highlight(
            ctx,
            w,
            h,
            first,
            t('1순위 · ', 'First · ', '1位・') + names[first.mode],
            palette[0],
          )
      }
      return
    }
    const project = (p, y = 6) => {
      const v = new Vector3(p.x, y, p.z).project(cam)
      return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]
    }
    ctx.save()
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      for (const { p, count, lost } of visible.links) {
        if ((lost ? (count ? 3 : 2) : count > 1 ? 1 : 0) !== i) continue
        ctx.moveTo(...project({ x: p.x - p.dx / 2, z: p.z - p.dz / 2 }))
        ctx.lineTo(...project({ x: p.x + p.dx / 2, z: p.z + p.dz / 2 }))
      }
      ctx.lineCap = 'round'
      ctx.strokeStyle = colors[i]
      ctx.lineWidth = i === 1 ? 5 : 3
      ctx.globalAlpha = 0.86
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    const used = []
    if (night || clock > 8)
      for (const s of visible.sites.filter((s) => s.mode === 5)) {
        const [x, y] = project(s, 24)
        const g = ctx.createRadialGradient(x, y, 0, x, y, 45)
        g.addColorStop(0, '#fff1adcf')
        g.addColorStop(0.35, '#ffbc5959')
        g.addColorStop(1, '#ffab4300')
        ctx.fillStyle = g
        ctx.fillRect(x - 45, y - 45, 90, 90)
      }

    const compact = !playing && w < 720 && h > 520
    const labels = []
    function tag(p, label, color, slot) {
      const [x, y] = project(p, 10)
      if (x < 0 || x > w || y < 0 || y > h) return
      ctx.font = 'bold 12px system-ui'
      const size = ctx.measureText(label).width + 16
      const rail = compact && slot !== undefined
      const columns = Math.min(
        Math.max(1, Math.floor(w / 91)),
        visible.sites.length,
      )
      const a = Math.max(
        size / 2 + 4,
        Math.min(
          w - size / 2 - 4,
          rail ? (w * ((slot % columns) + 0.5)) / columns : x,
        ),
      )
      let b = rail
        ? Math.max(30, h * 0.17 - Math.floor(slot / columns) * 28)
        : Math.max(18, y - (compact ? 56 : 34))
      for (
        let j = 0;
        j < 12 &&
        used.some(
          (q) =>
            Math.abs(q.b - b) < 25 &&
            Math.abs(q.a - a) < (size + q.size) / 2 + 2,
        );
        j++
      )
        b += 26
      if (b > h - 15 || (!playing && w < 1050 && h > 520 && b > h * 0.59))
        return
      used.push({ a, b, size })
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(a, b)
      ctx.strokeStyle = color
      ctx.lineWidth = rail ? 1 : 1.6
      ctx.globalAlpha = rail ? 0.59 : 1
      ctx.stroke()
      ctx.globalAlpha = 1
      labels.push(() => {
        ctx.beginPath()
        ctx.roundRect(a - size / 2, b - 11, size, 22, 9)
        ctx.fillStyle = '#082438'
        ctx.fill()
        ctx.stroke()
        ctx.textAlign = 'center'
        ctx.fillStyle = color
        ctx.fillText(label, a, b + 4)
      })
    }
    const multi = visible.links.find((l) => l.count >= 2)
    if (multi)
      tag(
        multi.p,
        '◆ ' +
          (selectedGroup ? selectedGroup.key + ' ' : t(
            '복합 ',
            'Overlap ',
            '重なり ',
          )) +
          m(visible.multi),
        colors[1],
      )
    if (!selectedGroup)
      visible.sites
        .map((s, i) => ({ s, i, x: project(s)[0] }))
        .sort((a, b) => (compact ? a.x - b.x : 0))
        .forEach(({ s, i }, slot) => {
          if (
            !compact ||
            slot <
              Math.max(1, Math.floor(w / 91)) *
                Math.max(1, Math.floor((h * 0.15) / 28))
          )
            tag(s, i + 1 + ' ' + names[s.mode], colors[0], slot)
        })
    if (visible.loss)
      tag(
        visible.links.find((l) => l.lost).p,
        '− ' + m(visible.loss),
        colors[2],
      )
    labels.forEach((draw) => draw())
    ctx.restore()
  }
  const stop = document.createElement('button')
  stop.id = 'pfStop'
  stop.hidden = true
  stop.textContent = t('■ 중지', '■ Stop', '■ 停止')
  ui.append(stop)
  const slate = document.createElement('div')
  slate.id = 'pfSlate'
  slate.hidden = true
  ui.append(slate)
  function finish(cancel) {
    playing = false
    cancelAnimationFrame(frame)
    focus = null
    clock = 0
    if (recorder) {
      if (cancel) recorder.ondataavailable = null
      if (recorder.state !== 'inactive') recorder.stop()
      recorder.stream.getTracks().forEach((track) => track.stop())
      recorder = null
    }
    panel.hidden = false
    slate.hidden = stop.hidden = true
  }
  function movie(save, brief = false) {
    selectedGroup = focus = null
    const prevNight = night
    night = false
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 960
    const ctx = canvas.getContext('2d')
    if (save) {
      try {
        if (!window.MediaRecorder?.isTypeSupported('video/webm')) throw Error()
        const stream = canvas.captureStream(24)
        recorder = new MediaRecorder(stream, {
          mimeType: 'video/webm',
          videoBitsPerSecond: 6500000,
        })
        recorder.ondataavailable = (e) => {
          if (!e.data.size) return
          const a = document.createElement('a')
          a.download = brief ? 'Open-City-briefing.webm' : 'Open-City-mix.webm'
          a.href = URL.createObjectURL(e.data)
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        }
        recorder.start()
      } catch {
        finish(true)
        night = prevNight
        if (brief) {
          panel.hidden = true
          refreshAdvice()
          $('Findings').append(
            t(
              '이 브라우저에서는 영상 녹화를 지원하지 않습니다.',
              'Video recording unavailable in this browser.',
              'このブラウザーでは動画を録画できません。',
            ),
          )
          return
        }
        drawUI()
        $('Tip').textContent = t(
          '이 브라우저에서는 녹화를 지원하지 않습니다.',
          'Recording unavailable here.',
          'このブラウザーでは録画できません。',
        )
        return
      }
    }
    briefing = brief
    if (brief) {
      pair.hidden = advice.hidden = true
    }
    const stages = brief ? [engine.base, ...plans.slice(0, 3)] : [solve([])]
    const n = brief ? 3 : Math.min(4, project.sites.length)
    for (let i = 1; !brief && i <= n; i++)
      stages.push(
        i === n
          ? output
          : solve(
              project.sites.slice(0, Math.ceil((i * project.sites.length) / n)),
            ),
      )
    const point = brief
      ? { x: 0, z: 0 }
      : output.links.find((l) => l.count > 1)?.p || project.sites[0]
    playing = true
    panel.hidden = true
    slate.hidden = stop.hidden = false
    const start = performance.now()
    const end = (cancel) => {
      finish(cancel)
      night = prevNight
      if (brief) {
        briefing = false
        panel.hidden = true
        advice.hidden = false
        refreshAdvice()
      } else drawUI()
    }
    stop.onclick = () => end(true)
    const tick = (now) => {
      if (!playing) return
      const f = Math.max(0, Math.min(1, (now - start) / 12000))
      clock = f * 12
      const index = Math.min(n, Math.floor(f * (brief ? 4 : n + 2)))
      visible = stages[index]
      const ease = Math.sin(Math.PI * f) ** 2
      focus = {
        x: point.x,
        z: point.z,
        progress: brief ? 0.11 * Math.sin(Math.PI * 4 * f) ** 2 : ease * 0.69,
        orbit: (f - 0.5) * (brief ? 0.3 : 0.84),
      }
      stage =
        (index === 0
          ? t('현재', 'Before', '現在')
          : index === n
            ? t('복합안', 'Combined', '複合案')
            : t('단계 ', 'Stage ', '段階 ') + index) +
        '  ·  ' +
        t('개선 ', 'Gain ', '改善 ') +
        m(visible.gain) +
        '  ·  ◆ ' +
        m(visible.multi)
      if (brief)
        stage = index
          ? goals[index - 1] +
            ' · ' +
            visible.cost +
            ' pt · ' +
            t('개선 ', 'Gain ', '改善 ') +
            m(visible.gain) +
            ' · ' +
            t('격차 ', 'Gap ', '格差 ') +
            gapOf(visible)
          : t('취약 구간 · ', 'Gaps · ', '弱い区間・') +
            m(engine.clusters.reduce((n, c) => n + c.m, 0))
      slate.textContent = stage
      paint()
      if (save) {
        ctx.drawImage(capture(true), 0, 0, 960, 960)
        ctx.fillStyle = '#072331ef'
        ctx.fillRect(0, 848, 960, 112)
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 25px system-ui'
        ctx.fillText(name + '   /   ' + stage, 25, 887, 910)
        ctx.font = '17px system-ui'
        ctx.fillStyle = '#a2f4db'
        ctx.fillText(
          brief
            ? index
              ? reasons[index - 1]
              : t(
                  '주황 두 조건 / 빨강 세 조건 · 교통, 직사광, 침수',
                  'Orange two gaps / red three · transit, sun, flood',
                  'オレンジ＝2つの条件／赤＝3つの条件・交通、直射日光、浸水',
                )
            : t(
                '가상 실험 · 민트 개선 / 금색 복합 / 빨강 손실',
                'Scenario · mint gains / gold overlap / red loss',
                '仮の実験・ミント＝改善／金色＝複合／赤＝悪化',
              ) +
                '   ·   ' +
                visible.cost +
                ' pt',
          25,
          918,
          910,
        )
        ctx.font = '13px system-ui'
        ctx.fillText(
          'Open City  ·  © OpenStreetMap contributors / ODbL  ·  Mapzen  ·  USGS  ·  OpenFreeMap  ·  © OpenMapTiles',
          25,
          944,
        )
      }
      if (f < 1) frame = requestAnimationFrame(tick)
      else end(false)
    }
    frame = requestAnimationFrame(tick)
  }
  $('Play').onclick = () => movie(false)
  $('Film').onclick = () => movie(true)
  function close() {
    if (playing) finish(true)
    selectedGroup = focus = null
    engine = plans = side = null
    briefing = false
    advice.hidden = pair.hidden = true
    input = null
    model = null
    solve = null
    output = visible = null
    panel.hidden = true
    ui.classList.remove('mixMode', 'mixGuided')
  }
  $('Back').onclick = () => {
    close()
    paint()
  }
  return {
    open,
    advise,
    close,
    pointer,
    draw,
    overlay,
    get active() {
      return !!input
    },
    get focus() {
      return focus
    },
    get clock() {
      return clock
    },
    get hour() {
      return playing
        ? 14 + Math.round(((clock * 2) / 3) * 4) / 4
        : night
          ? 22
          : 14
    },
  }
}
