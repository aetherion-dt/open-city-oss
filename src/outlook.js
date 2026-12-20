import {
  bearing,
  blocked,
  buildings,
  eye,
  floors,
  intersects,
  overlappingBlocks,
  proposal,
  receives,
  sun,
  visibility,
} from './analysis'
import { region } from './region'

// Constrain horizontal samples to the smaller of the selected extent and
// the source bounds. Decorative backdrop geometry never enters this test.
const source = {
  sel: [127.097, 37.509, 127.108, 37.517],
  nyc: [-73.991, 40.744, -73.98, 40.753],
  tyo: [139.686, 35.685, 139.697, 35.694],
  sin: [103.853, 1.278, 103.863, 1.288],
  dxb: [55.261, 25.185, 55.287, 25.209],
}
function extent() {
  const half = region.width / 2
  const box = region.sourceBounds || source[region.id]
  if (!box) return [-half, -half, half, half]
  const [w, s, e, n] = box,
    k = 111320 * Math.cos((region.lat * Math.PI) / 180)
  return [
    Math.max(-half, (w - region.lon) * k),
    Math.max(-half, (region.lat - n) * 111320),
    Math.min(half, (e - region.lon) * k),
    Math.min(half, (region.lat - s) * 111320),
  ]
}
const [west, north, east, south] = extent()
export const inArea = (x, z) =>
  x >= west && x <= east && z >= north && z <= south
export const distance = Math.min(250, Math.floor(region.width * 0.35))
export function exampleSite(i, dir) {
  const [x, , z, nx, nz] = eye(i, 1, dir)
  const ahead = Math.round(distance * 0.5)
  return {
    x: Math.round(x + ahead * nx),
    z: Math.round(z + ahead * nz),
    w: 48,
    d: 36,
    h: Math.max(40, Math.min(350, 10 * Math.round(buildings[i][4] * 0.065))),
  }
}
export function profile(i, dir, date, site) {
  const addition = proposal(site.x, site.z, site.w, site.d, site.h)
  const scenario = { add: addition }
  const daylight = Array.from({ length: 96 }, (_, k) =>
    sun(date, (k + 0.5) / 4),
  )
  const rays = Array.from({ length: 37 }, (_, j) => {
    const a = (dir * Math.PI) / 4 + ((j - 18) * Math.PI) / 72
    return [Math.sin(a) * distance, 0, -Math.cos(a) * distance]
  })
  const rows = Array.from({ length: floors(i) }, (_, f) => {
    const o = eye(i, f + 1, dir),
      [x, y, z] = o
    const obstructed = blocked(o, 0, 0, 0)
    const covered = intersects(addition, x, y, z, 0, 0, 0)
    let valid = 0,
      clear = 0,
      retained = 0
    for (const ray of rays) {
      if (!inArea(x, z) || !inArea(x + ray[0], z + ray[2])) continue
      valid++
      if (blocked(o, ...ray)) continue
      clear++
      if (!intersects(addition, x, y, z, ...ray)) retained++
    }
    const slots = daylight.map((s) => {
      if (!receives(o, s)) return 0
      return intersects(
        addition,
        x,
        y,
        z,
        s[0] * 4500,
        s[1] * 4500,
        s[2] * 4500,
      )
        ? 1
        : 2
    })
    const metrics = (after, count) => ({
      clear: count,
      openPct:
        !obstructed && valid >= 19 ? Math.round((count * 100) / valid) : null,
      sunMinutes: slots.filter((v) => v > (after ? 1 : 0)).length * 15,
      targets: visibility(o, after ? scenario : {}),
    })
    return {
      observerInsideMapGeometry: obstructed,
      floor: f + 1,
      heightM: +y.toFixed(2),
      valid,
      slots: slots.join(''),
      before: metrics(false, clear),
      after: covered ? null : metrics(true, retained),
    }
  })
  return {
    date,
    overlappingShapes: overlappingBlocks(addition),
    direction: bearing[dir],
    site: { ...site },
    distanceM: distance,
    spanDegrees: 90,
    rays: 37,
    minutesPerSlot: 15,
    slotKey: ['shade or night', 'lost', 'retained'],
    rows,
  }
}
export function matchingFloors(rows, minView, minSun) {
  return rows.filter(
    (r) =>
      r.after &&
      r.after.openPct !== null &&
      r.after.openPct >= minView &&
      r.after.sunMinutes >= minSun,
  )
}
export function floorCSV(report) {
  const lines = [
    [
      'floor',
      'height_m',
      'direction',
      'date',
      'radius_m',
      'valid_rays',
      'open_before_pct',
      'open_after_pct',
      'sun_before_min',
      'sun_after_min',
      'target_a_before_of_6',
      'target_a_after_of_6',
      'target_b_before_of_7',
      'target_b_after_of_7',
      'meets_filters',
      'observer_inside_proposal',
      'proposal_x_m',
      'proposal_z_m',
      'width_m',
      'depth_m',
      'height_proposed_m',
      'observer_id',
      'observer_inside_existing_shape',
      'overlapping_shapes',
      'min_open_pct',
      'min_sun_minutes',
      'attribution',
    ],
  ]
  const { x, z, w, d, h } = report.site
  for (const r of report.rows) {
    const { before: a, after: b } = r
    lines.push([
      r.floor,
      r.heightM,
      report.direction,
      report.date,
      report.distanceM,
      r.valid,
      a.openPct,
      b?.openPct,
      a.sunMinutes,
      b?.sunMinutes,
      a.targets.tower,
      b?.targets.tower,
      a.targets.jets,
      b?.targets.jets,
      report.matches.includes(r.floor),
      !b,
      x,
      z,
      w,
      d,
      h,
      report.osm || report.sceneId,
      r.observerInsideMapGeometry,
      report.overlappingShapes,
      report.minOpenPct,
      report.minSunMinutes,
      (report.sceneId ? 'OpenFreeMap · © OpenMapTiles · ' : '') +
        '© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright',
    ])
  }
  return (
    '\uFEFF' +
    lines
      .map((row) =>
        row
          .map((v) => {
            const text = String(v ?? '')
            const safe =
              typeof v === 'string' && /^[=+@-]/.test(text) ? "'" + text : text
            return '"' + safe.replaceAll('"', '""') + '"'
          })
          .join(','),
      )
      .join('\r\n')
  )
}
