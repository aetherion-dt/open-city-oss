import { copy, places } from './homeCopy.js'
import { languages, preferred, remember } from './locale.js'
import './theme.js'

// The first screen runs before the 3D bundle has arrived. A visitor can read,
// choose a district and open a guide while the rest is still downloading.
const root = document.documentElement
const $ = (id) => document.getElementById(id)
const topics = ['heat', 'flood', 'bus', 'crowd']
const districtKey = 'open-city.district'
const roles = ['desk', 'owner', 'staff', 'field', 'guest']
const params = new URLSearchParams(location.search)
const plain =
  roles.includes(params.get('role')) || location.pathname === '/export.html'
const text = () => copy[root.lang] || copy.en
const route = () => location.hash.split('/')
let phase = 'download',
  auto = false,
  drawn = false,
  images = {}

function saved() {
  try {
    return sessionStorage.getItem(districtKey)
  } catch {}
}
function keep(id) {
  try {
    sessionStorage.setItem(districtKey, id)
  } catch {}
}
function picture(topic) {
  const frame = document.createElement('span')
  frame.className = 'hmPair'
  frame.setAttribute('aria-hidden', 'true')
  frame.dataset.pair = topic
  fill(frame)
  return frame
}
function fill(frame) {
  const pair = images[frame.dataset.pair]
  frame.replaceChildren(
    ...['before', 'after'].flatMap((side, i) => {
      const label = document.createElement('i')
      label.textContent = text()[side]
      if (!pair) return [label]
      const image = new Image()
      image.alt = ''
      image.src = pair[i]
      return [image, label]
    }),
  )
}

const home = $('welcome'),
  district = $('homeDistrict'),
  modes = [...$('tourModes').children],
  cards = [...home.querySelectorAll('[data-topic]')]
for (const card of cards)
  card.firstElementChild.replaceWith(picture(card.dataset.topic))
function links() {
  for (const link of home.querySelectorAll('[data-area]')) {
    const parts = link.getAttribute('href').split('/')
    parts[3] = district.value
    if (link.dataset.topic) parts[8] = auto ? 'auto' : 'guided'
    link.setAttribute('href', parts.join('/'))
  }
}
function prompt() {
  $('tourPrompt').textContent = text()[auto ? 'autoPrompt' : 'guidedPrompt']
  modes.forEach((b, i) => b.setAttribute('aria-pressed', auto === !!i))
}
modes.forEach((button, i) => {
  button.onclick = () => {
    auto = !!i
    prompt()
    links()
  }
})
district.value = [route()[3], saved()].find((id) => places.ko[id]) || 'sel'
keep(district.value)
district.addEventListener('change', () => {
  keep(district.value)
  links()
})
links()

const language = $('homeLanguage')
language.onchange = () => {
  root.lang = language.value
  remember(language.value)
}

// Name what is about to open. The guide keeps the same title and four steps.
const boot = $('boot'),
  plan = $('oc-plan'),
  slow = $('oc-slow')
function entry() {
  const parts = route()
  if (parts[0] !== '#lab') return null
  const topic = parts[7]
  if (parts[6] === 'guide' && topics.includes(topic))
    return {
      topic,
      title: text()[topic + 'Name'],
      steps: text().steps[topic],
    }
  const path = (hash) => hash.split('/').slice(4, 8).join('/')
  const link = [...home.querySelectorAll('[data-area]')].find(
    (a) => path(a.getAttribute('href')) === path(location.hash),
  )
  return (
    link && {
      title: link.querySelector('b').textContent,
      note: link.querySelector('span').textContent,
    }
  )
}
function show() {
  const first = !plain && !location.hash
  boot.classList.toggle('oc-quiet', first)
  if (!plain && phase !== 'ready') {
    const journey = $('journey')
    journey.hidden = !first
    journey.classList.toggle('landing', first)
    home.hidden = !first
    $('transport').hidden = first
  }
  const next = plain ? null : entry()
  plan.hidden = !next
  plan.replaceChildren()
  if (!next) return state()
  if (next.topic) plan.append(picture(next.topic))
  const add = (tag, value) => {
    const node = document.createElement(tag)
    node.textContent = value
    plan.append(node)
    return node
  }
  add('small', (places[root.lang] || places.en)[route()[3]] || '')
  add('h2', next.title)
  if (next.note) add('p', next.note)
  if (next.steps) {
    const list = add('ol', '')
    for (const step of next.steps) {
      const item = document.createElement('li')
      item.textContent = step
      list.append(item)
    }
  }
  state()
}

