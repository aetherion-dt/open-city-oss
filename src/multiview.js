import { buildingRef } from './sources'
import { regionalViews } from './regional'
import * as T from 'three'
import sample from '../data/multiview.json'
import first from '../data/address.jpg'
import second from '../data/validation.jpg'
import { facadeLayer, tint } from './facades'
const tr = (ko, en) => (document.documentElement.lang === 'ko' ? ko : en)
const letter = (i) => String.fromCharCode(65 + i)
const base =
  'https://commons.wikimedia.org/wiki/File:Dubai,_view_from_The_Hotel_Address_-_panoramio_-_7777777kz'
const credits = `<a href="${base}.jpg" target="_blank" rel="noopener">A</a> + <a href="${base}_(1).jpg" target="_blank" rel="noopener">B</a> © 7777777kz · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a> · projected`

export function openViews({
  city,
  map,
  renderer,
  cam,
  U,
  paint,
  local,
  exit,
  region,
  resize,
}) {
  if (document.getElementById('multiView')) return
  const multi = !!region
  let diagnostics, selected, bundled, candidates
  const dlg = document.createElement('dialog')
  dlg.id = 'multiView'
  dlg.setAttribute('translate', 'no')
  dlg.setAttribute('aria-labelledby', 'mvTitle')
  dlg.innerHTML = `<div class="mvTop">
 <div><span>◇　AETHERION　 /　 ${multi ? region.id.toUpperCase() : 'DUBAI'}</span><h2 id="mvTitle">${tr('다중 사진 정합', 'Multi-view alignment')}</h2></div>
 <div class="mvActions">
 ${local || multi ? `<button id="mvUpload">${tr('사진 2–4장 열기', 'Open 2–4 photos')}</button><input type="file" accept="image/*" multiple hidden id="mvFiles">` : ''}
 ${multi ? '<button id="mvEdges">' + tr('윤곽 보기', 'Roof lines') + '</button>' : ''}<button id="mvExtract">PNG ↓</button><button id="mvReport">JSON ↓</button>
 <button id="mvClose" aria-label="${tr('닫기', 'Close')}">×</button></div></div>
 <div id="mvNote" role="status"></div>
 <div id="mvContours" hidden></div><div class="mvPanel">
 <div class="mvCards"></div>
 <div class="mvRight"><div class="mvStats"></div>
 <div class="mvControls">
 <button id="mvPlay" aria-label="${tr('시점 이동 재생 또는 정지', 'Play or pause camera move')}">▶</button>
 <input id="mvTime" type="range" min="0" max="1000" value="500" aria-label="${tr('사진 사이 시점', 'Viewpoint between photographs')}">
 <button id="mvColor">${tr('사진별 색상', 'Source colors')}</button></div>
 <label class="mvControls">${tr('외벽 투영', 'Wall projection')}<input id="mvMix" type="range" min="0" max="100" value="82"><output id="mvPercent">82%</output></label>
 </div></div>
 <div class="mvFooter"><span id="mvCredit"></span> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a></div>`
  const get = (id) => dlg.querySelector('#' + id)
  const cards = dlg.querySelector('.mvCards'),
    stats = dlg.querySelector('.mvStats')
  document.body.append(dlg)
  dlg.showModal()
  resize?.()
  let layer,
    shots,
    pairs,
    textures = [],
    progress = 0.5,
    playing = false,
    frame,
    last,
    direction = 1,
    disposed = false,
    busy = false
  const controller = new AbortController()
  const saved = ['day', 'rise', 'flow', 'drape', 'clock'].map((key) => [
    key,
    U[key].value,
  ])
  const hint = () =>
    tr(
      '건물을 누르면 선택한 사진을 확인할 수 있습니다.',
      'Select a building to inspect its source.',
    )
  function note(s) {
    get('mvNote').textContent = s
  }
  function draw() {
    if (!layer || disposed) return
    const position = progress * (shots.length - 1)
    const i = Math.min(shots.length - 2, Math.floor(position)),
      t = position - i
    const [a, b] = [shots[i], shots[i + 1]]
    const v = new T.Vector3()
      .fromArray(a.pose)
      .lerp(new T.Vector3().fromArray(b.pose), t)
    const up = Math.sin(Math.PI * t)
    v.y += up * (multi ? 18 : 42)
    const orient = (s) =>
      new T.Quaternion().setFromEuler(
        new T.Euler(
          ...[4, 3, 5].map((k) => (s.pose[k] * Math.PI) / 180),
          'YXZ',
        ),
      )
    const angle = (s) =>
      (2 * Math.atan(s.height / (2 * s.pose[6])) * 180) / Math.PI
    cam.clearViewOffset()
    cam.position.copy(v)
    cam.quaternion.copy(orient(a).slerp(orient(b), t))
    cam.rotateX(-up * 0.065)
    cam.userData.bank = 0
    cam.near = multi ? 1 : 45
    cam.fov = T.MathUtils.lerp(angle(a), angle(b), t) + up * (multi ? 4 : 12)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    U.day.value = multi ? 0.58 : 0.32
    U.drape.value = 0
    U.rise.value = U.flow.value = 1
    U.clock.value = 9
    paint()
    get('mvTime').value = progress * 1000
    for (const [index, card] of Array.from(cards.children).entries())
      card.setAttribute('aria-pressed', Math.abs(index - position) < 0.01)
  }
  function pause() {
    playing = false
    cancelAnimationFrame(frame)
    get('mvPlay').textContent = '▶'
  }
  function tick(now) {
    if (!playing) return
    progress +=
      (direction * Math.min(0.08, (now - last) / 1000)) /
      (10 * (shots.length - 1))
    last = now
    if ((progress >= 1 && direction > 0) || (progress <= 0 && direction < 0)) {
      direction *= -1
      progress = Math.max(0, Math.min(1, progress))
    }
    draw()
    frame = requestAnimationFrame(tick)
  }
  get('mvPlay').onclick = () => {
    if (playing) return pause()
    playing = true
    last = performance.now()
    get('mvPlay').textContent = 'Ⅱ'
    if (progress === 1) direction = -1
    if (progress === 0) direction = 1
    frame = requestAnimationFrame(tick)
  }
  get('mvTime').oninput = (e) => {
    pause()
    progress = e.target.value / 1000
    draw()
  }
  get('mvMix').oninput = (e) => {
    get('mvPercent').textContent = e.target.value + '%'
    layer.uniforms.photoMix.value = e.target.value / 100
    layer.uniforms.showSources.value = false
    get('mvColor').setAttribute('aria-pressed', false)
    draw()
  }
  get('mvColor').onclick = () => {
    const toggle = layer.uniforms.showSources
    toggle.value = !toggle.value
    get('mvColor').setAttribute('aria-pressed', toggle.value)
    draw()
  }
  function report() {
    const buildings = []
    layer.result.forEach((n, i) => {
      if (n)
        buildings.push({
          ...buildingRef(region, map.b[i]),
          heightM: map.b[i][4],
          heightSource:
            region?.source === 'CityJSON'
              ? 'model'
              : region?.source === 'OpenFreeMap'
                ? 'tile'
                : ['tag', 'levels', 'estimate'][map.b[i][6]],
          source: letter(n - 1),
          weightedPixels: layer.scores.map((x) => Math.round(x[i])),
        })
    })
    return {
      pairs,
      ...diagnostics,
      counts: layer.counts,
      buildings,
      attribution:
        get('mvCredit').textContent + ' · © OpenStreetMap contributors · ODbL',
      links: [...dlg.querySelectorAll('a')].map((a) => a.href),
      note: multi
        ? 'Skyline agreement only. Heights are temporary estimates.'
        : 'Symmetric pixel errors at 1500 px long edge. Shared reference and approximate depth. No survey accuracy claim.',
    }
  }
  get('mvReport').onclick = () => {
    const a = document.createElement('a')
    a.download = 'Open-City-views.json'
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(report(), null, 2)], {
        type: 'application/json',
      }),
    )
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }
  get('mvExtract').textContent = tr('외벽 추출', 'Extract wall')
  get('mvExtract').onclick = () => {
    pause()
    const sheet = document.createElement('dialog')
    sheet.id = 'wallSheet'
    sheet.innerHTML = `<form method="dialog"><strong>${tr('외벽 미리보기', 'Wall preview')}</strong><button aria-label="${tr('닫기', 'Close')}">×</button></form>
    <select aria-label="${tr('건물 선택', 'Building')}"></select><div></div>
    <p>${tr('지도 형상으로 자른 사진입니다. 촬영 시기와 위치에 따라 배경이 섞일 수 있습니다.', 'Map-based crop. Changes over time and alignment errors may include background.')}</p>
    <small></small><a>PNG ↓</a>`
    dlg.append(sheet)
    const choose = sheet.querySelector('select'),
      download = sheet.querySelector('a')
    const preview = sheet.querySelector('div')
    for (const i of candidates) {
      const option = new Option(
        letter(layer.result[i] - 1) +
          ' · ' +
          (map.b[i][1] || 'ID') +
          ' · ' +
          map.b[i][0],
        String(i),
      )
      choose.add(option)
    }
    if (layer.result[selected]) choose.value = String(selected)
    choose.onchange = () => {
      selected = Number(choose.value)
      const canvas = layer.extract(selected)
      preview.replaceChildren()
      download.hidden = !canvas
      if (!canvas) {
        preview.textContent = tr(
          '보이는 외벽이 부족합니다.',
          'Insufficient visible area.',
        )
        return
      }
      preview.append(canvas)
      const source = letter(layer.result[selected] - 1)
      sheet.querySelector('small').textContent =
        canvas.width +
        ' × ' +
        canvas.height +
        ' · ' +
        (bundled
          ? multi
            ? 'CC0'
            : '7777777kz · CC BY 3.0'
          : tr('사용자 사진', 'Your photo')) +
        ' · ' +
        tr('출처 링크는 JSON 참조', 'Source links in JSON')
      download.download =
        'wall-' +
        map.b[selected][0] +
        '-' +
        source +
        (bundled ? (multi ? '-CC0' : '-7777777kz-CC-BY-3.0') : '') +
        '.png'
      download.href = canvas.toDataURL()
    }
    sheet.onclose = () => sheet.remove()
    sheet.showModal()
    choose.onchange()
  }
  function pick(e) {
    if (!layer || e.target !== dlg || busy) return
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      ),
      cam,
    )
    const hit = ray
      .intersectObject(city, false)
      .find(
        (r) =>
          r.point.clone().applyMatrix4(cam.matrixWorldInverse).z <= -cam.near,
      )
    if (!hit) return note(hint())
    const id = city.geometry.attributes.meta.getZ(hit.face.a),
      n = layer.result[id]
    selected = id
    note(
      (map.b[id][1] || 'ID ' + map.b[id][0]) +
        '　·　' +
        (n
          ? tr('선택한 사진 ', 'Source ') + letter(n - 1)
          : tr('기본 외벽', 'Model material')),
    )
  }
  dlg.addEventListener('click', pick)
  if (multi)
    get('mvEdges').onclick = () => {
      const box = get('mvContours')
      box.hidden = !box.hidden
      get('mvEdges').setAttribute('aria-pressed', !box.hidden)
      if (box.hidden) return
      pause()
      box.replaceChildren()
      for (const [index, s] of shots.entries()) {
        const canvas = document.createElement('canvas')
        canvas.width = s.width
        canvas.height = s.height
        const g = canvas.getContext('2d')
        g.drawImage(textures[index].image, 0, 0)
        g.fillStyle = '#00152555'
        g.fillRect(0, 0, s.width, s.height)
        for (const [array, color] of [
          [s.outline.line, '#66ffe4'],
          [s.line, '#ffae59'],
        ]) {
          g.fillStyle = color
          array.forEach((v, i) => {
            if (v >= 0 && v < 1)
              g.fillRect(
                ((i + 0.05) * s.width) / 96,
                v * s.height - 2,
                s.width / 110,
                s.width / 220,
              )
          })
        }
        box.append(canvas)
      }
      const key = document.createElement('span')
      key.textContent = tr(
        '민트 · 지도 옥상선　 주황 · 사진 윤곽',
        'Mint · mapped roofs　 Orange · photograph',
      )
      box.append(key)
    }
  function lock(v) {
    busy = v
    for (const el of dlg.querySelectorAll('button,input'))
      if (el.id !== 'mvClose' && el.id !== 'mvFiles')
        el.disabled = v || (!layer && el.id !== 'mvUpload')
  }
  async function setViews(group, demo) {
    const next = []
    try {
      for (const shot of group.shots) {
        next.push(await new T.TextureLoader().loadAsync(shot.image))
        if (disposed) {
          next.forEach((t) => t.dispose())
          return
        }
      }
      layer?.dispose()
      layer = null
      layer = facadeLayer(
        renderer,
        city,
        group.shots,
        next,
        map.b.length,
        group.edits,
      )
    } catch (e) {
      next.forEach((t) => t.dispose())
      throw e
    }
    textures.forEach((t) => t.dispose())
    textures = next
    shots = group.shots
    bundled = demo
    const area = (i) => layer.scores[layer.result[i] - 1][i]
    candidates = Array.from(layer.result.keys())
      .filter((i) => layer.result[i])
      .sort((a, b) => area(b) - area(a))
    selected =
      (demo && !multi
        ? candidates.find((i) => map.b[i][0] === '446646206')
        : undefined) ?? candidates[0]
    get('mvExtract').hidden = !candidates.length
    pairs = group.pairs
    progress = 0.5
    get('mvContours').hidden = true
    get('mvContours').replaceChildren()
    get('mvEdges')?.setAttribute('aria-pressed', false)
    get('mvMix').value = 82
    get('mvPercent').textContent = '82%'
    get('mvColor').setAttribute('aria-pressed', false)
    cards.replaceChildren()
    for (const [i, shot] of shots.entries()) {
      const card = document.createElement('button')
      card.style.setProperty('--source', tint(i))
      card.innerHTML = `<img alt=""><b>${letter(i)}</b><span>${layer.counts[i]}${tr('개 형상', ' parts')}</span>`
      card.querySelector('img').src = shot.image
      card.onclick = () => {
        pause()
        progress = i / (shots.length - 1)
        draw()
      }
      cards.append(card)
    }
    const good = pairs.filter((p) => p.accepted)
    const worst = Math.max(...good.map((p) => p.median))
    if (multi) {
      const { evidence, edits, confidence } = group
      diagnostics = { evidence, edits, confidence, region: region.id }
      const total = evidence.reduce((n, v) => n + v.columns, 0),
        passed = evidence.reduce((n, v) => n + v.within5Percent, 0)
      stats.innerHTML = `<strong>${tr('윤곽 일치', 'Skyline fit')} ${passed}/${total}</strong> · <b>${confidence === 'strong' ? tr('근거 충분', 'Supported') : tr('근거 제한', 'Limited')}</b><small>${tr('화면 높이 5% 이내 · 임시 높이 보정', 'Within 5% of frame height · height trials')} ${edits.length} · ${tr('실측 미검증', 'No survey')}</small>`
    } else
      stats.innerHTML = `<strong>${shots.length === 2 ? good[0].count.toLocaleString('en-US') + ' ' + tr('대응점', 'matches') : good.length + ' / ' + pairs.length + ' ' + tr('사진 쌍 통과', 'pairs passed')}</strong> · ${shots.length === 2 ? tr('양방향 중앙값', 'Symmetric median') : tr('최대 중앙값', 'Worst accepted median')} <b>${worst.toFixed(2)} px</b><small>${tr('긴 변 1,500px 기준 · 같은 지도에 대한 비교이며 위치 정확도는 미검증', '1,500 px long edge · shared map, no surveyed accuracy')}</small>`
    get('mvCredit').innerHTML = demo
      ? multi
        ? '<a href="https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg" target="_blank" rel="noopener">ToNameOrNotToName</a> + <a href="https://commons.wikimedia.org/wiki/File:Singapore_Marina_Bay_Sands_Front_View.JPG" target="_blank" rel="noopener">C1815</a> · CC0 · projected'
        : credits
      : tr('내 사진 · 이 기기에서 처리', 'Local photos · on device')
    note(hint())
    draw()
  }
  if (local || multi) {
    get('mvUpload').onclick = () => get('mvFiles').click()
    get('mvFiles').onchange = async (e) => {
      const files = Array.from(e.target.files)
      e.target.value = ''
      if (!files.length || busy) return
      if (files.length < 2 || files.length > 4)
        return note(
          tr(
            '겹치는 사진 2~4장을 선택하세요.',
            'Choose 2–4 overlapping photos.',
          ),
        )
      const errors = {
        size: tr(
          '한 장 24MB, 합계 48MB 이하로 선택하세요.',
          'Maximum 24 MB per photo, 48 MB total.',
        ),
        duplicate: tr(
          '같은 시점이 있습니다. 각도가 다른 사진을 선택하세요.',
          'Duplicate viewpoint. Try different angles.',
        ),
        overlap: tr(
          '사진 사이에 검증 가능한 공통 영역이 부족합니다.',
          'Insufficient verified overlap between views.',
        ),
        location: tr(
          '두바이 기준 사진과 맞지 않는 사진이 있습니다.',
          'A photo could not be localized against the Dubai references.',
        ),
      }
      if (multi) {
        lock(true)
        pause()
        note(tr('사진 윤곽 분석 중…', 'Matching skylines…'))
        try {
          const group = await regionalViews(region, files)
          if (!disposed) await setViews(group, false)
        } catch (e) {
          note(
            e.message === 'size'
              ? tr('16MB 이하 JPG를 선택하세요.', 'Use JPEG files up to 16 MB.')
              : errors[e.message] ||
                  tr(
                    '하늘과 옥상선이 선명한 사진이 필요합니다.',
                    'No reliable skyline match.',
                  ),
          )
        } finally {
          if (!disposed) lock(false)
        }
        return
      }
      const body = new Blob(files)
      if (files.some((f) => f.size > 24000000) || body.size > 48000000)
        return note(errors.size)
      pause()
      lock(true)
      note(
        tr(
          '두바이 사진의 시점과 공통 지점을 확인하고 있습니다…',
          'Checking Dubai viewpoints and shared features…',
        ),
      )
      try {
        const r = await fetch('/views', {
          method: 'POST',
          body,
          signal: controller.signal,
          headers: {
            'X-Local-Photo': '1',
            'X-Photo-Sizes': files.map((f) => f.size).join(','),
          },
        })
        const reply = await r.json()
        if (!r.ok)
          return note(
            errors[reply.error] ||
              tr('사진을 읽지 못했습니다.', 'Unable to read the photos.'),
          )
        await setViews(reply, false)
      } catch {
        if (!disposed)
          note(tr('로컬 분석을 완료하지 못했습니다.', 'Local analysis failed.'))
      } finally {
        if (!disposed) lock(false)
      }
    }
  }
  window.addEventListener('resize', draw)
  get('mvClose').onclick = () => dlg.close()
  dlg.onclose = () => {
    disposed = true
    pause()
    controller.abort()
    window.removeEventListener('resize', draw)
    layer?.dispose()
    textures.forEach((t) => t.dispose())
    for (const [key, value] of saved) U[key].value = value
    dlg.remove()
    exit()
  }
  lock(true)
  note(tr('외벽 가시 범위를 계산하고 있습니다…', 'Computing wall visibility…'))
  if (multi && region.id !== 'sin') {
    lock(false)
    note(
      tr(
        '같은 건물이 보이는 주간 JPG 2~4장 · 지상 2m, 28mm 기준',
        'Choose 2–4 overlapping daytime JPEGs · 2 m eye, 28 mm default',
      ),
    )
    stats.textContent = tr(
      '사진은 브라우저에서 처리합니다.',
      'Photos stay in this browser.',
    )
    paint()
    return
  }
  ;(multi
    ? regionalViews(region).then((g) => setViews(g, true))
    : setViews(
        {
          ...sample,
          shots: sample.shots.map((s, i) => ({
            ...s,
            image: i ? second : first,
          })),
        },
        true,
      )
  )
    .catch(() =>
      note(
        tr('3D 사진을 준비하지 못했습니다.', 'Unable to prepare projections.'),
      ),
    )
    .finally(() => {
      if (!disposed) lock(false)
    })
}
