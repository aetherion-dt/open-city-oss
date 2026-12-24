// Puts the calculation, the view and both open datasets into one page: output/Rain/index.html
import fs from 'node:fs'
const read = (name) => fs.readFileSync('experiments/rain/' + name, 'utf8')
const data = (name) => read(name).trim().replaceAll('<', '\\u003c')
const parts = {
  MODEL: read('model.js'),
  DATA: `const archive=${data('nea-rain.json')};\nconst land=${data('land.json')};`,
  VIEW: read('view.js'),
}
fs.mkdirSync('output/Rain', { recursive: true })
fs.writeFileSync('output/Rain/index.html', read('rain.html').replace(/\/\*(MODEL|DATA|VIEW)\*\//g, (_, part) => parts[part]))