// Count text nodes without concatenating the recording payloads on each frame.
function share() {
  const script = $('cityScript')
  const archive = document.querySelector('meta[name="study-size"]')
  if (!archive && !script) return 0
  const total = Number(archive?.content || script.dataset.length)
  let length = 0
  const parts = archive ? document.querySelectorAll('script[data-record], #cityScript') : [script]
  for (const part of parts)
    for (const node of part.childNodes) length += node.length
  return Math.min(1, length / total) || 0
}
function state(kind = phase) {
  const words = text()
  $('hmStill').classList.toggle('gone', drawn)
  home.querySelector('.hmScene').textContent = drawn
    ? words.scene
    : ['failed', 'noWebgl'].includes(kind)
      ? words.sceneStill
      : words.sceneLoading
  const received = kind === 'download' ? share() : 1
  const failed = ['failed', 'noWebgl'].includes(kind)
  boot.classList.toggle('oc-error', failed)
  boot.classList.toggle('oc-building', kind === 'building')
  $('oc-state').textContent = failed
    ? words[kind]
    : kind === 'building'
      ? words.building
      : boot.classList.contains('oc-quiet')
        ? words.loadingHome
        : words.loading
  $('oc-share').textContent =
    kind === 'download' && received ? Math.round(received * 100) + '%' : ''
  $('oc-bar').style.width = received * 100 + '%'
  slow.querySelector('p').textContent = failed
    ? words[kind + 'Hint']
    : words.slow
  slow.querySelector('button').textContent = words.reload
  if (failed) slow.hidden = false
}
slow.querySelector('button').onclick = () => location.reload()
const patience = setTimeout(() => (slow.hidden = false), 15000)
const watch = setInterval(() => phase === 'download' && state(), 200)
function stop() {
  clearTimeout(patience)
  clearInterval(watch)
  removeEventListener('error', failed)
  removeEventListener('unhandledrejection', failed)
}
function failed() {
  stop()
  if (boot.hidden || !boot.isConnected || phase === 'noWebgl') return
  phase = 'failed'
  state()
}
addEventListener('error', failed)
addEventListener('unhandledrejection', failed)
document.addEventListener(
  'city:building',
  () => {
    phase = 'building'
    state()
  },
  { once: true },
)
document.addEventListener('city:unsupported', () => {
  stop()
  phase = 'noWebgl'
  state()
})
document.addEventListener(
  'city:ready',
  () => {
    stop()
    phase = 'ready'
  },
  { once: true },
)
document.addEventListener(
  'city:drawn',
  () => {
    drawn = true
    state()
  },
  { once: true },
)
// Before the app starts, a chosen card only changes what loads next.
addEventListener('hashchange', () => {
  if (phase === 'ready') {
    boot.hidden = false
    phase = 'building'
  }
  show()
})

function say() {
  // Role pages replace the whole document body.
  if (!home.isConnected) return
  const words = text()
  document
    .querySelector('meta[name="description"]')
    .setAttribute('content', words.about)
  boot.lang = root.lang
  document.querySelector('.hmBack').textContent = words.back
  const catalog = $('hmCatalog')
  catalog.textContent = words.catalog
  catalog.setAttribute('aria-label', words.catalogName)
  catalog.search = '?lang=' + (Object.hasOwn(languages, root.lang) ? root.lang : 'en')
  for (const node of home.querySelectorAll('[data-say]'))
    node.textContent = words[node.dataset.say]
  district.setAttribute('aria-label', words.place)
  $('tourModes').setAttribute('aria-label', words.way)
  for (const option of district.options)
    option.textContent = (places[root.lang] || places.en)[option.value]
  for (const frame of document.querySelectorAll('.hmPair')) fill(frame)
  language.value = Object.hasOwn(languages, root.lang) ? root.lang : 'en'
  language.setAttribute('aria-label', words.language)
  prompt()
  show()
}
root.lang = preferred()
new MutationObserver(say).observe(root, {
  attributes: true,
  attributeFilter: ['lang'],
})
say()

// Pictures follow the text so that a slow connection shows the words first.
export function posters(list, still) {
  images = list
  $('hmStill').style.backgroundImage = `url(${still})`
  for (const frame of document.querySelectorAll('.hmPair')) fill(frame)
}
