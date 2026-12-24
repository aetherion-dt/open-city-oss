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
    t('시민', 'Citizen', '住民'),
    t('도시계획', 'Planning', '都市計画'),
    t('재난관리', 'Emergency', '災害管理'),
  ]
  const metrics = [
    t('교통 거점 150m 밖', 'Beyond 150 m of transit', '交通拠点から150 m以上'),
    t('직사광 노출', 'Direct sunlight', '直射日光'),
    t('모의 침수 기준 이상', 'At or above flood threshold', '計算上の浸水基準以上'),
  ]
  const questions = [
    t('정류장과 역에서 먼 길은?', 'Which paths are far from transit?', 'バス停や駅から遠い道は？'),
    t('그늘막을 어디에 놓을까요?', 'Where could shade help?', '日よけをどこに置きますか？'),
    t('비가 오면 어디가 막힐까요?', 'Which paths could flood?', '雨が降るとどこが通れなくなりますか？'),
  ]
  const rain =
    flood.rateMMh +
    ' mm/h × ' +
    flood.hours +
    ' h · ' +
    Math.round(flood.thresholdM * 100) +
    ' cm'
  const notes = [
    t('정류장·지하철 입구 ', 'Mapped transit points ', 'バス停・地下鉄入口 ') +
      stops +
      t(
        '곳 기준 직선거리입니다. 지도 밖 시설은 제외합니다.',
        '. Straight-line distance excludes off-map facilities.',
        'か所からの直線距離です。地図の外の施設は含みません。',
      ),
    clock +
      t(
        ' 기준 건물과 가상 그늘막을 반영합니다. 수목과 구름은 제외합니다.',
        ' · Buildings and trial canopies. Trees and clouds excluded.',
        ' 時点の建物と仮の日よけを反映します。樹木と雲は含みません。',
      ),
    rain +
      t(
        ' 가정입니다. 실제 침수 예보나 대피 안내가 아닙니다.',
        ' · Simulation only. Do not use for evacuation.',
        ' と仮定。実際の浸水予報や避難の案内ではありません。',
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
      t('북서쪽', 'NW', '北西'),
      t('북동쪽', 'NE', '北東'),
      t('남서쪽', 'SW', '南西'),
      t('남동쪽', 'SE', '南東'),
    ][area.quadrant]
  const finding = area
    ? t(
        '네 구역 중 ' + direction + '에 해당 구간이 가장 깁니다. ',
        direction + ' has the longest affected length of the four quadrants. ',
        '4つの区域のうち、該当する区間が最も長いのは' + direction + 'です。',
      ) + number(area.m)
    : selected
      ? t('조건에 해당하는 길이 없습니다.', 'No paths meet this condition.', '条件に合う道はありません。')
      : t('이 조건은 평가할 수 없습니다.', 'Unavailable for this setting.', 'この条件は評価できません。')
  const changes = []
  if (daylight && sites.some((s) => s.type === 'shade')) {
    changes.push(
      t('직사광 노출', 'Sun exposure', '直射日光') +
        '　' +
        number(totals.m - totals.shade) +
        ' → ' +
        number(totals.m - totals.shade - totals.added),
    )
  }
  if (sites.some((s) => s.type === 'cool'))
    changes.push(
      t('가상 쉼터 150m 이내 ', 'Within 150 m of trial centers ', '仮の涼み所から150 m以内 ') +
        number(totals.cool),
    )
  if (flood.sites.length)
    changes.push(
      t('침수 기준 이상', 'Flood threshold', '浸水基準以上') +
        '　' +
        number(flood.beforeM) +
        ' → ' +
        number(flood.afterM),
    )
  const actions = [
    [
      ['transit', t('교통 공백 살펴보기', 'Inspect transit gaps', '交通の空白を調べる')],
      ['walk', t('그늘길 비교', 'Compare shade routes', '日陰の道を比べる')],
      ['public', t('편의시설 찾기', 'Find amenities', '生活施設を探す')],
    ],
    [
      ['shade', t('그늘막 후보지 실험', 'Try a canopy', '日よけの候補地を試す')],
      ['cool', t('쉼터 배치', 'Place a center', '涼み所を配置')],
      ['daily', t('누적 햇빛 보기', 'Sun hours', '日照の累積を見る')],
    ],
    [
      ['access', t('우회·고립 비교', 'Check detours', '迂回・孤立を比べる')],
      ['rain', t('강우 변경', 'Change rain', '雨の条件を変更')],
      ['measure', t('배수 대책', 'Drainage', '排水対策')],
    ],
  ][i]
  if (i === 1 && !daylight)
    actions[0] = ['noon', t('정오의 그늘 보기', 'Review noon shade', '正午の日陰を見る')]
  if (i === 0 && (!stops || !selected?.m))
    actions[0] = ['places', t('생활시설 살펴보기', 'Explore facilities', '生活施設を調べる')]
  if (i === 2 && !selected?.m) actions.unshift(actions.splice(1, 1)[0])
  box.innerHTML = `<div class="brRoles">${labels.map((s, j) => '<button data-role="' + roles[j] + '" aria-pressed="' + (i === j) + '">' + s + '</button>').join('')}</div>
 <div class="brMeta">${name}　/　${t('보행로', 'Paths', '歩道')} ${(totals.m / 1000).toFixed(1)} km</div>
 <h2>${questions[i]}</h2>
 <div class="brHero"><strong>${selected ? number(selected.m) : '—'}</strong><span>${selected ? pct(selected) : t('자료 없음', 'Unavailable', '資料なし')}</span></div>
 <div class="brCaption">${metrics[i]} · ${notes[i]}</div>
 <div class="brFinding">${area ? '<span class="brCompass" aria-hidden="true">' + [0, 1, 2, 3].map((k) => '<i class="' + (k === area.quadrant ? 'brHot' : '') + '"></i>').join('') + '</span>' : ''}${finding}</div>
 <div class="brActions">${actions.map(([k, label]) => '<button data-task="' + k + '">' + label + ' ↗</button>').join('')}</div>
 <button class="brLocal" data-task="${['local', 'walkzone', 'events'][i]}">${[t('동네 발견 · 노선 · 행사', 'Places, transit & events', '街の発見・路線・イベント'), t('도보 5·10·15분 생활권', '5, 10 and 15 min walks', '徒歩5・10・15分の生活圏'), t('행사 인파·통제 실험', 'Event access & closures', 'イベントの人出・通行止めの実験')][i]} ↗</button>
 ${changes.length ? '<div class="brChange"><b>' + t('가상 시설 배치 결과', 'Trial measures', '仮の施設を配置した結果') + '</b><br>' + changes.join('<br>') + '</div>' : ''}
 <h3>${t('보행로 길이 기준 · 항목을 눌러 비교', 'Share of path length · select to inspect', '歩道の長さが基準・項目を押して比較')}</h3>
 ${stats.map((s, j) => '<button class="brMetric" data-view="' + roles[j] + '" aria-pressed="' + (i === j) + '"><span>' + metrics[j] + '</span><b>' + (s ? pct(s) : '—') + '</b><i><em style="width:' + (s ? pct(s) : '0') + '"></em></i></button>').join('')}
 <p>${clock} · ${rain}<br>${t('서로 겹칠 수 있는 구간입니다. 인구 비율이나 실제 위험도를 나타내지 않습니다.', 'Segments may overlap. Shares do not measure population or actual risk.', '互いに重なることのある区間です。人口の割合や実際の危険度は表しません。')}</p>`
  for (const el of box.querySelectorAll('[data-role],[data-view]'))
    el.onclick = () => choose(el.dataset.role || el.dataset.view)
  for (const el of box.querySelectorAll('[data-task]'))
    el.onclick = () => go(el.dataset.task)
}
