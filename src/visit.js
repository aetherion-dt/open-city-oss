import { entryBar } from './entryBar.js'

// Diagram coordinates are illustrative. The guest bundle has no operations data.
export const destinations = [
  {
    id: 'hall',
    name: '전시홀',
    building: 'A동',
    x: 103,
    y: 88,
    door: 128,
    turn: '왼쪽',
    landmark: '안내 데스크',
    distance: 85,
  },
  {
    id: 'studio',
    name: '교육실',
    building: 'B동',
    x: 297,
    y: 88,
    door: 128,
    turn: '오른쪽',
    landmark: '유리 정문',
    distance: 85,
  },
  {
    id: 'lounge',
    name: '라운지',
    building: 'C동',
    x: 103,
    y: 209,
    door: 171,
    turn: '왼쪽',
    landmark: '테라스 입구',
    distance: 82,
  },
  {
    id: 'office',
    name: '업무동',
    building: 'D동',
    x: 297,
    y: 209,
    door: 171,
    turn: '오른쪽',
    landmark: '로비',
    distance: 82,
  },
]
export function floorPlan(place, step = 2) {
  const legs = [
    'M200 273V150',
    'M200 150H' + place.x,
    'M' + place.x + ' 150V' + place.door,
  ]
  return `<svg class="cpPlan" viewBox="0 0 400 300" role="img" aria-label="남문에서 중앙 광장을 거쳐 ${place.building} ${place.name}까지의 예시 평면도">
 <defs><pattern id="cpGrid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 16V0H16" fill="none" stroke="#dce7ee"/></pattern></defs>
 <rect width="400" height="300" rx="16" fill="#eff5f8"/><rect width="400" height="300" rx="16" fill="url(#cpGrid)"/>
 <path d="M200 20V280M20 150H380" stroke="#fff" stroke-width="33"/>
 ${destinations.map((d) => `<g transform="translate(${d.x} ${d.y})"><rect x="-71" y="-37" width="142" height="76" rx="6" fill="${d === place ? '#0e5962' : '#d6e4ea'}" stroke="${d === place ? '#00414a' : '#b4c9d2'}"/><path d="M-62 -26H-36V-10M42 27V9H62" stroke="#8fb0bb" fill="none"/><text fill="${d === place ? 'white' : '#435e73'}" y="-4">${d.building}</text><text y="16" font-weight="700" fill="${d === place ? 'white' : '#435e73'}">${d.name}</text></g>`).join('')}
 <g stroke="#2c68db" stroke-width="5" stroke-linecap="round" fill="none">${legs.map((path, i) => `<path d="${path}" ${i > step ? 'stroke-dasharray="3 8" opacity=".55"' : ''}/>`).join('')}</g>
 <circle cx="200" cy="150" r="6" fill="#fff" stroke="#234cae" stroke-width="3"/>
 <circle cx="${place.x}" cy="${place.door}" r="7" fill="#ffb349" stroke="#653508" stroke-width="2"/>
 <circle cx="200" cy="272" r="6" fill="#174fac"/><text x="200" y="294">남문</text><text x="200" y="36">↑ 북</text><text x="${place.x < 200 ? 253 : 145}" y="155">중앙 광장</text></svg>`
}
export function startGuest(root) {
  document.title = '방문 안내 · Open City'
  const key = new URLSearchParams(location.search).get('to') ?? 'hall'
  const place = destinations.find((d) => d.id === key)
  const choices = destinations
    .filter((d) => d !== place)
    .map((d) => `<a href="?to=${d.id}">${d.building} · ${d.name}</a>`)
    .join('')
  const menu = `<nav class="cpChoices" aria-label="예시 목적지">${choices}</nav>`
  root.before(
    entryBar(
      place
        ? '방문 경로 체험 · 다음 안내를 누르고 파란 경로와 도착 표지를 확인하세요.'
        : '방문 안내 · 링크의 목적지를 확인하거나 Open City로 돌아가세요.',
    ),
  )
  if (!place) {
    root.innerHTML =
      '<h1>목적지를 찾을 수 없습니다</h1><p>링크를 확인하거나 아래 가상 단지의 예시 목적지를 선택하세요.</p><div class="cpDest">' + menu + '</div>'
    return
  }
  let step = 0
  root.innerHTML = `<div class="cpEyebrow">OPEN CITY　 /　 방문 안내</div><h1>${place.building} · ${place.name}</h1>
 <p>남문 출발　·　1층　·　약 ${place.distance}m</p><div id="cpDrawing"></div>
 <div class="cpCard" role="status" id="cpGuide"></div>
 <p class="cpNote">가상 단지 예시입니다. 실제 위치·출입 권한과 연동되지 않습니다.</p>
 <div class="cpDock"><button id="cpBack">이전</button><button id="cpGo" class="primary"></button></div>
 <details class="cpDest"><summary id="destChange">다른 목적지로 다시 시작</summary>${menu}</details>`
  const next = root.querySelector('#cpGo'),
    back = root.querySelector('#cpBack')
  function show() {
    root.querySelector('#cpDrawing').innerHTML = floorPlan(place, step)
    root.querySelector('#cpGuide').innerHTML =
      '<b>안내 ' +
      (step + 1) +
      ' / 3</b><h2>' +
      [
        '남문에서 중앙 광장으로 직진하세요.',
        place.turn + '으로 돌아 ' + place.building + '으로 가세요.',
        place.landmark + '에서 ' + place.name + ' 표지를 확인하세요.',
      ][step] +
      '</h2>'
    back.disabled = !step
    next.textContent = step === 2 ? '처음부터 보기' : '다음 안내 →'
  }
  back.onclick = () => {
    step--
    show()
  }
  next.onclick = () => {
    step = (step + 1) % 3
    show()
  }
  show()
}
