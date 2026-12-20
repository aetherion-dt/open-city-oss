import { buildingRef } from './sources.js'
import { parse } from 'exifr/dist/lite.esm.mjs'
import { marinaPose, geoPose } from './registration'
import { readSky, skylineCandidates, projectedSky } from './skyline'
import { inspectRoof, reconcile } from './roofcheck'
import bay from '../data/marina.jpg'
import front from '../data/marina-front.jpg'
export async function regionalViews(region, files) {
  const shots = [],
    checks = []
  for (const file of files || [bay, front]) {
    if (files && (file.type !== 'image/jpeg' || file.size > 16000000))
      throw Error('size')
    const image = new Image(),
      src = files ? URL.createObjectURL(file) : file
    try {
      image.src = src
      await image.decode()
    } finally {
      if (files) URL.revokeObjectURL(src)
    }
    const aspect = image.width / image.height
    if (image.width * image.height > 50000000 || aspect < 0.5 || aspect > 3)
      throw Error('size')
    function canvas(w) {
      const c = document.createElement('canvas')
      c.width = w
      c.height = Math.round(w / aspect)
      const ctx = c.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, 0, 0, c.width, c.height)
      return c
    }
    const pixels = (w) => {
      const c = canvas(w)
      return c.getContext('2d').getImageData(0, 0, c.width, c.height)
    }
    const deck = region.id === 'sin' && marinaPose(pixels(480), region.map)
    const line = readSky(pixels(384), !!deck)
    if (!line) throw Error('sky')
    const tags = files
      ? await parse(file, {
          translateValues: false,
          gps: [1, 2, 3, 4, 16, 17],
          exif: [41989],
          ifd0: false,
        }).catch(() => null)
      : null
    const gps = geoPose(tags, region, image.width, image.height)
    const mm = tags?.FocalLengthIn35mmFormat || 28
    const pose =
      deck ||
      skylineCandidates(line, region, {
        aspect,
        eye: 2,
        focal: gps?.focal || (mm * Math.hypot(1, 1 / aspect)) / 43.27,
        anchor: gps,
      })[0]
    if (!pose) throw Error('sky')
    const view = inspectRoof(region, pose, line, aspect)
    const c = canvas(
      Math.min(image.width, Math.round(1920 * Math.min(1, aspect))),
    )
    const { x, y, z, bearing, pitch, focal } = pose
    if (
      shots.some(
        (s) =>
          Math.hypot(s.pose[0] - x, s.pose[2] - z) < 2 &&
          Math.abs(s.pose[3] + bearing) < 2 &&
          Math.abs(s.pose[6] / s.width - focal) < 0.02,
      )
    )
      throw Error('duplicate')
    shots.push({
      line,
      outline: projectedSky(region, pose, aspect),
      regional: true,
      width: c.width,
      height: c.height,
      image: c.toDataURL('image/jpeg', 0.94),
      pose: [x, y, z, -bearing, pitch, 0, c.width * focal],
    })
    checks.push(view)
  }
  const { pairs, edits } = reconcile(region, checks)
  const evidence = checks.map((v) => ({
    columns: v.usable,
    within5Percent: v.support,
    medianPercent: v.median * 100,
    roofs: v.roofs.map((r) => ({
      ...buildingRef(region, region.map.b[r.id]),
      columns: r.rows.length,
    })),
  }))
  const confidence =
    checks.every((v) => v.usable >= 48 && v.support / v.usable >= 0.8) &&
    pairs.every((p) => p.consistent >= 2)
      ? 'strong'
      : 'limited'
  return { shots, pairs, edits, evidence, confidence }
}
