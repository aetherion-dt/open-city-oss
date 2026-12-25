import { region as district } from './region'
import { heightLabel } from './sources.js'
import { openReport } from './report'
import * as T from 'three'
import { buildings, eye, floors, bearing, names } from './analysis'
import {
  profile,
  matchingFloors,
  exampleSite,
  floorCSV,
  inArea,
} from './outlook'

const $ = (id) => document.getElementById(id)
const duration = (v) =>
  v == null ? '—' : Math.floor(v / 60) + '시간 ' + (v % 60) + '분'
const percent = (v) => (v == null ? '—' : v + '%')
const diff = (a, b, suffix) =>
  a == null || b == null
    ? '판단 보류'
    : b === a
      ? '변화 없음'
      : (b > a ? '+' : '−') + Math.abs(b - a) + suffix
export function compareFloors({
  el,
  cam,
  lab,
  controls,
  mass,
  paint,
  model,
  pose,
  setTitle,
  helpers,
}) {
  const { note, btn, range, esc } = helpers
  const original = mass.material
  const projected = new T.ShaderMaterial({
    uniforms: model.U,
    vertexShader: `varying vec3 pt,N;void main(){pt=(modelMatrix*vec4(position,1.)).xyz;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
    fragmentShader: `varying vec3 pt,N;uniform vec3 sun;uniform float day;
 void main(){
 vec2 uv=vec2(dot(pt.xz,vec2(N.z,-N.x))/2.8,pt.y/3.45);
 vec2 q=fract(uv)-.5;
 vec2 edge=max(fwidth(uv),vec2(.003));
 vec2 cell=floor(uv);
 float seed=fract(sin(dot(cell,vec2(18.37,5.14)))*4783.);
 float room=fract(sin(dot(floor(uv/vec2(3.,1.)),vec2(72.1,17.9)))*8238.);
 float sky=.10+.90*smoothstep(-.12,.47,day);
 float direct=max(dot(N,sun),0.);
 vec3 v=normalize(pt-cameraPosition),r=reflect(v,N);
 float slope=r.y+.009*(seed-.5);
 vec3 pane=mix(vec3(.052,.101,.15),vec3(.44,.62,.78),smoothstep(-.22,.23,slope));
 float silhouette=.085*fract(sin(floor(atan(r.x,r.z)*34.)*81.2)*6954.);
 pane*=mix(.64,1.,smoothstep(silhouette-.018,silhouette,slope));
 pane+=.085*sin(27.*slope+4.*r.x)*smoothstep(.05,.3,slope);
 float shade=step(.60,room)*smoothstep(.4-(room-.6)*1.8,.5-(room-.6)*1.8,q.y);
 pane=mix(pane,vec3(.54,.46,.36),shade*.7);
 pane*=.86+.17*seed+.11*room;
 float band=smoothstep(.371-edge.y,.39+edge.y,abs(q.y));
 float column=smoothstep(.438-edge.x,.465+edge.x,abs(q.x));
 float trim=smoothstep(.449-edge.y,.468+edge.y,q.y);
 float lip=1.-smoothstep(.01,.135,q.x+.45);
 vec3 bronze=vec3(.88,.62,.34)*(.43+.83*direct);
 vec3 c=mix(pane*(1.-.36*lip),vec3(.12,.15,.18),band);
 c=mix(c,bronze,max(column,trim));
 c=mix(c,vec3(.92,.79,.58),column*step(.45,q.x)*.7);
 vec3 gold=vec3(1.,.71,.39);
 c+=gold*pow(max(dot(r,sun),0.),64.)*.95;
 c*=sky;
 c+=gold*step(.71,room)*(1.-band)*(1.-column)*(.36+.43*seed)*(1.-sky);
 if(N.y>.9){
   vec2 tiles=abs(fract(pt.xz/3.)-.5);
   c=mix(vec3(.34,.30,.26),bronze,.63*smoothstep(.47,.50,max(tiles.x,tiles.y)))*sky;
 }
 gl_FragColor=vec4(c,1.);
 }`,
  })
  const state = {
    minView: 60,
    minSun: 120,
    show: 'wipe',
    percent: 36,
    site: null,
    custom: false,
  }
  let data, key, report
  lab.insertAdjacentHTML(
    'afterbegin',
    '<div id="comparison" hidden><canvas aria-hidden="true"></canvas><div class="curtain"></div><input id="wipe" aria-label="신축 전후 경계" type="range" min="0" max="100" value="36"><div class="ends"><b>현재</b><b>신축 후</b></div></div>',
  )
  const layer = $('comparison'),
    canvas = layer.querySelector('canvas')
  function slide() {
    layer.style.setProperty('--edge', state.percent + '%')
    $('wipe').value = state.percent
  }
  $('wipe').oninput = (e) => {
    e.stopPropagation()
    state.percent = +e.target.value
    slide()
  }
  $('wipe').onchange = (e) => e.stopPropagation()
  function leave() {
    layer.hidden = true
    mass.material = original
    controls.enabled = true
    document.body.classList.remove('floorStudy')
  }
  function expose(after) {
    mass.visible = after
    model.updateSun(after ? mass : null, true)
    paint()
  }
  function preview() {
    const photos = []
    try {
      for (const proposed of [false, true]) {
        if (proposed && !report.rows[report.selectedFloor - 1].after) break
        expose(proposed)
        photos.push(el.toDataURL('image/jpeg', 0.94))
      }
    } finally {
      draw()
    }
    openReport(report, photos)
  }
  function draw() {
    if (!layer.hidden) {
      expose(false)
      if (canvas.width !== el.width || canvas.height !== el.height) {
        canvas.width = el.width
        canvas.height = el.height
      }
      canvas.getContext('2d', { alpha: false }).drawImage(el, 0, 0)
      expose(true)
    } else
      expose(
        state.show !== 'before' &&
          !!report.rows[report.selectedFloor - 1].after,
      )
  }
  function load(site) {
    state.site = site
      ? { x: site.x, z: site.z, w: site.w, d: site.d, h: site.h }
      : null
    state.custom = !!site
  }
  function render({
    id,
    dir,
    floor,
    date,
    hour,
    floorSelect,
    dateSelect,
    feature,
  }) {
    document.body.classList.add('floorStudy')
    const b = buildings[id],
      o = eye(id, floor, dir)
    const site = (state.site ??= exampleSite(id, dir))
    const cacheKey = JSON.stringify([id, dir, date, site, feature.targets])
    if (cacheKey !== key) {
      data = profile(id, dir, date, site)
      key = cacheKey
    }
    const { rows } = data
    const selected = rows[floor - 1],
      { before: a, after: c } = selected
    const fits = matchingFloors(rows, state.minView, state.minSun).map(
      (r) => r.floor,
    )
    const levelsKnown = !!b[9]
    report = {
      ...feature,
      ...data,
      observerName: names(id),
      station: [o[0], o[2]],
      selectedFloor: floor,
      displayHour: hour,
      levelSource: levelsKnown ? 'map' : 'estimated',
      minOpenPct: state.minView,
      minSunMinutes: state.minSun,
      matches: fits,
    }
    const split = state.show === 'wipe' && !!c
    controls.enabled = false
    layer.hidden = !split
    slide()
    model.far.visible = true
    mass.material = projected
    mass.position.set(site.x, site.h / 2, site.z)
    mass.scale.set(site.w, site.h, site.d)
    const cameraFov = Math.min(
      99,
      (2 * Math.atan(1 / cam.aspect) * 180) / Math.PI,
    )
    pose(
      o.slice(0, 3),
      [o[0] + o[3] * 250, o[1] - Math.min(o[1] * 0.32, 40), o[2] + o[4] * 250],
      cameraFov,
    )
    const label = !c
      ? '신축안이 관측점과 겹침'
      : split
        ? '같은 시점 · 경계 이동'
        : state.show === 'before'
          ? '현재'
          : '신축 후'
    setTitle(
      names(id),
      floor +
        '층 · ' +
        bearing[dir] +
        '향 · ' +
        selected.heightM +
        ' m · ' +
        date.slice(5).replace('-', '월 ') +
        '일 / ' +
        label,
    )
    $('legend').textContent =
      '가상 신축 ' +
      site.h +
      ' m · ' +
      (data.overlappingShapes ? '기존 형상과 중첩' : '원경 제외')
    const selections = rows
      .map((r) => {
        const v = r.after?.openPct,
          pre = r.before.openPct
        const mark = fits.includes(r.floor)
        return `<button class="levelBar ${r.floor === floor ? 'selected' : ''} ${mark ? 'qualifies' : ''}" data-floor-pick="${r.floor}" aria-label="${r.floor}층 · 신축 후 개방률 ${percent(v)} · 직사광 ${duration(r.after?.sunMinutes)}" title="${r.floor}층 · ${percent(v)} · ${duration(r.after?.sunMinutes)}"><b style="height:${pre ?? 0}%"></b><i style="height:${v ?? 0}%"></i></button>`
      })
      .join('')
    const measure = (title, pre, post, format, suffix) =>
      `<div><small>${title}</small><strong>${format(pre)} → ${format(post)}</strong><span class="${post != null && post < pre ? 'loss' : ''}">${diff(pre, post, suffix)}</span></div>`
    const periods = selected.slots
      .split('')
      .map(
        (v, i) =>
          `<i class="slot${v}" title="${Math.floor(i / 4)}시 ${(i % 4) * 15}분"></i>`,
      )
      .join('')
    const outside =
      !inArea(site.x - site.w / 2, site.z - site.d / 2) ||
      !inArea(site.x + site.w / 2, site.z + site.d / 2)
    $('panel').innerHTML =
      '<p class="studyGuide">경계선을 좌우로 움직여 보세요. 층을 바꾸면 조망과 직사광 시간이 달라집니다.</p>' +
      btn('floorReport', '조망·일조 보고서 · PDF ↗', 'full') +
      '<div class="pair" id="exposure">' +
      [
        ['before', '현재'],
        ['wipe', '경계 비교'],
        ['after', '신축 후'],
      ]
        .map(
          ([k, t]) =>
            `<button data-exposure="${k}" class="${(c ? state.show : 'before') === k ? 'active' : ''}" ${!c && k !== 'before' ? 'disabled' : ''}>${t}</button>`,
        )
        .join('') +
      '</div>' +
      (selected.observerInsideMapGeometry
        ? note(
            '관측점이 기존 건물 형상 안에 있습니다. 이 층의 판단을 보류합니다. 방향을 바꿔 보세요.',
          )
        : '') +
      (!c
        ? note(
            '관측점이 신축안 내부여서 현재 화면만 표시합니다. 높이나 위치를 바꿔 보세요.',
          )
        : '') +
      '<div class="metrics held readings">' +
      measure('수평 개방률', a.openPct, c?.openPct, percent, '%p') +
      measure(
        '직사광 · 분',
        a.sunMinutes,
        c?.sunMinutes,
        (v) => v ?? '—',
        '분',
      ) +
      '</div>' +
      (c
        ? `<div class="sunbars daily">${periods}</div><div class="tick"><span>00</span><span>06</span><span>12</span><span>18</span><span>24시</span></div>`
        : '') +
      '<div class="floorKey"><span>유지</span><span>신축으로 감소</span></div>' +
      `<div class="heightEvidence"><i data-source="${buildings[id][6]}"></i>높이 근거 · ${heightLabel(district, buildings[id])} · ${buildings[id][4]} m</div><div class="profileTop"><strong>전 층 개방률</strong><span>${floors(id)}층 · ${levelsKnown ? '지도 층수' : '추정 층수'}</span></div><div id="floorChart">${selections}</div>` +
      '<div class="tick"><span>1층</span><span>테두리 · 선택한 층</span><span>' +
      floors(id) +
      '층</span></div>' +
      floorSelect() +
      '<div class="criteriaBox"><strong>신축 후 조건 검색</strong>' +
      range('minView', '최소 수평 개방률', state.minView, 0, 100, 5, '%') +
      range('minSun', '최소 직사광', state.minSun, 0, 720, 15, '분') +
      (fits.length
        ? btn(
            'firstFit',
            fits.length + '개 층 충족 · 최저 ' + fits[0] + '층에서 보기 ↗',
            'full active',
          )
        : note('조건을 만족하는 층이 없습니다. 기준이나 방향을 조정하세요.')) +
      '</div>' +
      '<h4>가상 신축 · ' +
      (state.custom ? '개발 비교에서 가져옴' : '예시 부지') +
      '</h4>' +
      range('studyHeight', '높이', site.h, 30, 600, 10, ' m') +
      note(
        '폭 ' +
          site.w +
          ' m · 깊이 ' +
          site.d +
          ' m · 관측점에서 중심까지 ' +
          Math.round(Math.hypot(o[0] - site.x, o[2] - site.z)) +
          ' m' +
          (outside ? ' · 일부가 분석 영역 밖입니다.' : ''),
      ) +
      (data.overlappingShapes
        ? note(
            '기존 형상 ' +
              data.overlappingShapes +
              '개와 겹칩니다. 철거 없이 신축안을 추가한 결과입니다.',
          )
        : '') +
      '<div class="pair">' +
      btn('ahead', '전방에 재배치') +
      btn('editSite', '지도에서 편집 ↗') +
      '</div>' +
      dateSelect() +
      range('hour', '화면 시각 · 현지', hour, 0, 23.75, 0.25) +
      '<h4>랜드마크 가시 표본</h4>' +
      [0, 1]
        .map((n) => {
          const key = n ? 'jets' : 'tower'
          return `<div class="impact">${esc(feature.targets[n])}<b>${a.targets[key]} → ${c?.targets[key] ?? '—'} / ${n ? 7 : 6}</b></div>`
        })
        .join('') +
      note(
        '수평 90° · ' +
          data.distanceM +
          ' m · 유효 ' +
          selected.valid +
          '/37개. 영역 안의 광선이 19개 미만이면 개방률을 보류합니다. 민트 밑줄은 조건 충족층입니다. 직사광은 외벽 기준 15분 간격이며 날씨와 지도 밖 건물은 제외합니다. 지형·건물 중첩·높이 추정에 따른 오차가 있습니다.',
      ) +
      btn('floorCsv', '전 층 데이터 · CSV ↓', 'full')
    $('hourVal').textContent =
      Math.floor(hour) +
      ':' +
      String(Math.round((hour % 1) * 60)).padStart(2, '0')
    return report
  }
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([floorCSV(report)], { type: 'text/csv;charset=utf-8' }),
    )
    a.download = 'open-city-floors.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  function center(id, dir) {
    const { x, z } = exampleSite(id, dir)
    Object.assign(state.site, { x, z })
    state.custom = false
  }
  return { preview, draw, leave, load, render, download, state, center }
}
