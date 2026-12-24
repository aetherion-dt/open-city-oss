// The first visit follows ?lang, then the saved choice, then the browser.
export const languages = { ko: '한국어', en: 'English', ja: '日本語' }
const storageKey = 'open-city.language'
export function pick(candidates) {
  return (
    candidates
      .map((name) => String(name || '').toLowerCase().split('-')[0])
      .find((name) => Object.hasOwn(languages, name)) || 'en'
  )
}
export function preferred() {
  let saved
  try {
    saved = localStorage.getItem(storageKey)
  } catch {}
  return pick([
    new URL(location.href).searchParams.get('lang'),
    saved,
    ...(navigator.languages || []),
    navigator.language,
  ])
}
export function remember(name) {
  try {
    localStorage.setItem(storageKey, name)
  } catch {}
  const url = new URL(location.href)
  if (url.protocol === 'file:') return
  url.searchParams.set('lang', name)
  history.replaceState(history.state, '', url)
}
// The text of the chosen language, English where a translation is missing.
export const words = (ko, en, ja) => {
  const name = document.documentElement.lang
  return name === 'ko' ? ko : name === 'ja' && ja !== undefined ? ja : en
}
