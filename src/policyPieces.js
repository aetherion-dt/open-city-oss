import * as T from 'three'

// Symbolic model pieces. Only the policy solvers determine the quantitative effects.
export function policyPieces(group) {
  const tint = new T.Color(),
    matrix = new T.Matrix4(),
    size = new T.Vector3()
  const material = new T.ShaderMaterial({
    vertexShader: `varying vec3 paint;varying vec3 at;
 void main(){
 vec4 p=instanceMatrix*vec4(position,1.);
 at=p.xyz;
 vec3 n=normalize(mat3(instanceMatrix)*normal);
 paint=instanceColor*(.70+.30*max(0.,dot(n,normalize(vec3(-.4,1.,.6)))));
 gl_Position=projectionMatrix*modelViewMatrix*p;
 }`,
    fragmentShader: `varying vec3 paint;varying vec3 at;
 void main(){gl_FragColor=vec4(paint,1.);}`,
  })
  function batch(g, n) {
    const mesh = new T.InstancedMesh(g, material, n)
    mesh.setColorAt(0, tint)
    mesh.frustumCulled = false
    group.add(mesh)
    return mesh
  }
  const box = batch(new T.BoxGeometry(), 3000),
    drum = batch(new T.CylinderGeometry(0.5, 0.5, 1, 24), 500),
    roof = batch(new T.ConeGeometry(0.5, 1, 8), 150),
    ring = batch(new T.RingGeometry(0.445, 0.5, 48).rotateX(-Math.PI / 2), 500)
  const pool = batch(new T.BoxGeometry(), 1600)
  pool.material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec3 at,paint;
  void main(){
    vec4 p=instanceMatrix*vec4(position,1.);at=p.xyz;
    paint=instanceColor*(.66+.34*max(normal.y,0.));
    gl_Position=projectionMatrix*modelViewMatrix*p;
  }`,
    fragmentShader: `uniform float clock;varying vec3 at,paint;
  void main(){
    vec2 p=at.xz;
    float f=sin(p.x*.48+p.y*.64+clock*2.+sin(p.y*.42))+sin(p.y*1.6+sin(p.x*.81)+sin(p.x*.19+p.y*.35)-clock*1.4);
    vec3 c=paint*(.94+.04*f)+vec3(.22,.32,.37)*smoothstep(1.63,2.,f);
    gl_FragColor=vec4(c,1.);
  }`,
  })
  const crown = batch(new T.IcosahedronGeometry(0.5, 1), 800)
  const groups = [box, drum, roof, ring, pool, crown]
  const ivory = [1, 0.97, 0.78],
    jade = [0.025, 0.91, 0.64],
    coral = [1, 0.17, 0.06],
    ink = [0.03, 0.14, 0.23],
    sky = [0.05, 0.52, 0.96]
  function put(mesh, x, y, z, w, h, d, color, a = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    matrix
      .makeRotationY(a)
      .scale(size.set(w, h, d))
      .setPosition(x, y, z)
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count++, tint.fromArray(color))
  }
  function mark(p, mode, on, selected) {
    const { x, z } = p,
      tone = mode === 'event' ? coral : jade
    const r = selected ? 32 : 25
    put(ring, x, 11, z, r + 2, 1, r + 2, ink)
    put(ring, x, 11.4, z, r, 1, r, on ? tone : ivory)
    if (!on) return
    if (mode === 'trees') {
      put(drum, x, 8, z, 2, 16, 2, [0.46, 0.23, 0.11])
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4
        put(
          crown,
          x + 3.1 * Math.cos(a),
          15 + i * 0.82,
          z + 3.1 * Math.sin(a),
          9,
          10,
          9,
          [0.13 + i * 0.058, 0.56 + i * 0.076, 0.19],
        )
      }
      put(crown, x, 20, z, 10, 10, 10, [0.49, 0.93, 0.27])
    } else if (mode === 'shade') {
      put(drum, x, 9, z, 2, 18, 2, ink)
      put(roof, x, 17, z, 13, 5, 13, jade)
      put(drum, x, 14.5, z, 13, 1, 13, ivory)
      put(drum, x, 19.6, z, 2, 2, 2, ivory)
    } else if (mode === 'flood') {
      put(drum, x, 9, z, 18, 15, 18, ink)
      put(drum, x, 11, z, 19, 9, 19, jade)
      put(drum, x, 17, z, 19, 2, 19, ivory)
      put(drum, x, 18, z, 15, 1, 15, sky)
      if (p.type === 'pump') put(box, x, 21, z, 7, 6, 7, ivory)
    } else {
      const a = p.angle
      for (const d of [-9, 9])
        put(box, x + Math.cos(a) * d, 8, z - Math.sin(a) * d, 2, 16, 2, ink, a)
      for (let j = -3; j <= 3; j++)
        put(
          box,
          x + Math.cos(a) * j * 4,
          14,
          z - Math.sin(a) * j * 4,
          4,
          7,
          3,
          j % 2 ? coral : ivory,
          a,
        )
    }
  }
  return {
    begin(seconds) {
      pool.material.uniforms.clock.value = seconds
      for (const m of groups) m.count = 0
    },
    mark,
    bench(x, z) {
      put(box, x, 5, z, 18, 2, 6, [0.84, 0.48, 0.14])
      put(box, x, 9, z - 3, 18, 6, 1, ivory)
      for (const s of [-6, 6]) put(box, x + s, 2, z, 2, 4, 5, ink)
    },
    busStop(x, z) {
      put(box, x, 3, z, 28, 4, 13, [0.21, 0.32, 0.38])
      for (const d of [-11, 11])
        put(box, x + d, 11, z, 2, 16, 2, [0.89, 0.92, 0.92])
      put(box, x, 9, z + 3, 18, 3, 5, [1, 0.57, 0.11])
      put(box, x, 19, z, 29, 3, 14, [0.03, 0.76, 0.6])
      put(box, x + 15, 14, z, 1.8, 26, 1.8, [0.18, 0.29, 0.37])
      put(box, x + 15, 26, z, 9, 9, 3, [0.12, 0.43, 0.94])
    },
    stall({ x, z }) {
      put(box, x, 4, z, 16, 5, 10, [0.39, 0.2, 0.09])
      for (const d of [-7, 7]) put(box, x + d, 9, z - 3, 1, 9, 1, ivory)
      for (let k = 0; k < 4; k++)
        put(
          box,
          x - 6 + k * 4,
          7,
          z + 3,
          3.7,
          2,
          4,
          [
            [0.96, 0.33, 0.17],
            [0.44, 0.75, 0.22],
            [1, 0.73, 0.13],
            [0.95, 0.22, 0.13],
          ][k],
        )

      for (let i = 0; i < 5; i++)
        put(
          box,
          x - 8 + i * 4,
          13,
          z,
          4,
          3,
          15,
          i % 2 ? [1, 0.89, 0.62] : [0.89, 0.16, 0.08],
        )
    },
    lamp(x, z) {
      put(box, x, 14, z, 2, 28, 2, [0.15, 0.23, 0.29])
      put(drum, x, 3, z, 5, 6, 5, ink)
      put(drum, x, 29, z, 8, 5, 8, [1.9, 1.55, 0.65])
      put(roof, x, 33, z, 13, 4, 13, ink)
    },
    person(x, z, color) {
      put(box, x, 8, z, 3.6, 6, 3.6, color)
      put(box, x, 12, z, 3, 3, 3, [1, 0.82, 0.63])
    },
    vehicle(x, z, a, bus, night) {
      const w = bus ? 23 : 12
      put(
        box,
        x,
        6,
        z,
        w,
        6,
        8,
        bus ? [0.02, 0.27, 0.84] : [0.93, 0.54, 0.23],
        -a,
      )
      put(box, x, 9, z, w - 3, 2, 7, [0.06, 0.16, 0.26], -a)
      put(box, x, 10.5, z, w - 6, 1.3, 6, [0.92, 0.95, 1], -a)
      if (night) {
        for (const offset of [-2.6, 2.6]) {
          put(
            box,
            x + (Math.cos(a) * w) / 2 - Math.sin(a) * offset,
            7,
            z + (Math.sin(a) * w) / 2 + Math.cos(a) * offset,
            4,
            3,
            2,
            [2, 1.7, 0.89],
            -a,
          )
        }
      }
    },
    water(p, w, h, over) {
      put(
        pool,
        p.x,
        h / 2 + 0.65,
        p.z,
        w,
        h,
        w,
        over ? [0.065, 0.32, 0.66] : [0.26, 0.56, 0.65],
      )
    },
    end() {
      for (const m of groups) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
    },
  }
}
