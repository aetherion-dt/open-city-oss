import fs from 'node:fs'
import { convert } from '../src/convert.js'
const id = process.argv[2]
const [name, lat, lon, width, zone] = {
  sel: ['서울 · 잠실', 37.513, 127.1025, 890, 'Asia/Seoul'],
  nyc: ['뉴욕 · 미드타운', 40.7485, -73.9855, 930, 'America/New_York'],
  tyo: ['도쿄 · 신주쿠', 35.6895, 139.6915, 990, 'Asia/Tokyo'],
  sin: ['싱가포르 · 마리나 베이', 1.283, 103.858, 1100, 'Asia/Singapore'],
}[id]
const scene = convert(JSON.parse(fs.readFileSync(0)), {
  id,
  name,
  lat,
  lon,
  width,
  zone,
})
console.log(
  id,
  scene.map.b.length,
  scene.map.b.slice(0, 3).map((b) => [b[1], b[4]]),
)
fs.writeFileSync('data/' + id + '.json', JSON.stringify(scene))
