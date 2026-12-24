import { languages, remember, words as say } from './locale.js'

// Links between these pages load again, so they carry a language named in the
// address.
export const inLanguage = (query) =>
  new URLSearchParams(location.search).has('lang')
    ? query + '&lang=' + document.documentElement.lang
    : query
// The way back to the other Aetherion pages, with one line on what to try here.
export function entryBar(hint) {
  const lang = document.documentElement.lang
  const bar = document.createElement('nav')
  bar.id = 'entryGuide'
  bar.setAttribute('aria-label', say('다른 페이지', 'Other pages', 'ほかのページ'))
  const home =
    (location.protocol === 'file:' ? './index.html' : './') +
    (inLanguage('') ? '?lang=' + lang : '')
  bar.innerHTML = `<div><a href="https://labs.atrn.ai/?lang=${lang}" aria-label="${say('에테리온 오픈소스', 'Aetherion open source', 'エテリオンのオープンソース')}">${say('← 오픈소스', '← Open Source', '← オープンソース')}</a><a href="${home}">Open City</a><a href="https://atrn.ai/">Aetherion ↗</a><label><span aria-hidden="true">${lang.toUpperCase()}</span><select aria-label="${say('언어', 'Language', '言語')}">${Object.entries(
    languages,
  )
    .map(
      ([k, name]) =>
        `<option value="${k}" lang="${k}"${k === lang ? ' selected' : ''}>${name}</option>`,
    )
    .join('')}</select></label></div><p></p>`
  bar.querySelector('select').onchange = ({ target }) => {
    remember(target.value)
    location.reload()
  }
  bar.lastChild.textContent = hint
  return bar
}
