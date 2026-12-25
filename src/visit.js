import { entryBar, inLanguage } from './entryBar.js'
import { preferred, words as say } from './locale.js'

// Diagram coordinates are illustrative. The guest bundle has no operations data.
const building = (letter) =>
  say(letter + '동', 'Building ' + letter, letter + '棟')
const left = () => say('왼쪽', 'left', '左'),
  right = () => say('오른쪽', 'right', '右')
export const destinations = [
  {
    id: 'hall',
    get name() {
      return say('전시홀', 'Exhibition hall', '展示ホール')
    },
    get building() {
      return building('A')
    },
    x: 103,
    y: 88,
    door: 128,
    get turn() {
      return left()
    },
    get landmark() {
      return say('안내 데스크', 'information desk', '案内デスク')
    },
    distance: 85,
  },
  {
    id: 'studio',
    get name() {
      return say('교육실', 'Classroom', '研修室')
    },
    get building() {
      return building('B')
    },
    x: 297,
    y: 88,
    door: 128,
    get turn() {
      return right()
    },
    get landmark() {
      return say('유리 정문', 'glass front door', 'ガラスの正面入口')
    },
    distance: 85,
  },
  {
    id: 'lounge',
    get name() {
      return say('라운지', 'Lounge', 'ラウンジ')
    },
    get building() {
      return building('C')
    },
    x: 103,
    y: 209,
    door: 171,
    get turn() {
      return left()
    },
    get landmark() {
      return say('테라스 입구', 'terrace entrance', 'テラス入口')
    },
    distance: 82,
  },
  {
    id: 'office',
    get name() {
      return say('업무동', 'Offices', 'オフィス棟')
    },
    get building() {
      return building('D')
    },
    x: 297,
    y: 209,
    door: 171,
    get turn() {
      return right()
    },
    get landmark() {
      return say('로비', 'lobby', 'ロビー')
    },
    distance: 82,
  },
]
export function floorPlan(place, step = 2) {
  const legs = [
    'M200 273V150',
    'M200 150H' + place.x,
    'M' + place.x + ' 150V' + place.door,
  ]
  return `<svg class="cpPlan" viewBox="0 0 400 300" role="img" aria-label="${say(`남문에서 중앙 광장을 거쳐 ${place.building} ${place.name}까지의 예시 평면도`, `Sample plan from the south gate through the central square to ${place.building}, ${place.name}`, `南門から中央広場を通って${place.building} ${place.name}までの平面図の例`)}">
 <defs><pattern id="cpGrid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 16V0H16" fill="none" stroke="#dce7ee"/></pattern></defs>
 <rect width="400" height="300" rx="16" fill="#eff5f8"/><rect width="400" height="300" rx="16" fill="url(#cpGrid)"/>
 <path d="M200 20V280M20 150H380" stroke="#fff" stroke-width="33"/>
 ${destinations.map((d) => `<g transform="translate(${d.x} ${d.y})"><rect x="-71" y="-37" width="142" height="76" rx="6" fill="${d === place ? '#0e5962' : '#d6e4ea'}" stroke="${d === place ? '#00414a' : '#b4c9d2'}"/><path d="M-62 -26H-36V-10M42 27V9H62" stroke="#8fb0bb" fill="none"/><text fill="${d === place ? 'white' : '#435e73'}" y="-4">${d.building}</text><text y="16" font-weight="700" fill="${d === place ? 'white' : '#435e73'}">${d.name}</text></g>`).join('')}
 <g stroke="#2c68db" stroke-width="5" stroke-linecap="round" fill="none">${legs.map((path, i) => `<path d="${path}" ${i > step ? 'stroke-dasharray="3 8" opacity=".55"' : ''}/>`).join('')}</g>
 <circle cx="200" cy="150" r="6" fill="#fff" stroke="#234cae" stroke-width="3"/>
 <circle cx="${place.x}" cy="${place.door}" r="7" fill="#ffb349" stroke="#653508" stroke-width="2"/>
 <circle cx="200" cy="272" r="6" fill="#174fac"/><text x="200" y="294">${say('남문', 'South gate', '南門')}</text><text x="200" y="36">${say('↑ 북', '↑ N', '↑ 北')}</text><text x="${place.x < 200 ? 253 : 145}" y="155">${say('중앙 광장', 'Square', '中央広場')}</text></svg>`
}
export function startGuest(root) {
  // The visitor page stands alone, without the scripts of the main page.
  document.documentElement.lang = preferred()
  document.title =
    say('방문 안내', 'Visitor guide', '来訪案内') + ' · Open City'
  const key = new URLSearchParams(location.search).get('to') ?? 'hall'
  const place = destinations.find((d) => d.id === key)
  const choices = destinations
    .filter((d) => d !== place)
    .map((d) => `<a href="${inLanguage('?to=' + d.id)}">${d.building} · ${d.name}</a>`)
    .join('')
  const menu = `<nav class="cpChoices" aria-label="${say('예시 목적지', 'Sample destinations', '行き先の例')}">${choices}</nav>`
  root.before(
    entryBar(
      place
        ? say(
            '방문 경로 체험 · 다음 안내를 누르고 파란 경로와 도착 표지를 확인하세요.',
            'Try a visitor route · Press Next and follow the blue line to the sign at the destination.',
            '来訪ルートの体験・「次の案内」を押して、青い道順と到着の表示を確認してください。',
          )
        : say(
            '방문 안내 · 링크의 목적지를 확인하거나 Open City로 돌아가세요.',
            'Visitor guide · Check the destination in the link or go back to Open City.',
            '来訪案内・リンクの行き先を確認するか、Open Cityに戻ってください。',
          ),
    ),
  )
  if (!place) {
    root.innerHTML = `<h1>${say('목적지를 찾을 수 없습니다', 'Destination not found', '行き先が見つかりません')}</h1><p>${say('링크를 확인하거나 아래 가상 단지의 예시 목적지를 선택하세요.', 'Check the link or choose a sample destination of this fictional site.', 'リンクを確認するか、架空の施設の行き先の例から選んでください。')}</p><div class="cpDest">${menu}</div>`
    return
  }
  let step = 0
  root.innerHTML = `<div class="cpEyebrow">OPEN CITY　 /　 ${say('방문 안내', 'Visitor guide', '来訪案内')}</div><h1>${place.building} · ${place.name}</h1>
 <p>${say('남문 출발', 'From the south gate', '南門から')}　·　${say('1층', 'Floor 1', '1階')}　·　${say(`약 ${place.distance}m`, `about ${place.distance} m`, `約${place.distance} m`)}</p>
 <div class="cpWalk"><div id="cpDrawing"></div>
 <div class="cpNow"><div class="cpCard" role="status" id="cpGuide"></div>
 <div class="cpDock"><button id="cpBack">${say('이전', 'Back', '戻る')}</button><button id="cpGo" class="primary"></button></div></div></div>
 <p class="cpNote">${say('가상 단지 예시입니다. 실제 위치·출입 권한과 연동되지 않습니다.', 'A fictional site, not connected to a real place or to access rights.', '架空の施設の例です。実際の場所や入館の権限とはつながっていません。')}</p>
 <details class="cpDest"><summary id="destChange">${say('다른 목적지로 다시 시작', 'Start again with another destination', '別の行き先で最初から')}</summary>${menu}</details>`
  const next = root.querySelector('#cpGo'),
    back = root.querySelector('#cpBack')
  function show() {
    root.querySelector('#cpDrawing').innerHTML = floorPlan(place, step)
    root.querySelector('#cpGuide').innerHTML =
      '<b>' +
      say('안내 ', 'Step ', '案内 ') +
      (step + 1) +
      ' / 3</b><div>' +
      // All three keep their room, so the buttons below stay where they are.
      [
        say(
          '남문에서 중앙 광장으로 직진하세요.',
          'Go straight from the south gate to the central square.',
          '南門から中央広場まで直進してください。',
        ),
        say(
          `${place.turn}으로 돌아 ${place.building}으로 가세요.`,
          `Turn ${place.turn} and go to ${place.building}.`,
          `${place.turn}に曲がって${place.building}へ進んでください。`,
        ),
        say(
          `${place.landmark}에서 ${place.name} 표지를 확인하세요.`,
          `Look for the sign “${place.name}” at the ${place.landmark}.`,
          `${place.landmark}で「${place.name}」の表示を確認してください。`,
        ),
      ]
        .map((line, i) => `<h2${i === step ? '' : ' class="cpLater"'}>${line}</h2>`)
        .join('') +
      '</div>'
    back.disabled = !step
    next.textContent =
      step === 2
        ? say('처음부터 보기', 'Start over', '最初から見る')
        : say('다음 안내 →', 'Next →', '次の案内 →')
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
