import { entryBar, inLanguage } from './entryBar.js'
import { estate } from './estateView.js'
import { preferred, words as say } from './locale.js'
import { destinations, floorPlan, startGuest } from './visit.js'
const params = new URLSearchParams(location.search)
const role = params.get('role')
const roles = {
  desk: ['관리실', 'Management office', '管理室'],
  owner: ['소유주', 'Owner', 'オーナー'],
  staff: ['상주 직원', 'Resident staff', '常駐スタッフ'],
  field: ['현장 점검', 'Site check', '現場点検'],
  guest: ['방문 안내', 'Visitor guide', '来訪案内'],
}
const tasks = [
  ['안내 표지 가독성', 'Legibility of the signs', '案内表示の読みやすさ'],
  ['입구 조명 상태', 'Entrance lighting', '入口の照明の状態'],
  ['벤치 주변 통행 폭', 'Clear width beside the bench', 'ベンチ周りの通行幅'],
  ['로비 바닥 마감', 'Lobby floor finish', 'ロビーの床の仕上げ'],
]
const hints = {
  desk: [
    '단지 점검 우선순위 · 미해결 건을 선택해 위치와 점검 내용을 확인하세요.',
    'Site priorities · Choose an open item to see where it is and what to check.',
    '点検の優先順・未解決の項目を選ぶと、場所と点検の内容が分かります。',
  ],
  owner: [
    '운영 현황 읽기 · 주간 추세를 보고 아래 목록에서 남은 문제를 확인하세요.',
    'Reading the status · Look at the weekly trend, then at what is left in the list below.',
    '運営状況を読む・1週間の推移を見て、下の一覧で残った問題を確認してください。',
  ],
  staff: [
    '출근 동선 찾기 · 목적지를 고르면 파란 선이 이동 경로를 보여 줍니다.',
    'Finding your way in · Choose a destination and the blue line shows the route.',
    '出勤の道順・行き先を選ぶと、青い線が道順を示します。',
  ],
  field: [
    '현장 점검 연습 · 구역과 상태를 고르고 기록 후 처리 결과를 확인하세요.',
    'Practice check · Choose an area and a state, record it and see the result.',
    '現場点検の練習・区域と状態を選んで記録し、結果を確認してください。',
  ],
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
const url = (key, to = '') =>
  inLanguage('?role=' + key + (to ? '&to=' + to : ''))
export function start() {
  if (!Object.hasOwn(roles, role)) return false
  document.dispatchEvent(new Event('city:ready'))
  document.documentElement.lang = preferred()
  document.title = say(...roles[role]) + ' · Open City'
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
        ? say(
            '점검 위치 찾기 · C-48-L200을 검색해 도면의 선택 구역과 점검 상태를 확인하세요.',
            'Finding a check point · Search for C-48-L200 to see its area on the plan and its state.',
            '点検場所を探す・C-48-L200を検索して、図面の区域と点検の状態を確認してください。',
          )
        : say(...hints[role]),
    ),
  )
  if (large) {
    estate(root, role, params)
    return true
  }
  const head = `<header><div class="cpEyebrow">AETHERION　/　OPEN CITY</div><span>${say('가상 단지', 'Fictional site', '架空の施設')} · ${say(...roles[role])}</span></header>
 <div class="cpMeta">${say('합성 데이터　·　실시간 연동 없음　·　역할별 화면 예시이며 접근 권한을 검증하지 않습니다.', 'Synthetic data　·　No live connection　·　Sample screens by role. Access rights are not checked.', '合成データ　·　リアルタイム連携なし　·　役割別の画面の見本で、アクセス権は確認しません。')}</div>${['desk', 'field'].includes(role) ? `<a href="${inLanguage('?role=' + role + '&scale=100')}">${say('3개 동 · 대규모 단지 찾기 →', '3 buildings · Find a place in a large site →', '3棟・大きな施設で場所を探す →')}</a>` : ''}`
  const get = (id) => root.querySelector('#cp' + id)
  const valid = ['open', 'review', 'done']
  const label = {
    open: say('미점검', 'Not checked', '未点検'),
    review: say('보완 필요', 'Needs work', '要改善'),
    done: say('점검 완료', 'Checked', '点検済み'),
  }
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
    const trend = `<section class="cpCard"><div class="cpEyebrow">${say('미해결 건수　/　7일 예시', 'Open items　/　7-day sample', '未解決の件数　/　7日間の例')}</div><div class="cpCount">${pending}${say('건', '', '件')} <span>${say('전일 대비 ', '', '前日比 ')}${diff > 0 ? '+' : ''}${diff}${say('건', ' from the day before', '件')}</span></div>
 <svg class="cpTrend" viewBox="0 0 360 156" role="img" aria-label="${say('월요일부터 일요일까지 미해결 건수', 'Open items from Monday to Sunday', '月曜日から日曜日までの未解決の件数')} ${days.join(', ')}">
 ${[28, 76, 124].map((y) => `<path d="M18 ${y}H342" stroke="#dce6ed"/>`).join('')}
 <polyline points="${days.map((v, i) => [18 + i * 54, 124 - v * 13].join(',')).join(' ')}" stroke="#00766a" stroke-width="3.5" fill="none"/>
 ${days.map((v, i) => `<circle cx="${18 + i * 54}" cy="${124 - v * 13}" r="5" fill="#00766a"/><text x="${18 + i * 54}" y="${111 - v * 13}">${v}</text><text x="${18 + i * 54}" y="149">${say('월화수목금토일', 'MTWTFSS', '月火水木金土日')[i]}</text>`).join('')}</svg>
 <small>${say('월–토는 합성 이력, 일요일은 이 브라우저의 예시 점검 기록입니다.', 'Monday to Saturday are synthetic. Sunday is the sample record in this browser.', '月〜土は合成した履歴、日曜日はこのブラウザーにある点検記録の例です。')}</small></section>`
    const items = data
      .map((v, i) => {
        if (role === 'owner' && v === 'done') return ''
        const name = destinations[i]
        const content = `<span><small>${name.building} · ${name.name}</small><b>${say(...tasks[i])}</b></span><em class="${v}">${label[v]}</em>`
        return role === 'owner'
          ? `<div class="cpTask">${content}</div>`
          : `<a class="cpTask" href="${url('field', name.id)}">${content}　↗</a>`
      })
      .join('')
    if (unavailable) {
      root.innerHTML =
        head +
        `<section class="cpCard" role="alert"><h1>${say('기록을 읽을 수 없습니다', 'The record cannot be read', '記録を読み込めません')}</h1><p>${say('브라우저 저장 설정과 점검 기록 형식을 확인하세요. 기존 기록은 변경하지 않았습니다.', 'Check the storage settings of the browser and the format of the record. The existing record was not changed.', 'ブラウザーの保存設定と点検記録の形式を確認してください。元の記録は変更していません。')}</p></section>`
      return
    }
    root.innerHTML =
      head +
      `<h1>${role === 'owner' ? say('내 단지 요약', 'My site at a glance', '自分の施設のまとめ') : say('단지 운영 현황', 'Site status', '施設の運営状況')}</h1><p>${role === 'owner' ? say('읽기 전용 · 미해결 항목만 표시', 'Read only · Open items only', '閲覧のみ・未解決の項目だけを表示') : say('점검할 항목을 선택해 현장 화면을 여세요.', 'Choose an item to open its site screen.', '点検する項目を選んで、現場の画面を開いてください。')}</p>
 <div class="cpColumns">${trend}<section class="cpCard"><h2>${role === 'owner' ? say('미해결 항목', 'Open items', '未解決の項目') : say('구역별 점검', 'Checks by area', '区域ごとの点検')}</h2>${items || '<p>' + say('미해결 항목이 없습니다.', 'No open items.', '未解決の項目はありません。') + '</p>'}</section></div>`
    if (role === 'desk') {
      root.insertAdjacentHTML(
        'beforeend',
        `<section class="cpCard cpCompare"><div><div class="cpEyebrow">${say('도시 시나리오　/　별도 분석', 'City scenarios　/　Separate analysis', '都市シナリオ　/　別の分析')}</div><h2>${say('생활권 대안 비교', 'Compare neighborhood options', '生活圏の案を比較')}</h2><p>${say('정류장·그늘막·저류조가 보행로에 미치는 영향을 비교합니다. 단지 점검과 별개의 지도 모형입니다.', 'Compares what bus stops, canopies and tanks do to the paths. This map model is separate from the site checks.', 'バス停、日よけ、貯留槽が歩道に与える影響を比べます。施設の点検とは別の地図モデルです。')}</p></div>
 <div class="cpChoices">${[
   ['sel', say('잠실', 'Jamsil', '蚕室')],
   ['tyo', say('신주쿠', 'Shinjuku', '新宿')],
   ['nyc', say('미드타운', 'Midtown', 'ミッドタウン')],
   ['sin', say('마리나 베이', 'Marina Bay', 'マリーナベイ')],
 ]
   .map(
     ([id, name]) =>
       `<a href="?lang=${document.documentElement.lang}#lab/7/12/${id}/citizen/manage">${name} ↗</a>`,
   )
   .join('')}</div></section>`,
      )
    }
  }
  function selection() {
    return `<label>${say('구역 선택', 'Area', '区域を選ぶ')}<select id="cpSelect">${destinations.map((d, i) => `<option value="${i}" ${selected === i ? 'selected' : ''}>${d.building} · ${d.name}</option>`).join('')}</select></label>`
  }
  function staff(msg = '') {
    const d = destinations[selected]
    root.innerHTML =
      head +
      `<h1>${say('자주 가는 곳', 'A place I often go to', 'よく行く場所')}</h1><div class="cpColumns"><section>${selection()}${floorPlan(d)}</section>
 <section class="cpCard"><h2>${d.name} · ${say('1층', 'Floor 1', '1階')}</h2><p>${say(`남문에서 중앙 광장까지 직진 후 ${d.turn}으로 이동하세요. ${d.landmark} 기준 약 ${d.distance}m의 전체 예시 동선입니다.`, `Go straight from the south gate to the central square, then turn ${d.turn}. The sample route to the ${d.landmark} is about ${d.distance} m long.`, `南門から中央広場まで直進し、${d.turn}へ曲がってください。${d.landmark}まで約${d.distance} mの道順の例です。`)}</p>
 <button id="cpSave">${say('기본 목적지로 저장', 'Save as my destination', 'いつもの行き先に保存')}</button><p role="status">${msg}</p>
 <a class="primary" id="cpVisit" href="${url('guest', d.id)}" target="_blank" rel="noopener">${say('방문객용 안내 새 창으로 열기 ↗', 'Open the visitor guide in a new window ↗', '来訪者向けの案内を新しい画面で開く ↗')}</a><p>${say('링크를 복사해 같은 환경에서 열 수 있습니다. 개인 정보나 출입증은 포함하지 않습니다.', 'You can copy the link and open it in the same environment. It holds no personal data and no access pass.', 'リンクをコピーして同じ環境で開けます。個人情報や入館証は含みません。')}</p></section></div>`
    get('Select').onchange = (e) => {
      selected = +e.target.value
      staff()
      get('Select').focus()
    }
    get('Save').onclick = () => {
      get('Save').nextElementSibling.textContent = save(favoriteKey, d.id)
        ? say(
            '이 브라우저에 저장했습니다.',
            'Saved in this browser.',
            'このブラウザーに保存しました。',
          )
        : say(
            '저장할 수 없습니다. 브라우저 설정을 확인하세요.',
            'Could not save. Check the browser settings.',
            '保存できません。ブラウザーの設定を確認してください。',
          )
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
      `<h1>${say('한 건씩 현장 점검', 'Check one item at a time', '1件ずつ現場点検')}</h1><div class="cpColumns"><section>${selection()}${floorPlan(d)}</section><section class="cpCard">
 <div class="cpEyebrow">${d.building} · ${label[data[selected]]}</div><h2>${say(...tasks[selected])}</h2>
 <p>${say('모의 기록만 변경합니다. 장치나 예약을 조작하지 않습니다.', 'Only the practice record changes. No device or booking is touched.', '練習用の記録だけを変更します。機器や予約は操作しません。')}</p>
 <div class="cpChoices"><button id="cpDone" aria-pressed="${draft === 'done'}">${say('이상 없음', 'No problem', '異常なし')}</button><button id="cpReview" aria-pressed="${draft === 'review'}">${label.review}</button></div>
 <p role="status">${msg}</p>
 <div class="cpDock"><button id="cpCancel">${say('취소', 'Cancel', '取り消す')}</button><button class="primary" id="cpCommit" ${draft ? '' : 'disabled'}>${say('점검 기록', 'Record', '点検を記録')}</button></div>
 <button id="cpUndo" ${undo ? '' : 'disabled'}>${say('마지막 기록 되돌리기', 'Undo the last record', '最後の記録を元に戻す')}</button><a href="${url('desk')}">${say('관리실로 돌아가기 →', 'Back to the office →', '管理室に戻る →')}</a></section></div>`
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
        field(say('아직 저장하지 않았습니다.', 'Not saved yet.', 'まだ保存していません。'))
        get(key).focus()
      }
    get('Cancel').onclick = () => {
      draft = null
      field(say('선택을 취소했습니다.', 'Selection cleared.', '選択を取り消しました。'))
      get('Cancel').focus()
    }
    function commit(value, revert) {
      const current = records()
      if (unavailable || current[selected] !== data[selected]) {
        data = current
        draft = undo = null
        field(
          say(
            '다른 화면에서 변경되었습니다. 다시 확인하세요.',
            'This was changed on another screen. Check it again.',
            '別の画面で変更されました。もう一度確認してください。',
          ),
        )
        return
      }
      const last = current[selected]
      current[selected] = value
      if (!save(taskKey, JSON.stringify(current))) {
        field(
          say(
            '저장 실패 · 브라우저 설정을 확인하세요.',
            'Not saved · Check the browser settings.',
            '保存に失敗・ブラウザーの設定を確認してください。',
          ),
        )
        return
      }
      data = current
      undo = revert ? null : last
      draft = null
      field(
        revert
          ? say(
              '이전 상태로 복원했습니다.',
              'Restored to the state before.',
              '前の状態に戻しました。',
            )
          : say(
              '이 브라우저에 점검을 기록했습니다.',
              'The check is recorded in this browser.',
              'このブラウザーに点検を記録しました。',
            ),
      )
      get(revert ? 'Done' : 'Undo').focus()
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
