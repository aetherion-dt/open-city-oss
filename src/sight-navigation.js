import { words as w } from './locale.js'

const $ = id => document.getElementById(id)
const menu = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2 4h16M2 10h16M2 16h16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'

export function sightNavigation({ places, current, match, open, resize }) {
  const wide = matchMedia('(min-width: 1180px)')
  const label = w('장면 선택', 'Scenes', 'シーン選択')
  const title = w('카메라 시야 분석', 'Camera coverage', 'カメラの視野分析')
  const bar = document.createElement('div')
  bar.id = 'sHeader'
  bar.translate = false
  bar.innerHTML = `<a href="#" id="sHome"><svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M3 26 15 5l4 7-4 7-3-2-5 9zm9 0h17L21 13l-4 7 2 3h-5z"/></svg>Open City</a><span id="sCompact">${w('시야 분석','Coverage','視野分析')}</span>
    <div id="sPath"><button type="button" id="sArea" aria-controls="sScenes">${menu}${label}</button>
    <strong>${title}</strong></div>`
  $('labTop').prepend(bar)
  if (!match.hidden) {
    const destination = document.createElement('span')
    destination.textContent = 'Edge Vision · '
    match.append(destination, w('두 시점 비교 ↗', 'Compare views ↗', '視点を比較 ↗'))
    match.title = 'Edge Vision'
    $('sPath').append(match)
  }
  const trigger = $('sArea')
  const nav = document.createElement('div')
  nav.setAttribute('role', 'navigation')
  nav.id = 'sScenes'
  nav.translate = false
  nav.setAttribute('aria-label', label)
  const drawer = document.createElement('dialog')
  drawer.id = 'sDrawer'
  drawer.translate = false
  drawer.setAttribute('aria-label', label)
  drawer.innerHTML = `<div><b>${label}</b><button type="button" aria-label="${w('닫기','Close','閉じる')}">×</button></div>`
  $('lab').append(drawer)

  function group(caption, keys, study = false) {
    const available = keys.filter(key => places[key])
    if (!available.length) return
    const heading = document.createElement('h3')
    heading.textContent = caption
    nav.append(heading)
    for (const key of available) {
      const item = document.createElement(study ? 'button' : 'a')
      item.textContent = places[key]
      item.dataset.scene = key
      if (study) {
        item.type = 'button'
        item.setAttribute('aria-haspopup', 'dialog')
        item.onclick = () => {
          drawer.close()
          open(key)
        }
      } else {
        const building = ['tallinn', 'depot'].includes(key) ? 0 : 12
        item.href = '#lab/7/' + building + '/' + key + '/sight'
        if (key === current) item.setAttribute('aria-current', 'page')
        item.onclick = () => drawer.close()
      }
      nav.append(item)
    }
  }
  group(w('영상과 실측 경로','Recordings & tracks','映像・実測軌跡'),
    ['tallinn', 'songdo', 'shibuya', 'chicago', 'depot', 'frick'])
  group(w('도시별 카메라 배치','Camera placement','都市別のカメラ配置'),
    ['sel', 'tyo', 'nyc', 'sin'])
  group(w('관련 실험','Related studies','関連実験'),
    ['drive', 'warehouse', 'lenses', 'plaza', 'campus'], true)
  trigger.hidden = !nav.childElementCount
  const selected = nav.querySelector('[aria-current]')
  let collapsed = false
  function layout() {
    drawer.close()
    const docked = wide.matches && !collapsed && !trigger.hidden
    $('lab').classList.toggle('sDocked', docked)
    if (wide.matches) {
      trigger.removeAttribute('aria-haspopup')
      trigger.setAttribute('aria-controls', nav.id)
      trigger.after(nav)
    } else {
      trigger.setAttribute('aria-haspopup', 'dialog')
      trigger.setAttribute('aria-controls', drawer.id)
      drawer.append(nav)
    }
    nav.hidden = wide.matches && !docked
    trigger.setAttribute('aria-expanded', String(docked))
    if (docked) selected?.scrollIntoView({ block: 'nearest' })
    resize()
  }
  trigger.onclick = () => {
    if (wide.matches) {
      collapsed = !collapsed
      layout()
    } else {
      drawer.showModal()
      trigger.setAttribute('aria-expanded', 'true')
      selected?.focus()
    }
  }
  drawer.querySelector('button').onclick = () => drawer.close()
  drawer.onclick = e => {
    if (e.target === drawer && e.clientX >= drawer.getBoundingClientRect().right) drawer.close()
  }
  drawer.onclose = () => {
    if (!wide.matches) trigger.setAttribute('aria-expanded', 'false')
  }
  wide.addEventListener('change', layout)
  layout()
  return () => {
    wide.removeEventListener('change', layout)
    drawer.close()
    drawer.remove()
    bar.remove()
    $('lab').classList.remove('sDocked')
  }
}
