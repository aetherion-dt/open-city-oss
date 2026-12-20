// Optional offline reprojection check with FFmpeg and frontal Marina Bay photos.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { marinaPose } from '../src/registration.js'

const { map } = JSON.parse(fs.readFileSync('data/sin.json'))
for (const file of ['data/marina.jpg', ...process.argv.slice(2)]) {
  const data = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    file,
    '-vf',
    'scale=480:-1',
    '-pix_fmt',
    'rgba',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  const pose = marinaPose({ width: 480, height: data.length / 1920, data }, map)
  assert(pose && pose.rms <= pose.initialRms)
  if (file === 'data/marina.jpg')
    assert(pose.rms < 1.55 && pose.rms < pose.initialRms * 0.8)
  console.log(
    'Five feature residuals at width 480, RMS pixels',
    pose.initialRms.toFixed(2),
    '→',
    pose.rms.toFixed(2),
  )
}
