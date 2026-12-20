import * as T from 'three'

// Keep infill outside the analytical geometry. Check module corners against
// the roof polygon before adding a stair core, vents or glazed skylights.
export function roofServices({ x, z, h, area, inside, box, angle }) {
  if (area < 370 || !inside(x, z)) return
  const s = Math.sin(angle),
    c = Math.cos(angle)
  const seed = Math.abs(Math.sin(x * 3.27 + z * 2.21))
  const place = (u, v, base, w, dy, d, kind) =>
    box(x + c * u + s * v, h + base, z - s * u + c * v, w, dy, d, angle, kind)
  const fits = (u, v, w, d) =>
    [-1, 1].every((i) =>
      [-1, 1].every((j) => {
        const a = u + w * 0.5 * i,
          b = v + d * 0.5 * j
        return inside(x + c * a + s * b, z - s * a + c * b)
      }),
    )
  if (fits(0, 0, 12, 9)) {
    place(0, 0, 0, 9, 2.65, 5.5, 0)
    place(0, 0, 2.65, 9.5, 0.23, 5.9, 1)
    for (const side of [-1, 1]) {
      place(0, side * 2.8, 0.58, 7.7, 1.6, 0.17, 3)
      for (let k = 0; k < 6; k++)
        place(0, side * 2.94, 0.68 + k * 0.26, 7.8, 0.07, 0.2, 0)
    }
    place(2, 0, 2.88, 0.13, 2.45, 0.13, 0)
  }
  for (let i = -1; i <= 1; i++) {
    for (const side of [-1, 1]) {
      const u = i * 10,
        v = side * 9
      if (!fits(u, v, 10, 8)) continue
      if ((seed > 0.57 && side === 1) || area > 4200) {
        place(u, v, 0, 8.8, 0.38, 5.1, 0)
        for (let j = -2; j <= 2; j++) {
          place(u + j * 1.7, v, 0.38, 1.56, 0.48, 4.76, 5)
          place(u + j * 1.7, v, 0.86, 1.57, 0.05, 0.12, 1)
        }
      } else {
        place(u, v, 0.02, 7.7, 0.32, 3.94, 0)
        for (let k = -1; k <= 1; k++) {
          place(u + k * 2.5, v, 0.34, 2.26, 1.36, 3.36, 1)
          place(u + k * 2.5, v, 1.7, 1.85, 0.12, 2.84, 6)
          place(u + k * 2.5, v - 1.7, 0.6, 1.85, 0.78, 0.15, 3)
        }
        place(u, v + 2.39, 0.05, 8.3, 0.4, 0.47, 0)
      }
    }
  }
}

// Lobes share one instanced mesh. World-space noise keeps leaf clusters
// stable as the camera moves. A separate trunk and contact shadow anchor them.
export function canopy(leaves, group, mat, grade) {
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.085, 0.2, 1, 5),
    mat(
      `varying vec3 pt;void main(){pt=(instanceMatrix*vec4(position,1.)).xyz;pt.y*=smoothstep(.1,.75,rise);gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      `varying vec3 pt;void main(){gl_FragColor=vec4(fog(vec3(.24,.19,.15)*(.31+.63*haze()),pt),1.);}`,
    ),
    leaves.count,
  )
  const plane = new T.PlaneGeometry(2, 2)
  plane.rotateX(-Math.PI / 2)
  const contact = new T.InstancedMesh(
    plane,
    mat(
      `varying vec2 coord;void main(){coord=position.xz;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
      `varying vec2 coord;void main(){gl_FragColor=vec4(.025,.048,.065,(1.-smoothstep(.03,.96,length(coord)))*.61*rise);}`,
      { transparent: true, depthWrite: false },
    ),
    leaves.count,
  )
  const m = new T.Matrix4(),
    q = new T.Matrix4()
  let n = 0
  for (let i = 0; i < leaves.count; i++) {
    leaves.getMatrixAt(i, m)
    const [x, y, z] = m.elements.slice(12, 15),
      r = m.elements[0]
    if (y > 60) continue
    const pad = grade(x, z),
      trunk = 2.4 + 0.96 * r
    trunks.setMatrixAt(
      n,
      q.makeScale(1, trunk, 1).setPosition(x, pad + trunk * 0.5, z),
    )
    contact.setMatrixAt(
      n++,
      q.makeScale(1.62 * r, 1, 1.44 * r).setPosition(x, pad + 0.19, z),
    )
    leaves.setMatrixAt(
      i,
      m
        .makeScale(r * 1.09, r * 1.13, r * 1.09)
        .setPosition(x, pad + trunk + 0.37 * r, z),
    )
  }
  trunks.count = contact.count = n
  group.add(trunks, contact)
}

// A small set of overlapping crowns gives a branching silhouette at street level.
export function crownGeometry() {
  const v = [],
    n = []
  const unit = new T.IcosahedronGeometry(1, 0).attributes.position
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      r = i === 0 ? 0 : 0.5
    const offset = [
      r * Math.cos(a),
      i === 0 ? 0.46 : -0.19 + 0.17 * Math.sin(i * 4.7),
      r * Math.sin(a),
    ]
    for (let j = 0; j < unit.count; j++) {
      const q = [unit.getX(j), unit.getY(j), unit.getZ(j)]
      const k = 0.64 + 0.075 * Math.cos(q[0] * 13 + q[1] * 34 + q[2] * 8 + i)
      v.push(...q.map((t, l) => offset[l] + t * k))
      n.push(...q)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  return g
}
