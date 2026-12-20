export const looks = ['natural', 'print', 'model', 'wash', 'night']
export function sceneTime(look, u) {
  return look === 'night'
    ? 20 + 3.8 * u
    : look === 'model'
      ? 10 + 6 * u
      : 15 + 6 * u
}
export function readShot(hash, count) {
  const [, , , , route, mode, key, block, u, camera, yaw, pitch, scale, date] =
    hash.split('/')
  if (
    route !== 'cinema' ||
    !['sky', 'street'].includes(mode) ||
    !looks.includes(key)
  )
    return null
  const read = (x, lo, hi, fallback) =>
    x && Number.isFinite(+x) ? Math.min(hi, Math.max(lo, +x)) : fallback
  const validDate =
    /^20\d\d-\d\d-\d\d$|^2100-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date)
  return {
    mode: key === 'model' ? 'sky' : mode,
    look: looks.indexOf(key),
    routeIndex: Math.round(read(block, 1, Math.max(count, 1), 1)) - 1,
    time: read(u, 0, 1000, 540) / 1000,
    camera: ['near', 'top'].includes(camera) ? camera : 'orbit',
    angle: read(yaw, -6.284, 6.284, 0),
    tilt: read(pitch, -0.68, 0.68, 0),
    zoom: read(scale, 0.56, 2, 1),
    date: validDate ? date : null,
  }
}
export function shotPath(
  id,
  { street, look, routeIndex, time, camera, angle, tilt, zoom, date },
) {
  return [
    '#lab',
    7,
    12,
    id,
    'cinema',
    street ? 'street' : 'sky',
    looks[look],
    routeIndex + 1,
    Math.round(time * 1000),
    camera,
    (angle % (2 * Math.PI)).toFixed(4),
    tilt.toFixed(4),
    zoom.toFixed(4),
    date,
  ].join('/')
}
