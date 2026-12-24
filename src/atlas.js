import jamsil from '../data/jamsil.city.json'
import { readCityJSON } from './cityjson'
import { showLibrary } from './library'
import { terrainFor } from './terrain'
import L from 'leaflet'
import { cities, region, offset } from './region'
import { bounds, readExtract } from './convert'
import { loadArea } from './tiles'
import tzLookup from 'tz-lookup'
import { utcHours } from './region'

const destinations = [
  ['서울 강남', 37.501, 127.026],
  ['부산 해운대', 35.158, 129.16],
  ['런던', 51.505, -0.09],
  ['파리', 48.858, 2.349],
  ['시드니', -33.866, 151.21],
  ['홍콩', 22.281, 114.159],
  ['샌프란시스코', 37.793, -122.399],
  ['두바이 마리나', 25.08, 55.14],
]
const $ = (id) => document.getElementById(id)
export function openAtlas() {
  const dialog = document.createElement('dialog')
  dialog.id = 'cities'
  dialog.innerHTML = `<section><button class="language" type="button">EN</button><button id="dismiss" aria-label="닫기">×</button>
 <small>AETHERION &nbsp; / &nbsp; OPEN CITY &nbsp; 73</small>
 <h2>도시 선택</h2><button type="button" id="atlasPlaces">⌕ &nbsp;건물 검색 · 관심 시점</button>
 <div class="cityGrid">${cities.map((c) => `<a href="${c.id === 'sf' ? '#lab/7/22/sf/relief' : '#lab/7//' + c.id}" data-city="${c.id}"><strong>${c.name}</strong><span>${c.terrain ? '지형 비행 · ' : ''}${c.map.b.length.toLocaleString('en-US')}개 형상 &nbsp; ↗</span></a>`).join('')}<a href="#lab/7/12/sin/photo" id="marinaTour"><strong>사진 → 3D 비행</strong><span>싱가포르 · 18초 &nbsp; ▶</span></a></div>
 <div id="shortcuts" hidden><button type="button" id="returnCities">← 도시 목록</button><select aria-label="지도 바로 이동" id="jump"><option value="">다른 지역으로 이동</option>${destinations.map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select></div>
 <div id="world"></div>
 <p id="worldNote">위 장면은 오프라인에서 열립니다. 온라인 지도는 OpenStreetMap에서 불러옵니다. 생성 시 OpenFreeMap에 선택 영역의 타일을 요청하고, 실패하면 Overpass에 선택 범위를 보냅니다.</p>
 <button id="mapLoad">지도에서 다른 지역 선택 →</button>
 <form hidden id="area">
 <div class="coordinates"><label>위도<input type="number" id="latitude" min="-80" max="80" step="any" required></label>
 <label>경도<input type="number" id="longitude" min="-179.9" max="179.9" step="any" required></label>
 <label>범위<select id="widthM"><option value="400">400 m</option><option value="800" selected>800 m</option><option value="1200">1.2 km</option></select></label>
 <label>UTC 시차<input id="offsetH" type="number" min="-12" max="14" step=".25" required></label></div>
 <p><label><input id="getTerrain" type="checkbox" checked> 지형 비행용 고도 타일 요청 (Mapzen · AWS)</label><br>선택 구역과 주변 타일을 요청합니다. 미지원 시 평면으로 생성합니다. 결과는 이 탭에만 남습니다.</p>
 <button id="generate">선택 영역으로 3D 도시 생성</button></form>
 <details id="extract"><summary>로컬 .osm 또는 CityJSON 파일 열기</summary>
 <p>2.4 km 이내 · XML / JSON 16 MB 이하 · 파일은 이 브라우저에서만 처리합니다.</p>
 <button type="button" id="cityExample">서울 · CityJSON ↗</button><label>UTC 시차 <input type="number" id="fileZone" min="-12" max="14" step=".25" required value="0"></label><input id="osmFile" type="file" accept=".osm,.xml,.json"><p>CityJSON · CRS84h · 경도·위도·높이 순서, 평면 지붕으로 단순화</p>
 </details><div role="status" aria-live="polite" id="areaStatus"></div></section>`
  document.body.append(dialog)
  let m, abort
  function show(scene) {
    const status = $('areaStatus')
    if (!dialog.open) return
    try {
      sessionStorage.setItem('open-city.area', JSON.stringify(scene))
    } catch {
      status.textContent = '이 탭에서 저장 공간을 사용할 수 없습니다.'
      return
    }
    const next = '#lab/7//custom'
    if (location.hash === next) location.reload()
    else location.hash = next
  }
  $('cityExample').onclick = () => show(readCityJSON(JSON.stringify(jamsil), 9))
  $('osmFile').onchange = async (e) => {
    const input = e.target,
      file = input.files[0],
      tz = $('fileZone')
    if (!file) return
    input.value = ''
    if (!tz.reportValidity()) return
    if (file.size > 16000000) {
      $('areaStatus').textContent = '16 MB 이하 파일을 선택하세요.'
      return
    }
    try {
      const read = /\.json$/i.test(file.name) ? readCityJSON : readExtract
      show(read(await file.text(), +tz.value))
    } catch (err) {
      $('areaStatus').textContent = err.message
    }
  }
  $('fileZone').value = offset('2026-06-21')
  dialog.showModal()
  $('atlasPlaces').onclick = () => showLibrary()
  $('dismiss').onclick = () => dialog.close()
  dialog.onclose = () => {
    abort?.abort()
    m?.remove()
    dialog.remove()
    if (location.hash === '#atlas')
      history.replaceState(null, '', location.pathname + location.search)
  }
  $('mapLoad').onclick = () => {
    dialog.classList.add('picking')
    $('mapLoad').hidden = $('worldNote').hidden = true
    $('shortcuts').hidden = false
    $('returnCities').onclick = () => {
      abort?.abort()
      m.remove()
      m = null
      $('world').style.display = 'none'
      $('mapLoad').hidden = $('worldNote').hidden = false
      $('shortcuts').hidden = $('area').hidden = true
      dialog.classList.remove('picking')
      $('areaStatus').textContent = ''
      $('jump').value = ''
    }
    $('area').hidden = false
    $('world').style.display = 'block'
    m = L.map('world', {
      minZoom: 3,
      maxZoom: 18,
      maxBounds: [
        [-80, -179.9],
        [80, 179.9],
      ],
      zoomControl: false,
    }).setView([region.lat, region.lon], 15)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
      noWrap: true,
      maxZoom: 18,
    })
      .addTo(m)
      .on('tileerror', () => {
        $('areaStatus').textContent =
          '지도 타일을 불러오지 못했습니다. 좌표로 선택할 수 있습니다.'
      })
    L.control.zoom({ zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(m)
    const rect = L.rectangle(m.getBounds(), {
      color: '#006055',
      fillColor: '#00b69e',
      weight: 3,
      interactive: false,
    }).addTo(m)
    const lat = $('latitude'),
      lon = $('longitude'),
      width = $('widthM'),
      zone = $('offsetH')
    let autoZone = true,
      zoneName,
      selectedName
    const selected = () => ({
      lat: +lat.value,
      lon: +lon.value,
      width: +width.value,
      offset: +zone.value,
      zone: autoZone ? zoneName : undefined,
    })
    function sync() {
      const c = m.getCenter()
      lat.value = c.lat.toFixed(5)
      lon.value = c.lng.toFixed(5)
      if (autoZone) {
        zoneName = tzLookup(c.lat, c.lng)
        try {
          zone.value = utcHours(zoneName, '2026-06-21')
        } catch {
          zoneName = undefined
          zone.value = Math.round(c.lng / 15)
        }
      }
      const [s, w, n, e] = bounds(selected())
      rect.setBounds([
        [s, w],
        [n, e],
      ])
    }
    function center() {
      if (!lat.checkValidity() || !lon.checkValidity()) return
      autoZone = true
      selectedName = null
      m.setView([+lat.value, +lon.value], 15, { animate: false })
      sync()
    }
    m.on('move', sync)
    m.on('movestart', () => {
      selectedName = null
      autoZone = true
    })
    m.on('click', (e) => m.panTo(e.latlng))
    lat.onchange = lon.onchange = center
    zone.oninput = () => {
      autoZone = false
    }
    $('jump').onchange = (e) => {
      if (!e.target.value) return
      const [name, a, b] = destinations[+e.target.value]
      m.setView([a, b], 15, { animate: false })
      selectedName = name
      e.target.value = ''
      sync()
    }
    width.onchange = () => {
      const [a, b, c, d] = bounds(selected())
      const previous = [selectedName, autoZone, zone.value]
      m.fitBounds(
        [
          [a, b],
          [c, d],
        ],
        { padding: [12, 12], animate: false, maxZoom: 17 },
      )
      ;[selectedName, autoZone, zone.value] = previous
      sync()
    }
    sync()
    $('area').onsubmit = async (e) => {
      e.preventDefault()
      const button = $('generate'),
        status = $('areaStatus'),
        area = selected(),
        withTerrain = $('getTerrain').checked,
        label = selectedName
      if (button.disabled) return
      const job = (abort = new AbortController())
      button.disabled = true
      dialog.classList.add('loading')
      const progress = (text) => {
        if (!job.signal.aborted) status.textContent = text
      }
      try {
        const scene = await loadArea(area, job.signal, progress)
        if (label) scene.name = label
        if (withTerrain && !job.signal.aborted) {
          progress('지형 비행용 고도 확인 중…')
          scene.terrain = await terrainFor(scene, job.signal)
        }
        if (!job.signal.aborted) show(scene)
      } catch (err) {
        progress(err.message)
      } finally {
        if (abort === job) {
          button.disabled = false
          dialog.classList.remove('loading')
        }
      }
    }
  }
}
