import { dist, radius } from './access.js'
import { hitsAt, measureCells } from './diagnosis.js'

// Always begin with the same samples and baseline. Never rerank the trial.
export function trial(points, row, settings, kind, trialTank) {
  const value = row.lengths[kind]
  if (value == null) return { error: 'missing' }
  if (!value) return { error: 'clear' }
  const paths = points.filter((p) => p.cell === row.id)
  const targets = paths.filter((p) => hitsAt(p, settings)[kind])
  let site,
    depth,
    next = paths,
    scenario = settings
  if (kind === 2) {
    const tank = trialTank(targets)
    if (!tank) return { error: 'blocked' }
    site = tank.site
    const readings = paths.map(tank.depth)
    depth = [0, 1].map((i) => Math.max(...readings.map((d) => d[i])) * 100)
    scenario = { ...settings, wet: tank.wet }
  } else {
    const reach = kind === 0 ? radius.service : radius.shade
    const score = (q) =>
      targets.reduce(
        (a, p) => a + (dist(p, q) <= reach ? Math.round(p.m * 1000) : 0),
        0,
      )
    site = targets
      .map((p) => ({ p, score: score(p) }))
      .sort((a, b) => b.score - a.score || a.p.x - b.p.x || a.p.z - b.p.z)[0].p
    next = paths.map((p) =>
      dist(p, site) > reach
        ? p
        : kind === 0
          ? { ...p, transit: true }
          : { ...p, added: true },
    )
  }
  const after = measureCells(next, scenario).cells.get(row.id)
  const segments = paths.map((p, i) => ({
    p,
    before: hitsAt(p, settings)[kind],
    after: hitsAt(next[i], scenario)[kind],
  }))
  return { site, after, segments, depth }
}

export function cellTrial(box, points, settings, t, trialTank, render) {
  const form = document.createElement('section')
  form.className = 'cellTrial'
  const text = t(
    ['교통 공백', '직사광', '모의 침수'],
    ['Transit gap', 'Sun exposure', 'Flood'],
    ['交通の空白', '直射日光', '計算上の浸水'],
  )
  const options = t(
    ['정류장 150m', '그늘막 6m', '저류조 500㎥'],
    ['Stop 150m', 'Shade 6m', 'Tank 500m³'],
    ['バス停 150 m', '日よけ 6 m', '貯留槽 500 m³'],
  )
  form.innerHTML = `<strong>${t('이 격자에서 대안 비교', 'Test one change', 'この格子で案を比べる')}</strong>
 <div>${options.map((v, i) => '<button data-alternative="' + i + '">' + v + '</button>').join('')}</div>
 <output role="status"></output>
 <div><button data-phase="before">${t('변경 전', 'Before', '変更前')}</button><button data-phase="after">${t('변경 후', 'After', '変更後')}</button><button data-reset>${t('초기화', 'Reset', '初期化')}</button></div>
 <small>${t('격자 내 가상 시설 1개씩 비교 · 순위 고정 · 실측 아님', 'One hypothetical change per run · fixed ranks · simulation', '格子の中に仮の施設を1つずつ置いて比較・順位は固定・実測ではありません')}</small>`
  const choices = [...form.querySelectorAll('[data-alternative]')]
  const phases = [...form.querySelectorAll('[data-phase]')]
  const output = form.querySelector('output')
  box.querySelector('.screenEvidence').after(form)
  let row, result
  const m = (v) => (v / 1000).toFixed(1) + ' m'
  function phase(which) {
    phases.forEach((b) => {
      b.disabled = !result
      b.setAttribute('aria-pressed', which === b.dataset.phase)
    })
    render(result, which)
  }
  function clear() {
    result = null
    choices.forEach((b) => b.setAttribute('aria-pressed', false))
    phases.forEach((b) => {
      b.disabled = true
      b.setAttribute('aria-pressed', false)
    })
    output.textContent = t('시설을 선택하세요.', 'Choose a facility.', '施設を選んでください。')
  }
  choices.forEach(
    (button, i) =>
      (button.onclick = () => {
        clear()
        button.setAttribute('aria-pressed', true)
        const test = trial(points, row, settings, i, trialTank)
        if (test.error) {
          output.textContent = {
            missing: t('자료 부족으로 비교 불가', 'Insufficient data', '資料不足で比較できません'),
            clear: t(
              '해당 구간이 없어 적용하지 않았습니다.',
              'No affected paths here.',
              '該当する区間がないため、適用していません。',
            ),
            blocked: t(
              '저류조 후보지 또는 남은 설치 슬롯 없음',
              'No eligible site or tank slot',
              '貯留槽の候補地、または設置できる枠がありません',
            ),
          }[test.error]
          render(null)
          return
        }
        result = test
        const { after } = test
        const pair = (a, b) => m(a) + ' → ' + m(b)
        output.textContent =
          '#' +
          row.id +
          ' · ' +
          text[i] +
          ' ' +
          pair(row.lengths[i], after.lengths[i]) +
          '\n' +
          t('겹침 ', 'Overlap ', '重なり ') +
          pair(row.overlap, after.overlap) +
          '\n' +
          (test.depth
            ? t('최대 모의 수심 ', 'Peak depth ', '計算上の最高水深 ') +
              test.depth.map((d) => d.toFixed(1)).join(' → ') +
              ' cm\n'
            : '') +
          (after.lengths[i] === row.lengths[i]
            ? t('해당 길이 변화 없음 · ', 'No length change · ', '該当する長さの変化なし・')
            : '') +
          t(
            '주황 유지 · 민트 개선 · 빨강 악화',
            'Orange remains · mint improved · red worsened',
            'オレンジ＝そのまま・ミント＝改善・赤＝悪化',
          )
        phase('after')
        form.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }),
  )
  phases.forEach((b) => (b.onclick = () => phase(b.dataset.phase)))
  form.querySelector('[data-reset]').onclick = () => {
    clear()
    render(null)
  }
  return (selected) => {
    row = selected
    clear()
  }
}
