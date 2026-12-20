import { towers, locate } from './estate.js'

export function estate(root, role, params) {
  const city = ['sel', 'tyo', 'nyc', 'sin'].includes(params.get('city'))
    ? params.get('city')
    : 'sel'
  const base = '?role=' + role + '&scale=100&city=' + city
  const field = role === 'field'
  const key = 'oc-estate-v1:'
  let blocked = false
  function read(code) {
    try {
      return localStorage.getItem(key + code)
    } catch {
      blocked = true
      return null
    }
  }
  const requested =
    (location.protocol === 'file:' && location.hash.slice(1)) ||
    params.get('at')
  let point = locate(requested || (field && read('last')) || 'A-1')
  const invalid = !point
  point ||= locate('A-1')
  const $ = (id) => root.querySelector('#es' + id)
  root.classList.add('esWorkspace')
  root.innerHTML = `<header><a href="?lang=ko#lab/7/12/${city}/citizen/manage">← 도시 비교</a><b>OPEN CITY　/　${field ? '현장 점검' : '관리실'}</b><a href="?role=${role}">소형 예시</a></header>
  <p class="cpMeta">가상 단지 · 합성 데이터 · 로컬 저장 · 인증 없음</p>
  <h1>${field ? '점검 위치 찾기' : '단지에서 건물 찾기'}</h1>
  <form id="esForm" class="esRow"><input aria-label="위치 코드" maxlength="16" placeholder="예시 C-48-L200" id="esQuery" enterkeyhint="search" autocomplete="off"><button class="primary">찾기</button></form>
  <small>동-층-번호　·　Z 구역 / S 좌석 / L 등기구</small>
  <div id="esError" role="alert"></div>
  <div class="cpColumns"><section class="cpCard">
  <div class="esLocation">
  <div id="esTowers" class="esRow">${Object.entries(towers)
    .map(
      ([t, n]) =>
        `<button data-t="${t}"><span style="height:${n}px"></span>${t}동 · ${n}층</button>`,
    )
    .join('')}</div>
  <label class="esRow">층 선택<select id="esFloor"></select></label></div>
  <div id="esPlan" aria-label="층별 구역 선택"></div>
  <small>1~6 회의실 · 7~18 업무 구역</small>
  </section><section id="esDetail" class="cpCard"></section></div>`
  if (field) root.classList.add('esField')
  function draw(message = '') {
    const { tower, floor, kind, number, zone, code } = point
    const prefix = tower + '-' + floor + '-'
    const state = read(code)
    const status = {
      draft: '보완 초안 · 미확정',
      done: '확인 완료',
      issue: '보완 필요',
    }
    const valid = state === null || Object.hasOwn(status, state)
    const url = base + '&at=' + code
    history.replaceState(
      null,
      '',
      location.protocol === 'file:' ? '#' + code : url,
    )
    if (field)
      try {
        localStorage.setItem(key + 'last', code)
      } catch {
        blocked = true
      }
    $('Error').textContent = blocked
      ? '저장소에 접근할 수 없습니다. 현재 링크로 위치를 다시 열 수 있습니다.'
      : !valid
        ? '기록을 읽을 수 없습니다. 저장을 중단했습니다.'
        : ''
    for (const b of root.querySelectorAll('[data-t]'))
      b.setAttribute('aria-pressed', b.dataset.t === tower)
    $('Floor').innerHTML = Array.from(
      { length: towers[tower] },
      (_, i) =>
        `<option value="${i + 1}" ${floor === i + 1 ? 'selected' : ''}>${tower}동 · ${i + 1}층</option>`,
    ).join('')
    $('Plan').innerHTML = Array.from(
      { length: 18 },
      (_, i) =>
        `<button data-z="${i + 1}" aria-label="${i + 1}구역" aria-pressed="${zone === i + 1}">${i + 1}</button>`,
    ).join('')
    const lo = Math.ceil(((zone - 1) * 200) / 18) + 1,
      hi = Math.ceil((zone * 200) / 18)
    $('Detail').innerHTML =
      `<div class="cpEyebrow">${tower}동 / ${floor}층 / ${zone <= 6 ? '회의실' : '업무 구역'} ${zone}</div>
    <h2>${code} · ${{ Z: '구역', L: '등기구', S: '좌석' }[kind]}</h2>
    <p role="status">${message} ${valid ? status[state] || '미점검' : ''}</p>
    ${field ? '<div class="esRow"><button id="esDraft">보완 초안</button><button class="primary" id="esSave">' + (state === 'draft' ? '보완 확정' : '확인 완료') + '</button><button id="esCancel">취소</button></div>' : '<a class="primary" href="' + url.replace('role=desk', 'role=field') + '">이 위치 현장 점검 →</a>'}
    <details><summary>구역 내 등기구·좌석 보기</summary><p>표준층 1,800㎡ · 회의실 6개 포함 18구역<br>좌석 120개 · 등기구 200개</p>
    <div class="esAssets">${[...Array.from({ length: hi - lo + 1 }, (_, i) => 'L' + (lo + i)), ...Array.from({ length: zone > 6 ? 10 : 0 }, (_, i) => 'S' + ((zone - 7) * 10 + i + 1))].map((id) => `<button aria-pressed="${id === kind + number}" data-asset="${prefix + id}">${id}</button>`).join('')}</div></details>`
    $('Detail').tabIndex = -1
    if (!field) return
    function set(value) {
      if (read(code) !== state)
        return draw('기록이 변경되었습니다. 다시 확인하세요.')
      try {
        if (value) localStorage.setItem(key + code, value)
        else localStorage.removeItem(key + code)
      } catch {
        $('Error').textContent =
          '저장 실패 · 저장 공간과 브라우저 권한을 확인하세요.'
        return
      }
      draw('기기 저장 ·')
      $('Detail').focus()
    }
    $('Draft').disabled = blocked || !valid || !!state
    $('Cancel').disabled = blocked || state !== 'draft'
    $('Save').disabled =
      blocked || !valid || state === 'done' || state === 'issue'
    $('Draft').onclick = () => set('draft')
    $('Save').onclick = () => set(state === 'draft' ? 'issue' : 'done')
    $('Cancel').onclick = () => set(null)
  }
  function go(code) {
    const next = locate(code)
    if (!next) {
      $('Error').textContent =
        '일치하는 위치가 없습니다. 동·층·번호를 확인하세요. 기존 선택을 유지합니다.'
      return
    }
    point = next
    $('Query').value = ''
    draw()
  }
  $('Form').onsubmit = (e) => {
    e.preventDefault()
    go($('Query').value)
    if (!$('Query').value) {
      $('Detail').focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }
  $('Floor').onchange = (e) => go(point.tower + '-' + e.target.value)
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { t, z, asset } = b.dataset
    if (t) go(t + '-1')
    if (z || asset) {
      go(asset || point.tower + '-' + point.floor + '-Z' + z)
      if (asset) {
        $('Detail').focus()
        return
      }
      root.querySelector('[data-z="' + z + '"]').focus({ preventScroll: true })
    }
  }
  draw(field && !requested && read('last') ? '최근 위치 ·' : '')
  if (invalid) $('Error').textContent = '위치 코드 오류 · A동 1층을 표시합니다.'
}
