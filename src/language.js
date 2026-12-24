import labels from './en.json'
import japanese from './ja.json'
import { buildings } from './buildings.js'
import { languages, preferred, remember, words } from './locale.js'

// Preserve the source strings when switching an open view, including dialogs
// and components that are mounted after the initial scene has loaded.
const attributes = ['title', 'aria-label', 'alt', 'placeholder', 'content']
const originals = new WeakMap()
const root = document.documentElement
const any = (table) =>
  Object.keys(table)
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
// The name of a building stays inside a longer name, such as that of a bus stop.
const pattern = new RegExp(
  `(?<![가-힣][ .(]?)(?:${any(buildings)})(?![ .(]?[가-힣])` +
    `|(?<![가-힣])(?:${any(labels)})(?![가-힣])`,
  'g',
)
// Dates, sides, floors and numbered blocks come before the table.
const block = /(?<![가-힣\d])(\d+)동(?![가-힣])/g
const english = (text) =>
  text
    .replace(/(\d+)월\s*(\d+)일/g, '$1/$2')
    .replace(/([북남]?[동서]|[북남])측/g, '$1 측')
    .replace(/([북남]?[동서]|[북남])향/g, '$1 facing')
    .replace(/(\d+)층에서 보기 ↗/g, 'View floor $1 ↗')
    .replace(block, 'Block $1')
const nihongo = (text) =>
  text
    .replace(/(\d+)월\s*(\d+)일/g, '$1月$2日')
    .replace(
      /([북남]?[동서]|[북남])([측향])/g,
      (_, side, way) => japanese[side] + (way === '측' ? '側' : '向き'),
    )
    .replace(/(\d+)층에서 보기 ↗/g, '$1階から見る ↗')
    .replace(block, '$1棟')
export function local(text) {
  if (root.lang === 'ko' || !/[가-힣]/.test(text)) return text
  const [order, table, name] =
    root.lang === 'ja' ? [nihongo, japanese, 1] : [english, labels, 0]
  return order(text).replace(
    pattern,
    (match) => buildings[match]?.[name] ?? table[match] ?? labels[match],
  )
}
function translate(node, key) {
  const source = key ? node.getAttribute(key) : node.data
  if (!source) return
  const saved = originals.get(node)
  const entry = saved?.[key]
  const original = entry?.value === source ? entry.original : source
  const value = local(original)
  if (value === source) return
  originals.set(node, { ...saved, [key]: { original, value } })
  if (key) node.setAttribute(key, value)
  else node.data = value
}
// The short name of the language, with the menu of all names on top of it.
function choice(node) {
  if (!node.firstChild)
    node.innerHTML =
      '<span aria-hidden="true"></span><select>' +
      Object.entries(languages)
        .map(([k, name]) => `<option value="${k}" lang="${k}">${name}</option>`)
        .join('') +
      '</select>'
  const [short, menu] = node.children
  if (short.textContent !== root.lang.toUpperCase())
    short.textContent = root.lang.toUpperCase()
  menu.value = root.lang
  menu.setAttribute('aria-label', words('언어', 'Language', '言語'))
}
function visit(node) {
  if (node.parentElement?.closest('[translate="no"]')) return
  if (node.nodeType === 3) {
    translate(node, '')
    return
  }
  if (node.nodeType === 1 && node.matches('.language')) return choice(node)
  if (
    node.nodeType !== 1 ||
    node.matches('script,style,[translate="no"],.leaflet-pane')
  )
    return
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
    if (record.type === 'attributes')
      translate(record.target, record.attributeName)
    else if (record.type === 'characterData') visit(record.target)
    else for (const node of record.addedNodes) visit(node)
  }
}).observe(root, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: attributes,
})
document.addEventListener('change', ({ target }) => {
  if (!target.closest('.language')) return
  root.lang = target.value
  visit(root)
  remember(root.lang)
})
