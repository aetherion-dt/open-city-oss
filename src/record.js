import { english } from './language'
// The muxer and encoder run in the page. No file, coordinates or source
// metadata leave the browser. The output is sampled at fixed presentation times.
import {
  Output,
  BufferTarget,
  CanvasSource,
  AudioBufferSource,
  Mp4OutputFormat,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny'

const fps = 24,
  seconds = 18
function score() {
  const rate = 48000
  const audio = new AudioBuffer({
    length: seconds * rate,
    numberOfChannels: 2,
    sampleRate: rate,
  })
  const left = audio.getChannelData(0),
    right = audio.getChannelData(1)
  function note(start, midi, len, gain, pan, bell) {
    const omega = 2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)
    const a = Math.round(start * rate),
      n = Math.min(left.length - a, Math.round(len * rate))
    for (let j = 0; j < n; j++) {
      const t = j / rate,
        x = omega * t
      const envelope = bell
        ? Math.min(1, 130 * t) * Math.exp(-3.8 * t)
        : Math.min(1, t * 1.45, (len - t) * 0.82)
      const v =
        (Math.sin(x) +
          0.42 * Math.sin(x * 1.002) +
          0.19 * Math.sin(x * 2.001)) *
        gain *
        envelope *
        Math.min(
          1,
          (n - j) / (rate * 0.26),
          (left.length - a - j) / (rate * 1.45),
        )
      left[a + j] += v * (1 - pan)
      right[a + j] += v * pan
    }
  }
  for (const [time, ...chord] of [
    [0, 38, 50, 57, 60, 64],
    [4.5, 34, 46, 53, 57, 62],
    [9, 36, 48, 55, 58, 62],
    [13.5, 38, 50, 57, 62, 65],
  ]) {
    chord.forEach((n, i) =>
      note(time, n, 5.7, i ? 0.073 : 0.112, 0.28 + i * 0.105, false),
    )
    for (let i = 0; i < 8; i++)
      note(
        time + i * 0.55,
        chord[[1, 2, 4, 3, 2, 3, 4, 2][i]] + 12,
        1.75,
        i % 4 ? 0.066 : 0.114,
        i % 2 ? 0.68 : 0.32,
        true,
      )
  }
  return audio
}
export async function formatFor(width, height, music) {
  if (!globalThis.VideoEncoder) return null
  for (const [codec, sound, extension] of [
    ['avc', 'aac', 'mp4'],
    ['vp8', 'opus', 'webm'],
  ]) {
    const bitrate = height * width >= 2000000 ? 10500000 : 5400000
    if (
      !(await canEncodeVideo(codec, { width, height, bitrate, frameRate: fps }))
    )
      continue
    if (
      music &&
      (!globalThis.AudioEncoder ||
        !(await canEncodeAudio(sound, {
          numberOfChannels: 2,
          sampleRate: 48000,
          bitrate: 160000,
        })))
    )
      continue
    return { codec, sound: music ? sound : null, extension, bitrate }
  }
  return null
}
export async function encodeTake(
  canvas,
  format,
  draw,
  progress,
  signal,
  { demo, title, terrain },
) {
  const { width: w, height: h } = canvas
  const target = new BufferTarget()
  const mp4 = format.extension === 'mp4'
  const output = new Output({
    target,
    format: mp4
      ? new Mp4OutputFormat({ fastStart: 'in-memory' })
      : new WebMOutputFormat(),
  })
  const video = new CanvasSource(canvas, {
    codec: format.codec,
    bitrate: format.bitrate,
    keyFrameInterval: 2,
  })
  output.addVideoTrack(video, { frameRate: fps })
  let audio
  if (format.sound) {
    audio = new AudioBufferSource({ codec: format.sound, bitrate: 160000 })
    output.addAudioTrack(audio)
  }
  const g = canvas.getContext('2d', { alpha: false })
  const unit = Math.min(w, h) / 1080
  const check = () => signal.throwIfAborted()
  try {
    await output.start()
    check()
    if (audio) {
      await audio.add(score())
      audio.close()
    }
    for (let i = 0; i < fps * seconds; i++) {
      check()
      const t = i / fps
      g.drawImage(draw(t), 0, 0, w, h)
      g.save()
      g.fillStyle = '#fff'
      g.shadowColor = '#04172c'
      g.shadowBlur = 6 * unit
      g.font = 'bold ' + 24 * unit + 'px system-ui'
      g.letterSpacing = 4 * unit + 'px'
      g.fillText('AETHERION   /   OPEN CITY', w * 0.047, h * 0.072)
      g.letterSpacing = '0px'
      g.font = 21 * unit + 'px system-ui'
      g.fillText(english(title), w * 0.047, h * 0.072 + 34 * unit, w * 0.85)
      g.font = 17 * unit + 'px system-ui'
      if (terrain)
        g.fillText(
          'Terrain  ·  Mapzen  /  U.S. Geological Survey',
          w * 0.047,
          h - 85 * unit,
        )
      if (demo)
        g.fillText(
          'Photo  ToNameOrNotToName  ·  CC0  ·  Wikimedia Commons',
          w * 0.047,
          h - 85 * unit,
        )
      g.fillText(
        '© OpenStreetMap contributors  ·  ODbL   /   openstreetmap.org/copyright',
        w * 0.047,
        h - 58 * unit,
      )
      g.fillText('OpenFreeMap  ·  © OpenMapTiles', w * 0.047, h - 34 * unit)
      g.restore()
      await video.add(t, 1 / fps)
      if (i % 4 === 0) {
        progress((i + 1) / (fps * seconds))
        await new Promise((r) => setTimeout(r, 0))
      }
    }
    video.close()
    check()
    await output.finalize()
    check()
    return new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' })
  } catch (e) {
    if (output.state === 'started') await output.cancel().catch(() => {})
    throw e
  }
}

