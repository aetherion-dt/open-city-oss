import { cities, region } from './region'
import { local } from './language'
import { words as t } from './locale.js'
import { indexCities, lookup, point } from './places'

const $ = (id) => document.getElementById(id)
const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const modes = ['day', 'sunset', 'night']
let index
// Keep each user-requested snapshot atomic, including a custom area's map.
// Photos, IFC files and session identifiers are never part of a bookmark.
function store(action, write = false) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('open-city-library', 1)
    req.onupgradeneeded = () =>
      req.result.createObjectStore('views', {
        keyPath: 'key',
        autoIncrement: true,
      })
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(Error('Database busy'))
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('views', write ? 'readwrite' : 'readonly')
      tx.onabort = () => reject(tx.error)
      try {
        const request = action(tx.objectStore('views'))
        tx.oncomplete = () => resolve(request.result)
      } catch (e) {
        tx.abort()
        reject(e)
      } finally {
        db.close()
      }
    }
  })
}
export const getBookmark = (key) => store((s) => s.get(+key))

function open(route, scene) {
  if (scene) sessionStorage.setItem('open-city.area', scene)
  if (location.hash === route) location.reload()
  else location.hash = route
}
export function showLibrary(current) {
  const dialog = document.createElement('dialog')
  dialog.id = 'library'
  dialog.innerHTML = `<section><button id="closeLibrary" aria-label="${t('닫기', 'Close', '閉じる')}">×</button><small>OPEN CITY &nbsp; / &nbsp; PLACES</small>
 <h2>${t('건물과 관심 시점', 'Buildings & saved views', '建物と保存した視点')}</h2>
 <div class="placeTabs"><button id="findTab">${t('건물 검색', 'Buildings', '建物の検索')}</button><button id="savedTab">${t('관심 시점', 'Saved views', '保存した視点')}</button></div>
 <div id="findPane"><input id="placeQuery" type="search" aria-label="${t('건물 검색', 'Building search', '建物の検索')}" placeholder="${t('건물명, 도로명 주소, 지도 번호 또는 위도, 경도', 'Building, address, map ID or latitude, longitude', '建物名、住所、地図番号、または緯度, 経度')}" autocomplete="off">
 <div class="placeLine"><select id="placeScope" aria-label="${t('검색 지역', 'Search area', '検索する地域')}"><option value="">${t('전체 지역', 'All districts', 'すべての地域')}</option></select><span id="placeCount"></span></div>
 <div id="placeResults" class="placeList"></div>
 <p>${t('내장 도시와 현재 구역의 지도 자료만 검색합니다. 좌표와 주변 지명은 가장 가까운 건물 중심까지의 거리를 표시합니다.', 'Searches bundled districts and the current area. Coordinate and nearby place matches show distance to the nearest building center.', '内蔵の都市と今の区域の地図だけを検索します。座標と近くの地名には、最も近い建物の中心までの距離を表示します。')}</p></div>
 <div id="savedPane" hidden>
 ${
   current
     ? `<form id="savePlace"><input id="placeName" maxlength="64" aria-label="${t('시점 이름', 'View name', '視点の名前')}" autocomplete="off"><button>${t('저장', 'Save', '保存')}</button></form>
 <p>${t('건물, 층, 방향과 조명을 저장합니다. 직접 만든 구역은 해당 지도도 이 브라우저에 저장합니다.', 'Saves building, floor, direction and lighting. Custom views also save a local copy of the district in this browser.', '建物、階、方向、照明を保存します。自分で作った区域は、その地図もこのブラウザーに保存します。')}</p>`
     : ''
 }
 <div id="savedResults" class="placeList"></div><p>${t('이 브라우저에만 저장됩니다. 사이트 데이터를 지우면 삭제됩니다.', 'Stored in this browser. Clearing site data removes saved views.', 'このブラウザーだけに保存します。サイトのデータを消すと削除されます。')}</p></div>
 <div id="placeMessage" role="status"></div></section>`
  document.body.append(dialog)
  dialog.onclose = () => {
    dialog.remove()
    if (location.hash === '#places')
      history.replaceState(null, '', location.pathname + location.search)
  }
  $('closeLibrary').onclick = () => dialog.close()
  let recent = region.id === 'custom' ? region : null
  if (!recent)
    try {
      recent = JSON.parse(sessionStorage.getItem('open-city.area'))
    } catch {}
  const all = recent?.map?.b ? [recent, ...cities] : cities
  index ??= indexCities(all)
  const scope = $('placeScope'),
    query = $('placeQuery'),
    list = $('placeResults'),
    saved = $('savedResults'),
    message = $('placeMessage')
  for (const city of all) scope.add(new Option(local(city.name), city.id))
  if (current) scope.value = region.id
  function failure() {
    message.textContent = t(
      '저장 공간을 확인하세요. 변경 사항이 저장되지 않았습니다.',
      'Check browser storage. Changes could not be saved.',
      '保存領域を確認してください。変更は保存されていません。',
    )
  }
  function row(title, caption, onClick) {
    const button = document.createElement('button')
    button.innerHTML =
      '<strong translate="no"></strong><span translate="no"></span><i>↗</i>'
    button.firstChild.textContent = title
    button.children[1].textContent = caption
    button.onclick = () => {
      try {
        onClick()
      } catch {
        failure()
      }
    }
    return button
  }
  function search() {
    const hits = lookup(index, query.value, scope.value)
    $('placeCount').textContent = hits.length + t('개 결과', ' results', '件')
    list.replaceChildren()
    for (const { city, i, b, title, address, distance, label } of hits.slice(
      0,
      50,
    )) {
      const origin =
        distance == null ? address : label + ' · ' + distance + ' m'
      const caption = [
        local(city.name),
        origin ||
          point(city, b)
            .map((n) => n.toFixed(5))
            .join(', '),
        b[4] + ' m',
      ].join('  /  ')
      const entry = row(local(title), caption, () => {
        if (current && city.id === region.id) {
          dialog.close()
          current.select(i)
        } else open('#lab/7/' + i + '/' + city.id + '/focus')
      })
      entry.dataset.index = i
      list.append(entry)
    }
    if (!hits.length)
      list.textContent = t(
        '일치하는 건물이 없습니다. 도시 범위나 검색어를 바꿔 보세요.',
        'No matches. Try another district, name or coordinate.',
        '一致する建物がありません。地域や検索語を変えてください。',
      )
    if (hits.length > 50)
      list.append(
        t(
          '상위 50개 표시 · 검색어를 더 입력하세요.',
          'First 50 results. Refine your search.',
          '上位50件を表示・検索語を追加してください。',
        ),
      )
  }
  query.oninput = scope.onchange = search
  query.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing)
      list.querySelector('button')?.click()
  }
  async function refresh() {
    try {
      const rows = await store((s) => s.getAll())
      if (!dialog.open) return
      saved.replaceChildren()
      if (!rows.length)
        saved.textContent = t(
          '아직 저장한 시점이 없습니다. 층별 전망에서 시점을 저장하세요.',
          'Save your first view from the Views panel.',
          '保存した視点はまだありません。階ごとの眺望の画面で保存できます。',
        )
      for (const item of rows.reverse()) {
        const container = document.createElement('div')
        const caption = [
          local(item.cityName),
          item.floor + 'F',
          directions[item.dir],
          item.page === 18 ? item.date : modes[item.light],
        ].join('   /   ')
        const entry = row(item.name, caption, () =>
          open(
            ['#lab', item.page, item.id, item.city, 'saved', item.key].join(
              '/',
            ),
            item.scene,
          ),
        )
        const remove = document.createElement('button')
        remove.textContent = t('삭제', 'Delete', '削除')
        remove.onclick = async () => {
          if (
            !confirm(t('저장한 시점을 삭제할까요?', 'Delete this saved view?', '保存した視点を削除しますか？'))
          )
            return
          try {
            await store((s) => s.delete(item.key), true)
            message.textContent = ''
            await refresh()
          } catch {
            failure()
          }
        }
        container.append(entry, remove)
        saved.append(container)
      }
    } catch {
      failure()
    }
  }
  function tab(bookmarks) {
    $('findPane').hidden = bookmarks
    $('savedPane').hidden = !bookmarks
    $('findTab').setAttribute('aria-pressed', !bookmarks)
    $('savedTab').setAttribute('aria-pressed', bookmarks)
    message.textContent = ''
    if (bookmarks) refresh()
    else {
      search()
      query.focus()
    }
  }
  $('findTab').onclick = () => tab(false)
  $('savedTab').onclick = () => tab(true)
  if (current) {
    const field = $('placeName')
    const name =
      local(current.title) +
      ' · ' +
      current.floor +
      'F ' +
      directions[current.dir]
    field.value = name.slice(0, 64)
    $('savePlace').onsubmit = async (e) => {
      e.preventDefault()
      const button = e.target.querySelector('button')
      button.disabled = true
      try {
        const { title, select, save, ...data } = current
        const scene =
          region.id === 'custom'
            ? sessionStorage.getItem('open-city.area')
            : null
        if (
          region.id === 'custom' &&
          (!scene || JSON.parse(scene).map.b[data.id]?.[0] !== data.feature)
        )
          throw Error('Missing scene')
        await store(
          (s) =>
            s.add({
              ...data,
              name: field.value.trim() || name,
              city: region.id,
              cityName: region.name,
              scene,
            }),
          true,
        )
        message.textContent = t(
          '이 브라우저에 저장했습니다.',
          'Saved in this browser.',
          'このブラウザーに保存しました。',
        )
        await refresh()
      } catch {
        failure()
      } finally {
        button.disabled = false
      }
    }
  }
  dialog.showModal()
  tab(!!current?.save)
}
