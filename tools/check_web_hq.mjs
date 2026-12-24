import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const digest = data => createHash('sha256').update(data).digest('hex')
const embedded = html =>
  Array.from(html.matchAll(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g),
    match => digest(Buffer.from(match[1], 'base64')))

const offline = readFileSync('index.html', 'utf8')
const dir = 'output/V161-HQ/web/'
const web = readFileSync(dir + 'index.html', 'utf8')
const files = new Set(web.match(/assets\/[\w-]+-[a-f0-9]{16}\.jpg/g))
assert.ok(files.size > 0, 'Expected external JPEGs in the web build')
const images = embedded(web)
for (const file of files) {
  const hash = digest(readFileSync(dir + file))
  assert.ok(file.endsWith('-' + hash.slice(0, 16) + '.jpg'), file)
  images.push(hash)
}
assert.deepEqual(images.sort(), embedded(offline).sort(), 'JPEG content differs between builds')
for (const file of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) {
  assert.deepEqual(readFileSync(dir + file), readFileSync('brand/' + file), file)
  for (const page of ['index.html', 'visit.html'])
    assert.ok(
      readFileSync(dir + page, 'utf8').includes(`href="./${file}"`),
      `${page} does not link ${file}`,
    )
}
for (const page of ['index.html', 'visit.html'])
  assert.ok(
    !/rel="icon"[^>]*href="data:/.test(readFileSync(dir + page, 'utf8')),
    `${page} has a second icon`,
  )
for (const page of ['index.html', 'visit.html'])
  assert.equal(readFileSync(page, 'utf8').match(/<link rel="icon"/g)?.length, 1, page)
for (const page of ['index.html', 'visit.html'])
  assert.ok(
    readFileSync(page, 'utf8').includes('<link rel="icon" type="image/svg+xml" href="data:'),
    `${page} has no icon of its own`,
  )
console.log(images.length, 'matching JPEGs,', files.size, 'external files')
