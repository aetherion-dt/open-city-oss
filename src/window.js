import { cornerScale } from './optics.js'
import view from '../data/view.json'
const rad = Math.PI / 180,
  lerp = (a, b, k) => a + (b - a) * k
const ease = (t, a, b) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
// Uniform time within each segment, with explicit world-space velocities
// at the knots. Position and velocity are continuous through the narrow pass.
const cruise = [
  // time, xyz, velocity (m/s in the local model)
  [4.85, 442, 181, 334, 0, 0, 0],
  [7.5, 238, 93, 298, -118, -32, -6],
  [9.6, 22, 57, 326, -82, 0, 36],
  [11.3, -96, 67, 402, -52, 10, 48],
  [12.65, -146, 91, 468, -17, 34, 46],
  [13.5, -160, 146, 508, -24, 92, 55],
  [15.2, -230, 314, 659, -56, 83, 110],
  [17.5, -411, 474, 929, -94, 50, 93],
  [20, -613, 553, 1136, -46, 11, 37],
]
function fly(t) {
  if (t < cruise[0][0]) return cruise[0].slice(1, 4)
  let i = 1
  while (i < cruise.length - 1 && t > cruise[i][0]) i++
  const a = cruise[i - 1],
    b = cruise[i],
    dt = b[0] - a[0]
  const u = Math.min(1, (t - a[0]) / dt)
  return [1, 2, 3].map(
    (j) =>
      lerp(a[j], b[j], u * u * (3 - 2 * u)) +
      dt * u * (1 - u) * ((1 - u) * a[j + 3] - u * b[j + 3]),
  )
}