export function exportDialog({ start, render, restore, info }) {
  const d = document.createElement('dialog')
  d.id = 'movie'
  d.innerHTML = `<form method="dialog"><button id="closeMovie" aria-label="닫기">×</button></form><small>OPEN CITY &nbsp; / &nbsp; 18 SEC</small><h2>비행 영상 저장</h2>
 <fieldset id="movieSetup"><label>화면 비율<select id="movieRatio"><option value="wide">가로 16:9</option><option value="tall">세로 9:16</option></select></label>
 <label>해상도<select id="movieSize"><option value="1080">1080p</option><option value="720">720p</option></select></label>
 <label class="music"><input id="movieAudio" type="checkbox" checked> 배경 음악</label></fieldset>
 <canvas hidden></canvas><p id="movieStatus" role="status"></p><progress hidden max="1"></progress>
 <button id="makeMovie" disabled>영상 만들기</button><a id="saveMovie" hidden>파일 내려받기 ↓</a><button id="cancelMovie" hidden>제작 취소</button>
 <div class="movieNote">24 fps · 사진과 지도는 이 브라우저에서 처리합니다. 영상에는 출처가 표시됩니다.</div>`
  document.body.append(d)
  const find = (s) => d.querySelector(s)
  const options = find('fieldset'),
    make = find('#makeMovie'),
    status = find('#movieStatus'),
    save = find('#saveMovie'),
    preview = find('canvas'),
    cancel = find('#cancelMovie'),
    bar = find('progress')
  let controller,
    url,
    config,
    seq = 0
  if (matchMedia('(max-width:620px)').matches) find('#movieSize').value = '720'
  async function update() {
    const token = ++seq
    make.disabled = true
    status.textContent = '인코더 확인 중…'
    save.hidden = true
    preview.hidden = true
    if (url) {
      URL.revokeObjectURL(url)
      url = null
    }
    const size = +find('#movieSize').value,
      wide = find('#movieRatio').value === 'wide',
      music = find('#movieAudio').checked
    const w = wide ? (size * 16) / 9 : size,
      h = wide ? size : (size * 16) / 9
    let fmt = await formatFor(w, h, music).catch(() => null)
    if (token !== seq || !d.open) return
    if (!fmt && music) {
      fmt = await formatFor(w, h, false).catch(() => null)
      if (token !== seq || !d.open) return
      if (fmt) find('#movieAudio').checked = false
    }
    if (!fmt) {
      status.textContent =
        '인코더를 사용할 수 없습니다. 720p 또는 WebCodecs 지원 브라우저에서 다시 시도하세요.'
      return
    }
    config = { fmt, w, h, wide }
    status.textContent =
      fmt.extension.toUpperCase() +
      ' · ' +
      w +
      ' × ' +
      h +
      (fmt.sound
        ? ' · 음악 포함'
        : music
          ? ' · 음악 인코딩 미지원, 무음 저장'
          : ' · 무음')
    make.disabled = false
  }
  options.onchange = update
  cancel.onclick = () => controller?.abort()
  d.oncancel = (e) => {
    if (controller) {
      e.preventDefault()
      controller.abort()
    }
  }
  find('#closeMovie').onclick = (e) => {
    if (controller) {
      e.preventDefault()
      controller.abort()
    }
  }
  make.onclick = async () => {
    if (controller || !config) return
    const { w, h, fmt, wide } = config
    controller = new AbortController()
    options.disabled = true
    make.hidden = save.hidden = true
    if (url) {
      URL.revokeObjectURL(url)
      url = null
    }
    preview.width = w
    preview.height = h
    preview.hidden = bar.hidden = cancel.hidden = false
    bar.value = 0
    status.textContent = '장면 준비 중…'
    try {
      start(w, h)
      const blob = await encodeTake(
        preview,
        fmt,
        render,
        (v) => {
          bar.value = v
          status.textContent = '영상 제작 중 · ' + Math.round(100 * v) + '%'
        },
        controller.signal,
        info,
      )
      url = URL.createObjectURL(blob)
      save.href = url
      save.download =
        'Open-City-' + (wide ? 'wide' : 'tall') + '.' + fmt.extension
      save.hidden = false
      status.textContent =
        '저장 준비 완료 · ' + (blob.size / 1048576).toFixed(1) + ' MB'
    } catch (e) {
      preview.hidden = true
      status.textContent = controller.signal.aborted
        ? '제작을 취소했습니다.'
        : '인코딩에 실패했습니다. 720p 또는 무음으로 다시 시도하세요.'
      if (!controller.signal.aborted) console.error(e.name)
    } finally {
      restore()
      controller = null
      options.disabled = make.hidden = false
      bar.hidden = cancel.hidden = true
      make.textContent = '다시 만들기'
    }
  }
  d.onclose = () => {
    controller?.abort()
    if (url) URL.revokeObjectURL(url)
    d.remove()
  }
  d.showModal()
  update()
  return () => d.close()
}
