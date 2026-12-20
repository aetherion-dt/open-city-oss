import * as T from 'three'
// World-space ribbon and marker batches. A faint underlay keeps occluded links traceable.
export function civicLayer(scene) {
  const group = new T.Group()
  scene.add(group)
  const capacity = 155000,
    positions = new Float32Array(capacity * 3),
    colors = positions.slice()
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage),
  )
  geo.setAttribute(
    'tint',
    new T.BufferAttribute(colors, 3).setUsage(T.DynamicDrawUsage),
  )
  for (const ghost of [true, false]) {
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      depthTest: !ghost,
      forceSinglePass: true,
      vertexShader:
        'attribute vec3 tint;varying vec3 c;void main(){c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 c;void main(){gl_FragColor=vec4(c,' +
        (ghost ? '0.095' : '0.86') +
        ');}',
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = ghost ? 18 : 19
    group.add(mesh)
  }
  const sprites = new T.BufferGeometry()
  sprites.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array(15000), 3),
  )
  sprites.setAttribute(
    'shade',
    new T.BufferAttribute(new Float32Array(15000), 3),
  )
  sprites.setAttribute(
    'diameter',
    new T.BufferAttribute(new Float32Array(5000), 1),
  )
  const material = new T.ShaderMaterial({
    uniforms: { resolution: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 shade;attribute float diameter;uniform float resolution;varying vec3 c;
 void main(){c=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(diameter*resolution/gl_Position.w,3.,64.);}`,
    fragmentShader: `varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.15,1.,r);gl_FragColor=vec4(mix(c,vec3(1.),.72*(1.-smoothstep(.1,.38,r))),a);}`,
  })
  const ps = new T.Points(sprites, material)
  ps.frustumCulled = false
  ps.renderOrder = 21
  group.add(ps)
  let count = 0,
    n = 0
  function vertex(x, y, z, c) {
    positions[count * 3] = x
    positions[count * 3 + 1] = y
    positions[count * 3 + 2] = z
    colors.set(c, count++ * 3)
  }
  function quad(x, z, ax, az, bx, bz, c, y = 3) {
    if (count + 6 > capacity) return
    vertex(x, y, z, c)
    vertex(x + ax, y, z + az, c)
    vertex(x + ax + bx, y, z + az + bz, c)
    vertex(x, y, z, c)
    vertex(x + ax + bx, y, z + az + bz, c)
    vertex(x + bx, y, z + bz, c)
  }
  function line(x, z, u, v, w, c, y = 3) {
    const dx = u - x,
      dz = v - z,
      k = w / (2 * Math.max(0.001, Math.hypot(dx, dz)))
    quad(x + dz * k, z - dx * k, dx, dz, -2 * dz * k, 2 * dx * k, c, y)
  }
  function dot(x, z, size, c, y = 6) {
    if (n >= 5000) return
    sprites.attributes.position.setXYZ(n, x, y, z)
    sprites.attributes.shade.setXYZ(n, ...c)
    sprites.attributes.diameter.setX(n++, size)
  }
  function pin(x, z, c) {
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12,
        b = ((i + 1) * Math.PI) / 12
      line(
        x + 10 * Math.cos(a),
        z + 10 * Math.sin(a),
        x + 10 * Math.cos(b),
        z + 10 * Math.sin(b),
        2.6,
        c,
      )
    }
    if (count + 6 <= capacity) {
      vertex(x - 2, 3, z, c)
      vertex(x + 2, 3, z, c)
      vertex(x, 42, z, c)
      vertex(x, 3, z - 2, c)
      vertex(x, 3, z + 2, c)
      vertex(x, 42, z, c)
    }
    dot(x, z, 23, c, 43)
  }
  return {
    line,
    quad,
    dot,
    pin,
    group,
    begin() {
      count = n = 0
    },
    end(height, cam) {
      material.uniforms.resolution.value =
        height * cam.projectionMatrix.elements[5] * 0.5
      for (const [g, size] of [
        [geo, count],
        [sprites, n],
      ]) {
        g.setDrawRange(0, size)
        for (const a of Object.values(g.attributes)) {
          a.clearUpdateRanges()
          if (size) {
            a.addUpdateRange(0, size * a.itemSize)
            a.needsUpdate = true
          }
        }
      }
    },
  }
}
