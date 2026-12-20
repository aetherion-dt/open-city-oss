// All three indicators use the same sampled walking network. Missing data stays null.
export const roles = ['citizen', 'planner', 'response']
export function indicators({ totals, daylight, hasTransit, flood }) {
  const metres = totals.m
  const lengths = [
    hasTransit ? metres - totals.transit : null,
    daylight ? metres - totals.shade - totals.added : null,
    flood.afterM,
  ]
  return lengths.map((v) =>
    v == null || !(metres > 0)
      ? null
      : { m: Math.max(0, v), share: Math.min(1, Math.max(0, v / metres)) },
  )
}
export function concentration(points, test) {
  const sums = [0, 0, 0, 0]
  for (const p of points)
    if (test(p)) sums[(p.z >= 0 ? 2 : 0) + (p.x >= 0 ? 1 : 0)] += p.m
  const m = Math.max(...sums)
  return m > 0 ? { m, quadrant: sums.indexOf(m) } : null
}
export function renderBrief({
  points,
  wet,
  box,
  t,
  role,
  name,
  totals,
  daylight,
  places,
  sites,
  clock,
  flood,
  choose,
  go,
}) {
  const i = roles.indexOf(role),
    stops = places.filter((p) => p.kind === 'transit').length
  const stats = indicators({ totals, daylight, hasTransit: stops > 0, flood })
  const labels = [
    t('시민', 'Citizen'),
    t('도시계획', 'Planning'),
    t('재난관리', 'Emergency'),
  ]
  const metrics = [
    t('교통 거점 150m 밖', 'Beyond 150 m of transit'),
    t('직사광 노출', 'Direct sunlight'),
    t('모의 침수 기준 이상', 'At or above flood threshold'),
  ]
  const questions = [
    t('정류장과 역에서 먼 길은?', 'Which paths are far from transit?'),
    t('그늘막을 어디에 놓을까요?', 'Where could shade help?'),
    t('비가 오면 어디가 막힐까요?', 'Which paths could flood?'),
  ]
  const rain =
    flood.rateMMh +
    ' mm/h × ' +
    flood.hours +
    ' h · ' +
    Math.round(flood.thresholdM * 100) +
    ' cm'
  const notes = [
    t('정류장·지하철 입구 ', 'Mapped transit points ') +
      stops +
      t(
        '곳 기준 직선거리입니다. 지도 밖 시설은 제외합니다.',
        '. Straight-line distance excludes off-map facilities.',
      ),
    clock +
      t(
        ' 기준 건물과 가상 그늘막을 반영합니다. 수목과 구름은 제외합니다.',
        ' · Buildings and trial canopies. Trees and clouds excluded.',
      ),
    rain +
      t(
        ' 가정입니다. 실제 침수 예보나 대피 안내가 아닙니다.',
        ' · Simulation only. Do not use for evacuation.',
      ),
  ]
  const number = (m) => Math.round(m).toLocaleString('en-US') + ' m'
  const pct = (s) => (s.share * 100).toFixed(1) + '%'
  const selected = stats[i]
  const area =
    selected &&
    concentration(
      points,
      [(p) => !p.transit, (p) => !p.shade && !p.added, wet][i],
    )
  const direction =
    area &&
    [
      t('북서쪽', 'NW'),
      t('북동쪽', 'NE'),
      t('남서쪽', 'SW'),
      t('남동쪽', 'SE'),
    ][area.quadrant]
  const finding = area
    ? t(
        '네 구역 중 ' + direction + '에 해당 구간이 가장 깁니다. ',
        direction + ' has the longest affected length of the four quadrants. ',
      ) + number(area.m)
    : selected
      ? t('조건에 해당하는 길이 없습니다.', 'No paths meet this condition.')
      : t('이 조건은 평가할 수 없습니다.', 'Unavailable for this setting.')
  const changes = []
  if (daylight && sites.some((s) => s.type === 'shade')) {
    changes.push(
      t('직사광 노출', 'Sun exposure') +
        '　' +
        number(totals.m - totals.shade) +
        ' → ' +
        number(totals.m - totals.shade - totals.added),
    )
  }
  if (sites.some((s) => s.type === 'cool'))
    changes.push(
      t('가상 쉼터 150m 이내 ', 'Within 150 m of trial centers ') +
        number(totals.cool),
    )
  if (flood.sites.length)
    changes.push(
      t('침수 기준 이상', 'Flood threshold') +
        '　' +
        number(flood.beforeM) +
        ' → ' +
        number(flood.afterM),
    )
  const actions = [
    [
      ['transit', t('교통 공백 살펴보기', 'Inspect transit gaps')],
      ['walk', t('그늘길 비교', 'Compare shade routes')],
      ['public', t('편의시설 찾기', 'Find amenities')],
    ],
    [
      ['shade', t('그늘막 후보지 실험', 'Try a canopy')],
      ['cool', t('쉼터 배치', 'Place a center')],
      ['daily', t('누적 햇빛 보기', 'Sun hours')],
    ],
    [
      ['access', t('우회·고립 비교', 'Check detours')],
      ['rain', t('강우 변경', 'Change rain')],
      ['measure', t('배수 대책', 'Drainage')],
    ],
  ][i]
  if (i === 1 && !daylight)
    actions[0] = ['noon', t('정오의 그늘 보기', 'Review noon shade')]
  if (i === 0 && (!stops || !selected?.m))
    actions[0] = ['places', t('생활시설 살펴보기', 'Explore facilities')]
  if (i === 2 && !selected?.m) actions.unshift(actions.splice(1, 1)[0])
  box.innerHTML = `<div class="brRoles">${labels.map((s, j) => '<button data-role="' + roles[j] + '" aria-pressed="' + (i === j) + '">' + s + '</button>').join('')}</div>
 <div class="brMeta">${name}　/　${t('보행로', 'Paths')} ${(totals.m / 1000).toFixed(1)} km</div>
 <h2>${questions[i]}</h2>
 <div class="brHero"><strong>${selected ? number(selected.m) : '—'}</strong><span>${selected ? pct(selected) : t('자료 없음', 'Unavailable')}</span></div>
 <div class="brCaption">${metrics[i]} · ${notes[i]}</div>
 <div class="brFinding">${area ? '<span class="brCompass" aria-hidden="true">' + [0, 1, 2, 3].map((k) => '<i class="' + (k === area.quadrant ? 'brHot' : '') + '"></i>').join('') + '</span>' : ''}${finding}</div>
 <div class="brActions">${actions.map(([k, label]) => '<button data-task="' + k + '">' + label + ' ↗</button>').join('')}</div>
 <button class="brLocal" data-task="${['local', 'walkzone', 'events'][i]}">${[t('동네 발견 · 노선 · 행사', 'Places, transit & events'), t('도보 5·10·15분 생활권', '5, 10 and 15 min walks'), t('행사 인파·통제 실험', 'Event access & closures')][i]} ↗</button>
 ${changes.length ? '<div class="brChange"><b>' + t('가상 시설 배치 결과', 'Trial measures') + '</b><br>' + changes.join('<br>') + '</div>' : ''}
 <h3>${t('보행로 길이 기준 · 항목을 눌러 비교', 'Share of path length · select to inspect')}</h3>
 ${stats.map((s, j) => '<button class="brMetric" data-view="' + roles[j] + '" aria-pressed="' + (i === j) + '"><span>' + metrics[j] + '</span><b>' + (s ? pct(s) : '—') + '</b><i><em style="width:' + (s ? pct(s) : '0') + '"></em></i></button>').join('')}
 <p>${clock} · ${rain}<br>${t('서로 겹칠 수 있는 구간입니다. 인구 비율이나 실제 위험도를 나타내지 않습니다.', 'Segments may overlap. Shares do not measure population or actual risk.')}</p>`
  for (const el of box.querySelectorAll('[data-role],[data-view]'))
    el.onclick = () => choose(el.dataset.role || el.dataset.view)
  for (const el of box.querySelectorAll('[data-task]'))
    el.onclick = () => go(el.dataset.task)
}
