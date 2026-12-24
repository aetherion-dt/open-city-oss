import { entryBar } from './entryBar.js'
import { estate } from './estateView.js'
import { destinations, floorPlan, startGuest } from './visit.js'
const params = new URLSearchParams(location.search)
const role = params.get('role')
const roles = {
  desk: '관리실',
  owner: '소유주',
  staff: '상주 직원',
  field: '현장 점검',
  guest: '방문 안내',
}
const tasks = [
  '안내 표지 가독성',
  '입구 조명 상태',
  '벤치 주변 통행 폭',
  '로비 바닥 마감',
]
const hints = {
  desk: '단지 점검 우선순위 · 미해결 건을 선택해 위치와 점검 내용을 확인하세요.',
  owner: '운영 현황 읽기 · 주간 추세를 보고 아래 목록에서 남은 문제를 확인하세요.',
  staff: '출근 동선 찾기 · 목적지를 고르면 파란 선이 이동 경로를 보여 줍니다.',
  field: '현장 점검 연습 · 구역과 상태를 고르고 기록 후 처리 결과를 확인하세요.',
}
const taskKey = 'oc-demo-check-v1',
  favoriteKey = 'oc-demo-destination-v1'
function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
const url = (key, to = '') => '?role=' + key + (to ? '&to=' + to : '')
export function start() {
  if (!Object.hasOwn(roles, role)) return false
  document.dispatchEvent(new Event('city:ready'))
  document.title = roles[role] + ' · Open City'
  document.documentElement.lang = 'ko'
  document.body.replaceChildren()
  document.body.className = 'campus'
  const root = document.createElement('main')
  root.className = 'cpRoot'
  document.body.append(root)
  if (role === 'guest') {
    startGuest(root)
    return true
  }
  const large =
    (role === 'desk' || role === 'field') && params.get('scale') === '100'
  root.before(
    entryBar(
      large
        ? '점검 위치 찾기 · C-48-L200을 검색해 도면의 선택 구역과 점검 상태를 확인하세요.'
        : hints[role],
    ),
  )
  if (large) {
    estate(root, role, params)
    return true
  }
  const head = `<header><div class="cpEyebrow">AETHERION　/　OPEN CITY</div><span>가상 단지 · ${roles[role]}</span></header>
 <div class="cpMeta">합성 데이터　·　실시간 연동 없음　·　역할별 화면 예시이며 접근 권한을 검증하지 않습니다.</div>${['desk', 'field'].includes(role) ? `<a href="?role=${role}&scale=100">3개 동 · 대규모 단지 찾기 →</a>` : ''}`
  const get = (id) => root.querySelector('#cp' + id)
  const valid = ['open', 'review', 'done']
  const label = { open: '미점검', review: '보완 필요', done: '점검 완료' }
  let unavailable = false
  function records() {
    try {
      unavailable = false
      const saved = JSON.parse(localStorage.getItem(taskKey))
      if (
        Array.isArray(saved) &&
        saved.length === 4 &&
        saved.every((x) => valid.includes(x))
      )
        return saved
      if (saved !== null) unavailable = true
    } catch {
      unavailable = true
    }
    return ['open', 'review', 'open', 'done']
  }
  let data = records()
  let selected = destinations.findIndex((d) => d.id === params.get('to'))
  if (selected < 0)
    selected =
      role === 'staff'
        ? Math.max(
            0,
            destinations.findIndex((d) => d.id === read(favoriteKey)),
          )
        : 0
  function summary() {
    const pending = data.filter((x) => x !== 'done').length
    const days = [7, 5, 6, 4, 3, 4, pending]
    const diff = pending - days.at(-2)
    const trend = `<section class="cpCard"><div class="cpEyebrow">미해결 건수　/　7일 예시</div><div class="cpCount">${pending}건 <span>전일 대비 ${diff > 0 ? '+' : ''}${diff}건</span></div>
 <svg class="cpTrend" viewBox="0 0 360 156" role="img" aria-label="월요일부터 일요일까지 미해결 건수 ${days.join(', ')}">
 ${[28, 76, 124].map((y) => `<path d="M18 ${y}H342" stroke="#dce6ed"/>`).join('')}
 <polyline points="${days.map((v, i) => [18 + i * 54, 124 - v * 13].join(',')).join(' ')}" stroke="#00766a" stroke-width="3.5" fill="none"/>
 ${days.map((v, i) => `<circle cx="${18 + i * 54}" cy="${124 - v * 13}" r="5" fill="#00766a"/><text x="${18 + i * 54}" y="${111 - v * 13}">${v}</text><text x="${18 + i * 54}" y="149">${'월화수목금토일'[i]}</text>`).join('')}</svg>
 <small>월–토는 합성 이력, 일요일은 이 브라우저의 예시 점검 기록입니다.</small></section>`
    const items = data
      .map((v, i) => {
        if (role === 'owner' && v === 'done') return ''
        const name = destinations[i]
        const content = `<span><small>${name.building} · ${name.name}</small><b>${tasks[i]}</b></span><em class="${v}">${label[v]}</em>`
        return role === 'owner'
          ? `<div class="cpTask">${content}</div>`
          : `<a class="cpTask" href="${url('field', name.id)}">${content}　↗</a>`
      })
      .join('')
    if (unavailable) {
      root.innerHTML =
        head +
        '<section class="cpCard" role="alert"><h1>기록을 읽을 수 없습니다</h1><p>브라우저 저장 설정과 점검 기록 형식을 확인하세요. 기존 기록은 변경하지 않았습니다.</p></section>'
      return
    }
    root.innerHTML =
      head +
      `<h1>${role === 'owner' ? '내 단지 요약' : '단지 운영 현황'}</h1><p>${role === 'owner' ? '읽기 전용 · 미해결 항목만 표시' : '점검할 항목을 선택해 현장 화면을 여세요.'}</p>
 <div class="cpColumns">${trend}<section class="cpCard"><h2>${role === 'owner' ? '미해결 항목' : '구역별 점검'}</h2>${items || '<p>미해결 항목이 없습니다.</p>'}</section></div>`
    if (role === 'desk') {
      root.insertAdjacentHTML(
        'beforeend',
        `<section class="cpCard cpCompare"><div><div class="cpEyebrow">도시 시나리오　/　별도 분석</div><h2>생활권 대안 비교</h2><p>정류장·그늘막·저류조가 보행로에 미치는 영향을 비교합니다. 단지 점검과 별개의 지도 모형입니다.</p></div>
 <div class="cpChoices">${[
   ['sel', '잠실'],
   ['tyo', '신주쿠'],
   ['nyc', '미드타운'],
   ['sin', '마리나 베이'],
 ]
   .map(
     ([id, name]) =>
       `<a href="?lang=ko#lab/7/12/${id}/citizen/manage">${name} ↗</a>`,
   )
   .join('')}</div></section>`,
      )
    }
  }
  function selection() {
    return `<label>구역 선택<select id="cpSelect">${destinations.map((d, i) => `<option value="${i}" ${selected === i ? 'selected' : ''}>${d.building} · ${d.name}</option>`).join('')}</select></label>`
  }
  function staff(msg = '') {
    const d = destinations[selected]
    root.innerHTML =
      head +
      `<h1>자주 가는 곳</h1><div class="cpColumns"><section>${selection()}${floorPlan(d)}</section>
 <section class="cpCard"><h2>${d.name} · 1층</h2><p>남문에서 중앙 광장까지 직진 후 ${d.turn}으로 이동하세요. ${d.landmark} 기준 약 ${d.distance}m의 전체 예시 동선입니다.</p>
 <button id="cpSave">기본 목적지로 저장</button><p role="status">${msg}</p>
 <a class="primary" id="cpVisit" href="${url('guest', d.id)}" target="_blank" rel="noopener">방문객용 안내 새 창으로 열기 ↗</a><p>링크를 복사해 같은 환경에서 열 수 있습니다. 개인 정보나 출입증은 포함하지 않습니다.</p></section></div>`
    get('Select').onchange = (e) => {
      selected = +e.target.value
      staff()
      get('Select').focus()
    }
    get('Save').onclick = () => {
      get('Save').nextElementSibling.textContent = save(favoriteKey, d.id)
        ? '이 브라우저에 저장했습니다.'
        : '저장할 수 없습니다. 브라우저 설정을 확인하세요.'
    }
  }
  let draft = null,
    undo = null
  function field(msg = '') {
    if (unavailable) {
      summary()
      return
    }
    const d = destinations[selected]
    root.innerHTML =
      head +
      `<h1>한 건씩 현장 점검</h1><div class="cpColumns"><section>${selection()}${floorPlan(d)}</section><section class="cpCard">
 <div class="cpEyebrow">${d.building} · ${label[data[selected]]}</div><h2>${tasks[selected]}</h2>
 <p>모의 기록만 변경합니다. 장치나 예약을 조작하지 않습니다.</p>
 <div class="cpChoices"><button id="cpDone" aria-pressed="${draft === 'done'}">이상 없음</button><button id="cpReview" aria-pressed="${draft === 'review'}">보완 필요</button></div>
 <p role="status">${msg}</p>
 <div class="cpDock"><button id="cpCancel">취소</button><button class="primary" id="cpCommit" ${draft ? '' : 'disabled'}>점검 기록</button></div>
 <button id="cpUndo" ${undo ? '' : 'disabled'}>마지막 기록 되돌리기</button><a href="?role=desk">관리실로 돌아가기 →</a></section></div>`
    get('Select').onchange = (e) => {
      selected = +e.target.value
      draft = null
      undo = null
      field()
      get('Select').focus()
    }
    for (const [key, v] of [
      ['Done', 'done'],
      ['Review', 'review'],
    ])
      get(key).onclick = () => {
        draft = v
        field('아직 저장하지 않았습니다.')
        get(key).focus()
      }
    get('Cancel').onclick = () => {
      draft = null
      field('선택을 취소했습니다.')
    }
    function commit(value, revert) {
      const current = records()
      if (unavailable || current[selected] !== data[selected]) {
        data = current
        draft = undo = null
        field('다른 화면에서 변경되었습니다. 다시 확인하세요.')
        return
      }
      const last = current[selected]
      current[selected] = value
      if (!save(taskKey, JSON.stringify(current))) {
        field('저장 실패 · 브라우저 설정을 확인하세요.')
        return
      }
      data = current
      undo = revert ? null : last
      draft = null
      field(
        revert
          ? '이전 상태로 복원했습니다.'
          : '이 브라우저에 점검을 기록했습니다.',
      )
    }
    get('Commit').onclick = () => commit(draft, false)
    get('Undo').onclick = () => commit(undo, true)
  }
  if (role === 'staff') staff()
  else if (role === 'field') field()
  else {
    summary()
    const refresh = () => {
      data = records()
      summary()
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('pageshow', refresh)
  }
  return true
}
