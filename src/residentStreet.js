import { furniture } from './learningStreet.js'
import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { profiles, junction, traffic } from './streetProfile.js'

// A straightened section, in metres. Keep scenery, light and gait identical across the switch.
export function residentStreet(renderer, topic, { id, map }, site, slots = 4) {
  const design = topic === 'build'
  const profile = profiles[id],
    jp = id === 'tyo',
    ny = id === 'nyc',
    sg = id === 'sin',
    kr = id === 'sel'
  const road = junction(map.t, site) ?? { width: 7, branch: 7, angle: 0 }
  const width = road.width

  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.06, 240)
  scene.background = new T.Color(0x9adaff)
  scene.fog = new T.FogExp2(0xc8e9ff, 0.019)
  const sun = new T.DirectionalLight(0xffebca, 2.45)
  sun.position.set(8, 30, 1)
  sun.target.position.set(0, 0, -10)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 1,
    far: 85,
  })
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.00015
  scene.add(sun, sun.target, new T.HemisphereLight(0xd4eaff, 0xffccb1, 1.78))
  const material = new T.MeshStandardMaterial({
      roughness: 0.78,
      flatShading: true,
    }),
    cube = new T.BoxGeometry(),
    leaf = new T.DodecahedronGeometry(0.5, 1),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const batches = new Map(),
    o = new T.Object3D(),
    dynamic = []
  let parent = scene
  function box(x, y, z, w, h, d, color, geom = cube, rz = 0, rx = 0) {
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.set(rx, 0, rz)
    o.updateMatrix()
    if (!batches.has(parent)) batches.set(parent, new Map())
    const map = batches.get(parent)
    if (!map.has(geom)) map.set(geom, [])
    map.get(geom).push([o.matrix.clone(), new T.Color(color)])
  }
  function group() {
    parent = new T.Group()
    scene.add(parent)
    return parent
  }
  const ink = 0x203646,
    cream = 0xfff2d5,
    glass = 0x285368,
    wood = 0xb26b38,
    mint = 0x008e83
  const tones = [0xe09675, 0xffcf76, 0x4a998b, 0xc2543c, 0x26689a, 0xece7ce]
  function sign(x, z, word, color, blade = false) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 112
    const c = canvas.getContext('2d')
    c.fillStyle = '#' + color.toString(16).padStart(6, '0')
    c.fillRect(0, 0, 512, 112)
    c.fillStyle = '#fff6de'
    c.font = 'bold 55px system-ui'
    c.textAlign = 'center'
    if (blade) {
      canvas.width = 256
      canvas.height = jp ? 768 : 208
      c.fillStyle = '#' + color.toString(16).padStart(6, '0')
      c.fillRect(0, 0, 256, canvas.height)
      c.fillStyle = '#fff5d9'
      c.textAlign = 'center'
      c.strokeStyle = '#fff2bf'
      c.lineWidth = 5
      c.strokeRect(9, 9, 238, canvas.height - 18)
      if (jp) {
        c.font = 'bold 140px system-ui'
        Array.from(word).forEach((v, i) =>
          c.fillText(v, 128, 96 + ((i + 0.24) * 620) / word.length),
        )
      } else {
        c.font = 'bold 54px system-ui'
        const pair = word.includes(' ') ? word.split(' ') : [word]
        pair.forEach((v, i) =>
          c.fillText(v, 128, 128 + (i - (pair.length - 1) / 2) * 57, 212),
        )
      }
    } else c.fillText(word, 256, 75)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const mesh = new T.Mesh(
      new T.PlaneGeometry(
        blade ? (jp ? 0.88 : 1.09) : 3.5,
        blade ? (jp ? 2.88 : 0.9) : 0.77,
      ),
      new T.MeshBasicMaterial({ map }),
    )
    mesh.position.set(x, 3.52, z)
    mesh.rotation.y = blade ? 0 : x < 0 ? Math.PI / 2 : -Math.PI / 2
    scene.add(mesh)
    return mesh
  }
  box(4, -0.31, -38, 130, 0.4, 140, 0x556271)
  for (let i = -10; i < 73; i++) {
    for (let j = -4; j < 4; j++)
      box(
        j + 0.5,
        -0.065,
        -i,
        0.991,
        0.13,
        0.99,
        [0xded4c4, 0xe4dbc9, 0xdacfbf, 0xeadfce][
          (i * i + 7 * j * j + i + 24) % 4
        ],
      )
    box(3.9, 0.02, -i, 0.22, 0.08, 0.985, cream)
    box(0.08, 0.009, -i, 0.32, 0.02, 0.995, 0xe6af39)
    for (let k = -1; k <= 1; k++)
      box(0.08 + k * 0.09, 0.02, -i, 0.03, 0.014, 0.94, 0xffcf54)
    if (i % 4 === 0) box(4 + width / 2, -0.1, -i, 0.13, 0.02, 2, cream)
  }
  // Leave a gap in the opposite frontage for the mapped branch.
  const crossing = -12,
    branchZ = -19,
    far = 4 + width
  for (let j = 0.4; j < width; j += 0.76)
    box(4 + j, -0.098, crossing, 0.43, 0.02, 2.8, cream)
  for (const side of [-1, 1]) {
    const x = side === 1 ? far + 0.23 : 3.67
    box(x, 1.72, crossing - 1, 0.12, 3.44, 0.12, ink, round)
    box(x, 2.94, crossing - 1, 0.56, 1.21, 0.28, ink)
  }
  const branch = group()
  branch.position.set(4 + width / 2, -0.085, branchZ)
  branch.rotation.y = -road.angle
  box(14, 0, 0, 28, 0.033, road.branch, 0x485362)
  for (let j = 3; j < 27; j += 3) box(j, 0.024, 0, 1.5, 0.01, 0.12, cream)
  parent = scene
  box(
    far + 2,
    -0.07,
    (-19 + 12 + road.branch / 2) / 2,
    4,
    0.14,
    31 - road.branch / 2,
    0xc9bdab,
  )
  box(
    far + 2,
    -0.07,
    (-19 - 72 - road.branch / 2) / 2,
    4,
    0.14,
    53 - road.branch / 2,
    0xc9bdab,
  )
  const signals = [0xf83225, 0x49ff90].map((color, i) => {
    const g = group()
    for (const x of [3.67, far + 0.23])
      box(x, 3.18 - 0.49 * i, crossing - 0.82, 0.34, 0.34, 0.13, color, leaf)
    return g
  })
  dynamic.push((time) => {
    const { walk } = traffic(time)
    signals[0].visible = !walk
    signals[1].visible = walk
  })
  parent = scene
  for (const side of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const x = side < 0 ? -4 : far + 4,
        z = 5 - i * 8,
        H = profile.height + ((i + side + 3) % 4) * 3,
        col = profile.bands[i % 5]
      if (side > 0 && Math.abs(z - branchZ) < road.branch / 2 + 4) continue
      box(x + side * 5.2, H / 2, z, 10, H, 7.98, profile.walls[i % 4])
      box(x, 2, z, 0.47, 4, 7.99, glass)
      for (let j = 0; j < 9; j++) {
        const a = z - 4 + j
        box(x - side * 0.28, 1.6, a, 0.16, 3.2, 0.088, ink)
        box(x - side * 0.252, 1.65, a + 0.31, 0.02, 2.5, 0.067, 0x63929a)
        if (j % 4 === 0) box(x - side * 0.3, 2, a, 0.38, 4, 0.27, cream)
        if (j < 8) {
          box(x - side * 0.26, 2.46, a + 0.48, 0.04, 0.065, 0.8, 0xffd789)
          box(
            x - side * 0.7,
            2.89,
            a + 0.5,
            1.25,
            0.12,
            0.995,
            j % 2 ? col : cream,
            cube,
            side * 0.23,
          )
          box(
            x - side * 1.3,
            2.66,
            a + 0.5,
            0.085,
            0.24,
            0.995,
            j % 2 ? col : cream,
          )
        }
      }
      box(x, 3.5, z, 0.6, 0.9, 7.9, col)
      sign(x - side * 0.31, z, profile.shops[i % 5], col)
      const face = x - side * (jp ? 1.76 : 1.48)
      if (i > 0 && i <= 6) {
        const placard = sign(
          face,
          z + (jp ? 0.14 : 1.6),
          profile.shops[i % 5],
          col,
          true,
        )
        placard.position.y = jp ? 4.02 : ny ? 3.36 : sg ? 3.24 : 3.7
        box(
          face,
          placard.position.y,
          z + (jp ? 0.04 : 1.5),
          jp ? 0.93 : 1.14,
          jp ? 2.95 : 0.96,
          0.16,
          ink,
        )
        if (jp) {
          for (let k = 0; k < 6; k++) {
            box(
              x - side * 1.13,
              2.36,
              z - 3 + k * 0.9,
              0.38,
              0.56,
              0.38,
              k % 2 ? 0xffc183 : 0xf34624,
              leaf,
            )
            box(x - side * 1.13, 2.06, z - 3 + k * 0.9, 0.19, 0.07, 0.19, ink)
          }
          for (let k = 0; k < 22; k++)
            box(
              x - side * 0.34,
              1.12,
              z - 3.8 + k * 0.35,
              0.09,
              2.22,
              0.066,
              0x603b2a,
            )
          box(x - side * 1.31, 2.19, z, 0.12, 0.78, 2.6, 0x233952)
        }
        if (ny) {
          for (let y = 4; y < 15; y += 3) {
            box(face, y, z, 0.98, 0.12, 6, ink)
            box(face - side * 0.46, y + 1, z, 0.06, 0.06, 6, ink)
            for (let j = -10; j <= 10; j++)
              box(
                face - side * 0.46,
                y + 0.5,
                z + j * 0.29,
                0.037,
                1,
                0.037,
                ink,
              )
            for (let j = 0; j < 13; j++)
              box(face, y + 0.23 * j, z - 2 + j * 0.31, 0.9, 0.05, 0.32, ink)
            box(
              face - side * 0.41,
              y + 2.42,
              z,
              0.06,
              0.07,
              4.94,
              ink,
              cube,
              0,
              -0.65,
            )
          }
          for (let y = 4.25; y < 12; y += 0.31)
            box(x - side * 0.19, y, z, 0.08, 0.026, 7.9, 0x803f31)
        }
        if (sg) {
          for (let j = -3; j <= 3; j += 3)
            box(face, 2, z + j, 0.46, 4, 0.46, cream, round)
          for (let y = 4; y < 16; y += 3) {
            box(face, y, z, 1.5, 0.37, 8, cream)
            for (let k = 0; k < 17; k++)
              box(
                face - side * 0.48,
                y + 0.22,
                z - 3.8 + k * 0.47,
                0.92,
                1.25 + 0.58 * Math.sin(k * 2),
                0.95,
                k % 2 ? 0x318345 : 0x65a635,
                leaf,
              )
          }
        }
        if (kr) {
          for (let y = 5; y < 14; y += 3) {
            box(x - side * 0.48, y, z, 0.28, 2.25, 7.9, glass)
            for (let k = -3; k <= 3; k++)
              box(x - side * 0.66, y, z + k, 0.11, 2.25, 0.058, cream)
            const board = sign(
              x - side * 0.72,
              z,
              profile.shops[(i + y) % 5],
              profile.bands[(i + y) % 5],
            )
            board.position.y = y - 0.64
          }
          if (i === 2) {
            box(face, 3, z + 2.8, 0.32, 1.03, 0.12, 0x39ca7e)
            box(face, 3, z + 2.8, 1.03, 0.32, 0.12, 0x39ca7e)
          }
        }
      }
      for (let y = 4; y < H - 2; y += 3) {
        box(x, y, z, 0.92, 0.21, 8, cream)
        for (let j = -3; j < 4; j += 2) {
          box(x, y + 1.42, z + j, 0.47, 2.3, 1.6, cream)
          box(x - side * 0.26, y + 1.42, z + j, 0.08, 2.05, 1.41, glass)
          box(x - side * 0.32, y + 1.42, z + j, 0.06, 2.1, 0.06, ink)
          box(x - side * 0.32, y + 1.95, z + j, 0.06, 0.06, 1.44, ink)
        }
        if (!ny && !kr && (y + i) % 2) {
          box(x, y, z, 2, 0.21, 7.6, cream)
          box(x - side * 0.94, y + 0.96, z, 0.07, 0.07, 7.6, ink)
          for (let j = -18; j <= 18; j++)
            box(x - side * 0.94, y + 0.49, z + j * 0.2, 0.035, 0.95, 0.035, ink)
        }
      }
      box(x, H, z, 1, 0.38, 8, cream)
      box(x - side * 0.96, 0.32, z - 3, 0.68, 0.64, 0.68, wood, round)
      box(x - side * 0.96, 0.87, z - 3, 0.9, 0.92, 0.9, 0x64944c, leaf)
    }
  for (let i = 0; i < 17; i++) {
    const z = 1 - i * 5.7,
      x = i % 2 ? far + 1 : 3.24
    if (design && i % 2 === 0 && z > -36) continue
    if (
      Math.abs(z - crossing) < 2 ||
      (i % 2 && Math.abs(z - branchZ) < road.branch / 2 + 1) ||
      (jp && i % 3 !== 1)
    )
      continue
    box(x, 0.04, z, 1.15, 0.1, 1.6, ink)
    box(x, 1.69, z, 0.24, 3.4, 0.24, 0x78523d, round)
    for (const s of [-1, 1])
      box(x + s * 0.42, 3, z, 0.145, 1.75, 0.15, wood, round, -s * 0.57)
    if (sg) {
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4
        box(
          x + Math.sin(a),
          4.28,
          z + Math.cos(a),
          0.54,
          2.72,
          0.48,
          k % 2 ? 0x28724a : 0x6d993d,
          leaf,
          Math.sin(a) * 1.1,
          Math.cos(a) * 1.12,
        )
      }
    } else
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4
        box(
          x + Math.sin(a) * 1.17,
          4.25 + (k % 3) * 0.52,
          z + Math.cos(a) * 1.33,
          2.26,
          2.3,
          2.56,
          [0x4c8646, 0x7aa142, 0x97b949][k % 3],
          leaf,
        )
      }
    if (i % 2 === 0) {
      box(x, 2.28, z - 3, 0.105, 4.56, 0.105, ink, round)
      box(x + 0.45, 4.55, z - 3, 1, 0.12, 0.25, ink)
      for (let j = 0; j < 4; j++)
        box(x - 0.38 + j * 0.13, 0.51, z - 1.84, 0.116, 0.09, 1.74, wood)
      for (const k of [-1, 1])
        box(x - 0.18, 0.25, z - 1.84 + k * 0.68, 0.4, 0.5, 0.09, ink)
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = i * 9 - 34,
      h = 20 + (i % 4) * 8
    box(x, h / 2, -69, 8, h, 9, 0x7194a6)
    for (let y = 2; y < h; y += 2) box(x, y, -64.4, 8, 0.34, 0.3, cream)
  }
  const life = design || topic === 'life'
  const cafe = group()
  for (let i = 0; i < 5; i++) {
    const z = -4 - i * 8
    box(-2.38, 0.38, z, 0.08, 0.76, 0.08, ink, round)
    box(-2.38, 0.76, z, 0.85, 0.065, 0.85, wood, round)
    for (const side of [-1, 1]) {
      box(-2.36, 0.45, z + 0.62 * side, 0.41, 0.08, 0.42, cream)
      box(-2.36, 0.68, z + 0.81 * side, 0.41, 0.48, 0.06, mint)
      for (const leg of [-1, 1])
        box(-2.36 + 0.16 * leg, 0.22, z + 0.62 * side, 0.05, 0.44, 0.06, ink)
      box(-2.38, 0.87, z + 0.22 * side, 0.11, 0.17, 0.11, cream, round)
    }
    box(-3.3, 0.46, z - 1.9, 0.56, 0.92, 1.83, wood)
    for (let k = 0; k < 24; k++)
      box(
        -3.46 + (k % 3) * 0.16,
        1.04,
        z - 2.55 + Math.floor(k / 3) * 0.19,
        0.17,
        0.18,
        0.18,
        k % 4 ? 0xe69739 : 0xb82e23,
        leaf,
      )
  }
  const shutters = group()
  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 17; k++)
      box(
        -3.51,
        0.08 + k * 0.144,
        -3 - i * 16,
        0.08,
        0.135,
        7.35,
        k % 2 ? 0x526571 : 0x607582,
      )
  const bike = group()
  for (const dir of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8
      box(
        0,
        0.26 + 0.326 * Math.cos(a),
        dir * 0.57 + 0.326 * Math.sin(a),
        0.058,
        0.06,
        0.14,
        ink,
        cube,
        0,
        -a,
      )
    }
    box(0, 0.58, dir * 0.32, 0.068, 0.83, 0.065, 0xdf693a, cube, 0, -dir * 0.67)
    box(0.14 * dir, 0.68, 0.02, 0.12, 0.61, 0.16, ink, cube, 0, dir * 0.44)
  }
  box(0, 1.27, -0.08, 0.39, 0.66, 0.33, 0xffbc26, cube, 0, -0.28)
  box(0, 1.71, -0.18, 0.28, 0.31, 0.3, 0xd19570, leaf)
  box(0, 1.83, -0.18, 0.36, 0.2, 0.36, cream, leaf)
  box(0, 0.99, -0.5, 0.54, 0.055, 0.055, ink)
  for (const s of [-1, 1])
    box(s * 0.19, 1.19, -0.32, 0.11, 0.52, 0.11, 0xffbc26, cube, 0, 0.73)
  const courier = group()
  box(0, 0.56, 0, 1.85, 0.85, 4.5, cream)
  box(0, 1.57, 0.64, 1.93, 1.88, 3.23, 0xe6d9ba)
  box(0, 1.24, -1.33, 1.81, 0.85, 1.36, glass)
  box(0, 1.41, 0.66, 1.95, 0.39, 3.19, mint)
  for (const s of [-1, 1])
    for (const d of [-1, 1])
      box(0.88 * s, 0.25, d * 1.49, 0.7, 0.26, 0.7, ink, round, Math.PI / 2)
  dynamic.push((time, after, r) => {
    cafe.visible = !life || r.period === 1
    shutters.visible = life && r.period !== 1
    bike.position.set(4.51, 0, 3 - ((time * 2.28) % 48))
    bike.visible = life && r.period === 1
    courier.visible = life && r.period === 0
    courier.position.set(far - 1.8, 0, -6 + Math.min(3, time))
  })
  const rain = topic === 'flood',
    festival = life || topic === 'crowd' || topic === 'mission',
    transit = topic === 'bus'
  const extras = []
  let water, level, drains, busSign, shelter, banners
  if (rain) {
    scene.background.set(0x889eae)
    scene.fog.color.set(0x99b2c7)
    scene.fog.density = 0.038
    sun.intensity = 0.7
    const surface = new T.MeshStandardMaterial({
      color: 0x237daa,
      transparent: true,
      opacity: 0.66,
      roughness: 0.21,
    })
    water = new T.Mesh(cube, surface)
    water.receiveShadow = true
    scene.add(water)
    const drops = group()
    for (let i = 1; i <= 920; i++)
      box(
        ((i * 13.93) % 19) - 7,
        (i * 7.31) % 12,
        ((i * 5.73) % 31) - 26,
        0.009,
        0.21,
        0.009,
        0xbeddf2,
        cube,
        0.12,
      )
    dynamic.push((time) => {
      drops.position.y = -((time * 7) % 4)
    })
    group()
    // Ten-centimetre bands at the same vertical scale as the local peak.
    for (let i = 0; i < 35; i++) {
      box(0.98, i * 0.1 + 0.05, -1.1, 0.22, 0.1, 0.13, i % 2 ? cream : 0xe34728)
      box(0.91, i * 0.1 + 0.006, -1.02, i % 5 ? 0.075 : 0.16, 0.012, 0.025, ink)
    }
    // The earlier water level stays marked on the gauge after the change.
    level = group()
    box(0.98, 0, -1.1, 0.36, 0.035, 0.27, 0xffd23f)
    drains = group()
    for (let i = 0; i < 7; i++) {
      box(1.53, 0.028, -i * 4, 0.96, 0.045, 1.64, ink)
      for (let j = 0; j < 12; j++)
        box(1.53, 0.06, -i * 4 - 0.75 + j * 0.135, 0.89, 0.016, 0.061, 0x86acb0)
      box(2.07, 0.06, -i * 4, 0.09, 0.12, 1.66, mint)
    }
  }
  if (transit || life) {
    shelter = group()
    for (const z of [-7, -3]) box(2, 1.42, z, 0.12, 2.84, 0.12, ink)
    box(2.6, 2.84, -5, 2.25, 0.17, 4.44, mint)
    box(2.1, 2.27, -3, 1.36, 1, 0.14, ink)
    box(2.1, 2.27, -2.92, 1.18, 0.79, 0.04, 0xffba39)
    box(2.1, 2.33, -2.88, 0.63, 0.4, 0.05, ink)
    box(2.1, 2.39, -2.84, 0.49, 0.18, 0.05, cream)
    for (const x of [1.9, 2.3]) box(x, 2.08, -2.86, 0.1, 0.16, 0.09, ink)
    busSign = group()
    box(2.09, 1.76, -2.9, 1.25, 0.17, 0.09, mint)
  }
  if (festival) {
    if (!life && topic !== 'mission') {
      scene.background.set(0xffc895)
      scene.fog.color.set(0xffdbbb)
      sun.color.set(0xffab62)
    }
    banners = group()
    for (let i = 0; i < 6; i++) {
      const z = -3 - i * 6
      box(2.63, 2, z, 0.08, 4, 0.08, ink)
      box(
        2.18,
        3.18,
        z,
        0.83,
        1.46,
        0.05,
        i % 2 ? profile.bands[0] : profile.bands[1],
      )
      box(2.18, 3.24, z + 0.05, 0.56, 0.56, 0.04, cream, cube, 0.78)
      box(0, 3.97, z, 6, 0.03, 0.03, ink)
      for (let j = 0; j < 9; j++)
        box(-2.6 + j * 0.6, 3.88, z, 0.16, 0.21, 0.16, 0xffdb74, leaf)
    }
  }
  // Curbside planters and contrasting storefront displays.
  group()
  for (let j = 0; j < 6; j++) {
    const z = -1 - j * 8
    box(-2.24, 0.41, z, 0.48, 0.82, 0.74, wood)
    box(-2.24, 0.46, z + 0.38, 0.41, 0.63, 0.03, ink)
    for (let k = 0; k < 4; k++)
      box(
        -2.24,
        0.66 - k * 0.088,
        z + 0.403,
        0.3 - k * 0.033,
        0.024,
        0.012,
        cream,
      )
    for (let k = 0; k < 12; k++) {
      box(
        -2.24 + 0.17 * Math.sin(k * 4),
        0.99 + 0.11 * (k % 3),
        z + 0.28 * Math.cos(k * 3),
        0.19,
        0.51,
        0.16,
        k % 2 ? 0x518144 : 0x86ad51,
        leaf,
        k * 0.4,
      )
      box(
        -2.24 + 0.17 * Math.sin(k * 4),
        1.19 + 0.11 * (k % 3),
        z + 0.28 * Math.cos(k * 3),
        0.11,
        0.12,
        0.1,
        k % 2 ? 0xf37849 : 0xffcb68,
        leaf,
      )
    }
  }
  for (let i = 0; i < (rain ? 0 : 8); i++) {
    const car = group(),
      bus = i === 2,
      d = bus ? 9 : 4
    if (ny && !bus) box(0, 1.62, 0, 0.62, 0.27, 0.32, 0xffecaf)
    box(
      0,
      0.52,
      0,
      1.88,
      0.75,
      d,
      ny && !bus ? 0xffb200 : kr && bus ? 0x1279cf : tones[i % 6],
    )
    box(0, bus ? 1.65 : 1.15, 0, 1.72, bus ? 1.68 : 0.56, d - 0.97, glass)
    box(0, bus ? 2.52 : 1.46, 0, 1.81, 0.13, d - 1.04, tones[i % 6])
    if (bus && life) {
      for (const z of [2.65, -2.65]) {
        box(-0.946, 1.16, z, 0.06, 2.23, 1.28, ink)
        box(-0.985, 0.28, z, 0.19, 0.13, 1.22, 0xffcc46)
      }
    }
    if (bus) {
      for (let j = -3; j <= 3; j++) box(0, 1.68, j, 1.77, 1.61, 0.072, ink)
      box(0, 2.31, 4.05, 1.52, 0.27, 0.06, 0xffc855)
      box(0, 1.06, 0, 1.8, 0.16, 8.1, cream)
    }
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        box(
          s * 0.88,
          0.23,
          k * (d / 2 - 0.76),
          0.61,
          0.25,
          0.61,
          ink,
          round,
          Math.PI / 2,
        )
        box(
          s * 0.89,
          0.23,
          k * (d / 2 - 0.76),
          0.35,
          0.27,
          0.35,
          0xbcced4,
          round,
          Math.PI / 2,
        )
        box(
          s * 0.62,
          0.58,
          (k * d) / 2,
          0.47,
          0.18,
          0.06,
          k > 0 ? cream : 0xf43725,
        )
      }
      box(s * 0.86, 1.14, 0, 0.04, 0.6, 0.11, ink)
    }
    dynamic.push((time, after, r) => {
      if (design && r.stage === 0 && !(i % 2)) {
        car.visible = bus
        car.position.set(
          5.3,
          0,
          -r.endpoint - 2.65 - Math.max(0, 1 - r.fraction * 1.25) ** 2 * 24,
        )
        return
      }
      if (life) {
        car.visible = r.period !== 0 && !(r.period === 1 && i % 2 === 0)
        if (r.period === 0) {
          car.visible = bus
          const arrival = r.wait * 0.46
          car.position.set(
            5.16,
            0,
            -5.8 -
              1.65 * Math.max(0, arrival - time) ** 2 +
              1.65 * Math.max(0, time - arrival - 2.2) ** 2,
          )
          return
        }
      }
      if (transit && !(i % 2)) {
        car.visible = bus && (r.gain.length ? after : !after)
        car.position.set(5.51, 0, -6 + Math.min(2, time * 0.7))
        return
      }
      const direction = (i % 2 ? -1 : 1) * (sg || jp ? -1 : 1)
      const pos =
        ((traffic(time).travel + 12 + 24 * Math.floor(i / 2)) % 96) - 48
      car.position.set(
        4 + width * (i % 2 ? 0.75 : 0.25),
        0,
        crossing + direction * pos,
      )
      car.rotation.y = direction < 0 ? Math.PI : 0
    })
  }
  for (let i = 0; i < (rain ? 0 : festival ? 78 : 18); i++) {
    const person = group(),
      skin = [0xc08258, 0xf2bb8c, 0x935331][i % 3],
      shirt = [
        0x375067, 0xf1c380, 0xc65845, 0xe6dfcd, 0x338778, 0x726789, 0x52769a,
      ][(i * 3) % 7]
    box(0, 1, 0, 0.42, 0.59, 0.27, shirt)
    box(0, 1.48, 0, 0.29, 0.35, 0.31, skin, leaf)
    box(0, 1.61, -0.035, 0.33, 0.2, 0.36, ink, leaf)
    if (i % 3 !== 0) box(0, 1.03, -0.19, 0.31, 0.43, 0.17, tones[(i + 2) % 6])
    if (i % 4 === 1) box(0, 0.85, 0.02, 0.52, 0.62, 0.36, shirt)
    if (i % 6 === 3) box(0, 1.61, -0.09, 0.38, 0.28, 0.31, 0xc7c3ba, leaf)
    if (i % 7 === 2) box(0.34, 0.51, 0, 0.26, 0.38, 0.32, 0xb99262)
    if (i % 3 === 0) box(0, 1.25, 0, 0.45, 0.08, 0.28, cream)
    if (design && i === 0) {
      const chair = group()
      person.add(chair)
      for (const s of [-1, 1]) {
        for (let k = 0; k < 18; k++) {
          const a = (k * Math.PI) / 9
          box(
            s * 0.39,
            0.38 + 0.35 * Math.cos(a),
            0.35 * Math.sin(a),
            0.07,
            0.07,
            0.135,
            ink,
            cube,
            0,
            -a,
          )
          if (k % 3 === 0)
            box(s * 0.39, 0.38, 0, 0.025, 0.69, 0.021, cream, cube, 0, -a)
        }
        box(s * 0.31, 0.17, 0.48, 0.13, 0.29, 0.29, ink, leaf)
        box(s * 0.31, 0.62, 0.13, 0.08, 0.7, 0.09, ink)
      }
      box(0, 0.65, 0, 0.77, 0.12, 0.79, ink)
      box(0, 0.91, -0.32, 0.69, 0.52, 0.08, 0x24756b)

      dynamic.push((time, a, r) => (chair.visible = r.person === 2))
    }
    if (life && i === 0) {
      const badges = [0xffcb48, 0x70ffdc, 0xff8864].map((color) => {
        const badge = group()
        person.add(badge)
        box(0, 1.06, -0.198, 0.36, 0.46, 0.19, color)
        box(0, 1.08, -0.307, 0.19, 0.055, 0.025, ink)
        box(0, 1.67, 0, 0.35, 0.14, 0.4, color, leaf)
        box(0, 2.02, 0, 0.16, 0.16, 0.16, color, cube, 0.785)
        return badge
      })
      dynamic.push((time, after, r) =>
        badges.forEach((b, j) => (b.visible = j === r.person)),
      )
    }
    if (i >= 18) extras.push(person)
    if (i % 3 === 1) box(0, 1.7, 0.04, 0.38, 0.09, 0.45, shirt)
    if (i % 2 === 0 && i % 3 !== 0)
      box(0, 1.05, -0.285, 0.24, 0.16, 0.035, wood)
    person.scale.setScalar(
      i % 5 === 0 ? 0.78 : 0.93 + 0.14 * Math.abs(Math.sin(i * 33)),
    )
    for (const s of [-1, 1]) {
      const limb = group()
      person.add(limb)
      limb.position.set(0, 0.75, 0)
      box(0.105 * s, -0.34, 0, 0.166, 0.69, 0.2, ink)
      box(0.105 * s, -0.69, 0.04, 0.176, 0.12, 0.29, cream)
      if (design && i === 0) {
        const bent = group()
        person.add(bent)
        box(s * 0.105, 0.72, 0.18, 0.17, 0.18, 0.44, ink)
        box(s * 0.105, 0.5, 0.39, 0.16, 0.43, 0.17, ink)
        box(s * 0.105, 0.26, 0.44, 0.19, 0.12, 0.28, cream)
        dynamic.push((time, on, r) => {
          bent.visible = r.resting || r.person === 2
          limb.visible = !bent.visible
        })
      }
      const arm = group()
      person.add(arm)
      arm.position.set(0, 1.22, 0)
      box(s * 0.263, -0.18, 0, 0.105, 0.39, 0.15, shirt)
      box(s * 0.263, -0.455, 0, 0.099, 0.22, 0.13, skin)
      dynamic.push((time, after, r) => {
        const waiting =
          (design && i === 0 && (r.person === 2 || r.resting)) ||
          (life && r.period === 0 && i < 7 && time < r.wait * 0.46)
        limb.rotation.x = waiting
          ? 0
          : (i === 2 || i === 3) && !traffic(time).walk
            ? 0
            : s * 0.39 * Math.sin(time * 5 + i)
        arm.rotation.x = -limb.rotation.x
      })
    }
    dynamic.push((time, after, r) => {
      if (life && i < 18) {
        person.visible = i === 0 || i < [10, 16, 12][r.period]
        if (i === 0) {
          if (design) {
            person.scale.setScalar([0.73, 0.98, 0.87][r.person])
            person.position.set(
              r.resting ? 1.26 : r.drift,
              r.resting ? 0.54 - 0.69 * person.scale.y : 0,
              -r.travel,
            )
            person.rotation.y = r.resting ? -Math.PI / 2 : Math.PI
            person.visible = !r.mapMode
            return
          }
          person.scale.setScalar([1, 0.84, 0.95][r.person])
          person.visible = !r.eye
          if (r.period !== 0) {
            person.position.set(0.08, 0, -time * r.speed)
            person.rotation.y = Math.PI
            return
          }
        }
        if (r.period === 0 && i < 7) {
          const dt = time - r.wait * 0.46
          if (i === 6) {
            person.visible = dt > 0 && dt < 2.3
            person.position.set(4.12 - dt * 1.5, 0, -8.45)
            person.rotation.y = -Math.PI / 2
            return
          }
          const rank = i === 0 ? 1 : i === 1 ? 0 : i
          const u = Math.min(1, Math.max(0, (dt - rank * 0.23) / 0.95))
          person.visible = person.visible && u < 1
          person.position.set(
            2.91 + u * 1.36 - (i === 0 ? 0.53 * (1 - u) : 0),
            0,
            -3.15 + rank * 0.59 * (1 - u),
          )
          person.rotation.y = u > 0 ? Math.PI / 2 : Math.PI
          return
        }
        if (i === 2 || i === 3) person.visible = false
      }
      if (i >= 18) {
        const n = i - 18
        person.position.set(
          (life ? [-1.57, -0.92, 0.9, 1.52][n % 4] : -1.35 + (n % 5) * 0.64) +
            0.08 * Math.sin(i),
          0,
          -1.95 -
            ((Math.floor(n / 5) * 1.91 +
              0.55 * Math.sin(i * 7) +
              0.24 * (n % 5) +
              time * 0.77 +
              1) %
              23),
        )
        person.rotation.y = Math.PI
        return
      }
      if (i === 2 || i === 3) {
        const { phase } = traffic(time),
          forward = (i === 2) === (Math.floor(time / 16) % 2 === 0),
          u = forward ? phase : 1 - phase
        person.position.set(
          3.15 + (width + 1.7) * u,
          u > 0 && u < 1 ? -0.1 : 0,
          crossing + (i === 2 ? 0.46 : -0.46),
        )
        person.rotation.y = forward ? Math.PI / 2 : -Math.PI / 2
        return
      }
      person.position.set(
        [1.87, -1.92, far + 1.76, far + 0.7][i % 4],
        0,
        4 -
          ((((10 + i * 2.39 + (i % 2 ? 1 : -1) * time * 0.86) % 55) + 55) % 55),
      )
      person.rotation.y = i % 2 ? Math.PI : 0
    })
  }
  const bays = design ? furniture({ box, group, leaf, round, cube }, slots) : []
  const canopy = group()
  for (let i = 0; i < 8; i++) {
    const z = -i * 4 - 2
    for (let j = 0; j < 8; j++)
      box(
        0.46,
        3.18,
        z - 1.75 + j * 0.5,
        3.75,
        0.09,
        0.493,
        j % 2 ? mint : 0x27bca2,
      )
    for (const k of [-1, 1]) {
      box(0.46 + k * 1.84, 3.11, z, 0.1, 0.19, 4, cream)
      box(2.2 + k * 0.61, 2.75, z + 2, 0.12, 1.36, 0.13, wood, cube, k * 1.17)
    }
    box(2.2, 1.5, z + 2, 0.145, 3, 0.15, mint)
    box(0.46, 3, z + 2, 3.85, 0.14, 0.17, wood)
  }
  for (const [node, map] of batches)
    for (const [shape, items] of map) {
      const mesh = new T.InstancedMesh(shape, material, items.length)
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      mesh.castShadow = mesh.receiveShadow = true
      node.add(mesh)
    }
  const lit = group()
  for (let i = 0; i < 8; i++)
    for (const side of [-1, 1]) {
      const x = side < 0 ? -3.59 : far + 3.59,
        z = 5 - i * 8
      if (side > 0 && Math.abs(z - branchZ) < road.branch / 2 + 4) continue
      for (let j = -3; j < 4; j += 2)
        for (let k = 0; k < 4; k++)
          if (Math.sin(3 * i + j + 17 * k) > 0)
            box(
              x - side * (kr ? 0.45 : 0),
              5.4 + k * 3,
              z + j,
              0.025,
              1.76,
              1.18,
              k % 2 ? 0xfbc481 : 0xffe4ba,
            )
      for (let j = 0; j < 8; j++)
        box(x, 2.47, z - 3.6 + j, 0.06, 0.09, 0.77, 0xffce86)
    }
  if (festival)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 9; j++)
        box(-2.6 + j * 0.6, 3.88, -3 - i * 6, 0.18, 0.23, 0.18, 0xffdc86, leaf)
  const glow = new T.MeshBasicMaterial()
  for (const [shape, items] of batches.get(lit)) {
    const mesh = new T.InstancedMesh(shape, glow, items.length)
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    lit.add(mesh)
  }
  const ambient = scene.children.find((c) => c.isHemisphereLight)
  const sky = scene.background.clone(),
    fog = scene.fog.color.clone(),
    key = sun.color.clone(),
    power = sun.intensity
  const lamps = []
  for (let i = 0; i < 5; i++) {
    const light = new T.PointLight(
      i % 2 ? 0xffac52 : jp ? 0xff4937 : 0xffcc84,
      0,
      11,
    )
    light.position.set(i % 2 ? 3 : -2.35, 2.85, 1 - i * 4.4)
    lamps.push(light)
    scene.add(light)
  }
  let mirror, look
  function lighting(mode) {
    if (mode === look) return
    look = mode
    const dark = mode === 'night',
      wet = mode === 'wet'
    lit.visible = dark || wet
    if (dark || wet) {
      scene.background.set(dark ? 0x182858 : 0x606d91)
      scene.fog.color.set(dark ? 0x26395c : 0x8b9bb2)
      sun.intensity = dark ? 0.4 : 0.88
      sun.color.set(0x96b9ff)
      ambient.intensity = dark ? 0.42 : 1.08
    } else {
      scene.background.copy(sky)
      scene.fog.color.copy(fog)
      sun.color.copy(key)
      sun.intensity = power
      ambient.intensity = 1.78
    }
    lamps.forEach((l) => (l.intensity = dark ? 34 : wet ? 19 : 0))
    if ((dark || wet || rain) && !mirror) {
      mirror = new Reflector(new T.PlaneGeometry(width + 7.5, 67), {
        textureWidth: 512,
        textureHeight: 320,
        multisample: 0,
        color: 0x909090,
        clipBias: 0.002,
      })
      mirror.rotation.x = -Math.PI / 2
      mirror.material.transparent = true
      mirror.material.depthWrite = false
      mirror.material.fragmentShader = mirror.material.fragmentShader
        .replace(
          'vec4 base = texture2DProj( tDiffuse, vUv );',
          'vec4 q=vUv; q.x+=.002*q.w*sin(2.7*gl_FragCoord.y); vec4 base = texture2DProj( tDiffuse, q );',
        )
        .replace('color ), 1.0 );', 'color ), 0.25 );')
      mirror.renderOrder = 3
      scene.add(mirror)
    }
    if (mirror) mirror.visible = rain || dark || wet
  }
  return {
    road,
    draw(
      eye,
      distance,
      time,
      after,
      length,
      transition,
      r,
      mode = 'day',
      turn = 0,
    ) {
      lighting(mode)
      if (mirror)
        mirror.position.set(
          width / 2,
          rain ? r.local[+after] / 100 + 0.004 : 0.024,
          -22,
        )

      const { width: pixelWidth, height } = renderer.domElement,
        aspect = pixelWidth / height,
        k = (1 - transition) ** 3
      camera.aspect = aspect
      camera.fov = aspect < 1 ? 82 : 65
      if (rain) eye = Math.max(eye, r.local[0] / 100 + 0.85)
      const z = 4 - Math.min(rain ? distance * 0.3 : distance, length * 0.85)
      camera.position.set(0.15, eye + 12 * k, z + 5 * k)
      camera.lookAt(0.36, eye + 0.31, -9 - distance)
      if (r?.crossing) {
        camera.position.set(3.03, 1.7, -8.1)
        camera.lookAt(4 + width * 0.48, 1.45, crossing - 1)
        camera.fov = aspect < 1 ? 88 : 65
      }
      if (life) {
        const bus = r.period === 0,
          z = bus ? -2.56 : -time * r.speed
        const x = bus ? 2.38 : 0.08
        camera.position.set(
          x + (r.eye ? 0 : bus ? -2.1 : -0.54),
          r.eye ? eye : 1.94,
          z + (r.eye ? 0 : 3.94),
        )
        camera.lookAt(bus ? 4.6 : x + 0.45, r.eye ? eye - 0.15 : 1.22, z - 5.35)
        if (bus && r.eye) {
          const t = time - r.wait * 0.46
          if (t > 1.18) {
            camera.position.set(
              3.99,
              eye + 0.39,
              -3.15 + 1.65 * Math.max(0, t - 2.2) ** 2,
            )
            camera.lookAt(-3, 1.3, camera.position.z - 2)
          } else camera.lookAt(5.5, 1.55, -4.5)
        }
        shelter.visible = bus
        busSign.visible = bus
        banners.visible = r.period === 2
      }
      if (design) {
        const size = length / 4,
          portrait = aspect < 1
        bays.forEach(({ pad, items }, i) => {
          pad.position.z = r.positions ? -r.positions[i] : -(i + 0.5) * size
          pad.scale.z = size
          pad.visible = r.mapMode
          items.forEach((item, k) => {
            if (!item) return
            item.position.z = pad.position.z
            item.visible = after && r.plan[i] === k
            if (k === 2) item.scale.z = r.positions ? 4 : size
          })
        })
        if (r.mapMode) {
          const zoom = length / 32
          camera.position.set(
            8,
            (portrait ? 31 : 21) * zoom,
            -length / 2 + (portrait ? 21 : 5) * zoom,
          )
          camera.lookAt(0, 0, -length / 2)
          camera.fov = portrait ? 80 : 59
        } else {
          camera.position.set(-1.18, 1.9, 4.3 - r.travel)
          camera.lookAt(0.83, 1.14, -r.travel - 3)
          camera.fov = portrait ? 79 : 62
        }
      }
      if (turn) camera.rotateOnWorldAxis(camera.up, turn)
      camera.updateProjectionMatrix()
      // Beside the panel. On a phone held sideways the panel takes 42 %, so the
      // four sites to choose from move further to the right.
      const flat = height / renderer.getPixelRatio() <= 520
      if (flat || pixelWidth / renderer.getPixelRatio() >= 1050)
        camera.projectionMatrix.elements[8] =
          flat && design && r.mapMode ? -0.43 : -0.21
      else camera.projectionMatrix.elements[9] = -0.35
      if (r?.film) {
        camera.projectionMatrix.elements[8] = 0
        camera.projectionMatrix.elements[9] = 0
      } else if (design && r.mapMode && aspect < 1)
        camera.projectionMatrix.elements[9] = -0.5
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      canopy.visible =
        !design &&
        after &&
        ((life && r.period === 1) ||
          topic === 'heat' ||
          (topic === 'mission' && r.shade))
      if (rain) {
        const depth = r.local[+after] / 100
        water.visible = depth > 0.001
        water.scale.set(width + 7, 0.035, 80)
        water.position.set(width / 2, depth - 0.017, -30)
        drains.visible = level.visible = after
        level.position.y = r.local[0] / 100
      }
      if (transit)
        shelter.visible = busSign.visible = r.gain.length ? after : !after
      extras.forEach(
        (person, i) =>
          (person.visible =
            (!life || r.period === 2) &&
            !!r.flow.peak &&
            (!after || i % (r.minutes / 30) === 0)),
      )
      canopy.scale.z = length / 32
      dynamic.forEach((fn) => fn(time, after, r))
      if (design && r.mapMode) camera.updateMatrixWorld()
      if (design && r.mapMode)
        bays.forEach(({ pad }, i) => {
          const p = new T.Vector3(1, 0.15, pad.position.z).project(camera)
          r.marker(i, (p.x + 1) * 50, (1 - p.y) * 50)
        })
      const shadow = renderer.shadowMap,
        enabled = shadow.enabled
      shadow.enabled = true
      try {
        renderer.render(scene, camera)
      } finally {
        shadow.enabled = enabled
      }
    },
    dispose() {
      if (mirror) {
        mirror.geometry.dispose()
        mirror.dispose()
      }
      glow.dispose()
      sun.shadow.dispose()
      water?.material.dispose()
      scene.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose()
        if (obj.material?.map) {
          obj.material.map.dispose()
          obj.material.dispose()
          obj.geometry.dispose()
        }
      })
      for (const g of [cube, round, leaf, material]) g.dispose()
    },
  }
}
