import { towers, locate } from './estate.js'
import { inLanguage } from './entryBar.js'
import { words as say } from './locale.js'

export function estate(root, role, params) {
  const city = ['sel', 'tyo', 'nyc', 'sin'].includes(params.get('city'))
    ? params.get('city')
    : 'sel'
  const base = inLanguage('?role=' + role + '&scale=100&city=' + city)
  const inTower = (name) => say(name + '동', 'Building ' + name, name + '棟'),
    onFloor = (n) => say(n + '층', 'Floor ' + n, n + '階')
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
  root.innerHTML = `<header><a href="?lang=${document.documentElement.lang}#lab/7/12/${city}/citizen/manage">${say('← 도시 비교', '← Compare cities', '← 都市の比較')}</a><b>OPEN CITY　/　${field ? say('현장 점검', 'Site check', '現場点検') : say('관리실', 'Management office', '管理室')}</b><a href="${inLanguage('?role=' + role)}">${say('소형 예시', 'Small sample', '小さな例')}</a></header>
  <p class="cpMeta">${say('가상 단지 · 합성 데이터 · 로컬 저장 · 인증 없음', 'Fictional site · Synthetic data · Saved on this device · No sign-in', '架空の施設・合成データ・この端末に保存・認証なし')}</p>
  <h1>${field ? say('점검 위치 찾기', 'Find a check point', '点検場所を探す') : say('단지에서 건물 찾기', 'Find a place in the site', '施設の中の場所を探す')}</h1>
  <form id="esForm" class="esRow"><input aria-label="${say('위치 코드', 'Location code', '場所のコード')}" maxlength="16" placeholder="${say('예시 C-48-L200', 'e.g. C-48-L200', '例 C-48-L200')}" id="esQuery" enterkeyhint="search" autocomplete="off"><button class="primary">${say('찾기', 'Find', '探す')}</button></form>
  <small>${say('동-층-번호　·　Z 구역 / S 좌석 / L 등기구', 'Building-floor-number　·　Z area / S seat / L light', '棟-階-番号　·　Z 区域 / S 座席 / L 照明')}</small>
  <div id="esError" role="alert"></div>
  <div class="cpColumns"><section class="cpCard">
  <div class="esLocation">
  <div id="esTowers" class="esRow">${Object.entries(towers)
    .map(
      ([t, n]) =>
        `<button data-t="${t}"><span style="height:${n}px"></span>${say(`${t}동 · ${n}층`, `${t} · ${n} floors`, `${t}棟 ${n}階`)}</button>`,
    )
    .join('')}</div>
  <label class="esRow">${say('층 선택', 'Floor', '階を選ぶ')}<select id="esFloor"></select></label></div>
  <div id="esPlan" aria-label="${say('층별 구역 선택', 'Areas of this floor', 'この階の区域を選ぶ')}"></div>
  <small>${say('1~6 회의실 · 7~18 업무 구역', '1–6 meeting rooms · 7–18 work areas', '1〜6 会議室・7〜18 執務区域')}</small>
  </section><section id="esDetail" class="cpCard"></section></div>`
  if (field) root.classList.add('esField')
  function draw(message = '') {
    const { tower, floor, kind, number, zone, code } = point
    const prefix = tower + '-' + floor + '-'
    const state = read(code)
    const status = {
      draft: say(
        '보완 초안 · 미확정',
        'Draft, needs work · Not confirmed',
        '要改善の下書き・未確定',
      ),
      done: say('확인 완료', 'Checked', '確認済み'),
      issue: say('보완 필요', 'Needs work', '要改善'),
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
      ? say(
          '저장소에 접근할 수 없습니다. 현재 링크로 위치를 다시 열 수 있습니다.',
          'Storage is not available. This link opens the same place again.',
          '保存領域を使えません。今のリンクで同じ場所を開けます。',
        )
      : !valid
        ? say(
            '기록을 읽을 수 없습니다. 저장을 중단했습니다.',
            'The record cannot be read. Saving is stopped.',
            '記録を読み込めません。保存を止めました。',
          )
        : ''
    for (const b of root.querySelectorAll('[data-t]'))
      b.setAttribute('aria-pressed', b.dataset.t === tower)
    $('Floor').innerHTML = Array.from(
      { length: towers[tower] },
      (_, i) =>
        `<option value="${i + 1}" ${floor === i + 1 ? 'selected' : ''}>${say(tower + '동', tower, tower + '棟')} · ${onFloor(i + 1)}</option>`,
    ).join('')
    $('Plan').innerHTML = Array.from(
      { length: 18 },
      (_, i) =>
        `<button data-z="${i + 1}" aria-label="${say(`${i + 1}구역`, `Area ${i + 1}`, `区域${i + 1}`)}" aria-pressed="${zone === i + 1}">${i + 1}</button>`,
    ).join('')
    const lo = Math.ceil(((zone - 1) * 200) / 18) + 1,
      hi = Math.ceil((zone * 200) / 18)
    $('Detail').innerHTML =
      `<div class="cpEyebrow">${inTower(tower)} / ${onFloor(floor)} / ${zone <= 6 ? say('회의실', 'Meeting room', '会議室') : say('업무 구역', 'Work area', '執務区域')} ${zone}</div>
    <h2>${code} · ${{ Z: say('구역', 'Area', '区域'), L: say('등기구', 'Light', '照明'), S: say('좌석', 'Seat', '座席') }[kind]}</h2>
    <p role="status">${message} ${valid ? status[state] || say('미점검', 'Not checked', '未点検') : ''}</p>
    ${field ? '<div class="esRow"><button id="esDraft">' + say('보완 초안', 'Draft', '要改善') + '</button><button class="primary" id="esSave">' + (state === 'draft' ? say('보완 확정', 'Confirm', '確定する') : say('확인 완료', 'Checked', '確認済み')) + '</button><button id="esCancel">' + say('취소', 'Cancel', '取り消す') + '</button></div>' : '<a class="primary" href="' + url.replace('role=desk', 'role=field') + '">' + say('이 위치 현장 점검 →', 'Check this place →', 'この場所を点検 →') + '</a>'}
    <details><summary>${say('구역 내 등기구·좌석 보기', 'Lights and seats in this area', 'この区域の照明と座席を見る')}</summary><p>${say('표준층 1,800㎡ · 회의실 6개 포함 18구역', 'Typical floor 1,800 m² · 18 areas including 6 meeting rooms', '基準階1,800㎡・会議室6室を含む18区域')}<br>${say('좌석 120개 · 등기구 200개', '120 seats · 200 lights', '座席120・照明200')}</p>
    <div class="esAssets">${[...Array.from({ length: hi - lo + 1 }, (_, i) => 'L' + (lo + i)), ...Array.from({ length: zone > 6 ? 10 : 0 }, (_, i) => 'S' + ((zone - 7) * 10 + i + 1))].map((id) => `<button aria-pressed="${id === kind + number}" data-asset="${prefix + id}">${id}</button>`).join('')}</div></details>`
    $('Detail').tabIndex = -1
    if (!field) return
    function set(value) {
      if (read(code) !== state)
        return draw(
          say(
            '기록이 변경되었습니다. 다시 확인하세요.',
            'The record has changed. Check it again.',
            '記録が変更されました。もう一度確認してください。',
          ),
        )
      try {
        if (value) localStorage.setItem(key + code, value)
        else localStorage.removeItem(key + code)
      } catch {
        $('Error').textContent = say(
          '저장 실패 · 저장 공간과 브라우저 권한을 확인하세요.',
          'Not saved · Check the storage space and the browser permissions.',
          '保存に失敗・保存領域とブラウザーの権限を確認してください。',
        )
        return
      }
      draw(say('기기 저장 ·', 'Saved on this device ·', '端末に保存 ·'))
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
      $('Error').textContent = say(
        '일치하는 위치가 없습니다. 동·층·번호를 확인하세요. 기존 선택을 유지합니다.',
        'No such place. Check the building, the floor and the number. The selection stays as it was.',
        '一致する場所がありません。棟、階、番号を確認してください。選択はそのままです。',
      )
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
  draw(
    field && !requested && read('last')
      ? say('최근 위치 ·', 'Last place ·', '前回の場所 ·')
      : '',
  )
  if (invalid)
    $('Error').textContent = say(
      '위치 코드 오류 · A동 1층을 표시합니다.',
      'Wrong location code · Showing Building A, floor 1.',
      '場所のコードが正しくありません・A棟1階を表示します。',
    )
}
