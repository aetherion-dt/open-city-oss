import { radialFactor, cornerScale, warpMesh } from './optics'
import * as T from 'three'
import { readSky, projectedSky } from './skyline'
import {
  pair,
  points3D,
  skyResiduals,
  summarize,
  spatialBins,
} from './residuals'
import { words as text } from './locale.js'

const rad = Math.PI / 180
const $ = (id) => document.getElementById(id)
const fmt = (n) => (n == null ? '—' : n.toFixed(2))
const teal = '#67f9de',
  coral = '#ff8666',
  gold = '#ffcf73'

export function checkCamera(shot, w, h) {
  const [x, y, z, yaw, pitch, roll, f] = shot.pose || [
    shot.x,
    shot.y,
    shot.z,
    -shot.bearing,
    shot.pitch,
    0,
    shot.focal * w,
  ]
  const camera = new T.PerspectiveCamera(
    (2 * Math.atan(h / (2 * f))) / rad,
    w / h,
    shot.pose ? 35 : 0.35,
    35000,
  )
  camera.position.set(x, y, z)
  camera.rotation.set(pitch * rad, yaw * rad, roll * rad, 'YXZ')
  camera.updateMatrixWorld()
  return camera
}

// An isolated render of the map mesh, without the photo projection, invented
// backdrop or post-processing. Reuse the current renderer and restore its target.
function modelImage(renderer, city, camera, width, height, view) {
  const k = radialFactor(view)
  camera = camera.clone()
  camera.zoom = 1 / Math.max(1, cornerScale(view))
  camera.updateProjectionMatrix()
  const scene = new T.Scene()
  scene.background = new T.Color(0x091728)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec3 n;varying vec3 point;
   void main(){point=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n;varying vec3 point;
   void main(){
     float light=.5+.5*dot(normalize(n),normalize(vec3(-.2,.78,.56)));
     vec3 color=mix(vec3(.08,.16,.24),vec3(.42,.87,.81),light*light);
     if(n.y>.7)color=vec3(.77,.99,.94);
     else color*=.94+.06*smoothstep(.08,.23,abs(fract(point.y/4.)-.5));
     gl_FragColor=vec4(mix(color,vec3(.10,.24,.35),smoothstep(280.,2350.,length(cameraPosition-point))),1.);
   }`,
  })
  scene.add(new T.Mesh(city.geometry, mat))
  const target = new T.WebGLRenderTarget(width, height)
  const previous = renderer.getRenderTarget()
  const bytes = new Uint8Array(width * height * 4)
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, bytes)
  } finally {
    renderer.setRenderTarget(previous)
    target.dispose()
    mat.dispose()
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d'),
    pic = g.createImageData(width, height)
  const stride = width * 4
  if (k) warpMesh(bytes, pic, k, camera.zoom)
  else
    for (let j = 0; j < height; j++)
      pic.data.set(
        bytes.subarray(j * stride, (j + 1) * stride),
        (height - 1 - j) * stride,
      )
  g.putImageData(pic, 0, 0)
  return canvas
}

function skyPoints(image, region, shot, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = Math.round((384 * h) / w)
  const g = canvas.getContext('2d')
  g.drawImage(image, 0, 0, canvas.width, canvas.height)
  return skyResiduals(
    readSky(g.getImageData(0, 0, canvas.width, canvas.height)),
    projectedSky(region, shot, w / h),
    w,
    h,
  )
}

export function showAlignment({
  renderer,
  city,
  region,
  image,
  shot,
  credits = '',
  onclose,
  onfly,
}) {
  if ($('alignment')) return
  const w = shot.width || image.width,
    h = shot.height || image.height
  const control = shot.xyz?.map((xyz, i) => [...shot.uv[i], ...xyz, 1])
  const source = shot.checks || control
  const kind = shot.checks
    ? 'heldOut'
    : control
      ? 'fit'
      : shot.pose
        ? 'none'
        : 'skyline'
  const sky = kind === 'skyline',
    held = kind === 'heldOut'
  const fit = shot.refinement
  const accepted = fit?.status === 'accepted'
  const compare = !!fit?.candidate
  const chosen = accepted ? 1 : 0
  let selected = chosen
  const variants = compare
    ? [
        { ...shot, pose: fit.baseline, k1: 0 },
        { ...shot, pose: fit.candidate, k1: fit.k1 },
      ]
    : [shot]
  const views = variants.map((view) => {
    const camera = checkCamera(view, w, h)
    const matrix = camera.projectionMatrix
      .clone()
      .multiply(camera.matrixWorldInverse)
    const rows = source
      ? points3D(source, matrix, w, h, radialFactor(view))
      : sky
        ? skyPoints(image, region, shot, w, h)
        : []
    return { view, camera, rows }
  })
  let automatic = views[chosen].rows
  function mesh() {
    const v = views[selected]
    return (v.model ??= modelImage(renderer, city, v.camera, w, h, v.view))
  }
  const comparison = (mask = false) => {
    const [before, after] = views.map(({ rows }) =>
      summarize(mask ? rows.filter((p) => p.consensus) : rows, limit),
    )
    const reduction =
      before.median >= 0.01 ? 100 * (1 - after.median / before.median) : null
    return { before, after, medianReductionPercent: reduction }
  }
  const manual = []
  let mode = automatic.length ? 'auto' : 'manual',
    pending = null
  let focus = null,
    limit = +(w / 300).toFixed(1),
    alpha = 0
  const dialog = document.createElement('dialog')
  dialog.id = 'alignment'
  dialog.setAttribute('aria-labelledby', 'alignTitle')
  dialog.setAttribute('translate', 'no')
  dialog.innerHTML = `<div class="alignHead"><span>◇ &nbsp; AETHERION &nbsp; / &nbsp; OPEN CITY</span><button id="alignClose" aria-label="${text('닫기', 'Close', '閉じる')}">×</button></div>
 <div class="alignWorkspace"><div class="alignMedia">
 ${
   compare
     ? `<div class="alignRefine" id="checkRefine">
 <div class="refineTitle"><span>${accepted ? text('자동 보정 적용', 'Refinement applied', '自動補正を適用') : text('기존 시점 유지', 'Original retained', '元の視点を維持')}</span>
 <strong id="checkDelta"></strong></div>
 <div class="refineSwitch"><button id="checkBefore">${text('보정 전', 'Before', '補正前')} <b></b></button><button id="checkAfter">${accepted ? text('보정 후', 'After', '補正後') : text('미채택 후보', 'Rejected trial', '不採用の候補')} <b></b></button></div>
 ${onfly ? `<button id="checkFly">${accepted ? text('보정 시점으로 비행 ↗', 'Fly refined view ↗', '補正した視点で飛行 ↗') : text('기존 시점으로 비행 ↗', 'Fly original view ↗', '元の視点で飛行 ↗')}</button>` : ''}
 <div id="checkChange"></div></div>`
     : ''
 }
 <div class="alignStage"><canvas id="checkImage" width="${w}" height="${h}"></canvas></div>
 <div class="alignBlend"><button id="checkPhoto">${text('실사', 'Photo', '写真')}</button><input type="range" id="checkBlend" min="0" max="100" value="0" aria-label="${text('모델 불투명도', 'Model opacity', 'モデルの不透明度')}"><button id="checkModel">3D</button><button id="hideMarks">${text('표시 숨기기', 'Hide marks', '印を隠す')}</button></div>
 <div class="alignCredit">${credits} &nbsp; © OpenStreetMap contributors · ODbL &nbsp; / &nbsp; ${w} × ${h} px</div>
 </div>
 <div class="alignData">
 <small>${held ? 'DUBAI   /   HOLDOUT' : sky ? 'PHOTO   /   SKYLINE' : 'DUBAI   /   REPROJECTION'}</small>
 <h2 id="alignTitle">${text('사진 정합 검증', 'Photo alignment', '写真の位置合わせの検証')}</h2>
 <div class="alignTabs"><button id="checkAuto" ${!automatic.length ? 'disabled' : ''}>${held ? text('검증점', 'Holdout', '検証点') : sky ? text('윤곽 비교', 'Skyline', '輪郭の比較') : text('기준점', 'Fit points', '基準点')}</button>
 <button id="checkManual">${text('직접 측정', 'Manual', '自分で測る')}</button></div>
 <div id="checkInfo"></div>
 <label id="maskBox" ${!held ? 'hidden' : ''}><input type="checkbox" id="checkMask">${text('검증점끼리 일치한 점만', 'Consensus only', '互いに一致した検証点だけ')} · ${automatic.filter((p) => p.consensus).length} / ${automatic.length}</label>
 <div class="alignMetrics" id="checkMetrics"></div>
 <div id="checkBar"><b></b></div><div class="checkRatio"></div>
 <label class="checkTolerance">${text('허용 오차', 'Tolerance', '許容誤差')}<input id="checkLimit" type="range" min="0" step=".1" max="${Math.ceil(w * 0.05)}" value="${limit}"><strong></strong></label>
 <div class="checkInspect"><button id="checkGrid">${text('구역별 중앙값', 'Grid medians', '区画ごとの中央値')}</button><button id="checkWorst">${text('최대 오차 보기', 'Show largest', '最大の誤差を見る')}</button></div><div id="checkDetail"></div>
 <div class="checkButtons"><button id="checkUndo">${text('한 점 취소', 'Undo', '1点取り消す')}</button><button id="checkDownload">${text('측정값 저장', 'Measurements', '測定値を保存')} ↓ JSON</button></div>
 <p class="checkNote">${text('이미지상 거리입니다. 실제 위치 오차나 건물 치수의 정확도를 나타내지 않습니다.', 'Distances in the image measure visual alignment only. They do not establish geographic or dimensional accuracy.', '画像の上での距離です。実際の位置の誤差や建物の寸法の正確さを示すものではありません。')}</p>
 </div></div>`
  document.body.append(dialog)
  const canvas = $('checkImage'),
    g = canvas.getContext('2d')
  const masked = () => $('checkMask').checked
  function active() {
    return mode === 'manual'
      ? manual
      : masked()
        ? automatic.filter((p) => p.consensus)
        : automatic
  }
  let show = true,
    grid = false
  function draw() {
    g.drawImage(image, 0, 0, w, h)
    if (alpha) {
      g.globalAlpha = alpha
      g.drawImage(mesh(), 0, 0)
      g.globalAlpha = 1
    }
    if (!show) return
    const units = Math.max(1, w / 930)
    const circle = (x, y, r, color) => {
      g.beginPath()
      g.arc(x, y, r * units, 0, 2 * Math.PI)
      g.lineWidth = units * 1.1
      g.strokeStyle = '#0b192ce6'
      g.stroke()
      g.fillStyle = color
      g.fill()
    }
    const rows = active()
    if (grid) {
      const bw = w / 10,
        bh = h / 8
      g.font = '600 ' + Math.max(9, Math.min(w / 60, h / 33)) + 'px system-ui'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = 'rgba(1,12,28,.55)'
      g.fillRect(0, 0, w, h)
      for (const b of spatialBins(rows, w, h)) {
        const x = b.col * bw,
          y = b.line * bh
        g.fillStyle =
          b.median > limit ? 'rgba(148,47,23,.8)' : 'rgba(0,89,83,.8)'
        g.fillRect(x + 1, y + 1, bw - 2, bh - 2)
        g.fillStyle = '#fff'
        g.fillText(b.median.toFixed(1), x + bw / 2, y + bh * 0.42, bw * 0.94)
        g.fillStyle = '#caf2f5'
        g.fillText('n ' + b.count, x + bw / 2, y + bh * 0.7, bw * 0.94)
      }
      g.strokeStyle = '#d6faff4d'
      g.lineWidth = units
      for (let i = 0; i < 80; i++)
        g.strokeRect((i % 10) * bw, Math.floor(i / 10) * bh, bw, bh)
    } else
      for (const p of rows) {
        const { x, y, dx, dy, error } = p
        const color = error <= limit ? teal : coral
        const f =
          mode === 'manual' || sky
            ? 1
            : Math.min(1, (units * 32) / Math.max(0.001, error))
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + dx * f, y + dy * f)
        g.strokeStyle = color
        g.lineWidth = units * 1.45
        g.stroke()
        circle(x, y, mode === 'manual' ? 4 : 2.4, gold)
        if (f === 1) circle(p.u, p.v, mode === 'manual' ? 4 : 2.3, color)
        else {
          g.strokeStyle = coral
          g.strokeRect(x - 5 * units, y - 5 * units, 10 * units, 10 * units)
        }
      }
    if (pending) circle(...pending, 5, gold)
    if (focus) {
      g.lineWidth = 2 * units
      g.strokeStyle = '#fff'
      g.beginPath()
      g.arc(focus.x, focus.y, 10 * units, 0, Math.PI * 2)
      g.stroke()
      g.beginPath()
      g.moveTo(focus.x, focus.y)
      g.lineTo(focus.u, focus.v)
      g.stroke()
      circle(focus.u, focus.v, 4, teal)
    }
  }
  if (compare) {
    const [a, b] = variants.map((v) => v.pose)
    const travel = Math.hypot(...a.slice(0, 3).map((x, i) => x - b[i]))
    const bearing = (q) => (((360 - q[3]) % 360) + 360) % 360
    const hfov = (q) => (2 * Math.atan(w / 2 / q[6])) / rad
    $('checkChange').textContent =
      text('모델 내 이동 ', 'Model shift ', 'モデル内の移動 ') +
      fmt(travel) +
      ' m   ·   ' +
      text('방위 ', 'Bearing ', '方位 ') +
      fmt(bearing(a)) +
      '° → ' +
      fmt(bearing(b)) +
      '°   ·   ' +
      text('수평 화각 ', 'Horizontal FOV ', '水平画角 ') +
      fmt(hfov(a)) +
      '° → ' +
      fmt(hfov(b)) +
      '°'
    if (onfly)
      $('checkFly').onclick = () => {
        dialog.close()
        onfly()
      }
  }
  function updateComparison(manualMode) {
    if (!compare) return
    $('checkRefine').hidden = manualMode
    if (manualMode) return
    const { before, after, medianReductionPercent: gain } = comparison(masked())
    for (const [i, id] of ['checkBefore', 'checkAfter'].entries()) {
      $(id).setAttribute('aria-pressed', selected === i)
      $(id).querySelector('b').textContent =
        fmt([before, after][i].median) + ' px'
    }
    $('checkDelta').textContent =
      text('중앙값 ', 'Median ', '中央値 ') +
      (gain === null
        ? '—'
        : (gain > 0 ? '−' : gain < 0 ? '+' : '') +
          Math.abs(gain).toFixed(1) +
          '%')
    if (onfly) $('checkFly').disabled = selected !== chosen
  }
  function preview(i) {
    selected = i
    automatic = views[i].rows
    focus = focus ? automatic.find((p) => p.index === focus.index) : null
    update()
  }
  if (compare) {
    $('checkBefore').onclick = () => preview(0)
    $('checkAfter').onclick = () => preview(1)
  }
  function update() {
    const rows = active(),
      stats = summarize(rows, limit)
    const manualMode = mode === 'manual'
    updateComparison(manualMode)
    $('maskBox').hidden =
      manualMode || !held || !automatic.some((p) => p.consensus)
    $('checkUndo').hidden = !manualMode
    $('checkGrid').setAttribute('aria-pressed', grid)
    $('checkGrid').disabled = !stats
    $('checkWorst').disabled = !stats
    $('checkGrid').textContent = grid
      ? text('대응점 보기', 'Show points', '対応点を表示')
      : text('구역별 중앙값', 'Grid medians', '区画ごとの中央値')
    $('checkUndo').disabled = !manual.length && !pending
    $('checkAuto').setAttribute('aria-pressed', !manualMode)
    $('checkManual').setAttribute('aria-pressed', manualMode)
    $('checkDownload').disabled = !stats
    $('checkInfo').textContent = manualMode
      ? pending
        ? text(
            '② 3D에서 같은 모서리를 선택하세요.',
            '② Select the same corner in 3D.',
            '② 3Dで同じ角を選んでください。',
          )
        : (!automatic.length
            ? text(
                '자동 비교 근거가 부족합니다. ',
                'No automatic comparison available. ',
                '自動で比べる手がかりが足りません。',
              )
            : '') +
          text(
            '① 실사에서 건물 모서리를 선택하세요. 다음은 3D입니다.',
            '① Pick a building corner in the photo, then in 3D.',
            '① 写真で建物の角を選んでください。次は3Dです。',
          )
      : held
        ? text(
            '추정에서 제외한 격자 16칸의 대응점입니다. 전체에는 잘못된 매칭도 포함됩니다.',
            'Matches from 16 cells excluded from fitting. The full set includes possible false matches.',
            '推定から除いた16マスの対応点です。全体には誤った対応も含まれます。',
          )
        : sky
          ? text(
              '사진 하늘 경계와 지도 옥상선의 세로 차이입니다. 같은 사진에서 추정한 시점입니다.',
              'Vertical gaps between detected sky and projected roofs, using this photo’s estimated pose.',
              '写真の空の境界と地図の屋上線の縦の差です。同じ写真から推定した視点です。',
            )
          : text(
              '시점 계산에 사용한 분수 기준점 5개의 잔차입니다. 별도 검증점이 아닙니다.',
              'Five fountain points used for the camera fit. These are training residuals.',
              '視点の計算に使った噴水の基準点5つの残差です。別の検証点ではありません。',
            )
    if (fit && !manualMode) {
      $('checkInfo').textContent = compare
        ? text(
            '추정과 보정에 쓰지 않은 같은 점을 비교합니다. 전체에는 잘못 연결된 점도 포함됩니다.',
            'Both fits exclude these cells. Raw matches can include mistakes.',
            '推定と補正に使っていない同じ点を比べます。全体には誤ってつながった点も含まれます。',
          )
        : text(
            '보정 근거가 부족해 기존 시점을 유지했습니다.',
            'Insufficient evidence for a stable refinement. Original retained.',
            '補正の手がかりが足りないため、元の視点を維持しました。',
          )
      if (fit.status === 'unchanged')
        $('checkInfo').textContent = text(
          '전체와 일치점의 개선 기준을 모두 충족하지 못해 기존 시점을 유지했습니다.',
          'The trial did not pass all checks on both sets. Original retained.',
          '全体と一致点の両方で改善の基準を満たさなかったため、元の視点を維持しました。',
        )
    }
    const metrics = [
      [text('중앙값', 'Median', '中央値'), stats?.median],
      ['P90', stats?.p90],
      ['RMSE', stats?.rms],
      [text('최대', 'Maximum', '最大'), stats?.max],
    ]
    $('checkMetrics').innerHTML = metrics
      .map(
        ([title, v]) =>
          `<div><span>${title}</span><strong>${fmt(v)}<em> px</em></strong></div>`,
      )
      .join('')
    const rate = stats ? (100 * stats.within) / stats.n : 0
    $('checkBar').firstElementChild.style.width = rate + '%'
    dialog.querySelector('.checkRatio').textContent = stats
      ? `${stats.within} / ${stats.n} ${text('허용 범위 이내', 'within tolerance', '許容範囲内')} · ${rate.toFixed(1)}%`
      : '—'
    dialog.querySelector('.checkTolerance strong').textContent =
      limit.toFixed(1) + ' px'
    $('checkDetail').textContent = focus
      ? `#${focus.index}   Δx ${fmt(focus.dx)}    Δy ${fmt(focus.dy)}    ${fmt(focus.error)} px`
      : text(
          '● 노랑은 실사, 민트는 범위 이내, 주황은 초과입니다.',
          'Gold marks the photo, mint is within tolerance, coral exceeds it.',
          '● 黄は写真、ミントは範囲内、オレンジは範囲外です。',
        ) +
        (manualMode
          ? ''
          : text(
              ' 점을 눌러 상세 오차를 확인하세요.',
              ' Select a point for details.',
              '点を押すと詳しい誤差が分かります。',
            ))
    if (grid)
      $('checkDetail').textContent = text(
        '표본이 있는 칸만 중앙값(px)과 점 개수(n)를 표시합니다. 빈칸은 미측정입니다.',
        'Each colored cell shows median px and sample count n. Blank cells are unmeasured.',
        '標本があるマスだけ、中央値(px)と点の数(n)を表示します。空のマスは測っていません。',
      )
    if (sky && !manualMode)
      $('checkInfo').textContent += ' ' + rows.length + '/96'
    draw()
  }
  function blend(value) {
    alpha = value / 100
    $('checkBlend').value = value
    draw()
  }
  function select(next) {
    mode = next
    selected = chosen
    automatic = views[chosen].rows
    grid = false
    focus = pending = null
    blend(0)
    show = true
    toggleLabel()
    update()
  }
  function toggleLabel() {
    $('hideMarks').textContent = show
      ? text('표시 숨기기', 'Hide marks', '印を隠す')
      : text('표시 보기', 'Show marks', '印を表示')
  }
  $('checkAuto').onclick = () => select('auto')
  $('checkManual').onclick = () => select('manual')
  $('checkPhoto').onclick = () => blend(0)
  $('checkModel').onclick = () => blend(100)
  $('checkBlend').oninput = (e) => blend(+e.target.value)
  $('hideMarks').onclick = () => {
    show = !show
    toggleLabel()
    draw()
  }
  $('checkLimit').oninput = (e) => {
    limit = +e.target.value
    update()
  }
  $('checkMask').onchange = () => {
    focus = null
    update()
  }
  $('checkGrid').onclick = () => {
    grid = !grid
    show = true
    toggleLabel()
    focus = null
    update()
  }
  $('checkWorst').onclick = () => {
    focus = active().reduce((a, b) => (a.error > b.error ? a : b))
    grid = false
    show = true
    toggleLabel()
    update()
  }
  $('checkUndo').onclick = () => {
    grid = false
    if (pending) pending = null
    else manual.pop()
    focus = null
    blend(0)
    update()
  }
  canvas.onclick = (e) => {
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * w) / rect.width,
      y = ((e.clientY - rect.top) * h) / rect.height
    show = true
    grid = false
    toggleLabel()
    if (mode === 'manual') {
      if (pending) {
        if (alpha < 0.5) {
          blend(100)
          return
        }
        focus = pair(...pending, x, y, manual.length + 1)
        manual.push(focus)
        pending = null
        blend(0)
      } else {
        if (alpha > 0.5) {
          blend(0)
          return
        }
        pending = [x, y]
        focus = null
        blend(100)
      }
    } else {
      const distance = (p) => Math.hypot(p.x - x, p.y - y)
      const nearest = active()
        .slice()
        .sort((a, b) => distance(a) - distance(b))[0]
      focus = nearest && distance(nearest) < w * 0.055 ? nearest : null
    }
    update()
  }
  $('checkDownload').onclick = () => {
    const rows = active()
    const candidates =
      mode === 'manual' ? manual.length : sky ? 96 : source?.length || 0
    const result = {
      refinement: fit && {
        status: fit.status,
        ...(compare && {
          displayed: selected === 1 ? 'candidate' : 'baseline',
          applied: accepted ? 'candidate' : 'baseline',
          ...(mode === 'auto' && {
            selection: comparison(masked()),
            all: comparison(),
            consensus: comparison(true),
          }),
        }),
      },
      candidateCount: candidates,
      excludedCount: candidates - rows.length,
      photoCredit: dialog.querySelector('.alignCredit').innerText,
      creditLinks: Array.from(
        dialog.querySelectorAll('.alignCredit a'),
        (a) => a.href,
      ),
      method: mode === 'manual' ? 'manual' : kind,
      units: 'working image px',
      width: w,
      height: h,
      tolerance: limit,
      consensusOnly: mode === 'auto' && held && masked(),
      summary: summarize(rows, limit),
      grid: spatialBins(rows, w, h),
      points:
        held && mode === 'auto'
          ? rows
          : rows.map(({ consensus, ...point }) => point),
      attribution:
        '© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',
      note: 'Image-space residuals only. No geographic accuracy claim.',
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }),
    )
    a.download = 'Open-City-alignment.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }
  $('alignClose').onclick = () => dialog.close()
  dialog.onclose = () => {
    dialog.remove()
    onclose?.()
  }
  dialog.showModal()
  update()
}