// Keep one perspective for the full dissolve. Travel starts after the plate is gone.
export function lens(t, aspect, shot = view) {
  const [X, Y, Z, theta, pitch, roll, f] = shot.pose
  const W = shot.width || 1200,
    H = shot.height || 800
  const tall = aspect < 1,
    h =
      Math.min(H, W / aspect) *
      Math.min(1, cornerScale(shot)) *
      (0.997 - 0.104 * ease(t, -1, 6.3))
  const w = h * aspect,
    shift = shot.width ? 0 : (600 - w / 2) * (0.57 + 0.22 * ease(t, -1, 6))
  // Restrict this low pass to the registered hotel neighbourhood. GPS
  // estimates and the observatory retain their own high departure path.
  if (
    (shot === view || shot.reference === 'address') &&
    Math.hypot(X - 442, Y - 181, Z - 334) < 35
  ) {
    const [cx, cy, cz] = fly(t)
    const launch = ease(t, 4.85, 7.5)
    // Bring the near facade into the narrower portrait frame only after
    // the camera has cleared the two closest corners.
    const pass = ease(t, 12.46, 13.37) - ease(t, 13.37, 14.85)
    const x = cx + (X - 442) * (1 - launch) - (tall ? 12 * pass : 0)
    const y = cy + (Y - 181) * (1 - launch) - (tall ? 12 * pass : 0)
    const z = cz + (Z - 334) * (1 - launch)
    const tower = Math.atan2(x + 22, z - 2)
    const turn = ease(t, 4.85, 9.4)
    const delta = Math.atan2(
      Math.sin(tower - theta * rad),
      Math.cos(tower - theta * rad),
    )
    const yaw =
      theta * rad +
      turn * delta +
      0.053 * Math.sin(Math.PI * turn) +
      (tall ? 0.075 * pass : 0)
    const focus = lerp(51, 154, ease(t, 8.1, 13.3)) + 232 * ease(t, 11.65, 18.1)
    const up = lerp(
      pitch * rad,
      Math.atan2(focus - y, Math.hypot(x + 22, z - 2)),
      ease(t, 4.85, 8.8),
    )
    const fov =
      lerp(
        (2 * Math.atan(h / (2 * f))) / rad,
        tall ? 69 : 56,
        ease(t, 4.85, 9.3),
      ) -
      (tall ? 23 : 13) * ease(t, 13.2, 19.7) +
      (tall ? 7 * pass : 0)
    const rollIn = ease(t, 5, 7.7) - ease(t, 7.7, 10.5)
    const bank = ease(t, 10.4, 12.7) - ease(t, 12.7, 15.9)
    return {
      pose: [
        x,
        y,
        z,
        x - 275 * Math.sin(yaw),
        y + 275 * Math.tan(up),
        z - 275 * Math.cos(yaw),
        fov,
      ],
      crop: [w / W, h / H, 0.5 + shift / W, 0.5],
      shift: shift * (1 - launch),
      w,
      h,
      roll: roll * rad * (1 - launch) - 0.066 * rollIn + 0.042 * bank,
      clip: lerp(45, 0.72, ease(t, 5.45, 6.48)),
      flow: ease(t, 4.65, 7.55),
      day: 0.8 - 0.7 * ease(t, 4.55, 9.2) - 1.1 * ease(t, 13.4, 19.7),
      reveal: Math.min(1, Math.max(0, (t - 1.1) / 3.75)),
    }
  }
  const travel = ease(t, 4.85, 10),
    pull = ease(t, 8.65, 19.9),
    tilt = ease(t, 5.2, 12)
  const initial = Math.hypot(X + 22, Z - 2)
  const fromTower = initial < 130
  const start = theta * rad
  const a0 = fromTower ? start + Math.PI : Math.atan2(X + 22, Z - 2)
  const a = a0 - (fromTower ? 0.86 : 1.32) * ease(t, 4.9, 23)
  const radius = lerp(
    initial,
    fromTower ? 456 : Math.max(405, initial * 0.62),
    travel,
  )
  const r = lerp(radius, tall ? 1090 : 1300, pull)
  const y = lerp(lerp(Y, Math.max(Y + 72, 301), travel), 553, pull)
  const phi = lerp(pitch * rad, Math.atan2(366 - y, Math.max(r, 220)), tilt)
  const delta = fromTower
    ? a - start
    : Math.atan2(Math.sin(a0 - start), Math.cos(a0 - start)) + a - a0
  const th = start + delta * ease(t, 4.92, fromTower ? 13.6 : 10.7)
  const x =
      -22 + r * Math.sin(a) + (X + 22 - initial * Math.sin(a0)) * (1 - travel),
    z = 2 + r * Math.cos(a) + (Z - 2 - initial * Math.cos(a0)) * (1 - travel)
  const look = Math.max(r, 120)
  const angle = lerp(
    (2 * Math.atan(h / 2 / f)) / rad,
    tall ? 59 : 48,
    ease(t, 4.85, 12),
  )
  return {
    pose: [
      x,
      y,
      z,
      x - look * Math.sin(th),
      y + look * Math.tan(phi),
      z - look * Math.cos(th),
      angle,
    ],
    crop: [w / W, h / H, 0.5 + shift / W, 0.5],
    shift: shift * (1 - travel),
    w,
    h,
    roll: roll * rad * (1 - travel) - 0.032 * travel * (1 - pull),
    clip: lerp(
      fromTower ? 78 : shot.method === 'gps' ? 64 : 45,
      0.8,
      ease(t, 6.52, 7.7),
    ),
    flow: ease(t, 4.9, 7.6),
    day: 0.8 - 0.7 * ease(t, 4.6, 9.4) - 1.1 * ease(t, 12.3, 19.5),
    reveal: Math.min(1, Math.max(0, (t - 1.1) / 3.75)),
  }
}
// Fixed projector for the original uncropped 3:2 frame.
export function projector(T, shot = view) {
  const [x, y, z, yaw, pitch, roll, f] = shot.pose
  const cam = new T.PerspectiveCamera(
    (2 * Math.atan((shot.height || 800) / 2 / f)) / rad,
    (shot.width || 1200) / (shot.height || 800),
    1,
    35000,
  )
  cam.position.set(x, y, z)
  cam.lookAt(
    x - Math.sin(yaw * rad),
    y + Math.tan(pitch * rad),
    z - Math.cos(yaw * rad),
  )
  cam.rotateZ(roll * rad)
  cam.updateMatrixWorld()
  return cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)
}
