const key = 'aetherion.dubai.theme'
const root = document.documentElement
const sun =
  '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>'
const moon = '<path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>'
export function isLight() {
  return root.dataset.theme === 'light'
}
export function syncTheme() {
  for (const b of document.querySelectorAll('.themeSwitch')) {
    const target = isLight() ? '다크' : '라이트'
    b.title = target + ' 테마로 전환'
    b.setAttribute('aria-label', b.title)
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" width="18" height="18" aria-hidden="true">${isLight() ? moon : sun}</svg><span>${target}</span>`
    b.onclick = () => {
      root.dataset.theme = isLight() ? 'dark' : 'light'
      try {
        localStorage.setItem(key, root.dataset.theme)
      } catch {}
      syncTheme()
      window.dispatchEvent(new Event('themechange'))
    }
  }
}
try {
  root.dataset.theme = localStorage.getItem(key) === 'light' ? 'light' : 'dark'
} catch {
  root.dataset.theme = 'dark'
}
syncTheme()
