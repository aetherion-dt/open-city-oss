// Animate the existing plan view. The tour never edits the scenario.
export function screeningTour(panel, rows, t, read, write, select) {
  const controls = document.createElement('div')
  controls.className = 'screeningTour'
  const play = document.createElement('button'),
    back = document.createElement('button')
  play.id = 'screenPlay'
  back.id = 'screenBack'
  back.textContent = t('시작 위치로', 'Return', '開始位置へ')
  back.disabled = true
  const label = document.createElement('label'),
    reduce = document.createElement('input')
  reduce.type = 'checkbox'
  reduce.id = 'screenReduce'
  label.append(reduce, t('동작 줄이기', 'Reduce motion', '動きを減らす'))
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  const sync = () => {
    reduce.checked = preference.matches
  }
  sync()
  preference.addEventListener('change', sync)
  const status = document.createElement('span')
  status.setAttribute('role', 'status')
  controls.append(play, back, label, status)
  panel.querySelector('[data-cell]').before(controls)
  let origin,
    frame,
    timer,
    running = false
  function stop() {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    if (running) status.textContent = t('중지됨', 'Stopped', '停止しました')
    running = false
    play.textContent = t('▶ 자동 이동', '▶ Tour', '▶ 自動移動')
  }
  function restore() {
    stop()
    if (!origin) return
    select(origin.id)
    write(origin)
    origin = null
    back.disabled = true
    status.textContent = t('복귀 완료', 'Returned', '元の位置に戻りました')
  }
  function visit(i) {
    const row = rows[i],
      start = read(),
      target = row.center
    const time = performance.now()
    select(row.id)
    status.textContent = i + 1 + ' / ' + rows.length + ' · #' + row.id
    function tick(now) {
      if (!running) return
      if (document.hidden) {
        stop()
        return
      }
      const u = reduce.checked
        ? 1
        : Math.max(0, Math.min(1, (now - time) / 1200))
      const k = u * u * (3 - 2 * u)
      const blend = (a, b) => a + (b - a) * k
      write({
        x: blend(start.x, target.x),
        z: blend(start.z, target.z),
        zoom:
          blend(start.zoom, 4) -
          Math.min(1.1, start.zoom - 1) * Math.sin(Math.PI * u),
      })
      if (u < 1) frame = requestAnimationFrame(tick)
      else if (i + 1 < rows.length) timer = setTimeout(() => visit(i + 1), 3800)
      else {
        stop()
        status.textContent = t('완료', 'Done', '完了') + ' · #' + row.id
      }
    }
    tick(time)
  }
  play.onclick = () => {
    if (running) return stop()
    origin ??= read()
    running = true
    back.disabled = false
    play.textContent = t('■ 중지', '■ Stop', '■ 停止')
    visit(0)
    // Move the panel only as far as the controls and their result need.
    for (const e of [panel.querySelector('.screenEvidence'), controls])
      e.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }
  back.onclick = restore
  const escape = (e) => {
    if (e.key === 'Escape' && running) stop()
  }
  const hide = () => {
    if (document.hidden) stop()
  }
  document.addEventListener('visibilitychange', hide)
  document.addEventListener('keydown', escape)
  stop()
  return {
    stop,
    dispose() {
      stop()
      preference.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('keydown', escape)
    },
  }
}
