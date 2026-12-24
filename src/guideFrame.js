// Show that a panel continues below its fold.
export function foldHint(body) {
  const more = () =>
    body.toggleAttribute(
      'data-more',
      body.scrollHeight - body.scrollTop - body.clientHeight > 8,
    )
  body.addEventListener('scroll', more, { passive: true })
  const sizes = new ResizeObserver(more)
  for (const el of [body, ...body.children]) sizes.observe(el)
  return more
}
// The frame of the walks, the mission and the two design guides: what to do on
// top, the result with its controls, and a footer whose buttons never move.
export function guideFrame(ui, kind, [title, text, step], name, body, foot) {
  const root = document.createElement('section')
  root.hidden = true
  root.className = 'resident field gd ' + kind
  root.setAttribute('aria-labelledby', title)
  root.innerHTML = `<div class="fgBody"><div class="gdTask" aria-live="polite"><h2 id="${title}"></h2><p id="${text}"></p></div>
${body}</div>
<div class="fgFoot"><progress aria-hidden="true"></progress><p class="gdAt"><span>${name}</span><b id="${step}"></b></p>${foot}</div>`
  ui.append(root)
  foldHint(root.querySelector('.fgBody'))
  return root
}
