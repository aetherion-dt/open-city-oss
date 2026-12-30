import terrain from '../data/drainage.json'
import { basin, storm, reach, route } from './runoff.js'
import { dist } from './access.js'

export function floodLab({
  box,
  region,
  map,
  nodes,
  points,
  t,
  refresh,
  save,
  frame,
}) {
  const b = basin(region.width, terrain[region.id], map.w),
    { cells, index, step } = b
  const land = cells.filter((c) => !c.water),
    low = Math.min(...land.map((c) => c.h)),
    high = Math.max(...land.map((c) => c.h))
  const $ = (id) => box.querySelector('#fl' + id)
  const modes = [
    t('지형', 'Relief', '地形'),
    t('강우', 'Rain', '雨'),
    t('우회·고립', 'Access', '迂回・孤立'),
    t('대책', 'Measures', '対策'),
  ]
  box.innerHTML = `<div class="flSteps">${modes.map((m, i) => '<button data-step="' + i + '">' + m + '</button>').join('')}</div>
 <div id="flQuestion"></div><div id="flResult" aria-live="polite"></div>
 <div class="cvPair"><select id="flRate" aria-label="${t('시간당 강우량', 'Rain rate', '1時間の雨量')}">${[0, 15, 30, 60, 90, 120].map((v) => '<option ' + (v === 60 ? 'selected' : '') + ' value="' + v + '">' + v + ' mm/h</option>').join('')}</select><select id="flHours" aria-label="${t('비가 오는 시간', 'Duration', '雨が続く時間')}"><option>1 h</option><option selected>2 h</option><option>3 h</option></select><select id="flLimit" aria-label="${t('통행 제외 수심', 'Exclusion depth', '通れないと仮定する水深')}"><option>5 cm</option><option selected>10 cm</option><option>20 cm</option></select></div>
 <p id="flHint"></p><div id="flTools"></div><div id="flRead" role="status"></div>
 <button id="flNext"></button> <button id="flSave">JSON ↓</button>
 <p>${t('연구용 모의실험 · 실제 침수 예보나 대피 안내가 아닙니다. 약 32 m 격자에 건물 높이가 섞일 수 있습니다. 하수관·지하도·역류·하천 범람 제외.', 'Scenario only. Do not use for forecasts or evacuation. ~32 m terrain may include buildings. Sewers, underpasses, backflow and river flooding excluded.', '研究用の模擬実験です。実際の浸水予報や避難の案内ではありません。約32 mの格子に建物の高さが混ざることがあります。下水道、地下道、逆流、河川の氾濫は含みません。')}</p>
 <details><summary>${t('계산 조건과 자료', 'Assumptions and data', '計算条件と資料')}</summary>${t('강우량의 80%를 유출로 가정하고 1분마다 인접 네 칸으로 이동합니다. 수면과 외곽은 자유 유출입니다. 최고 모의 수심이 선택 기준 이상인 구간을 제외합니다. 가상 집결점의 운영·수용력은 확인하지 않습니다.', '80% runoff, one-minute transfers to four neighbors, open boundaries and water outlets. Exclude segments at or above peak depth threshold. Assembly points are hypothetical.', '降雨量の80%が流れ出ると仮定し、1分ごとに隣の4マスへ移します。水面と外周は自由に流出します。計算上の最高水深が選んだ基準以上の区間を除きます。仮の集合地点の運営や収容力は確認していません。')} <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen · USGS ↗</a></details>`
  let mode = 1,
    tool = '',
    sites = [],
    start,
    target,
    summary,
    base,
    after,
    normal,
    detour,
    limit,
    baseline = false,
    cacheKey
  const fmt = (v) => Math.round(v).toLocaleString('en-US')
  const wet = (r) => (p) => r.peak[index(p)] >= limit
  const length = (r) => points.filter(wet(r)).reduce((a, p) => a + p.m, 0)
  function demo() {
    let best = -Infinity
    const closed = wet(after)
    for (let i = 0; i < nodes.length; i += Math.ceil(nodes.length / 12)) {
      const a = nodes[i]
      if (closed(a)) continue
      const all = reach(a, () => false),
        open = reach(a, closed)
      for (const [p, { m }] of all) {
        if (m < 80 || closed(p)) continue
        const extra = (open.get(p)?.m ?? m) - m
        const score =
          (open.has(p) ? 10000 : 0) +
          all.size +
          (extra > 1 ? 100000 + extra : 0) +
          m * 0.01
        if (score > best) {
          best = score
          target = a
          start = p
        }
      }
    }
    target ??= nodes[0]
    start ??= nodes.at(-1)
  }
  const setMode = (i) => {
    mode = i
    tool = i === 2 ? 'origin' : i === 3 ? 'pump' : ''
    baseline = false
    $('Read').textContent = ''
    refresh()
    if (i !== 2) frame([])
  }
  box
    .querySelectorAll('[data-step]')
    .forEach((el) => (el.onclick = () => setMode(+el.dataset.step)))
  for (const e of box.querySelectorAll('select'))
    e.onchange = () => {
      baseline = false
      $('Read').textContent = ''
      refresh()
    }
  $('Next').onclick = () => setMode((mode + 1) % 4)
  $('Save').onclick = save
  function update() {
    const rate = +$('Rate').value,
      hours = parseInt($('Hours').value)
    limit = parseInt($('Limit').value) / 100
    const key = rate + '/' + hours
    if (key !== cacheKey) {
      base = storm(b, rate, hours)
      cacheKey = key
    }
    after = sites.length ? storm(b, rate, hours, sites) : base
    if (!target) demo()
    const current = baseline ? base : after
    const dry = reach(target, () => false),
      open = wet(current)(target) ? new Map() : reach(target, wet(current))
    normal = route(dry, start)
    detour = wet(current)(start) ? null : route(open, start)
    let lost = 0,
      known = 0
    for (const n of dry.keys()) {
      known++
      if (!open.has(n) || wet(current)(n)) lost++
    }
    const before = length(base),
      now = length(after)
    const result = [
      t(
        '상대 높이 ',
        'Relative relief ',
        '相対的な高さ ',
      ) + '0 – ' + fmt(high - low) + ' m',
      fmt(length(current)) +
        ' m · ' +
        t('기준 수심 이상인 보행로', 'paths at threshold or above', '基準以上の歩道'),
      (normal
        ? fmt(normal.m) +
          ' m → ' +
          (detour ? fmt(detour.m) + ' m' : t('연결 끊김', 'Disconnected', 'つながらない'))
        : t('평시 연결 자료 없음', 'No baseline link', '平常時の接続の資料なし')) +
        '<small>' +
        t('집결점까지 갈 수 없는 지점 ', 'Lost access ', '集合地点へ行けなくなった数 ') +
        lost +
        ' / ' +
        known +
        t('곳', ' nodes', 'ノード') +
        '</small>',
      fmt(before) +
        ' → ' +
        fmt(now) +
        ' m<small>' +
        t('배수 ', 'Pumped ', '排水 ') +
        fmt(after.drained) +
        ' m³ · ' +
        t('저류 ', 'Stored ', '貯留 ') +
        fmt(after.stored) +
        ' m³</small>',
    ]
    $('Question').textContent = [
      t('어디가 낮을까요?', 'Where is the low ground?', 'どこが低いですか？'),
      t('비가 오면 어디가 막힐까요?', 'Which paths could flood?', '雨が降るとどこが通れなくなりますか？'),
      t(
        '가상 집결점 B까지 갈 수 있을까요?',
        'Can A reach trial point B?',
        '仮の集合地点Bまで行けますか？',
      ),
      t(
        '시설을 놓으면 얼마나 달라질까요?',
        'How much can a proposal change?',
        '施設を置くとどれだけ変わりますか？',
      ),
    ][mode]
    $('Result').innerHTML = result[mode]
    $('Hint').textContent = [
      t(
        '지도를 눌러 이 지역에서 가장 낮은 곳과의 높이 차이를 확인하세요.',
        'Tap to inspect height above local minimum.',
        '地図を押すと、地域の最低点からの高さが分かります。',
      ),
      t(
        '강우량과 지속 시간, 통행이 어렵다고 가정할 수심을 정하세요. 지도를 누르면 계산된 최대 수심이 보입니다.',
        'Rain rate · duration · exclusion depth. Tap for simulated peak depth.',
        '1時間の雨量・続く時間・通れないと仮定する水深。地図を押すと計算上の最高水深が分かります。',
      ),
      t(
        '변경할 지점을 고른 뒤 보행로를 누르세요. 평소 B까지 길이 이어지는 지점만 셉니다.',
        'Choose an endpoint and tap a path. Counts only nodes originally connected to B.',
        '変える地点を選んでから歩道を押してください。平常時にBとつながっているノードだけを数えます。',
      ),
      t(
        '시설을 고르고 지도를 누르세요. 후보지는 기준 이상 보행 길이가 긴 칸부터 추가합니다. 최대 8곳.',
        'Select a facility and tap the map. Suggestions rank cells by affected path length. Up to eight.',
        '施設を選んで地図を押してください。候補地は、基準以上の歩道が長いマスから追加します。最大8か所です。',
      ),
    ][mode]
    $('Tools').replaceChildren()
    function button(key, name, fn) {
      const el = document.createElement('button')
      el.textContent = name
      el.dataset.tool = key
      el.setAttribute('aria-pressed', tool === key)
      el.onclick = () => {
        fn()
        $('Read').textContent = ''
        refresh()
      }
      $('Tools').append(el)
    }
    if (mode === 2) {
      button('origin', t('출발 A', 'Start A', '出発 A'), () => (tool = 'origin'))
      button('target', t('집결 B', 'Point B', '集合 B'), () => (tool = 'target'))
      button('demo', t('예시', 'Example', '例'), demo)
      button('zoom', t('경로 확대', 'Fit route', '経路を拡大'), () => {
        const line = detour?.line ||
          normal?.line || [start.x, start.z, target.x, target.z]
        const xs = line.filter((_, i) => i % 2 === 0),
          zs = line.filter((_, i) => i % 2 === 1)
        frame(
          [Math.min, Math.max].map((fn) => ({ x: fn(...xs), z: fn(...zs) })),
        )
      })
    }
    if (mode === 3) {
      button('suggest', t('후보지 추가', 'Suggest site', '候補地を追加'), () => {
        const score = new Map()
        for (const p of points) {
          const k = index(p)
          if (cells[k].water || sites.some((s) => s.k === k) || !wet(after)(p))
            continue
          score.set(k, (score.get(k) || 0) + p.m)
        }
        const best = [...score].sort((a, b) => b[1] - a[1])[0]
        if (best && sites.length < 8) {
          sites.push({ k: best[0], type: tool })
          baseline = false
        }
      })
      button('pump', t(
        '배수 300 m³/h',
        'Pump 300 m³/h',
        '排水 300 m³/h',
      ), () => (tool = 'pump'))
      button('tank', t(
        '저류 500 m³',
        'Store 500 m³',
        '貯留 500 m³',
      ), () => (tool = 'tank'))
      $('Tools').querySelector('[data-tool=suggest]').disabled =
        sites.length >= 8 ||
        !points.some(
          (p) => wet(after)(p) && !sites.some((s) => s.k === index(p)),
        )
      button('undo', t('취소', 'Undo', '取り消し'), () => {
        sites.pop()
        baseline = false
      })
      button(
        'compare',
        baseline
          ? t('설치 후 지도', 'After map', '設置後の地図')
          : t('설치 전 지도', 'Before map', '設置前の地図'),
        () => (baseline = !baseline),
      )
      for (const el of $('Tools').querySelectorAll(
        '[data-tool=undo],[data-tool=compare]',
      ))
        el.disabled = !sites.length
    }
    for (const el of box.querySelectorAll('[data-step]'))
      el.setAttribute('aria-pressed', +el.dataset.step === mode)
    $('Next').textContent = modes[(mode + 1) % 4] + t(' 보기 →', ' →', ' を見る →')
    summary = {
      scenarioOnly: true,
      rateMMh: rate,
      hours,
      thresholdM: limit,
      runoff: 0.8,
      gridM: step,
      view: baseline ? 'before' : 'after',
      beforeM: before,
      afterM: now,
      normal,
      detour,
      connectedBefore: known,
      lost,
      origin: [start.x, start.z],
      trialTarget: [target.x, target.z],
      sites: after.plan.map((s) => ({
        ...s,
        x: cells[s.k].x,
        z: cells[s.k].z,
      })),
      pumpedM3: after.drained,
      storedM3: after.stored,
    }
  }
  function pick(p) {
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > region.width / 2) return
    const k = index(p),
      c = cells[k],
      msg = (s) => ($('Read').textContent = s)
    if (mode === 2) {
      const q = nodes.reduce((a, v) => (dist(p, a) < dist(p, v) ? a : v))
      if (dist(q, p) > 35)
        return msg(t(
          '보행로에 더 가까이 누르세요.',
          'Tap closer to a path.',
          '歩道のもっと近くを押してください。',
        ))
      if ((tool === 'origin' ? target : start) === q)
        return msg(t('다른 지점을 선택하세요.', 'Choose another point.', '別の地点を選んでください。'))
      if (tool === 'origin') {
        start = q
        tool = 'target'
      } else {
        target = q
        tool = 'origin'
      }
    } else if (c.water) return msg(t('수면 제외', 'Water excluded', '水面は除外'))
    else if (mode === 3) {
      if (sites.length >= 8 || sites.some((s) => s.k === k))
        return msg(
          t(
            '빈 칸을 선택하거나 취소하세요.',
            'Choose an empty cell or undo.',
            '空いているマスを選ぶか、取り消してください。',
          ),
        )
      sites.push({ k, type: tool })
      baseline = false
    }
    msg('')
    refresh()
    msg(
      t('상대 높이 ', 'Relative ', '相対的な高さ ') +
        (c.h - low).toFixed(1) +
        ' m · ' +
        t('최고 수심 ', 'Peak ', '最高水深 ') +
        fmt((baseline ? base : after).peak[k] * 100) +
        ' cm',
    )
  }
  function draw({ g, coord, line, circle, label, scale }) {
    const r = baseline ? base : after
    g.save()
    for (const c of land) {
      const v = r.peak[c.k],
        f = (c.h - low) / (high - low || 1)
      g.globalAlpha = mode === 0 ? 0.67 : Math.min(0.83, (0.85 * v) / limit)
      g.fillStyle =
        mode === 0
          ? 'hsl(' + (202 - 160 * f) + ' 58% ' + (40 + 22 * f) + '%)'
          : v >= limit * 2
            ? '#5362fc'
            : v >= limit
              ? '#009ce9'
              : '#63dcff'
      g.fillRect(
        ...coord(c.x - step / 2, c.z - step / 2),
        step * scale + 0.2,
        step * scale + 0.2,
      )
    }
    g.restore()
    if (mode !== 0)
      for (const p of points)
        if (wet(r)(p))
          line(
            [p.x - p.dx / 2, p.z - p.dz / 2, p.x + p.dx / 2, p.z + p.dz / 2],
            null,
            '#ff675f',
            3,
          )
    if (mode === 2) {
      if (normal) line(normal.line, null, '#ffcf67', 7)
      if (detour) line(detour.line, null, '#47ffdc', 4)
      for (const [q, s] of [
        [start, 'A'],
        [target, 'B'],
      ]) {
        const a = coord(q.x, q.z)
        circle(...a, 11, 'white', '#0e2840')
        label(s, ...a, '#0e2840')
      }
    }
    if (!baseline)
      for (const s of sites) {
        const c = cells[s.k],
          a = coord(c.x, c.z)
        circle(...a, 10, '#ffedac', '#18344a')
        label(s.type === 'pump' ? 'P' : 'S', ...a, '#18344a')
      }
  }
  return {
    update,
    pick,
    draw,
    isWet: (p) => wet(after)(p),
    trialTank(paths) {
      if (sites.length >= 8) return null
      const lengths = new Map()
      for (const p of paths) {
        const k = index(p)
        if (cells[k].water || sites.some((s) => s.k === k)) continue
        lengths.set(k, (lengths.get(k) || 0) + Math.round(p.m * 1000))
      }
      const best = [...lengths].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]
      if (!best) return null
      const k = best[0]
      const trial = storm(b, summary.rateMMh, summary.hours, [
        ...sites,
        { k, type: 'tank' },
      ])
      return {
        site: cells[k],
        wet: wet(trial),
        depth: (p) => [after.peak[index(p)], trial.peak[index(p)]],
      }
    },
    get summary() {
      return summary
    },
    legend: () =>
      [
        t('파랑 낮음 → 노랑 높음', 'Blue low → yellow high', '青＝低い → 黄＝高い'),
        t(
          '파랑 물고임 · 빨강 제외 구간',
          'Blue pooling · red excluded',
          '青＝水たまり・赤＝通れない区間',
        ),
        t(
          '노랑 평시 · 민트 우회 · 빨강 제외',
          'Gold baseline · mint reroute · red excluded',
          '黄＝平常時・ミント＝迂回・赤＝通れない',
        ),
        (baseline ? t('설치 전', 'Before', '設置前') : t('설치 후', 'After', '設置後')) +
          t(' · P 배수 · S 저류', ' · P pump · S storage', ' ・P 排水 ・S 貯留'),
      ][mode],
  }
}
