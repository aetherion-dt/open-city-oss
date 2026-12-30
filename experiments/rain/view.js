// Draws one day of gauge readings: a map, two gauges side by side and one time slider for both.
;(() => {
  const $ = (id) => document.getElementById(id)
  const asked = new URLSearchParams(location.search).get('lang')
  const lang = [window.labLocale?.lang, asked, ...(navigator.languages || [])]
    .map((code) => code?.toLowerCase().slice(0, 2)).find((code) => ['ko', 'en', 'ja'].includes(code)) || 'en'
  // A number never parts from its unit at the end of a line.
  const T = (ko, en, ja) => (lang === 'ko' ? ko : lang === 'ja' ? ja : en).replace(/(\d\+?) (?=[mk]m)/g, '$1\u00a0')
  const put = (node, text) => { if (node.textContent !== text) node.textContent = text }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const endpoint = 'https://api-open.data.gov.sg/v2/real-time/api/rainfall'
  const { distance, read, factor, around, neighbours, count } = rainModel

  const mm = (tenths) => (tenths / 10).toFixed(1)
  // With readings missing, the total is only known to be at least this much.
  const known = (g) => mm(g.total) + (g.missing.length ? '+' : '')
  const km = (value) => value.toFixed(1) + '\u00a0km'
  // One decimal. A second one appears only when rounding would lift a value over 1.5 or 2, the limits used in the text.
  const times = (value) => {
    if (value >= 10) return value.toFixed(0)
    const short = value.toFixed(1)
    return [1.5, 2].some((limit) => value < limit && short >= limit) ? (Math.floor(value * 100) / 100).toFixed(2) : short
  }
  const clock = (minutes) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  // Four gauges have no name in the published list.
  const title = (g) => (g.name === g.id ? T('관측소 ', 'Gauge ', '観測所 ') + g.id : g.name)
  const brief = (g) => title(g).replace('Meteorological Station', 'Met Station')

  // The archived day. Until 20:00 one step is five minutes. Little fell later, so the rest takes steps of a quarter hour.
  // The slider starts at noon with the rain since midnight already counted.
  function archivedDay() {
    const gauges = read(archive.stations), steps = []
    for (let i = 144; i <= 240; i++) steps.push(i)
    for (let i = 243; i < 287; i += 3) steps.push(i)
    steps.push(287)
    const at = (hour) => steps.indexOf(hour * 12)
    return {
      gauges, steps, live: false, clocks: archive.stations[0].mm.map((_, i) => clock(i * 5)),
      ticks: [[0, T('12시', '12:00', '12時')], ...[14, 16, 18, 20].map((hour) => [at(hour), String(hour)]), [steps.length - 1, T('24시', '24', '24時')]],
      late: at(20),
    }
  }

  // The service answers for one day, newest first, 25 readings at a time. The view takes the last two hours of them.
  function liveDay(data) {
    const step = 3e5, rows = new Map()
    for (const row of data.readings) {
      const seen = new Map()
      for (const { stationId, value } of row.data) {
        const good = typeof value === 'number' && value >= 0 ? value : null
        seen.set(stationId, seen.has(stationId) && seen.get(stationId) !== good ? null : good)
      }
      rows.set(Date.parse(row.timestamp), seen)
    }
    const times = [...rows.keys()].sort((x, y) => x - y)
    // Gauges report one after another. The newest reading waits until it holds as many as the one before.
    if (times.length > 1 && rows.get(times.at(-1)).size < rows.get(times.at(-2)).size) times.pop()
    if (!times.length || !data.stations.length) throw Error('empty')
    // A time that is not in the answer stays in the row of times, without a value at any gauge.
    const end = times.at(-1), count = Math.min(24, Math.round((end - times[0]) / step) + 1)
    const span = Array.from({ length: count }, (_, i) => end - (count - 1 - i) * step)
    const local = span.map((time) => new Date(time + 288e5).toISOString()), clocks = local.map((time) => time.slice(11, 16))
    const last = count - 1, middle = Math.round(last / 2)
    return {
      gauges: read(data.stations.map((s) => ({
        id: s.id, name: s.name || s.id, latitude: s.location.latitude, longitude: s.location.longitude,
        mm: span.map((time) => rows.get(time)?.get(s.id) ?? null),
      }))),
      steps: span.map((_, i) => i), clocks, live: true, date: local[last].slice(0, 10),
      period: count === 24 ? T('2시간', '2 hours', '2時間') : T(`${count * 5}분`, `${count * 5} min`, `${count * 5}分`),
      ticks: last > 3 ? [[0, clocks[0]], [middle, clocks[middle]], [last, clocks[last]]] : [[last, clocks[last]]],
    }
  }

  const saved = archivedDay()
  let day, at, a, b, follow = true, marked = false, timer = 0, dots = [], paint = () => {}
  const find = (id) => day.gauges.find((g) => g.id === id)
  const last = () => day.steps.length - 1

  /* Text that never changes */
  const total = count(neighbours(saved.gauges))
  document.documentElement.lang = lang
  document.title = T('가장 가까운 관측소만 보면 될까요? · 싱가포르 강수 관측', 'Is the nearest rain gauge enough? · Singapore', '最寄りの観測所だけで十分？ · シンガポールの雨量')
  $('question').innerHTML = T('비가 얼마나 왔는지, <span>가장 가까운 관측소만 보면 될까요?</span>', 'Is the nearest rain gauge enough?', '雨量は、<span>最寄りの観測所だけで十分？</span>')
  $('lead').innerHTML = T(
    `2026년 12월 10일 싱가포르에서는 관측소 ${total.compared}곳 중 <b>${total.twice}곳</b>이 가장 가까운 관측소와 하루 강수량이 2배 이상 차이 났습니다. 지도에서 한 곳을 눌러 비교해 보세요.`,
    `In Singapore on 10 December 2026, the day’s rain at <b>${total.twice} of ${total.compared} gauges</b> differed from the nearest gauge by a factor of two or more. Tap a gauge on the map to compare.`,
    `2026年12月10日のシンガポールでは、観測所${total.compared}か所のうち<b>${total.twice}か所</b>で、1日の雨量が最寄りの観測所と2倍以上違いました。地図で1か所を選んで比べてください。`)
  put($('nearest'), T('가장 가까운 관측소와 비교', 'Compare with nearest', '最寄りと比べる'))
  $('a').setAttribute('aria-label', T('관측소 A, 건물이 있다고 생각할 곳', 'Gauge A, where your building would be', '観測所A、建物があると考える場所'))
  $('b').setAttribute('aria-label', T('관측소 B, 비교할 곳', 'Gauge B, to compare with', '観測所B、比べる場所'))
  $('time').setAttribute('aria-label', T('시각', 'Time', '時刻'))
  $('station').setAttribute('aria-label', T('관측소 지도. 화살표 키로 옆 관측소를 고릅니다.', 'Gauge map. Arrow keys select the next gauge.', '観測所の地図。矢印キーで隣の観測所を選びます。'))

  /* Choosing */
  function choose(first, second) {
    if (first) a = first
    if (second) { b = second; follow = false }
    const near = around(a, day.gauges)[0]?.gauge || day.gauges.find((g) => g !== a)
    follow = follow || b === a || b === near
    if (follow) b = near
    const far = distance(a, b)
    put($('whyA'), T('건물이 여기라면', 'If you are here', '建物がここなら'))
    put($('whyB'), T(`${km(far)} 떨어진 곳`, `${km(far)} away`, `${km(far)}先`))
    put($('nameA'), brief(a))
    put($('nameB'), brief(b))
    const byName = [...day.gauges].sort((x, y) => title(x).localeCompare(title(y)))
    fill($('a'), byName.map((g) => [g.id, title(g)]), a.id)
    fill($('b'), [['', T('가장 가까운 관측소', 'Nearest gauge', '最寄りの観測所')], ...day.gauges.filter((g) => g !== a)
      .map((g) => [g.id, title(g), distance(a, g)]).sort((x, y) => x[2] - y[2]).map(([id, name, d]) => [id, `${name} · ${km(d)}`])], b.id)
    $('nearest').setAttribute('aria-pressed', String(follow))
    // A Japanese line may break anywhere, so its clauses are kept whole.
    $('answerText').innerHTML = `<i>${answer(far).split('、').join('、</i><i>')}</i>`
    paint()
  }
  function fill(select, options, value) {
    select.replaceChildren(...options.map(([id, text]) => new Option(text, id)))
    select.value = value
  }
  // The cards count up with the slider. The sentence above them is about the whole period, and says so.
  // Every clause fits a 320 px phone, so that the sentence takes two lines at most and nothing below it moves.
  function answer(far) {
    const live = day.live, ratio = factor(a.total, b.total), most = mm(Math.max(a.total, b.total))
    const say = (ko, en, ja) => T(ko, (live ? `Last ${day.period}: ` : 'Over the day, ') + en, ja)
    const rain = live ? `최근 ${day.period} 강수량` : '하루\u00a0강수량'
    const gap = [['A', a], ['B', b]].find(([, g]) => g.missing.length)
    if (gap) return T(`${gap[0]}에 관측이 누락돼 배수를 계산하지 않습니다.`, `Gauge ${gap[0]} has missing readings, so no factor is given.`, `${gap[0]}に欠測があるため、倍率は計算しません。`)
    if (ratio === null) return say(`두 곳 모두 ${rain}이 1 mm가 안 돼 비교하지 않습니다.`, 'both gauges stayed under 1 mm, too little to compare.', `2か所とも1 mm未満のため、${live ? `直近${day.period}は` : '1日の雨量は'}比べません。`)
    if (ratio === Infinity) return say(`${live ? '최근 ' + day.period : '하루'} 동안 한 곳은 ${most} mm, 다른 곳은 비가 기록되지 않았습니다.`, `one gauge recorded ${most} mm, the other no rain.`, `${live ? `直近${day.period}で` : '1日で'}一方は${most} mm、もう一方は雨の記録がありません。`)
    const x = times(ratio), same = x === '1.0'
    if (ratio < 1.5) return say(
      (follow ? `가장 가까운 관측소와 ${rain}이 ` : `${km(far)} 떨어진 두 곳의 ${rain}이 `) + (same ? '거의 같았습니다.' : `${x}배 차이로 비슷했습니다.`),
      (follow ? 'the nearest gauge ' : `gauges ${km(far)} apart `) + (same ? 'recorded almost the same.' : (follow ? 'was' : 'were') + ` within a factor of\u00a0${x}.`),
      (follow ? '最寄りの観測所とほぼ同じで、' : `${km(far)}離れてもほぼ同じで、`) + (live ? `直近${day.period}の差は` : '1日の雨量の差は') + (same ? 'わずかです。' : `${x}倍です。`))
    return say(
      (follow ? '' : km(far) + ' 거리 · ') + (a.total > b.total ? 'A의 ' + rain + '은 B의 ' : 'B의 ' + rain + '은 A의 ') + x + '배입니다.',
      (follow ? 'even the nearest gauge' : `gauges ${km(far)} apart`) + ` differed by a factor of\u00a0${x}.`,
      (follow ? '最寄りの観測所でも、' : `${km(far)}離れた2か所で、`) + (live ? `直近${day.period}で` : '1日の雨量は') + `${x}倍違いました。`)
  }

  /* Map. Positions are screen pixels, so text and circles keep their size at every width. */
  const area = { west: 103.6, east: 104.092, south: 1.17, north: 1.476 }
  const shrink = Math.cos((1.35 * Math.PI) / 180)
  const shade = (tenths) => 'r' + (tenths < 50 ? 1 : tenths < 100 ? 2 : tenths < 200 ? 3 : tenths < 400 ? 4 : 5)
  let width = 0, height = 0, scale = 1, large = false, preview = false
  const place = (longitude, latitude) => [
    width / 2 + (longitude - (area.west + area.east) / 2) * shrink * scale,
    height / 2 + ((area.north + area.south) / 2 - latitude) * scale]
  const radius = (tenths) => (tenths ? Math.max(large ? 3.6 : 2.6, width * (preview ? .0044 : .0036) * Math.sqrt(tenths / 10)) : large ? 3.4 : 2.4)

  function drawMap() {
    const box = $('map').getBoundingClientRect()
    width = box.width; height = box.height; large = width > 520
    // The catalogue takes its preview picture from this map alone and shows it a quarter as large.
    preview = $('map').hasAttribute('data-tile')
    scale = Math.min(width / ((area.east - area.west) * shrink), height / (area.north - area.south))
    const coast = land.rings.map((ring) => {
      let path = ''
      for (let i = 0; i < ring.length; i += 2) path += (i ? 'L' : 'M') + place(ring[i], ring[i + 1]).map((v) => v.toFixed(1)).join(' ')
      return path + 'Z'
    }).join('')
    const order = [...day.gauges].sort((x, y) => y.total - x.total)
    const twice = new Map(neighbours(day.gauges).filter((row) => row.factor >= 2).map((row) => [row.gauge, row.other]))
    for (const g of day.gauges) g.xy = place(g.longitude, g.latitude)
    $('map').setAttribute('viewBox', `0 0 ${width} ${height}`)
    $('map').innerHTML = `<path class="edge" d="${coast}"/><path class="land" d="${coast}"/>` +
      `<path class="links" d="${[...twice].map(([g, o]) => `M${g.xy.map((v) => v.toFixed(1))}L${o.xy.map((v) => v.toFixed(1))}`).join('')}"/>` +
      order.map((g) => `<g class="dot" transform="translate(${g.xy.map((v) => v.toFixed(1))})"><circle r="0"/>${g.missing.length ? `<path d="M-4-4 4 4M4-4-4 4"/>` : ''}</g>`).join('') +
      '<g id="pair"></g>'
    dots = order.map((gauge, i) => ({ gauge, node: $('map').querySelectorAll('.dot')[i] }))
    for (const dot of dots) {
      dot.node.dataset.id = dot.gauge.id
      dot.ring = dot.node.firstChild
      dot.twice = twice.has(dot.gauge)
      dot.node.insertAdjacentHTML('beforeend', '<line class="shaft"/><line class="glint" x1="-1" x2="-1"/><ellipse class="cap" rx="2.5" ry="1.6"/>')
      ;[dot.shaft, dot.glint, dot.cap] = [...dot.node.children].slice(-3)
    }
    $('map').classList.toggle('marked', marked)
    const n = twice.size
    put($('mark'), T(`2배 이상 다른 ${n}곳 표시`, `Mark the ${n} that differ 2×`, `2倍以上の${n}か所を表示`))
    $('mark').disabled = !n
    const sample = (value) => { const r = radius(value * 10); return `<svg width="${2 * r}" height="${2 * r}"><circle cx="${r}" cy="${r}" r="${r}" fill="var(--${shade(value * 10)})"/></svg><span>${value}</span>` }
    $('legend').innerHTML = `<div>${sample(1)}${sample(10)}${sample(50)}<span>mm</span></div>` +
      `<div><svg width="9" height="9"><circle cx="4.500" cy="4.500" r="3.400" fill="var(--land)" stroke="var(--sub)" stroke-width="1.400"/></svg><span>0 mm</span>` +
      `<svg width="10" height="10"><path d="M1 1 9 9M9 1 1 9" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/></svg><span>${T('값 없음', 'no reading', '欠測')}</span>` +
      `<svg width="13" height="13"><circle cx="6.500" cy="6.500" r="5" fill="var(--r3)" stroke="var(--ink)" stroke-width="1.800"/></svg><span>${T('지금 비', 'raining', '降雨中')}</span></div>`
  }

  // A and B point away from each other, so that their letters never cover the other gauge.
  function drawPair() {
    const size = preview ? width * .03 : large ? 13 : 10.5
    const [ax, ay] = a.xy, [bx, by] = b.xy, long = Math.hypot(ax - bx, ay - by) || 1
    const tag = (g, letter, sign) => {
      const r = radius(g.total) + 3, ux = sign * (ax - bx) / long, uy = sign * (ay - by) / long
      const x = Math.max(size + 2, Math.min(width - size - 2, g.xy[0] + ux * (r + size + 2)))
      const y = Math.max(size + 2, Math.min(height - size - 2, g.xy[1] + uy * (r + size + 2)))
      const right = ux >= 0
      return `<g class="is-${letter.toLowerCase()}"><circle class="halo" cx="${g.xy[0]}" cy="${g.xy[1]}" r="${r}"/><circle class="ringed" cx="${g.xy[0]}" cy="${g.xy[1]}" r="${r}"/>` +
        `<circle class="badge" cx="${x}" cy="${y}" r="${size}"/><text class="letter" x="${x}" y="${y + size * .37}" font-size="${size * 1.25}">${letter}</text>` +
        `<text class="sum" x="${x + (right ? 1 : -1) * size * 1.4}" y="${y + size * .55}" text-anchor="${right ? 'start' : 'end'}" font-size="${size * 1.9}">${known(g)} mm</text></g>`
    }
    // The line between them shows only where the two rings leave room.
    const from = (radius(a.total) + 5) / long, to = 1 - (radius(b.total) + 5) / long
    const spot = (t) => `${(ax + (bx - ax) * t).toFixed(1)} ${(ay + (by - ay) * t).toFixed(1)}`
    $('pair').innerHTML = (to > from ? `<path class="tie" d="M${spot(from)}L${spot(to)}"/>` : '') + tag(b, 'B', -1) + tag(a, 'A', 1)
  }

  /* Both running totals on one scale */
  let plot
  function drawCurves() {
    const box = $('curves').getBoundingClientRect(), w = box.width, h = box.height
    const top = 20, floor = h - 20, edge = 12
    const most = Math.max(a.total, b.total) / 10
    const limit = [2, 5, 10, 20, 40, 60, 80, 100, 150, 200, 300, 500].find((v) => v >= most) || Math.ceil(most / 100) * 100
    const x = (step) => edge + (last() ? step / last() : 1) * (w - 2 * edge)
    const y = (tenths) => floor - (tenths / 10 / limit) * (floor - top)
    const line = (g, to) => { let d = ''; for (let s = 0; s <= to; s++) d += (s ? 'L' : 'M') + x(s).toFixed(1) + ' ' + y(g.running[day.steps[s]]).toFixed(1); return d }
    plot = { x, y, line, w, edge }
    // Compare only instants that can be reached on this timeline.
    const gap = $('peakGap')
    gap.disabled = Boolean(a.missing.length || b.missing.length)
    const delta = (s) => Math.abs(a.running[day.steps[s]] - b.running[day.steps[s]])
    const peak = day.steps.reduce((best, _, s) => delta(s) > delta(best) ? s : best, 0)
    const stamp = day.clocks[day.steps[peak]]
    put(gap, gap.disabled
      ? T('관측값이 빠져 최대 차이를 알 수 없습니다', 'Missing readings · maximum unavailable', '欠測のため最大差を比較できません')
      : T('누적 강수량 차이가 가장 큰 시각', 'Largest cumulative gap on timeline', '表示時点での積算雨量の最大差') +
        ' · ' + mm(delta(peak)) + ' mm → ' + stamp)
    gap.onclick = () => { stop(); go(peak) }
    const mark = gap.disabled ? '' : `<path class="gapMark" d="M${x(peak)} ${y(a.running[day.steps[peak]])}V${y(b.running[day.steps[peak]])}"/>`
    // Names stand above their line. If the lines end close together, the lower name goes below or the upper one moves up.
    const [high, low] = a.total >= b.total ? [a, b] : [b, a]
    let up = y(high.total) - 7, down = y(low.total) - 7
    if (down - up < 17) { if (y(low.total) + 17 < floor) down = y(low.total) + 17; else up = down - 17 }
    const name = (g, spot) => `<text class="name" x="${w - edge}" y="${spot.toFixed(1)}" text-anchor="end">${g === a ? 'A' : 'B'} ${known(g)} mm</text>`
    $('curves').setAttribute('viewBox', `0 0 ${w} ${h}`)
    $('curves').innerHTML = (day.late ? `<rect class="late" x="${x(day.late)}" y="${top - 12}" width="${x(last()) - x(day.late)}" height="${floor - top + 12}"/>` : '') +
      [limit / 2, limit].map((v) => `<path class="grid" d="M${edge} ${y(v * 10)}H${w - edge}"/><text x="${edge}" y="${y(v * 10) - 4}">${v}${v === limit ? ' mm' : ''}</text>`).join('') +
      `<path class="base" d="M${edge} ${floor}H${w - edge}"/>` +
      day.ticks.map(([step, text], i) => `<text x="${step === last() ? w - edge / 2 : i ? x(step) : edge / 2}" y="${h - 4}" text-anchor="${step === last() ? 'end' : i ? 'middle' : 'start'}">${text}</text>`).join('') +
      [[b, 'b'], [a, 'a']].map(([g, k]) => `<path class="plan is-${k}" d="${line(g, last())}"/>`).join('') +
      '<path class="at"/><path class="done is-b"/><path class="done is-a"/><circle class="point is-b" r="5"/><circle class="point is-a" r="5"/>' +
      mark + name(high, up) + name(low, down)
    $('curves').setAttribute('aria-label', T(
      `누적 강수량. A ${title(a)} ${known(a)} mm, B ${title(b)} ${known(b)} mm`,
      `Rain added up over time. A ${title(a)} ${known(a)} mm, B ${title(b)} ${known(b)} mm`,
      `積算雨量。A ${title(a)} ${known(a)} mm、B ${title(b)} ${known(b)} mm`))
    for (const key of ['at', 'done.is-a', 'done.is-b', 'point.is-a', 'point.is-b']) plot[key] = $('curves').querySelector('.' + key)
  }

  // Columns encode a single interval. Direction always uses the previous raw sample.
  let pulse = false, rise = -1
  const change = (g, i) => i && !g.missing.includes(i) && !g.missing.includes(i - 1)
    ? Math.round(g.mm[i] * 10) - Math.round(g.mm[i - 1] * 10) : null
  const reading = (g, i) => {
    if (g.missing.includes(i)) return T('결측', 'Missing', '欠測')
    const d = change(g, i)
    return mm(Math.round(g.mm[i] * 10)) + ' mm ' + (d === null ? '?' : d === 0 ? '=' : (d > 0 ? '↑' : '↓') + mm(Math.abs(d)))
  }
  function preparePulse() {
    rise = -1
    let best = 0
    day.steps.forEach((i, s) => {
      const d = change(a, i)
      if (d > best) { rise = s; best = d }
    })
    $('rise').disabled = rise < 0
    put($('rise'), rise < 0 ? T('A 강수량 증가 기록 없음', 'No observed rise at A', 'Aの増加記録なし') :
      T('A 강수량 최대 증가 시각', 'A · biggest rise', 'A 最大の増加') + ' → ' + day.clocks[day.steps[rise]])
    $('mark').disabled = pulse || !dots.some(d => d.twice)
  }
  $('earlier').ariaLabel = T('이전 시점', 'Previous time', '前の時点')
  $('later').ariaLabel = T('다음 시점', 'Next time', '次の時点')
  put($('pulseKey'), T('기둥 높이 · 5분 강수량 (mm) · 직전 5분 대비 청록 ↑ 증가 · 주황 ↓ 감소 · × 결측 · ? 비교 불가',
    'Height · 5-min rain (mm) · vs previous 5 min: teal ↑ rise, orange ↓ fall · × missing · ? unknown change',
    '柱の高さは5分雨量 (mm) · 直前の5分比で青緑 ↑ 増加、橙 ↓ 減少 · × 欠測 · ? 比較不可'))
  const seekPulse = s => { stop(); go(s) }
  $('rise').onclick = () => seekPulse(rise)
  $('earlier').onclick = () => seekPulse(at - 1)
  $('later').onclick = () => seekPulse(at + 1)
  put($('pulse'), T('지도에서 5분 강수 변화 보기', 'Explore 5-minute rain on map', '地図で5分雨量の変化を見る'))
  $('pulse').onclick = () => {
    stop()
    pulse = !pulse
    $('pulse').setAttribute('aria-expanded', String(pulse))
    $('pulsePanel').hidden = !pulse
    $('station').classList.toggle('active', pulse)
    put($('pulse'), pulse ? T('누적 강수량 지도 보기', 'Return to totals', '積算雨量の地図に戻る') :
      T('지도에서 5분 강수 변화 보기', 'Explore 5-minute rain on map', '地図で5分雨量の変化を見る'))
    paint()
    if (pulse && at === last() && rise >= 0) go(rise)
  }

  /* One moment, on the map, in the two cards and on the curves */
  function frame() {
    const i = day.steps[at], end = at === last(), now = day.clocks[i]
    if (pulse) {
      $('earlier').disabled = !at
      $('later').disabled = end
      $('readings').setAttribute('aria-live', timer ? 'off' : 'polite')
      put($('readings'), now + ' · A ' + reading(a, i) + ' · B ' + reading(b, i))
    }
    for (const { gauge, node, ring, twice, shaft, glint, cap } of dots) {
      const gone = gauge.missing.includes(i)
      const sum = pulse ? (gone ? 0 : Math.round(gauge.mm[i] * 10)) : gauge.running[i]
      if (pulse && sum > 0) {
        const d = change(gauge, i)
        const h = Math.min(gauge.xy[1] - 3, (large ? 6 : 4) + sum * (large ? .39 : .23))
        node.dataset.trend = d === null ? 'unknown' : d > 0 ? 'up' : d < 0 ? 'down' : 'steady'
        shaft.setAttribute('class', 'shaft ' + node.dataset.trend)
        shaft.setAttribute('y2', -h)
        glint.setAttribute('y2', -h)
        cap.setAttribute('cy', -h)
      } else delete node.dataset.trend
      ring.setAttribute('r', (pulse ? 2.6 : radius(sum)).toFixed(1))
      node.setAttribute('class', 'dot' + (gone ? ' gone' : sum ? ' ' + shade(sum) : ' dry') + (gauge.mm[i] > 0 ? ' now' : '') + (twice ? ' twice' : ''))
    }
    for (const [g, letter] of [[b, 'B'], [a, 'A']]) {
      const gone = g.missing.includes(i), before = g.missing.some((m) => m <= i), sum = g.running[i]
      const text = mm(sum) + (before ? '+' : '')
      $('mm' + letter).innerHTML = `${text} <small>mm</small>`
      put($('from' + letter), gone ? T('지금 값 없음', 'no reading now', 'いま欠測') : before ? T('빠진 값 있음', 'has gaps', '欠測あり')
        : g.start < 0 || g.start > i ? T('1 mm 미만', 'under 1 mm', '1 mm未満') : T(`${day.clocks[g.start]}에 1 mm 도달`, `1 mm by ${day.clocks[g.start]}`, `${day.clocks[g.start]}に1 mm到達`))
      const k = letter.toLowerCase()
      plot['done.is-' + k].setAttribute('d', plot.line(g, at))
      plot['point.is-' + k].setAttribute('cx', plot.x(at))
      plot['point.is-' + k].setAttribute('cy', plot.y(sum))
    }
    plot.at.setAttribute('d', `M${plot.x(at)} 8V${$('curves').viewBox.baseVal.height - 20}`)
    const period = day.live ? T(`최근 ${day.period} 동안 내린 비`, `Rain, last ${day.period}`, `直近${day.period}の雨量`) : T('하루 동안 내린 비', 'Rain that day', '1日の雨量')
    put($('until'), end ? period : T(`${now}까지 내린 비`, `Rain until ${now}`, `${now}までの雨量`))
    const diff = a.running[i] - b.running[i]
    $('gapNow').setAttribute('aria-live', timer ? 'off' : 'polite')
    put($('gapNow'), $('peakGap').disabled ? '' : now + ' · ' + (diff === 0
      ? T('누적 강수량 같음', 'Equal totals', '積算雨量は同じ')
      : (diff > 0 ? 'A' : 'B') + ' +' + mm(Math.abs(diff)) + ' mm'))
    $('time').value = at
    $('time').setAttribute('aria-valuetext', end && !day.live ? T('하루 전체', 'Whole day', '1日全体') : now)
  }

  /* Time */
  $('pulsePlay').onclick = () => $('play').click()
  function button() {
    put($('pulsePlay'), timer ? 'Ⅱ' : '▶')
    $('pulsePlay').ariaLabel = timer ? T('멈춤', 'Pause', '停止') : T('재생', 'Play', '再生')
    $('play').innerHTML = `<svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="${timer ? 'M1 1h3.500v12H1zM7.500 1H11v12H7.500z' : 'M1 0v14l11-7z'}"/></svg>` +
      (timer ? T('멈춤', 'Pause', '停止') : T('재생', 'Play', '再生'))
  }
  function stop() { clearInterval(timer); timer = 0; button() }
  function go(step) { at = Math.max(0, Math.min(last(), step)); frame() }
  $('play').onclick = () => {
    if (timer) return stop()
    if (at === last()) go(0)
    // With reduced motion the picture changes in half-hour jumps, about once a second.
    const [jump, pause] = reduced.matches ? [6, 900] : [1, Math.max(110, 6000 / day.steps.length)]
    timer = setInterval(() => { go(at + jump); if (at === last()) stop() }, pause)
    button()
  }
  $('time').oninput = (event) => { stop(); go(+event.target.value) }
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) stop() })
  const drag = (event) => { const box = $('curves').getBoundingClientRect(); go(Math.round(((event.clientX - box.left - plot.edge) / (plot.w - 2 * plot.edge)) * last())) }
  $('curves').onpointerdown = (event) => { if (event.button) return; stop(); $('curves').setPointerCapture(event.pointerId); drag(event) }
  $('curves').onpointermove = (event) => { if ($('curves').hasPointerCapture(event.pointerId)) drag(event) }

  /* Map input */
  function under(event, reach) {
    const box = $('map').getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top
    const near = day.gauges.map((g) => [Math.hypot(g.xy[0] - x, g.xy[1] - y), g]).sort((p, q) => p[0] - q[0])[0]
    return near[0] <= reach ? near[1] : null
  }
  $('station').onclick = (event) => { const g = under(event, 44); if (g) choose(g) }
  $('station').onpointermove = (event) => {
    const g = event.pointerType === 'mouse' && under(event, 24)
    $('tip').hidden = !g
    if (!g) return
    const i = day.steps[at], state = pulse ? reading(g,i) : g.missing.includes(i) ? T('이 시각 값 없음', 'no reading at this time', 'この時刻は欠測') : mm(g.running[i]) + (g.missing.some((m) => m <= i) ? '+' : '') + ' mm'
    put($('tip'), `${title(g)} · ${state}`)
    const tip = $('tip').getBoundingClientRect(), r = radius(g.running[i]) + 8
    $('tip').style.transform = `translate(${Math.max(4, Math.min(width - tip.width - 4, g.xy[0] - tip.width / 2))}px,${g.xy[1] - r - tip.height > 4 ? g.xy[1] - r - tip.height : g.xy[1] + r}px)`
  }
  $('station').onpointerleave = () => { $('tip').hidden = true }
  $('station').onkeydown = (event) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!way) return
    event.preventDefault()
    const next = day.gauges.filter((g) => g !== a).map((g) => {
      const dx = g.xy[0] - a.xy[0], dy = g.xy[1] - a.xy[1], ahead = dx * way[0] + dy * way[1], aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0])
      return [ahead > 0 && aside <= ahead ? ahead + aside : Infinity, g]
    }).sort((p, q) => p[0] - q[0])[0]
    if (next[0] < Infinity) choose(next[1])
  }
  $('a').onchange = (event) => choose(find(event.target.value))
  $('b').onchange = (event) => { if (event.target.value) choose(null, find(event.target.value)); else { follow = true; choose() } }
  $('nearest').onclick = () => { follow = true; choose() }
  $('mark').onclick = () => { marked = !marked; $('mark').setAttribute('aria-pressed', String(marked)); $('map').classList.toggle('marked', marked) }

  /* Another day in the same view */
  function show(next) {
    stop()
    day = next; at = last(); marked = marked && next === saved
    $('mark').setAttribute('aria-pressed', String(marked))
    $('time').max = last()
    $('map').setAttribute('aria-label', T(`싱가포르 우량계 ${day.gauges.length}곳의 위치와 내린 비`, `Position of ${day.gauges.length} rain gauges in Singapore and the rain they recorded`, `シンガポールの雨量計${day.gauges.length}か所の位置と雨量`))
    const keep = a && find(a.id), other = b && !follow && find(b.id)
    a = null; b = null
    paint = () => { preparePulse(); drawPair(); drawCurves(); frame() }
    drawMap()
    // The first view: Kranji Reservoir, 5.4 times the rain of its nearest gauge.
    choose(keep || find('S66') || day.gauges[0], other || undefined)
  }
  function status(text, bad = false) { put($('state'), text); $('state').classList.toggle('bad', bad) }
  function idle() {
    put($('live'), day.live ? T('12월 10일 보기', 'Back to 10 Dec', '12月10日に戻る') : T('최신 관측 조회', 'Get latest readings', '最新の観測を取得'))
    if (!day.live) return status(T('저장된 하루입니다. 누를 때만 조회합니다.', 'Archived day. Fetches only when pressed.', '保存した1日です。押したときだけ取得します。'))
    const lacking = day.gauges.filter((g) => g.missing.length).length, from = day.clocks[0], to = day.clocks.at(-1)
    const [month, date] = day.date.split('-').slice(1).map(Number)
    const short = new Date(day.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    status(T(`싱가포르 시각 ${month}월 ${date}일 ${from}~${to}. 관측 누락 ${lacking}곳`, `${short}, ${from}–${to} in Singapore. ${lacking} with gaps.`, `現地時間${month}月${date}日 ${from}〜${to}。欠測${lacking}か所`))
  }
  $('live').onclick = async () => {
    if (day.live) { show(saved); return idle() }
    stop()
    const wait = new AbortController(), limit = setTimeout(() => wait.abort(), 12000)
    $('live').disabled = true
    status(T('조회 중입니다.', 'Asking for the latest readings.', '取得中です。'))
    try {
      // Without a date the service sends its newest reading alone.
      const today = new Date(Date.now() + 288e5).toISOString().slice(0, 10)
      const reply = await fetch(endpoint + '?date=' + today, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: wait.signal })
      if (!reply.ok) throw Error(reply.status)
      const body = await reply.json()
      if (body.code !== 0) throw Error('answer')
      show(liveDay(body.data))
      idle()
    } catch (error) {
      status(error.message === '429'
        ? T('요청이 많아 지금은 받지 못했습니다. 화면은 그대로입니다.', 'Too many requests. View unchanged.', '混み合っています。表示はそのままです。')
        : T('값을 받지 못했습니다. 화면은 그대로입니다.', 'No answer. View unchanged.', '取得できませんでした。表示はそのままです。'), true)
    } finally {
      clearTimeout(limit)
      $('live').disabled = false
    }
  }

  /* Below the view: the archived day as a whole */
  const pairs = neighbours(saved.gauges)
  put($('bandsTitle'), T('가까울수록 덜 달랐습니다', 'Closer gauges agreed more often', '近いほど違いは少なくなりました'))
  put($('bandsSay'), T('12월 10일, 가장 가까운 관측소와 2배 이상 다른 곳의 수', '10 December: gauges that differed 2× or more from their nearest one', '12月10日、最寄りの観測所と2倍以上違った場所の数'))
  $('bands').innerHTML = [
    [0, 2, T('2 km 안에 있을 때', 'Nearest within 2 km', '最寄りが2 km以内')],
    [2, 3, T('2~3 km 떨어졌을 때', '2 to 3 km away', '2〜3 km')],
    [3, Infinity, T('3 km보다 멀 때', 'More than 3 km away', '3 kmより遠い')],
  ].map(([from, to, text]) => {
    const n = count(pairs.filter((row) => row.km >= from && row.km < to))
    return `<li><b>${text}</b><span>${T(`${n.compared}곳 중 ${n.twice}곳`, `${n.twice} of ${n.compared}`, `${n.compared}か所中${n.twice}か所`)}</span><i style="--part:${(100 * n.twice) / n.compared}%"></i></li>`
  }).join('')
  put($('limitsTitle'), T('이 기록으로 알 수 없는 것', 'What these records cannot tell', 'この記録では分からないこと'))
  const list = (node, items) => node.replaceChildren(...items.map((text) => Object.assign(document.createElement('li'), { textContent: text })))
  list($('limits'), [
    T('건물 위치에 실제로 내린 비. 건물에서 재야 알 수 있습니다.', 'The rain that fell on your building. Only a gauge at the building can.', '建物に実際に降った雨。建物で測らないと分かりません。'),
    T('다른 날의 결과. 우량계의 하루치 합계만 비교했습니다.', 'Other days. This compares the gauge totals of a single day.', 'ほかの日の結果。雨量計の1日分の合計だけを比べました。'),
    T('앞으로 올 비와 침수 여부. 예보나 침수 판단이 아닙니다.', 'Rain to come, or flooding. This is no forecast and no flood statement.', 'これから降る雨や浸水の有無。予報でも浸水の判断でもありません。'),
  ])
  const fold = (id, summary, lead) => { put($(id).querySelector('summary'), summary); if (lead) put($(id).querySelector('p'), lead); return $(id) }
  const holes = saved.gauges.filter((g) => g.missing.length)
  const table = fold('all', T(`관측소 ${saved.gauges.length}곳 모두 보기`, `All ${saved.gauges.length} gauges`, `観測所${saved.gauges.length}か所の一覧`),
    T('차이가 큰 순서입니다. 이름을 누르면 위 화면에서 비교합니다.', 'Largest difference first. Press a name to compare it in the view above.', '違いが大きい順です。名前を押すと上の画面で比べます。'))
  table.querySelector('thead').innerHTML = `<tr><th>${T('관측소와 이웃 관측소', 'Gauge and its nearest one', '観測所と最寄り')}</th><th>mm</th><th>${T('차이', 'Factor', '差')}</th></tr>`
  table.querySelector('tbody').innerHTML = [...pairs].sort((x, y) => y.factor - x.factor).map((row) =>
    `<tr><td><button class="go" type="button" data-id="${row.gauge.id}"><b>${title(row.gauge)}</b><span>${title(row.other)} · ${km(row.km)}</span></button></td><td>${mm(row.gauge.total)}<br>${mm(row.other.total)}</td><td>${times(row.factor)}${T('배', '×', '倍')}</td></tr>`).join('') +
    holes.map((g) => `<tr><td><button class="go" type="button" data-id="${g.id}"><b>${title(g)}</b><span>${T('빠진 값이 있어 비교하지 않음', 'Not compared, readings missing', '欠測があるため比較しない')}</span></button></td><td>${mm(g.total)}+</td><td>–</td></tr>`).join('')
  table.onclick = (event) => {
    const id = event.target.closest('.go')?.dataset.id
    if (!id) return
    if (day.live) { show(saved); idle() }
    follow = true
    choose(find(id))
    $('board').scrollIntoView({ block: 'start', behavior: reduced.matches ? 'auto' : 'smooth' })
  }
  const spans = (missing) => {
    const runs = []
    for (const i of missing) { if (runs.at(-1)?.[1] === i - 1) runs.at(-1)[1] = i; else runs.push([i, i]) }
    return runs.map(([from, to]) => (from === to ? clock(from * 5) : clock(from * 5) + T('~', '–', '〜') + clock(to * 5))).join(', ')
  }
  list(fold('gaps', T(`값이 빠진 관측소 ${holes.length}곳`, `${holes.length} gauges with missing readings`, `欠測のある観測所${holes.length}か所`),
    T('값이 없는 것과 0 mm는 다릅니다. 이 세 곳은 합계를 알 수 없어 강수량 비교에서 제외했습니다. 장비 고장인지는 이 자료로 알 수 없습니다.', 'No reading is not the same as 0 mm. The totals of these three gauges are unknown, so they are left out of the comparison. The data does not say whether a device failed.', '欠測と0 mmは違います。この3か所は合計が分からないため、倍率の比較から除きました。機器の故障かどうかはこのデータでは分かりません。')).querySelector('ul'),
  holes.map((g) => T(`${title(g)}: 288회 중 ${g.missing.length}회, ${spans(g.missing)}`, `${title(g)}: ${g.missing.length} of 288, ${spans(g.missing)}`, `${title(g)}：288回中${g.missing.length}回、${spans(g.missing)}`)))
  const odd = count(neighbours(saved.gauges.filter((g) => g.id !== 'S907')))
  list(fold('method', T('계산 방법', 'How it is calculated', '計算方法')).querySelector('ul'), [
    T('하루 강수량은 5분마다 잰 값 288개의 합입니다. ‘13:10에 1 mm 도달’은 합계가 1 mm에 이른 시각입니다.', 'A day’s rain is the sum of 288 five-minute readings. “1 mm by 13:10” is the time the sum reached 1 mm.', '1日の雨量は5分ごとの値288個の合計です。「13:10に1 mm到達」は合計が1 mmに達した時刻です。'),
    T('강수량이 많은 곳의 값을 적은 곳의 값으로 나눠 배수를 구합니다. 두 곳 모두 1 mm 미만이면 계산하지 않습니다.', 'The factor divides the larger total by the smaller one. It is not calculated when both stay under 1 mm.', '差は多いほうを少ないほうで割った倍率です。どちらも1 mm未満なら計算しません。'),
    T('거리는 공개된 위도와 경도로 잰 직선거리입니다.', 'Distances are straight lines between the published positions.', '距離は公開された緯度・経度による直線距離です。'),
    T('오전에는 비가 거의 없어 시간 막대는 12시에 시작합니다. 20시까지는 5분, 그 뒤는 15분 간격입니다. 합계에는 하루 전체가 들어갑니다.', 'Little rain fell in the morning, so the slider starts at 12:00. It moves in steps of 5 minutes until 20:00 and 15 minutes after that. Totals cover the whole day.', '午前はほとんど降らなかったため、時刻の操作は12時から始まります。20時までは5分、その後は15分刻みです。合計は1日全体です。'),
    T(`관측소 목록에서 Rivervale Drive는 Fernvale Lane과 0.3 km 거리인데, 같은 이름의 도로는 약 3 km 동쪽에 있습니다. 공개된 위치를 그대로 썼습니다. 이곳을 빼면 ${odd.compared}곳 중 ${odd.twice}곳입니다.`, `The gauge list puts Rivervale Drive 0.3 km from Fernvale Lane, although the street of that name is about 3 km further east. The published position is used as it is. Without that gauge the result is ${odd.twice} of ${odd.compared}.`, `観測所の一覧ではRivervale DriveはFernvale Laneから0.3 kmですが、同じ名前の道路は約3 km東にあります。公開された位置をそのまま使いました。ここを除くと${odd.compared}か所中${odd.twice}か所です。`),
    T('지도에는 말레이시아 해안과 0.2 km²보다 작은 섬을 그리지 않았습니다.', 'The map leaves out the coast of Malaysia and islands smaller than 0.2 km².', '地図にはマレーシアの海岸と0.2 km²より小さい島を描いていません。'),
  ])
  const link = (href, text) => `<a href="${href}">${text}</a>`
  const rainSource = link('https://data.gov.sg/datasets/d_6580738cdd7db79374ed3152159fbd69/view', 'Rainfall across Singapore (NEA)')
  const landSource = link(land.source, 'Master Plan 2019 Region Boundary (No Sea) (URA)')
  const licence = link('https://data.gov.sg/open-data-licence', 'Singapore Open Data Licence 1.0')
  $('credit').innerHTML = T(
    `강수량 ${rainSource} · 해안선 ${landSource} · 2026년 12월 25일 data.gov.sg에서 받음 · ${licence}`,
    `Contains information from ${rainSource} and ${landSource}, accessed on 25 December 2026 from data.gov.sg and made available under the ${licence}`,
    `雨量 ${rainSource} · 海岸線 ${landSource} · 2026年12月25日にdata.gov.sgから取得 · ${licence}`)

  show(saved)
  idle()
  button()
  // Redraw when the space changes. The drawing itself never changes the space it has.
  const size = () => ['map', 'curves'].map((id) => { const box = $(id).getBoundingClientRect(); return box.width + ' ' + box.height }).join()
  let drawn = size()
  const watch = new ResizeObserver(() => { if (size() !== drawn) { drawn = size(); drawMap(); paint() } })
  watch.observe($('map'))
  watch.observe($('curves'))
})()
