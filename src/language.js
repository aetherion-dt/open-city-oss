import labels from './en.json'
import japanese from './ja.json'
import { preferred, remember } from './locale.js'

// Preserve the source strings when switching an open view, including dialogs
// and components that are mounted after the initial scene has loaded.
const attributes = ['title', 'aria-label', 'alt', 'placeholder', 'content']
const originals = new WeakMap()
const root = document.documentElement
const pattern = new RegExp(
  '(?<![가-힣])(' +
    Object.keys(labels)
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|') +
    ')(?![가-힣])',
  'g',
)
// The list of cities and the building search are complete in Japanese. The other
// screens translated here show English when Japanese is selected.
const inJapanese = '#cities, #library'
export function english(text, words = labels) {
  if (root.lang === 'ko' || !/[가-힣]/.test(text)) return text
  return text
    .replace(/(\d+)월\s*(\d+)일/g, '$1/$2')
    .replace(/([북남]?[동서]|[북남])측/g, '$1 측')
    .replace(/([북남]?[동서]|[북남])향/g, '$1 facing')
    .replace(/(\d+)층에서 보기 ↗/g, 'View floor $1 ↗')
    .replace(pattern, (match) => words[match] ?? labels[match])
}
export const local = (text) =>
  english(text, root.lang === 'ja' ? japanese : labels)
function translate(node, key) {
  const source = key ? node.getAttribute(key) : node.data
  if (!source) return
  const saved = originals.get(node)
  const entry = saved?.[key]
  const original = entry?.value === source ? entry.original : source
  const place = key ? node : node.parentElement
  const value = english(
    original,
    root.lang === 'ja' && place?.closest(inJapanese) ? japanese : labels,
  )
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
    const label = root.lang === 'ko' ? 'EN' : 'KO'
    if (node.textContent !== label) node.textContent = label
    node.setAttribute('aria-label', label === 'KO' ? '한국어' : 'English')
    return
  }
  for (const key of attributes) if (node.hasAttribute(key)) translate(node, key)
  for (const child of node.childNodes) visit(child)
}
root.lang = preferred()
visit(root)
new MutationObserver(() => visit(root)).observe(root, {
  attributes: true,
  attributeFilter: ['lang'],
})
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
  root.lang = root.lang === 'ko' ? 'en' : 'ko'
  visit(root)
  remember(root.lang)
})
