import { showAlignment } from './alignment'
import { readSky, skylineCandidates } from './skyline'
import { capturePlate } from './drape'
import { exportDialog } from './record'
import { districtStart, planTake } from './route'
import * as T from 'three'
import { parse } from 'exifr/dist/lite.esm.mjs'
import example from '../data/marina.jpg'
import { plate, crop, split, reveal } from './film'
import { geoPose, marinaPose, solveRoofs } from './registration'
import { smooth } from './flight'

const $ = (id) => document.getElementById(id)
const rad = Math.PI / 180
const link =
  'https://commons.wikimedia.org/wiki/File:Marina-bay-sands-wikipedia.jpg'
const credits =
  '<a target="_blank" rel="noopener" href="' +
  link +
  '">ToNameOrNotToName · CC0 ↗</a>'

export function photoStudio({
  region,
  renderer,
  city,
  paint,
  cam,
  U,
  controls,
  resize,
  refresh,
  overview,
  exit,
  landmarks,
  names,
}) {
  const { map } = region
  const base = plate.value,
    oldProjection = U.projectionPhoto.value.clone()
  let route,
    freeDepth,
    closeExport,
    recording = false
  let shot,
    playing = false,
    elapsed = 0,
    last = 0,
    comparison = -1,
    texture,
    loading = 0,
    dialog
  function close() {
    loading++
    dialog?.close()
    if (!shot) return
    controls.enabled = true
    document.body.classList.remove('take')
    $('photoDesk')?.remove()
    plate.value = base
    closeExport?.()
    closeExport = null
    freeDepth?.()
    freeDepth = null
    texture?.dispose()
    texture = null
    shot = null
    playing = false
    cam.userData.bank = 0
    U.projectionPhoto.value.copy(oldProjection)
    U.drape.value = 0
    reveal.value = 1
    split.value = -1
    crop.value.set(1, 1, 0.5, 0.5)
    resize()
  }
  function frame(t) {
    const { focal, aspect, method } = shot
    const marina = method === 'facade',
      mapOnly = method === 'map'
    const pose = route.camera(t)
    const h = Math.min(1 / aspect, 1 / cam.aspect)
    const lens = (2 * Math.atan((0.5 * h) / focal)) / rad
    const shift = marina
      ? Math.max(
          -0.5 * (1 - h * cam.aspect),
          Math.min(0.5 * (1 - h * cam.aspect), shot.hit.centres[1] / 480 - 0.5),
        ) *
        (1 - smooth(4.15, 9, t))
      : 0
    crop.value.set(h * cam.aspect, h * aspect, 0.5 + shift, 0.5)
    cam.clearViewOffset()
    cam.fov = mapOnly
      ? cam.aspect < 1
        ? 70
        : 51
      : lens +
        (Math.min(84, cam.aspect < 1 ? 76 : 49) - lens) * smooth(4.15, 12, t)
    // Fit tall landmarks between the roof and ground rays at every orbit radius.
    if (mapOnly && region.map.b[shot.target]?.[4] > 300) {
      const b = region.map.b[shot.target]
      const radius = Math.hypot(pose.x - b[2], pose.z - b[3])
      const base = (b.ground || 0) - pose.y
      const roofAngle = Math.atan2(base + b[4], radius)
      const streetAngle = Math.atan2(base, radius)
      pose.pitch = (roofAngle + streetAngle) / 2
      cam.fov = Math.min(
        85,
        Math.max(cam.fov, ((roofAngle - streetAngle) * 1.21) / rad),
      )
    }
    // Keep depth precision over distant water and roads as the camera climbs.
    const altitude = pose.y - (region.grade?.(pose.x, pose.z) || 0)
    cam.near = 0.35 + 3.65 * smooth(12, 95, altitude)
    cam.far = 35000
    cam.position.set(pose.x, pose.y, pose.z)
    cam.rotation.set(pose.pitch, -pose.yaw, 0, 'YXZ')
    cam.userData.bank = pose.bank
    cam.rotateZ(cam.userData.bank)
    cam.updateProjectionMatrix()
    cam.projectionMatrix.elements[8] = (2 * shift) / (h * cam.aspect)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    cam.updateMatrixWorld()
    U.drape.value =
      !mapOnly && comparison < 0 ? 0.66 * (1 - smooth(3.7, 7.65, t)) : 0
    U.day.value =
      0.91 -
      0.84 * smooth(mapOnly ? 0 : 4.15, 9.9, t) -
      0.87 * smooth(13.8, 18, t)
    U.clock.value = t
    split.value = comparison
    reveal.value =
      !mapOnly && comparison < 0
        ? Math.min(1, Math.max(0, (t - 0.95) / 3.2))
        : 1
    $('takeTime').value = t
    $('timeText').textContent = t.toFixed(1) + ' / 18 s'
    $('takePlay').textContent = playing
      ? 'Ⅱ  일시정지'
      : t >= 18
        ? '↻  다시 보기'
        : '▶  재생'
    if (!recording) refresh()
  }
  function playToggle() {
    if (!playing && (elapsed >= 18 || comparison >= 0)) elapsed = 0
    comparison = -1
    $('takeSplit').hidden = true
    playing = !playing
    last = performance.now()
    frame(elapsed)
  }
  function begin(image, pose, demo) {
    overview()
    const mapOnly = pose.method === 'map'
    shot = { ...pose, aspect: mapOnly ? 16 / 9 : image.width / image.height }
    route = planTake(shot, region)
    if (!mapOnly) {
      texture = new T.Texture(image)
      texture.needsUpdate = true
      plate.value = texture
    }
    controls.enabled = false
    U.pick.value = -1
    if (pose.method === 'facade') {
      U.sun.value.set(-0.96, 0.135, 0.22).normalize()
      refresh(true)
    }
    if (demo && pose.method === 'facade')
      history.replaceState(null, '', '#lab/7/12/sin/photo')
    document.body.classList.add('take')
    const bearing = (pose.bearing + 360) % 360
    const lat = region.lat - pose.z / 111320,
      lon = region.lon + pose.x / (111320 * Math.cos(region.lat * rad))
    const text = mapOnly
      ? region.grade
        ? '지형 비행 · 고도차 약 ' + region.terrain.range + ' m'
        : '지도 기반 자동 경로'
      : pose.method === 'skyline'
        ? '스카이라인 후보 선택'
        : pose.method === 'facade'
          ? '세 타워 윤곽 · 서쪽 물가 가정'
          : pose.method === 'gps'
            ? 'GPS · 진북 방향 · 높이 2 m 가정'
            : '옥상 두 점 · 수평선 기울기 0° 가정'
    $('lab').insertAdjacentHTML(
      'beforeend',
      `<section id="photoDesk">
    <div id="takeTitle"><strong>${mapOnly ? 'CITY / FLIGHT' : 'PHOTO / 3D'}</strong><span></span><small>${text} · ${bearing.toFixed(1)}° · ${route.launch.toFixed(1)} m${route.launch > pose.y ? ' · 건물 높이 보정' : ''}</small>
    <small>${lat.toFixed(5)}, ${lon.toFixed(5)} · ${mapOnly ? '가상 시점' : '추정값'} · ${route.rotation > 0 ? '좌' : '우'} 선회</small></div>
    <button class="language" type="button">EN</button><button id="takeExit">닫기 ×</button>
    <div id="takeBar"><div id="takeSplit" hidden><label>실사<input id="splitFraction" type="range" min="0" max="1" step=".005" value=".5">3D</label></div>
    <div class="takeLine"><button id="takePlay"></button><input aria-label="비행 시점" type="range" step=".01" min="0" max="18" id="takeTime"><span id="timeText"></span><button id="takeCompare" ${mapOnly ? 'hidden' : ''}>실사 비교</button><button id="takeCheck" ${mapOnly ? 'hidden' : ''}>정합 검증</button><button id="takeExport">영상 저장 ↓</button></div>
    <div class="takeCredit">${demo ? credits + ' · ' : ''}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · OpenFreeMap · © OpenMapTiles${region.grade ? ' · <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen · USGS</a>' : ''}</div></div></section>`,
    )
    $('takeTitle').querySelector('span').textContent = region.name
    $('takeExit').onclick = exit
    $('takePlay').onclick = playToggle
    $('takeCheck').onclick = () => {
      playing = false
      frame(elapsed)
      showAlignment({
        renderer,
        city,
        region,
        image,
        shot,
        credits: demo ? credits : '',
      })
    }
    $('takeExport').onclick = () => {
      if (document.getElementById('movie')) return
      playing = false
      frame(elapsed)
      closeExport = exportDialog({
        info: {
          demo,
          terrain: !!region.grade,
          title: demo
            ? 'Marina Bay, Singapore   /   Photo to Digital Twin'
            : (mapOnly
                ? region.grade
                  ? 'Terrain flight'
                  : 'Urban flight'
                : 'Photo to Digital Twin') +
              (region.id === 'custom' ? '' : '   /   ' + region.name),
        },
        start(w, h) {
          recording = true
          renderer.setPixelRatio(1)
          renderer.setSize(w, h, false)
          cam.aspect = w / h
        },
        render(t) {
          frame(t)
          paint()
          return renderer.domElement
        },
        restore() {
          recording = false
          resize()
          if (shot) frame(elapsed)
        },
      })
    }
    $('takeCompare').onclick = () => {
      playing = false
      comparison = comparison < 0 ? +$('splitFraction').value : -1
      $('takeSplit').hidden = comparison < 0
      elapsed = 4.15
      frame(elapsed)
    }
    $('splitFraction').oninput = (e) => {
      e.stopPropagation()
      comparison = +e.target.value
      frame(elapsed)
    }
    $('takeTime').oninput = (e) => {
      e.stopPropagation()
      comparison = -1
      $('takeSplit').hidden = true
      playing = false
      frame((elapsed = +e.target.value))
    }
    resize()
    elapsed = 0
    playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
    comparison = -1
    last = performance.now()
    frame(0)
    if (!mapOnly) freeDepth = capturePlate(renderer, city, U, shot, cam)
    if (demo && directCheck) {
      directCheck = false
      $('takeCheck').click()
    }
  }
  async function read(file, skyOnly = false) {
    if (!file) return
    const token = ++loading
    const demo = file === example
    $('poseMessage').textContent = '사진과 지도 대조 중…'
    $('anchorBox').hidden = true
    $('skyResults').hidden = true
    $('skyResults').replaceChildren()
    $('eyeM').value = skyOnly ? '4' : '2'
    $('photoSetup').classList.toggle('examining', skyOnly)
    try {
      if (!demo && (file.size > 16000000 || file.type !== 'image/jpeg'))
        throw Error('16 MB 이하 JPG를 선택하세요.')
      const img = new Image()
      const url = demo ? example : URL.createObjectURL(file)
      try {
        img.src = url
        await img.decode()
      } finally {
        if (!demo) URL.revokeObjectURL(url)
      }
      if (token !== loading || !dialog?.open) return
      const w = img.naturalWidth,
        h = img.naturalHeight
      if (
        w * h > 50000000 ||
        Math.min(w, h) < 200 ||
        Math.max(w / h, h / w) > 4
      )
        throw Error(
          '짧은 변 200 px 이상, 5천만 화소 이하, 가로세로 비율 4배 이내의 사진을 선택하세요.',
        )
      const image = document.createElement('canvas')
      const scale = Math.min(1, 2304 / Math.max(w, h))
      image.width = Math.round(w * scale)
      image.height = Math.round(h * scale)
      image.getContext('2d').drawImage(img, 0, 0, image.width, image.height)
      let pose
      if (!skyOnly && region.id === 'sin' && h / w <= 1.55) {
        const sample = document.createElement('canvas')
        sample.width = 480
        sample.height = Math.round((480 * h) / w)
        const ctx = sample.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(image, 0, 0, sample.width, sample.height)
        pose = marinaPose(
          ctx.getImageData(0, 0, sample.width, sample.height),
          map,
        )
      }
      const tags = demo
        ? null
        : await parse(file, {
            translateValues: false,
            gps: [1, 2, 3, 4, 16, 17],
            exif: [41989],
            ifd0: false,
          }).catch(() => null)
      if (token !== loading || !dialog?.open) return
      if (!pose) pose = geoPose(tags, region, w, h)
      if (pose) return begin(image, pose, demo)
      $('poseMessage').textContent =
        '자동 추정 근거가 부족합니다. 옥상 두 점을 지정해 보세요.'
      const box = $('anchorBox')
      box.hidden = false
      const canvas = $('roofImage')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      const points = []
      function marks() {
        ctx.drawImage(image, 0, 0)
        for (const [i, [u, v]] of points.entries()) {
          const r = canvas.width * 0.016,
            x = canvas.width * (0.5 + u),
            y = canvas.height * 0.5 - canvas.width * v
          ctx.beginPath()
          ctx.arc(x, y, r, 0, 2 * Math.PI)
          ctx.fillStyle = '#8cffe3'
          ctx.fill()
          ctx.fillStyle = '#0a1d28'
          ctx.textAlign = 'center'
          ctx.font = 'bold ' + r * 1.5 + 'px sans-serif'
          ctx.fillText(i ? 'B' : 'A', x, y + r * 0.53)
        }
        $('roofSolve').disabled = points.length !== 2
      }
      marks()
      const [a, b] = landmarks
      $('roofNames').textContent = 'A · ' + names(a) + ' → B · ' + names(b)
      $('lensMm').value = tags?.FocalLengthIn35mmFormat || 28
      canvas.onclick = (e) => {
        const rect = canvas.getBoundingClientRect()
        if (points.length === 2) points.length = 0
        points.push([
          (e.clientX - rect.left) / rect.width - 0.5,
          (rect.top + rect.height / 2 - e.clientY) / rect.width,
        ])
        marks()
      }
      const search = () => {
        const eye = +$('eyeM').value,
          mm = +$('lensMm').value
        const list = $('skyResults')
        list.replaceChildren()
        list.hidden = true
        if (!(eye >= 1 && eye <= 900 && mm >= 12 && mm <= 200)) {
          $('poseMessage').textContent =
            '촬영 높이 1~900m와 환산 초점거리 12~200mm를 확인하세요.'
          return
        }
        const sample = document.createElement('canvas')
        sample.width = 384
        sample.height = Math.round((384 * h) / w)
        const g = sample.getContext('2d')
        g.drawImage(image, 0, 0, sample.width, sample.height)
        const line = readSky(g.getImageData(0, 0, sample.width, sample.height))
        const anchor =
          tags &&
          geoPose(
            { ...tags, GPSImgDirection: 0, GPSImgDirectionRef: 'T' },
            region,
            w,
            h,
          )
        const candidates = skylineCandidates(line, region, {
          eye,
          focal: (mm * Math.hypot(w, h)) / (43.27 * w),
          aspect: w / h,
          anchor,
        })
        $('poseMessage').textContent = candidates.length
          ? '사진의 하늘 경계와 지도 옥상선을 비교하세요. 추정 후보는 실제 위치와 다를 수 있습니다.'
          : '윤곽 근거가 부족합니다. 촬영 높이와 렌즈를 조정하거나 아래에서 옥상 두 점을 지정하세요.'
        if (!candidates.length) return
        list.hidden = false
        const title = document.createElement('strong')
        title.textContent =
          '스카이라인 후보 · ' + (anchor ? 'GPS 주변' : '선택 구역')
        list.append(title)
        const legend = document.createElement('div')
        legend.className = 'skyKey'
        legend.innerHTML = '<i></i>사진 경계 <i></i>지도 옥상선'
        list.append(legend)
        for (const [index, guess] of candidates.entries()) {
          const card = document.createElement('button'),
            preview = document.createElement('canvas')
          card.type = 'button'
          preview.width = sample.width
          preview.height = sample.height
          const ctx = preview.getContext('2d')
          ctx.drawImage(sample, 0, 0)
          function stroke(heights, color) {
            ctx.beginPath()
            ctx.lineWidth = 2
            ctx.strokeStyle = color
            let connect = false
            heights.forEach((y, i) => {
              if (y < 0 || y >= 1) {
                connect = false
                return
              }
              const x = ((i + 0.5) * sample.width) / heights.length
              if (connect) ctx.lineTo(x, y * sample.height)
              else ctx.moveTo(x, y * sample.height)
              connect = true
            })
            ctx.stroke()
          }
          stroke(line, '#ffbc65')
          stroke(guess.outline, '#4affd6')
          const detail = document.createElement('span')
          const lat = region.lat - guess.z / 111320,
            lon = region.lon + guess.x / (111320 * Math.cos(region.lat * rad))
          const heading = document.createElement('b'),
            action = document.createElement('em')
          heading.textContent =
            '후보 ' + (index + 1) + ' · ' + guess.bearing.toFixed(1) + '°'
          action.textContent = '이 시점으로 비행 ↗'
          detail.append(
            heading,
            guess.hits +
              '/' +
              guess.total +
              ' 지점 일치\n' +
              lat.toFixed(5) +
              ', ' +
              lon.toFixed(5) +
              '\n' +
              guess.targets.slice(0, 2).map(names).join(' · '),
            action,
          )
          card.append(preview, detail)
          card.onclick = () =>
            begin(image, { ...guess, target: guess.targets[0] }, false)
          list.append(card)
        }
        const note = document.createElement('small')
        note.textContent =
          '일치 지점은 두 선의 높이 차가 사진 높이의 4.6% 이내인 표본입니다. 위치 정확도와 다릅니다.'
        list.append(note)
      }
      $('skySearch').onclick = search
      for (const id of ['eyeM', 'lensMm'])
        $(id).oninput = () => {
          $('skyResults').hidden = true
        }
      search()
      $('roofSolve').onclick = () => {
        const mm = +$('lensMm').value,
          eye = +$('eyeM').value
        const shot =
          mm >= 12 && mm <= 200
            ? solveRoofs(
                points,
                [map.b[a], map.b[b]],
                eye,
                (mm * Math.hypot(w, h)) / (43.27 * w),
                region.width,
              )
            : null
        if (shot) begin(image, shot, demo)
        else
          $('poseMessage').textContent =
            '유일한 시점을 찾지 못했습니다. A·B 순서, 촬영 높이와 환산 초점거리를 확인하세요.'
      }
    } catch (err) {
      if (token === loading && dialog?.open)
        $('poseMessage').textContent =
          err.message.startsWith('16 MB') || err.message.startsWith('짧은 변')
            ? err.message
            : '사진을 열 수 없습니다. 다른 JPG를 선택하세요.'
    }
  }
  let directCheck = false
  function open(direct = false) {
    directCheck = direct === 'verify'
    if (shot || dialog?.open) return
    dialog = document.createElement('dialog')
    dialog.id = 'photoSetup'
    dialog.innerHTML = `<button id="closePhoto" aria-label="닫기">×</button><small>PHOTO TO DIGITAL TWIN</small><h2>사진에서 출발하기</h2>
    ${region.id === 'sin' ? '<button id="samplePhoto"><img alt="" src="' + example + '"><b>마리나베이 · 18초 비행 ▶</b></button><small>' + credits + '</small><button id="skySample">이 사진으로 스카이라인 후보 비교</button>' : ''}
    <p>선택 지역에서 촬영한 JPG를 여세요. GPS와 진북 방향이 없으면 낮 사진의 스카이라인과 지도 건물을 대조합니다. ${region.id === 'sin' ? '세 타워와 옥상 전체가 보이는 주간 정면 사진은 윤곽도 대조합니다.' : ''} 사진은 이 브라우저 안에서만 처리합니다.</p>
    <label class="choosePhoto">내 사진 열기<input type="file" accept="image/jpeg" id="sceneJpeg"></label>
    <p id="poseMessage" role="status"></p>
    <div hidden id="anchorBox">
    <label>지상 높이 (m) <input type="number" value="2" id="eyeM" min="1" max="900"></label>
    <label>35 mm 환산 (mm) <input type="number" value="28" id="lensMm" min="12" max="200"></label>
    <button id="skySearch">스카이라인 다시 찾기</button>
    <div id="skyResults" hidden></div><p>사진에서 A와 B의 옥상 중심을 차례로 누르세요. 다시 누르면 처음부터 지정합니다. 건물은 층별 전망에서 먼저 설정하세요.</p><strong id="roofNames"></strong>
    <canvas id="roofImage"></canvas>
    <button id="roofSolve">시점 계산 후 비행</button></div>`
    document.body.append(dialog)
    const current = dialog
    current.onclose = () => {
      current.remove()
      if (dialog === current) dialog = null
    }
    current.showModal()
    $('closePhoto').onclick = () => current.close()
    if ($('samplePhoto')) $('samplePhoto').onclick = () => read(example)
    $('sceneJpeg').onchange = (e) => {
      read(e.target.files[0])
      e.target.value = ''
    }
    if ($('skySample')) $('skySample').onclick = () => read(example, true)
    if (direct && region.id === 'sin') read(example, direct === 'skyline')
  }
  window.addEventListener('keydown', (e) => {
    if (!shot || $('alignment') || document.getElementById('movie')) return
    if (e.key === 'Escape') exit()
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault()
      playToggle()
    }
  })
  window.addEventListener('resize', () => {
    if (shot && !recording) frame(elapsed)
  })
  return {
    open,
    close,
    fly(index) {
      if (!shot && !dialog?.open)
        begin(null, districtStart(region, index), false)
    },
    get recording() {
      return recording
    },
    get active() {
      return !!shot
    },
    tick(t) {
      if (!shot || !playing) return
      elapsed = Math.min(
        18,
        elapsed + Math.max(0, Math.min(0.16, (t - last) / 1000)),
      )
      last = t
      if (elapsed >= 18) playing = false
      frame(elapsed)
    },
  }
}
