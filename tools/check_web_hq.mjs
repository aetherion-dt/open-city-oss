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
console.log(images.length, 'matching JPEGs,', files.size, 'external files')
