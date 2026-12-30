import { trial } from './cellTrial.js'
import { dist } from './access.js'
import { hitsAt } from './diagnosis.js'

const samples = (plan) =>
  plan.segments
    .filter((s) => s.before)
    .sort((a, b) => Number(a.after) - Number(b.after))
const m = (v) => (v == null ? '—' : (v / 1000).toFixed(1) + ' m')
export function roleReview({
  box,
  t,
  points,
  settings,
  trialTank,
  diagnosis,
  places,
  initial,
  paint,
  route,
  when,
}) {
  const cells = diagnosis.top
  const names = t(
    ['정류장', '그늘막', '저류조'],
    ['Stop', 'Canopy', 'Tank'],
    ['バス停', '日よけ', '貯留槽'],
  )
  const metric = t(
    ['교통 공백', '직사광', '모의 침수'],
    ['Transit gap', 'Sun exposure', 'Flood exposure'],
    ['交通の空白', '直射日光', '計算上の浸水'],
  )
  const assumptions = t(
    ['직선 150 m', '반경 6 m', '500 m³'],
    ['150 m radius', '6 m radius', '500 m³'],
    ['直線 150 m', '半径 6 m', '500 m³'],
  )
  const reasons = {
    missing: t('자료 없음', 'Missing data', '資料なし'),
    clear: t('대상 구간 없음', 'No affected paths', '該当する区間なし'),
    blocked: t('설치 후보 없음', 'No eligible site', '設置候補なし'),
    error: t('계산 실패', 'Calculation failed', '計算に失敗しました'),
  }
  const roleNames = t(
    ['관리자 · 정책 비교', '보행자 · 현장 탐색'],
    ['Planner · Compare', 'Pedestrian · Explore'],
    ['管理者・政策を比較', '歩行者・現地を見る'],
  )
  const root = document.createElement('article')
  root.id = 'roleReview'
  box.append(root)
  const $ = (id) => root.querySelector('#rr' + id)
  let state = {
      index: 0,
      kind: 1,
      after: true,
      field: initial === 'field',
      point: 0,
    },
    history = []
  const cache = new Map()
  function scenarios(row) {
    if (!cache.has(row.id)) {
      cache.set(
        row.id,
        names.map((_, k) => {
          try {
            return trial(points, row, settings, k, trialTank)
          } catch {
            return { error: 'error' }
          }
        }),
      )
    }
    return cache.get(row.id)
  }
  root.innerHTML = `<div class="rrSwitch">${roleNames.map((label, i) => '<button data-perspective="' + i + '">' + label + '</button>').join('')}</div>
 <a style="display:block;padding:10px;color:inherit" href="?role=desk&scale=100&city=${["sel","tyo","nyc","sin"].includes(location.hash.split("/")[3]) ? location.hash.split("/")[3] : "sel"}">${t("가상 단지 → 건물 찾기", "Demo campus → Find building (KO)", '仮の団地 → 建物を探す（韓国語）')}</a>
 <div class="rrMeta"><b>${t('모의 분석', 'Simulation', '模擬分析')}</b> ${t('저장된 지도 · 실시간 연동 없음', 'Map snapshot · no live feed', '保存した地図・リアルタイム連動なし')}</div>
 <div class="rrLine"><label for="rrCell">${t('검토 구역', 'Review area', '確認する区域')}</label><select id="rrCell">${cells.map((c, i) => '<option value="' + i + '">' + (i + 1) + t('순위 · 격자 ', ' · Cell ', '位・格子 ') + '#' + c.id + '</option>').join('')}</select></div>
 <div id="rrBody"></div>
 <div class="rrDock"><div class="rrLine"><button id="rrBefore">${t('변경 전', 'Before', '変更前')}</button><button id="rrAfter">${t('변경 후', 'After', '変更後')}</button><button id="rrUndo">${t('↶ 되돌리기', '↶ Undo', '↶ 元に戻す')}</button></div>
 <div id="rrSteps" class="rrLine"><button id="rrPrev">${t('← 이전 지점', '← Previous', '← 前の地点')}</button><button id="rrNext">${t('다음 지점 →', 'Next point →', '次の地点 →')}</button></div><button id="rrWalk">${t('선택한 대안을 보행자 시점으로 보기 →', 'Explore as a pedestrian →', '選んだ案を歩行者の視点で見る →')}</button></div>
 <div id="rrAnnounce" role="status" class="rrSr"></div>`
  const body = $('Body')
  const buttons = [...root.querySelectorAll('[data-perspective]')]
  if (!cells.length) {
    root.innerHTML =
      '<h2>' +
      t('비교 가능한 격자가 없습니다', 'No eligible cells', '比較できる格子がありません') +
      '</h2><p>' +
      t(
        '도시 요약에서 조건을 확인하거나 다른 지역을 선택하세요.',
        'Review the overview or choose another district.',
        '街の要約で条件を確かめるか、別の地域を選んでください。',
      ) +
      '</p>'
    return null
  }
  function chooseDefault() {
    const plans = scenarios(cells[state.index])
    if (!plans[state.kind] || plans[state.kind].error)
      state.kind = plans.findIndex((x) => !x.error)
    state.point = 0
  }
  function change(patch, reset = false) {
    if (Object.keys(patch).every((k) => state[k] === patch[k])) return
    if (history.length >= 50) history.shift()
    history.push({ ...state })
    Object.assign(state, patch)
    if (reset) chooseDefault()
    draw()
  }
  buttons.forEach((b, i) => (b.onclick = () => change({ field: !!i })))
  $('Cell').onchange = () => change({ index: +$('Cell').value }, true)
  $('Before').onclick = () => change({ after: false })
  $('After').onclick = () => change({ after: true })
  $('Walk').onclick = () => {
    change({ field: true })
    $('Next').focus({ preventScroll: true })
  }
  $('Undo').onclick = () => {
    if (history.length) {
      state = history.pop()
      draw()
    }
  }
  $('Prev').onclick = () => change({ point: state.point - 1 })
  $('Next').onclick = () => change({ point: state.point + 1 })
  let spreadOpen = false
  function showSpread(body, kind) {
    const panel = body.querySelector('#rrSpread')
    function populate() {
      if (!panel.open || panel.querySelector('button')) return
      const rows = cells.map((cell, i) => {
        const plan = scenarios(cell)[kind]
        const button = document.createElement('button')
        button.style.cssText = 'width:100%;height:auto;min-height:44px;white-space:normal;text-align:left;margin:3px 0'
        button.disabled = !!plan.error
        button.setAttribute('aria-pressed', String(i === state.index))
        button.textContent = '#' + cell.id + ' · '
        if (plan.error) {
          button.textContent += reasons[plan.error]
          return { button }
        }
        const gain = 100 * (cell.overlap - plan.after.overlap) / cell.total
        button.textContent += m(cell.overlap) + ' → ' + m(plan.after.overlap) +
          ' · ' + gain.toFixed(1) + t('%p', ' pp', 'ポイント')
        button.dataset.gain = gain
        button.onclick = () => change({ index: i, point: 0, after: true })
        return { button, gain }
      })
      const values = rows.map(r => r.gain).filter(Number.isFinite)
      const summary = document.createElement('div')
      summary.className = 'rrSub'
      summary.textContent = t(
        '각 격자에 따로 적용 · 전체 보행로 중 복합 취약 비중 감소 · 음수는 악화',
        'Independent placements · reduction in share of paths with overlapping risks · negative means worse',
        '各格子に別々に適用・歩道全体のうち重なる弱点の割合の減少・マイナスは悪化',
      )
      const gap = document.createElement('b')
      gap.textContent = values.length < 2
        ? t('비교 가능한 격자 부족', 'Too few comparable cells', '比較できる格子が不足')
        : t('최대·최소 차이 ', 'Range ', '最大と最小の差 ') +
          (Math.max(...values) - Math.min(...values)).toFixed(1) +
            t('%p', ' pp', 'ポイント')
      panel.append(summary, gap, ...rows.map(r => r.button))
    }
    panel.ontoggle = () => {
      if (!panel.isConnected) return
      spreadOpen = panel.open
      populate()
    }
    panel.open = spreadOpen
    populate()
  }
  function draw() {
    const { index, kind, field, after, point } = state
    root.dataset.mode = field ? 'field' : 'manage'
    const row = cells[index],
      plans = scenarios(row),
      plan = plans[kind]
    const active = document.activeElement?.dataset?.pick
    route(field ? 'field' : 'manage')
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', field === !!i))
    $('Cell').value = index
    $('Undo').disabled = !history.length
    $('Steps').hidden = !field || !plan
    $('Walk').hidden = field || !plan
    $('Before').disabled = $('After').disabled = !plan
    $('Before').setAttribute('aria-pressed', !after)
    $('After').setAttribute('aria-pressed', after)
    const phase = after ? t('변경 후', 'After', '変更後') : t('변경 전', 'Before', '変更前')
    const station = plan && samples(plan)
    const sample = station?.[point]
    const pick = (i, label) =>
      '<button data-pick="' +
      i +
      '" aria-pressed="' +
      (kind === i) +
      '" ' +
      (plans[i].error ? 'disabled' : '') +
      '>' +
      label +
      '</button>'
    const choices = names
      .map((name, i) => {
        const p = plans[i]
        if (p.error) return pick(i, '<b>' + name + '</b> · ' + reasons[p.error])
        const bar = (v, cls) =>
          '<i class="' +
          cls +
          '" style="width:' +
          (100 * v) / row.total +
          '%"></i>'
        return pick(
          i,
          '<span><b>' +
            name +
            ' · ' +
            assumptions[i] +
            '</b><strong>' +
            m(row.overlap) +
            ' → ' +
            m(p.after.overlap) +
            '</strong></span><span class="rrBars" aria-hidden="true">' +
            bar(row.overlap, 'old') +
            bar(p.after.overlap, 'new') +
            '</span>',
        )
      })
      .join('')
    if (!plan) {
      body.textContent = t(
        '이 구역에서 비교할 수 있는 대안이 없습니다. 다른 격자를 고르세요.',
        'No applicable option. Choose another cell.',
        'この区域で比べられる案がありません。別の格子を選んでください。',
      )
      body.textContent +=
        ' ' + [...new Set(plans.map((p) => reasons[p.error]))].join(' · ')
      paint(row, null)
      return
    }
    const local = m(row.lengths[kind]) + ' → ' + m(plan.after.lengths[kind])
    const header =
      '<div class="rrKicker">' +
      names[kind] +
      ' · ' +
      assumptions[kind] +
      '　/　' +
      phase +
      '</div>'
    if (!field) {
      body.innerHTML = `<h2>${t('여러 위험이 겹치는 길은 얼마나 줄까요?', 'How much overlap remains?', '重なる弱い区間はどれだけ減りますか？')}</h2>
 <div class="rrSub">${t('두 가지 이상 겹친 보행로 · 전체 ', 'Paths meeting ≥2 conditions · total ', '2つ以上の条件が重なる歩道・全体 ')}${m(row.total)}</div>
 <div class="rrLegend">${t('회색 변경 전 · 청록 변경 후 · 짧을수록 양호', 'Gray before · Teal after · Shorter is better', '灰＝変更前・青緑＝変更後・短いほど良い')}</div><div class="rrOptions">${choices}</div>
 <div class="rrCard">${header}<b>${metric[kind]}　${local}</b>
 <div>${plan.depth ? t('최대 모의 수심 ', 'Peak depth ', '計算上の最高水深 ') + plan.depth.map((v) => v.toFixed(1)).join(' → ') + ' cm' : t('겹침 감소 ', 'Overlap reduction ', '重なりの減少 ') + m(row.overlap - plan.after.overlap)}</div></div>
 <details id="rrSpread"><summary style="padding:12px 0;cursor:pointer">${names[kind]} · ${t('취약 격자별 효과 비교', 'Compare effects across priority cells', '弱い格子ごとの効果を比べる')}</summary></details>
 <div class="rrSub">${when}<br>${t('교통 공백·직사광·침수 시나리오를 비교합니다. 각 대안은 같은 조건에서 독립적으로 계산합니다.', 'Separate transit, sun and flood scenarios. Each option starts from the same baseline.', '交通の空白・直射日光・浸水のシナリオを比べます。各案は同じ条件から別々に計算します。')}</div>`
      showSpread(body, kind)
    } else {
      const { p } = sample
      const nearest = places
        .filter((q) => q.kind === 'transit')
        .sort((a, b) => dist(p, a) - dist(p, b))[0]
      const current = after ? sample.after : sample.before
      const labels = t(
        [
          ['교통 거점 150m 밖', '교통 거점 150m 이내'],
          ['직사광에 노출', '그늘 안'],
          ['침수 기준 이상', '침수 기준 미만'],
        ],
        [
          ['Beyond 150 m of transit', 'Within 150 m of transit'],
          ['In direct sun', 'In shade'],
          ['At or above flood threshold', 'Below flood threshold'],
        ],
        [
          ['交通拠点から150 m以上', '交通拠点から150 m以内'],
          ['直射日光を受ける', '日陰の中'],
          ['浸水基準以上', '浸水基準未満'],
        ],
      )
      const status = labels[kind][current ? 0 : 1]
      const hits = hitsAt(p, settings)
      $('Prev').disabled = !point
      $('Next').disabled = point >= station.length - 1
      body.innerHTML = `<div class="rrLine rrTools">${names.map((name, i) => pick(i, plans[i].error ? name + ' · ' + reasons[plans[i].error] : name)).join('')}</div>
 <div class="rrCard">${header}<h2>${status}</h2><div id="rrNear"></div>
 <div class="rrSub">${t('기존 조건', 'Baseline', '元の条件')} · ${metric.filter((_, i) => hits[i]).join(' · ')}</div></div>
 <label class="rrLine" for="rrSeek"><b>${t('지점 ', 'Point ', '地点 ')}${point + 1} / ${station.length}</b><span>${t('지도 표본 · GPS 미사용', 'Samples · no GPS', '地図の標本・GPSは使いません')}</span></label>
 <input id="rrSeek" type="range" min="0" max="${station.length - 1}" value="${point}" ${station.length < 2 ? 'disabled' : ''}>
 <div class="rrSub">${t('개선 지점부터 표시 · 실제 경로 및 안전 안내 아님', 'Improved points first · not navigation or safety advice', '改善した地点から表示・実際の経路や安全の案内ではありません')}</div>`
      $('Near').textContent = nearest
        ? (nearest.name || t(
            '가까운 기존 교통 거점',
            'Nearest mapped stop',
            '近くにある交通拠点',
          )) +
          t(' 직선 ', ' · ', ' 直線 ') +
          Math.round(dist(p, nearest)) +
          ' m'
        : t('교통 거점 정보 없음', 'No mapped transit', '交通拠点の情報なし')
      $('Seek').onchange = (e) => {
        change({ point: +e.target.value })
        $('Seek').focus({ preventScroll: true })
      }
    }
    body
      .querySelectorAll('[data-pick]')
      .forEach(
        (b) =>
          (b.onclick = () =>
            change({ kind: +b.dataset.pick, point: 0, after: true })),
      )
    if (active)
      body
        .querySelector('[data-pick="' + active + '"]')
        ?.focus({ preventScroll: true })
    $('Announce').textContent = field
      ? $('Body').querySelector('h2').textContent +
        ' ' +
        (point + 1) +
        ' / ' +
        station.length
      : names[kind] + ' ' + phase + ' ' + local
    paint(row, {
      ...plan,
      phase: after ? 'after' : 'before',
      marker: field ? sample.p : null,
    })
  }
  chooseDefault()
  draw()
  return {
    pick(p) {
      const plan = scenarios(cells[state.index])[state.kind]
      if (!state.field || !plan) return
      const list = samples(plan)
      const index = list.reduce(
        (best, s, i) => (dist(p, s.p) < dist(p, list[best].p) ? i : best),
        0,
      )
      change({ point: index })
    },
  }
}
