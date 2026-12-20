import { towers, kinds, locate } from '../src/estate.js'
import assert from 'node:assert/strict'
const codes = []
for (const [t, n] of Object.entries(towers))
  for (let f = 1; f <= n; f++)
    for (const [k, count] of Object.entries(kinds))
      for (let i = 1; i <= count; i++) codes.push(t + '-' + f + '-' + k + i)
assert.equal(new Set(codes).size, 33800)
for (const c of codes) {
  const p = locate(c)
  assert.equal(p.code, c)
  assert(p.zone >= 1 && p.zone <= 18)
}
for (const c of [
  'A-21',
  'C-0',
  'C-49',
  'B-33',
  'A-1-L201',
  'B-2-Z19',
  'C-48-S121',
])
  assert.equal(locate(c), null)
const times = []
for (let i = 0; i < 20; i++) {
  const start = performance.now()
  for (const c of codes) if (!locate(c)) throw Error(c)
  times.push(performance.now() - start)
}
console.log('33800 IDs / 20 sweeps, median ms', times.sort((a, b) => a - b)[10])
