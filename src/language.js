import labels from './en.json'

// Preserve the source strings when switching an open view, including dialogs
// and components that are mounted after the initial scene has loaded.
const storageKey = 'open-city.language'
const attributes = ['title', 'aria-label', 'alt', 'placeholder', 'content']
const originals = new WeakMap()
const root = document.documentElement
const requested = new URL(location.href).searchParams.get('lang')
let language = requested
if (!['ko', 'en'].includes(language)) {
  try {
    language = localStorage.getItem(storageKey)
  } catch {}
}
const pattern = new RegExp(
  '(?<![가-힣])(' +
    Object.keys(labels)
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') +
    ')(?![가-힣])',
  'g',
)
export function english(text) {
  if (root.lang !== 'en' || !/[가-힣]/.test(text)) return text
  return text
    .replace(/(\d+)월\s*(\d+)일/g, '$1/$2')
    .replace(/([북남]?[동서]|[북남])측/g, '$1 측')
    .replace(/([북남]?[동서]|[북남])향/g, '$1 facing')
    .replace(/(\d+)층에서 보기 ↗/g, 'View floor $1 ↗')
    .replace(pattern, (match) => labels[match])
}
function translate(node, key) {
  const source = key ? node.getAttribute(key) : node.data
  if (!source) return
  const saved = originals.get(node)
  const entry = saved?.[key]
  const original = entry?.value === source ? entry.original : source
  const value = english(original)
  if (value === source) return
  originals.set(node, { ...saved, [key]: { original, value } })
  if (key) node.setAttribute(key, value)
  else node.data = value
}
function visit(node) {
  if (node.parentElement?.closest('[translate="no"]')) return
  if (node.nodeType === 3) {
    translate(node, '')
    return
  }
  if (
    node.nodeType !== 1 ||
    node.matches('script,style,[translate="no"],.leaflet-pane')
  )
    return
  if (node.classList.contains('language')) {
    const label = root.lang === 'en' ? 'KO' : 'EN'
    if (node.textContent !== label) node.textContent = label
    node.setAttribute('aria-label', label === 'KO' ? '한국어' : 'English')
    return
  }
  for (const key of attributes) if (node.hasAttribute(key)) translate(node, key)
  for (const child of node.childNodes) visit(child)
}
function select(value) {
  root.lang = value === 'en' ? 'en' : 'ko'
  visit(root)
}
select(language)
new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === 'attributes') {
      if (!record.target.classList.contains('language'))
        translate(record.target, record.attributeName)
    } else if (record.type === 'characterData') visit(record.target)
    else for (const node of record.addedNodes) visit(node)
  }
}).observe(root, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: attributes,
})
document.addEventListener('click', (event) => {
  if (!event.target.closest('.language')) return
  select(root.lang === 'ko' ? 'en' : 'ko')
  try {
    localStorage.setItem(storageKey, root.lang)
  } catch {}
  const url = new URL(location.href)
  if (url.protocol !== 'file:') {
    url.searchParams.set('lang', root.lang)
    history.replaceState(history.state, '', url)
  }
})
