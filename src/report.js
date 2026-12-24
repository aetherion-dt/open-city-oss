import { local } from './language'
import { words as t } from './locale.js'
import addresses from '../data/places.json'
import { offset, region } from './region'
import { inArea } from './outlook'

const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const clock = (h) =>
  [Math.floor(h), Math.round((h % 1) * 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
const number = (n, unit = '') => (n == null ? '—' : n + unit)
const delta = (a, b, unit = '') =>
  a == null || b == null ? '—' : number(b - a, unit)

// A common document for the HTML preview and the browser's local PDF writer.
export function openReport(r, photos) {
  const selected = r.rows[r.selectedFloor - 1],
    { site } = r
  const before = t('현재', 'Current', '現在'),
    after = t('신축 후', 'Proposed', '新築後')
  const view = t('수평 개방률', 'Horizontal openness', '水平の開放率'),
    sun = t('하루 직사광', 'Direct sun per day', '1日の直射日光')
  const minute = t('분', ' min', '分'),
    level = t('층', 'F', '階')
  const timezone = offset(r.date)
  const subtitle = [
    local(region.name),
    r.selectedFloor + level,
    local(r.direction),
    selected.heightM + ' m',
    r.date,
    clock(r.displayHour) + ' UTC' + (timezone >= 0 ? '+' : '') + timezone,
  ]
    .map(esc)
    .join(' &nbsp; / &nbsp; ')
  const alias = addresses[region.id]?.[r.osm]
    ?.slice(1)
    .find((n) => /^[A-Za-z0-9 -]+$/.test(n))
  const title = esc(
    document.documentElement.lang === 'en' && alias
      ? alias
      : local(r.observerName),
  )
  const location = (x, z) =>
    [
      (region.lat - z / 111320).toFixed(5),
      (
        region.lon +
        x / (111320 * Math.cos((region.lat * Math.PI) / 180))
      ).toFixed(5),
    ].join(', ')
  const missing = t('판단 보류', 'Inconclusive', '判断を保留')
  const overview = t('조망과 일조 변화', 'Views and sunlight', '眺めと日照の変化')
  const appendix = t('층별 비교표', 'Floor schedule', '階ごとの比較表')
  const theme = t('가상 신축 시뮬레이션', 'Development simulation', '仮の新築シミュレーション')
  const groups = Math.ceil(r.rows.length / 26),
    perPage = Math.ceil(r.rows.length / groups)
  function page(body, n) {
    return `<article class="sheet">
   <div class="folioBrand"><b>◇ &nbsp; AETHERION</b><span>OPEN CITY &nbsp; / &nbsp; ${n === 0 ? 'VIEW STUDY' : 'FLOOR DATA'}</span></div>
   <div class="folioTitle"><b>${title}</b><span>${n === 0 ? overview : appendix}</span></div>
   <div class="folioMeta">${subtitle}</div>
   ${body}
   <div class="folioFoot"><div>${theme} &nbsp; · &nbsp; ${esc(r.osm || r.sceneId)} &nbsp; / &nbsp; ${t('관측점', 'Observer', '観測点')} ${location(...r.station)}<br>© OpenStreetMap contributors · ODbL · openstreetmap.org/copyright · OpenFreeMap · © OpenMapTiles</div><b>${n + 1} / ${groups + 1}</b></div>
   </article>`
  }
  function measure(title, key, unit, changeUnit) {
    const a = selected.observerInsideMapGeometry ? null : selected.before[key],
      b = selected.observerInsideMapGeometry ? null : selected.after?.[key]
    return `<div><label>${title}</label><strong>${number(a, unit)} <i>→</i> ${number(b, unit)}</strong><em>${a == null || b == null ? missing : delta(a, b, changeUnit)}</em></div>`
  }
  const images = [before, after]
    .map(
      (name, i) =>
        `<figure>${photos[i] ? `<img alt="${name}" src="${photos[i]}">` : `<div>${t('신축안 내부', 'Inside proposal', '新築案の内部')}</div>`}<figcaption>${name}</figcaption></figure>`,
    )
    .join('')
  const bars = r.rows
    .map((row) => {
      const a = row.before.openPct,
        b = row.after?.openPct
      return `<div class="${row === selected ? 'chosen' : ''}"><i style="height:${a ?? 0}%"></i><b style="height:${b ?? 0}%"></b>${b == null ? '<span>×</span>' : ''}</div>`
    })
    .join('')
  const timeline =
    selected.after && !selected.observerInsideMapGeometry
      ? selected.slots
          .split('')
          .map((c) => `<i class="seg${c}"></i>`)
          .join('')
      : missing
  const qualifies = r.matches.length
    ? t(
        r.matches.length + '개 층 충족 · 최저 ' + r.matches[0] + '층',
        r.matches.length + ' matches · lowest ' + r.matches[0] + 'F',
        r.matches.length + 'フロアが適合・最も低い階は' + r.matches[0] + '階',
      )
    : t('충족하는 층 없음', 'No matching floors', '条件に合う階なし')
  const criteria =
    t('신축 후 개방률', 'Proposed openness', '新築後の開放率') +
    ' ≥ ' +
    r.minOpenPct +
    '% &nbsp; / &nbsp; ' +
    t('직사광', 'Direct sun', '直射日光') +
    ' ≥ ' +
    r.minSunMinutes +
    minute
  const outside =
    !inArea(site.x - site.w / 2, site.z - site.d / 2) ||
    !inArea(site.x + site.w / 2, site.z + site.d / 2)
  const warnings = [
    selected.observerInsideMapGeometry
      ? t(
          '관측점이 기존 건물 내부입니다.',
          'Observer inside existing geometry.',
          '観測点が既存の建物の中にあります。',
        )
      : '',
    !selected.after
      ? t('관측점이 신축안 내부입니다.', 'Observer inside proposal.', '観測点が新築案の中にあります。')
      : '',
    selected.valid < 19
      ? t(
          '유효 광선 부족으로 개방률을 보류했습니다.',
          'Too few rays for openness.',
          '有効な光線が足りないため、開放率を保留しました。',
        )
      : '',
    outside
      ? t(
          '신축안 일부가 분석 범위 밖입니다.',
          'Proposal extends outside the area.',
          '新築案の一部が分析範囲の外にあります。',
        )
      : '',
    r.overlappingShapes
      ? t(
          '기존 형상 ' +
            r.overlappingShapes +
            '개와 겹치며 철거는 반영하지 않았습니다.',
          r.overlappingShapes +
            ' overlapping shapes. Existing buildings retained.',
          '既存の形' +
            r.overlappingShapes +
            '個と重なります。取り壊しは計算に入れていません。',
        )
      : '',
  ]
    .filter(Boolean)
    .join(' ')
  const description =
    t('가상 신축안', 'Proposed mass', '仮の新築案') +
    ' &nbsp; ' +
    site.w +
    ' × ' +
    site.d +
    ' × ' +
    site.h +
    ' m &nbsp; ' +
    t('(폭 × 깊이 × 높이)', '(W × D × H)', '（幅 × 奥行き × 高さ）')
  const body = `<div class="folioPhotos">${images}</div>
 <div class="folioSite"><b>${description}</b><span>${r.levelSource === 'map' ? t('지도 층수', 'Mapped floors', '地図上の階数') : t('추정 층수', 'Estimated floors', '推定した階数')} · ${r.rows.length}${level}</span></div>
 <div class="folioMetrics">${measure(view, 'openPct', '%', t('%p', ' pp', 'ポイント'))}${measure(sun, 'sunMinutes', minute, minute)}</div>
 <h4>${t('직사광 시간대', 'Direct sunlight', '直射日光の時間帯')}<span><i></i>${t('유지', 'Retained', '維持')} &nbsp; <i class="lost"></i>${t('신축으로 감소', 'Lost', '新築で減少')}</span></h4>
 <div class="folioSlots">${timeline}</div><div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
 <h4>${t('층별 수평 개방률', 'Openness by floor', '階ごとの水平の開放率')}<span><i class="base"></i>${before} &nbsp; <i></i>${after} &nbsp; ▏${t('선택층', 'Selected', '選んだ階')}</span></h4>
 <div class="folioChart">${bars}</div><div class="axis"><span>1${level}</span><span>0 – 100%</span><span>${r.rows.length}${level}</span></div>
 <div class="folioFit"><span>${criteria}</span><b>${qualifies}</b></div>
 <div class="folioNotes"><p><b>${t('신축안 중심', 'Proposal center', '新築案の中心')} &nbsp; ${location(site.x, site.z)}</b> &nbsp; · &nbsp; ${t('관측점과 수평 거리', 'Horizontal distance', '観測点との水平距離')} ${Math.round(Math.hypot(site.x - r.station[0], site.z - r.station[1]))} m</p><strong>${warnings}</strong>
 <p>${t('수평 90° · 반경 ' + r.distanceM + ' m · 유효 광선 ' + selected.valid + '/37개. 19개 미만이면 개방률 판단을 보류합니다. 직사광은 외벽에서 15분 간격으로 계산했습니다.', '90° horizontal field · ' + r.distanceM + ' m radius · ' + selected.valid + '/37 valid rays. Openness requires 19 rays. Façade sunlight sampled every 15 minutes.', '水平90°・半径' + r.distanceM + ' m・有効な光線 ' + selected.valid + '/37本。19本未満なら開放率の判断を保留します。直射日光は外壁で15分間隔に計算しました。')}</p>
 <p>${t('지도 기반 추정치입니다. 지형, 날씨, 실내와 구역 밖 건물은 계산에서 제외했습니다. 실제 창 위치와 추정 높이에 따라 달라질 수 있습니다.', 'Map-based estimates. Terrain, weather, interiors and off-map obstructions excluded. Window positions and estimated heights may differ.', '地図にもとづく推定値です。地形、天気、室内、区域の外の建物は計算から除きました。実際の窓の位置や推定した高さによって変わることがあります。')}</p></div>`
  let html = page(body, 0)
  for (let g = 0; g < groups; g++) {
    const rows = r.rows.slice(g * perPage, (g + 1) * perPage)
    const cells = rows
      .map((row) => {
        const a = row.observerInsideMapGeometry ? null : row.before,
          b = row.observerInsideMapGeometry ? null : row.after
        const value =
          b?.openPct == null
            ? missing
            : r.matches.includes(row.floor)
              ? t('충족', 'Pass', '適合')
              : t('미충족', 'Below', '不適合')
        return `<tr class="${row === selected ? 'selectedRow' : ''}"><th>${row.floor}</th><td>${row.heightM}</td><td>${number(a?.openPct)}</td><td>${number(b?.openPct)}</td><td>${delta(a?.openPct, b?.openPct)}</td><td>${number(a?.sunMinutes)}</td><td>${number(b?.sunMinutes)}</td><td>${delta(a?.sunMinutes, b?.sunMinutes)}</td><td>${value}</td></tr>`
      })
      .join('')
    html += page(
      `<div class="folioSite"><b>${description}</b><span>${rows[0].floor} – ${rows.at(-1).floor}${level}</span></div><table><thead><tr><th colspan="2">${t('관측점', 'Observer', '観測点')}</th><th colspan="3">${view} (%)</th><th colspan="3">${sun} (${minute.trim()})</th><th>${t('조건', 'Filter', '条件')}</th></tr>
    <tr><th>${t('층', 'Floor', '階')}</th><th>m</th><th>${before}</th><th>${after}</th><th>Δ pp</th><th>${before}</th><th>${after}</th><th>Δ min</th><th>${after}</th></tr></thead><tbody>${cells}</tbody></table>
    <div class="folioFit"><span>${criteria}</span><b>${qualifies}</b></div>
    <div class="folioNotes">${t('변화량은 신축 후 값에서 현재 값을 뺀 결과입니다. 관측점이 건물 내부이거나 유효 광선이 부족한 경우 해당 값을 생략합니다.', 'Change equals proposed minus current. Dashes indicate an obstructed observer or insufficient valid rays.', '変化量は、新築後の値から現在の値を引いた結果です。観測点が建物の中にあるか、有効な光線が足りない場合は、その値を省略します。')}</div>`,
      g + 1,
    )
  }
  const overlay = document.createElement('section')
  overlay.id = 'reportPreview'
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-label', overview)
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('translate', 'no')
  overlay.innerHTML = `<div class="reportToolbar"><button id="closeReport">← ${t('돌아가기', 'Back', '戻る')}</button><span>${t('인쇄 대상에서 PDF로 저장을 선택하세요.', 'Choose Save as PDF in the print dialog.', '印刷先で「PDFに保存」を選んでください。')}</span><button id="printReport">${t('인쇄 · PDF 저장', 'Print / Save PDF', '印刷・PDF保存')}</button></div><div class="folioPages">${html}</div>`
  const previous = document.activeElement
  const elements = [...document.body.children].filter((el) => !el.inert)
  elements.forEach((el) => (el.inert = true))
  document.body.append(overlay)
  const pages = overlay.querySelector('.folioPages')
  const fit = () =>
    pages.style.setProperty(
      '--zoom',
      Math.min(1, (overlay.clientWidth - 20) / 794),
    )
  fit()
  window.addEventListener('resize', fit)
  function close() {
    window.removeEventListener('resize', fit)
    elements.forEach((el) => (el.inert = false))
    overlay.remove()
    previous?.focus({ preventScroll: true })
  }
  overlay.onkeydown = (e) => {
    if (e.key === 'Escape') close()
  }
  overlay.querySelector('#closeReport').onclick = close
  const print = overlay.querySelector('#printReport')
  print.focus()
  print.onclick = () => window.print()
}
