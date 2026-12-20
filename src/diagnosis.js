// Compare separate scenarios at identical walking samples. Integer millimetres
// make accumulation independent of iteration order, even for exact ties.
export function hitsAt(p, { transit, sunlight, wet }) {
  return [
    transit && p.transit === false,
    sunlight && !p.shade && !p.added,
    typeof wet === 'function' && wet(p),
  ]
}
export function measureCells(points, settings) {
  const { transit, sunlight, wet } = settings
  const available = [!!transit, !!sunlight, typeof wet === 'function']
  const cells = new Map()
  for (const p of points) {
    const row = cells.get(p.cell) ?? {
      id: p.cell,
      total: 0,
      affected: 0,
      overlap: 0,
      lengths: available.map((a) => (a ? 0 : null)),
      edge: false,
    }
    cells.set(p.cell, row)
    row.edge ||= p.edge
    const mm = Math.round(p.m * 1000)
    row.total += mm
    const hits = hitsAt(p, settings)
    let count = 0
    hits.forEach((hit, i) => {
      if (hit) {
        row.lengths[i] += mm
        count++
      }
    })
    if (count) row.affected += mm
    if (count >= 2) row.overlap += mm
  }
  return { cells, available }
}
export function diagnose(points, settings) {
  const { cells, available } = measureCells(points, settings)
  const eligible = [...cells.values()].filter(
    (r) => !r.edge && r.total >= 20000,
  )
  const ranking = eligible
    .filter((r) => r.affected)
    .sort(
      (a, b) => b.overlap - a.overlap || b.affected - a.affected || a.id - b.id,
    )
  return { available, eligible: eligible.length, top: ranking.slice(0, 3) }
}

export function explain(box, diagnosis, t, focus, conditions) {
  const { top, eligible, available } = diagnosis
  const metres = (v) => (v === null ? '—' : (v / 1000).toFixed(1) + ' m')
  const names = t(
    ['교통 공백', '직사광', '모의 침수'],
    ['Transit gap', 'Sun', 'Flood'],
  )
  const section = document.createElement('section')
  section.className = 'brDiagnosis'
  const add = (tag, text) => {
    const e = document.createElement(tag)
    e.textContent = text
    section.append(e)
    return e
  }
  add(
    'strong',
    t('취약 구간 자동 진단', 'Path screening') +
      ' · ' +
      eligible +
      t('개 격자', ' cells'),
  )
  add(
    'small',
    t(
      '겹침 = 두 조건 이상에 해당하는 길 · 눌러서 확대',
      'Overlap = paths meeting ≥2 conditions · tap to zoom',
    ),
  )
  if (!top.length)
    add(
      'p',
      !eligible || !available.some(Boolean)
        ? t('평가 자료 부족', 'Insufficient data')
        : t(
            '검토 격자 안에 해당 구간 없음',
            'No matching paths in eligible cells',
          ),
    )
  const evidence = document.createElement('div')
  evidence.className = 'screenEvidence'
  evidence.setAttribute('aria-live', 'polite')
  function show(row) {
    for (const b of section.querySelectorAll('[data-cell]'))
      b.setAttribute('aria-pressed', +b.dataset.cell === row.id)
    evidence.textContent =
      '#' +
      row.id +
      ' · ' +
      t('전체 ', 'Total ') +
      metres(row.total) +
      ' · ' +
      t('한 조건 이상 ', 'Any ') +
      metres(row.affected) +
      '\n' +
      row.lengths.map((v, i) => names[i] + ' ' + metres(v)).join(' · ')
  }
  top.forEach((r, i) => {
    const b = add(
      'button',
      i +
        1 +
        '　#' +
        r.id +
        '　' +
        (r.overlap ? t('겹침 ', 'Overlap ') : t('단일 조건 ', 'Single ')) +
        metres(r.overlap || r.affected) +
        '　↗',
    )
    b.dataset.cell = r.id
    b.onclick = () => {
      show(r)
      focus(r.id)
    }
  })
  section.append(evidence)
  if (top.length) show(top[0])
  const details = add('details', '')
  const summary = document.createElement('summary')
  summary.textContent = t('선정 기준과 입력값', 'Method and inputs')
  details.append(
    summary,
    conditions +
      ' · ' +
      t(
        '50m 격자에서 경계 150m 이내 표본이 있거나 보행로가 20m 미만이면 제외합니다. 겹친 길이, 한 조건 이상인 길이가 긴 순으로 정렬하고 동률이면 격자 번호가 작은 순입니다. 교통 거점 직선거리 150m 초과, 직사광, 모의 침수 기준 이상을 서로 다른 시나리오에서 비교합니다. — 는 자료 없음입니다. 동시 발생이나 실제 위험도를 뜻하지 않습니다.',
        '50 m cells exclude those with samples within 150 m of the edge or under 20 m of paths. Sort by overlap, then any affected length, then lowest cell ID. Tests compare transit beyond 150 m straight-line, direct sun and modeled flooding at or above threshold across scenarios. — means unavailable. No inference of simultaneous events or actual risk.',
      ),
  )
  box.querySelector('.brFinding').after(section)
  return (id) => show(top.find((row) => row.id === id))
}
