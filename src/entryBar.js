// The way back to the other Aetherion pages, with one line on what to try here.
export function entryBar(hint) {
  const bar = document.createElement('nav')
  bar.id = 'entryGuide'
  bar.setAttribute('aria-label', '다른 페이지')
  const home = location.protocol === 'file:' ? './index.html' : './'
  bar.innerHTML = `<div><a href="https://labs.atrn.ai/?lang=ko" aria-label="에테리온 오픈소스">← 오픈소스</a><a href="${home}">Open City</a><a href="https://atrn.ai/">Aetherion ↗</a></div><p></p>`
  bar.lastChild.textContent = hint
  return bar
}
