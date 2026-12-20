import { hipRoof } from './roofline.js'
import { regional } from './region'
import { elevation, finish } from './elevation'
import { roofServices } from './streetscape'
import { finishes } from './materials'
import { tiers, spaced } from './district'
import * as T from 'three'

// Landmark rooflines and air handling units are procedural, separate from the map.
export function roofs(map, grove, mat, project) {
  let seed = 269
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const boxes = [],
    m = new T.Matrix4(),
    axis = new T.Vector3(0, 1, 0)
  let pad = 0
  function box(x, y, z, w, h, l, theta, type) {
    boxes.push([x, pad + y + h / 2, z, w, h, l, theta, type])
  }
  for (const building of map.b) {
    pad = building.ground || 0
    const [id, name, x, z, height, min, , p, part, , , area] = building
    if (regional && hipRoof(building)) continue
    const levels = tiers(building)
    const h = levels[0][0]
    if (
      h < (building.ground != null ? 4.5 : 6) ||
      min > 30 ||
      (map.j.length > 0 && Math.hypot(x + 25, z) < 80) ||
      Math.hypot(x, z) > 1160
    )
      continue
    const [material, tint, spacing] = elevation(building)
    const arab = /Palace|Souk Al Bahar|Old Town/.test(name)
    const large = area > 1700 && h < 65
    const opera = name === 'Dubai Opera'
    const mall = name === 'The Dubai Mall'
    // Give each recessed tier its own coping and screen of vertical blades.
    for (let level = 1; level < levels.length; level++) {
      const [top, ring] = levels[level],
        base = levels[level - 1][0]
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length
        const dx = ring[j] - ring[i],
          dz = ring[j + 1] - ring[i + 1]
        const d = Math.hypot(dx, dz),
          angle = -Math.atan2(dz, dx)
        if (d < 0.3) continue
        box(
          ring[i] + dx / 2,
          top - 0.8,
          ring[i + 1] + dz / 2,
          d + 0.1,
          0.84,
          0.84,
          angle,
          level === 1 ? 1 : 2,
        )
        for (let u = 1.2; u < d; u += 2.8)
          box(
            ring[i] + (dx * u) / d,
            base,
            ring[i + 1] + (dz * u) / d,
            0.36,
            top - base,
            1.2,
            angle,
            1,
          )
      }
    }
    const coords = []
    for (let i = 0; i < p.length; i += 2)
      coords.push(new T.Vector2(p[i], p[i + 1]))
    let xmin = Infinity,
      xmax = -Infinity,
      zmin = Infinity,
      zmax = -Infinity
    let longest = 0,
      orientation = 0
    for (let i = 0; i < coords.length; i++) {
      const a = coords[i],
        b = coords[(i + 1) % coords.length],
        d = a.distanceTo(b)
      xmin = Math.min(xmin, a.x)
      zmin = Math.min(zmin, a.y)
      xmax = Math.max(xmax, a.x)
      zmax = Math.max(zmax, a.y)
      if (d < 2) continue
      const angle = -Math.atan2(b.y - a.y, b.x - a.x)
      box(
        (a.x + b.x) / 2,
        h,
        (a.y + b.y) / 2,
        d + 0.22,
        arab ? 1.48 : h < 6 ? 0.42 : 1.06,
        0.55,
        angle,
        arab ? 1 : 0,
      )
      if (d > longest) {
        longest = d
        orientation = angle
      }
      const slab = (u, y, w, height, depth, kind) =>
        box(
          a.x + (b.x - a.x) * u,
          y,
          a.y + (b.y - a.y) * u,
          w,
          height,
          depth,
          angle,
          kind,
        )
      // Recessed bays with projecting side walls and a shaded roof canopy.
      if (
        d > 12 &&
        h > 15 &&
        h <= 65 &&
        !part &&
        min < 1 &&
        material === finish.terrace &&
        boxes.length < 69000
      ) {
        const bays = Math.min(7, Math.floor(d / 6))
        for (let k = 0; k < bays; k += 2) {
          const u = (k + 0.5) / bays
          const width = (d / bays) * 0.86
          for (const sign of [-1, 1])
            slab(
              u + (sign * width) / (2 * d),
              spacing,
              0.17,
              h - spacing,
              2.9,
              1,
            )
          for (let y = 2 * spacing; y < h - 1.5; y += spacing) {
            slab(u, y, width, 0.19, 3.1, 1)
            slab(u, y + 0.19, width, 0.91, 2.92, 3)
            slab(u, y + 1.1, width, 0.08, 3, 0)
          }
          slab(u, h + 0.12, width + 0.43, 0.23, 3.6, 0)
        }
      }
      // Spandrels and shop canopies have actual depth, including their
      // cast shadow. Skip short segments on articulated or curved facades.
      if (
        h >= 9 &&
        h <= 65 &&
        d > 8 &&
        !part &&
        min < 1 &&
        boxes.length < 85000
      ) {
        const ribCount = Math.ceil(d / 6.6)
        const style = Math.abs(Math.sin(x + z))
        if (style > 0.45) {
          for (let j = 0; j < ribCount; j++)
            slab((j + 0.5) / ribCount, 4, 0.32, h - 4, 1.04, 0)
        } else {
          const step = spacing
          for (let j = step * 2; j < h - 0.3; j += step)
            slab(0.5, j, d, 0.21, 1.24, 1)
        }
        slab(0.5, 4.35, d * 0.91, 0.26, 3.48, style > 0.55 ? 0 : 1)
        slab(0.5, 4.2, d * 0.9, 0.08, 3.25, 2)
        slab(0.5, h - 0.34, d, 0.21, 1.18, 1)
      }
      if (h > 65 && d > 6 && Math.hypot(x, z) < 1100) {
        const glassHotel = material === finish.marina
        const style =
          material === finish.terrace
            ? tint < 0.51
              ? 1
              : 2
            : material === finish.stone
              ? 3
              : 0
        if (glassHotel) {
          for (let k = 1; k < 55; k++) slab(0.5, (k * h) / 55, d, 0.18, 0.54, 0)
          for (let k = 0; k <= d; k += 2.65) slab(k / d, 0, 0.14, h, 0.58, 1)
          continue
        }
        if (style === 1 || style === 2) {
          const span = style === 1 ? 0.95 : 0.56
          const storey = spacing
          for (let floor = storey * 2; floor < h - 2; floor += storey) {
            const pos = style === 1 ? 0.5 : 0.5 + 0.17 * Math.sin(floor * 0.087)
            slab(pos, floor, d * span, 0.36, 3.1, 1)
            slab(pos, floor + 0.36, d * span, 0.77, 2.85, 3)
            slab(pos, floor + 1.13, d * span, 0.09, 2.95, 0)
            if (d > 13 && boxes.length < 83000) {
              const offset = ((Math.round(floor / storey) % 3) - 1) * 0.14
              slab(
                pos + offset,
                floor + 0.31,
                Math.min(2.45, d * 0.14),
                0.49,
                3.16,
                7,
              )
              slab(
                pos + offset,
                floor + 0.8,
                Math.min(2.21, d * 0.13),
                0.39,
                3.02,
                8,
              )
            }
          }
        } else {
          // Deep fins catch the sun on the street elevation.
          const count = Math.max(2, Math.ceil(d / 6))
          for (let k = 0; k < count; k++)
            slab(
              (k + 0.5) / count,
              4,
              style === 0 ? 0.67 : 1.23,
              h - 4,
              2.1,
              style === 0 ? 0 : 1,
            )
          for (let y = 18; y < h - 1; y += 43) slab(0.5, y, d, 0.94, 2.4, 0)
        }
        slab(0.5, h - 2.2, d, 0.45, 1.65, 2)
      }
      if (opera) {
        // Concentric roof ribs use the mapped opera perimeter.
        for (let k = 1; k <= 6; k++) {
          const r = 1 - k * 0.12
          box(
            x + ((a.x + b.x) / 2 - x) * r,
            h + 0.36 * k,
            z + ((a.y + b.y) / 2 - z) * r,
            d * r + 0.18,
            0.46,
            0.64,
            angle,
            k === 1 || k === 6 ? 2 : 1,
          )
          box(
            x + ((a.x + b.x) / 2 - x) * r,
            h,
            z + ((a.y + b.y) / 2 - z) * r,
            d * r + 0.2,
            0.36 * k,
            5.8,
            angle,
            4,
          )
        }
        for (let u = 0; u < d; u += 3.4) slab(u / d, 1, 0.37, h - 1, 1.5, 1)
      }
      if (arab && d > 10) {
        for (let j = 0; j < d; j += 13) {
          const xx = a.x + ((b.x - a.x) * j) / d,
            zz = a.y + ((b.y - a.y) * j) / d
          box(xx, h - 0.6, zz, 4.3, 3.6, 4.3, angle, 1)
          box(xx, h + 3, zz, 4.8, 0.4, 4.8, angle, 2)
          box(xx, h + 3.4, zz, 3.3, 0.16, 3.3, angle, 0)
        }
      }
    }
    function inside(x, z) {
      let odd = false
      for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
        const a = coords[i],
          b = coords[j]
        if (
          a.y > z != b.y > z &&
          x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x
        )
          odd = !odd
      }
      return odd
    }
    if (opera || height > h) continue
    if (mall) {
      // Stagger clerestories and avoid overhanging the mall perimeter.
      for (let a = xmin + 24; a < xmax; a += 44)
        for (let b = zmin + 18; b < zmax; b += 32) {
          if (
            ![-17, 17].every((dx) =>
              [-9, 9].every((dz) => inside(a + dx, b + dz)),
            )
          )
            continue
          if (random() < 0.38) continue
          box(a, h, b, 31, 1.2, 14, 0, 0)
          box(a, h + 1.2, b, 29, 1.45, 12, 0, 4)
          for (let u = -14; u <= 14; u += 3.5)
            box(a + u, h + 1.2, b, 0.35, 1.6, 12.6, 0, 1)
        }
    }
    if (h < 6) {
      if (inside(x, z) && area > 110 && tint > 0.19) {
        box(x, h, z, 3.6, 0.34, 2.2, orientation, 0)
        box(x, h + 0.34, z, 3.2, 0.52, 1.85, orientation, tint > 0.53 ? 5 : 1)
        box(x, h + 0.86, z, 0.18, 0.08, 1.91, orientation, 0)
      }
      continue
    }
    if (!part && min < 1 && h < 190 && !arab && !mall && boxes.length < 95000)
      roofServices({ x, z, h, area, inside, angle: orientation, box })
    const delta = arab ? 11 : large ? 20 : 10
    for (let x = xmin + 4; x < xmax - 2; x += delta)
      for (let z = zmin + 4; z < zmax - 2; z += delta) {
        if (random() > (arab ? 0.33 : large ? 0.16 : 0.24) || !inside(x, z))
          continue
        let H = (arab ? 2.7 : large ? 2 : 3.4) * random() + 1.2,
          w = arab ? 5 : 3 + random() * 2
        box(x, h, z, w, H, w * 0.84, 0, arab ? 1 : 0)
        box(x, h + H, z, w + 0.5, 0.25, w * 0.84 + 0.5, 0, arab ? 2 : 1)
        if (!arab) box(x, h + H + 0.25, z, w * 0.59, 0.15, w * 0.45, 0, 0)
      }
  }
  pad = 0
  // Place fins on the mapped upper rings, independent of analysis geometry.
  for (const [id, , x, z, top, base, , ring] of map.b) {
    const seoul = ['635073469', '635073470', '635073462'].includes(id)
    const dubai =
      id.startsWith('137') && top > 380 && Math.hypot(x + 25, z) < 86
    if (!seoul && !dubai) continue
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length,
        dx = ring[j] - ring[i],
        dz = ring[j + 1] - ring[i + 1]
      const length = Math.hypot(dx, dz)
      if (length < 0.6) continue
      const angle = -Math.atan2(dz, dx)
      const foot = Math.max(base, seoul ? 407 : top - 42)
      for (let t = 0; t < length; t += seoul ? 2.15 : 2.6)
        box(
          ring[i] + (dx * t) / length,
          foot,
          ring[i + 1] + (dz * t) / length,
          0.21,
          top - foot,
          0.95,
          angle,
          0,
        )
      for (const drop of [0, 1.4, 4.5])
        box(
          ring[i] + dx / 2,
          top - drop - 0.22,
          ring[i + 1] + dz / 2,
          length + 0.1,
          0.22,
          1.05,
          angle,
          drop === 1.4 ? 2 : 0,
        )
    }
  }
  const deck = map.b.find((b) => b[0] === '116800998')
  if (deck) {
    const p = deck[7]
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length,
        dx = p[j] - p[i],
        dz = p[j + 1] - p[i + 1]
      for (const [y, h, l, kind] of [
        [193, 0.58, 1.1, 2],
        [202, 1.2, 1.3, 1],
        [207, 1.35, 0.45, 3],
      ])
        box(
          p[i] + dx / 2,
          y,
          p[i + 1] + dz / 2,
          Math.hypot(dx, dz) + 0.2,
          h,
          l,
          -Math.atan2(dz, dx),
          kind,
        )
    }
  }
  // Waterfront kerbs, rails, lamps and date palms. Keep lamp spacing in
  // sync with the light sprites. The closed shoreline winds around the lake.
  const palms = []
  for (const p of map.s) {
    let area = 0
    for (let j = 2; j < p.length; j += 2)
      area += p[j - 2] * p[j + 1] - p[j] * p[j - 1]
    for (let j = 2; j < p.length; j += 2) {
      const dx = p[j] - p[j - 2],
        dz = p[j + 1] - p[j - 1]
      const d = Math.hypot(dx, dz),
        angle = -Math.atan2(dz, dx)
      const x = p[j] - dx * 0.5,
        z = p[j + 1] - dz * 0.5
      if (d < 0.1) continue
      box(x, 0, z, d + 0.3, 0.74, 4, angle, 1)
      const side = (Math.sign(area) * 1.68) / d
      box(x - dz * side, 1.49, z + dx * side, d + 0.07, 0.15, 0.19, angle, 1)
    }
    spaced(p, 3, (x, z, nx, nz) => {
      const side = Math.sign(area) * 1.68
      box(x - nx * side, 0.72, z - nz * side, 0.14, 0.84, 0.14, 0, 0)
    })
    spaced(p, 12, (x, z) => {
      box(x, 0.73, z, 0.18, 4, 0.18, 0, 0)
      box(x, 4.73, z, 0.47, 0.57, 0.47, 0, 2)
    })
    spaced(p, 14, (x, z, nx, nz) => {
      const side = Math.sign(area) * 4.1
      x += nx * side
      z += nz * side
      const h = 5.3 + random() * 3.2
      box(x, 0, z, 0.48, h, 0.48, 0, 0)
      palms.push([x, h, z, random() * Math.PI])
    })
  }
  // A drooping, tapered blade on each side of the midrib.
  const positions = [],
    indices = []
  for (let k = 0; k < 16; k++) {
    const angle = k * 2.4,
      r = 2.7 + (k % 3) * 0.55
    const u = Math.cos(angle),
      v = Math.sin(angle)
    for (let i = 0; i <= 5; i++) {
      const t = i / 5,
        w = 0.39 * Math.sin(Math.PI * t)
      const start = positions.length / 3
      for (let side = -1; side <= 1; side++) {
        positions.push(
          u * t * r + v * w * side,
          t * (4.6 - t * (4 + (k % 4))) - Math.abs(side) * w * 0.57,
          v * t * r - u * w * side,
        )
        const j = start + side + 1
        if (i && side < 1) indices.push(j - 3, j, j + 1, j - 3, j + 1, j - 2)
      }
    }
  }
  const fronds = new T.BufferGeometry()
  fronds.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  fronds.setIndex(indices)
  fronds.computeVertexNormals()
  const crowns = new T.InstancedMesh(
    fronds,
    mat(
      `varying vec3 pt,N;
    void main(){N=mat3(instanceMatrix)*normal;pt=(instanceMatrix*vec4(position,1.)).xyz;
    pt.xz+=vec2(.19,.08)*length(position.xz)*sin(clock*1.42+pt.x*.23+pt.z*.21)*.21;
    pt.y*=smoothstep(.54,1.,rise);gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      project +
        `varying vec3 pt,N;
    void main(){
     vec3 c=vec3(.085,.165,.08)*(.5+.85*haze())+vec3(.27,.24,.08)*abs(dot(sun,N))*haze();
     gl_FragColor=vec4(facade(pt,fog(c,pt),.85),1.);
    }`,
      { side: T.DoubleSide },
    ),
    palms.length,
  )
  palms.forEach(([x, h, z, turn], i) =>
    crowns.setMatrixAt(i, m.makeRotationY(turn).setPosition(x, h, z)),
  )
  crowns.frustumCulled = false
  grove.add(crowns)
  const ob = new T.InstancedMesh(
    new T.BoxGeometry(),
    mat(
      `varying vec3 pt,N;varying float kind;
 void main(){pt=(instanceMatrix*vec4(position,1.)).xyz;pt.y*=smoothstep(.54,1.,rise);N=normalize(mat3(instanceMatrix)*normal);kind=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
      project +
        finishes +
        `varying vec3 pt,N;varying float kind;
 void main(){vec3 c=kind<.5?vec3(.39,.42,.46):vec3(.86,.73,.57);
 float a=max(0.,dot(sun,N));
 c*=vec3(.51,.58,.73)*(.23+haze()*.62)+a*vec3(1.,.68,.39)*haze();
 c*=mix(.66,1.,lighting(pt+N*.45));
 vec2 coords=abs(N.y)>.5?pt.xz:vec2(dot(pt.xz,vec2(N.z,-N.x)),pt.y);
 c*=plaster(coords);
 c+=vec3(.11,.073,.04)*exp(-pt.y*.056)*(1.-max(day,0.));
 if(kind>1.5&&kind<2.5)c+=vec3(1.,.65,.28)*.81*(1.-max(0.,day));
 if(kind>2.5)c=vec3(.056,.135,.193)*(.55+.58*haze())+vec3(.19,.23,.25)*a;
 if(kind>3.5&&kind<4.5)c+=vec3(1.,.65,.31)*(.25+.39*noise(pt.xz*.07))*(1.-max(0.,day));

 if(kind<.5 || (kind>2.5 && kind<3.5)){
   vec3 V=normalize(cameraPosition-pt);
   vec3 R=reflect(-V,N);
   float F=pow(1.-clamp(dot(N,V),0.,1.),5.);
   float metal=1.-step(.5,kind);
   vec3 env=mix(vec3(.036,.065,.082),horizon(R),smoothstep(-.28,.22,R.y));
   c=mix(c,env*mix(vec3(.56,.81,.93),vec3(.81,.75,.68),metal),.16+.48*F);
   c+=vec3(1.,.75,.48)*haze()*a*pow(max(0.,dot(R,sun)),mix(170.,38.,metal));
 }
 if(kind>4.5){
   vec3 ray=reflect(normalize(pt-cameraPosition),N);
   c=vec3(.068,.16,.23)+vec3(.22,.35,.39)*haze()*max(.0,ray.y);
   c+=vec3(.91,.57,.28)*pow(max(.0,dot(ray,sun)),27.)*.74*haze();
   c+=vec3(.65,.4,.19)*(1.-max(day,0.))*.32;
   if(kind>5.5)c=vec3(.12,.15,.17)*(.66+.27*cos(26.*pt.z))*(.3+.7*haze());
 }
 if(kind>6.5)c=kind>7.5?mix(vec3(.053,.145,.05),vec3(.24,.39,.13),noise(pt.xz*5.))*(.41+.62*haze()):vec3(.39,.235,.174)*(.49+.6*haze());
 gl_FragColor=vec4(facade(pt,fog(c,pt),.96),1.);}`,
    ),
    boxes.length,
  )
  boxes.forEach(([x, y, z, w, h, l, angle, type], i) => {
    m.makeRotationAxis(axis, angle)
      .scale(new T.Vector3(w, h, l))
      .setPosition(x, y, z)
    ob.setMatrixAt(i, m)
    ob.setColorAt(i, new T.Color(type, 0, 0))
  })
  ob.frustumCulled = false
  grove.add(ob)
  return ob
}

export function solar(renderer, city, roofs, U, far) {
  const target = new T.WebGLRenderTarget(4096, 4096, {
    depthTexture: new T.DepthTexture(4096, 4096),
  })
  const camera = new T.OrthographicCamera(-1600, 1600, 1050, -540, 1, 7200)
  const casters = new T.Scene()
  const mat = new T.MeshDepthMaterial({ side: T.DoubleSide })
  const mass = new T.Mesh(
    city.geometry,
    new T.ShaderMaterial({
      uniforms: { omitted: U.omitted },
      side: T.DoubleSide,
      vertexShader: `uniform float omitted; attribute vec4 meta; void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      if(abs(meta.z-omitted)<.25)gl_Position=vec4(2.,2.,2.,1.);
    }`,
      fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
    }),
  )
  const details = roofs.clone()
  details.material = mat
  const extra = new T.Mesh(new T.BoxGeometry(), mat)
  // Only visual overview shots cast the generalized context onto nearby
  // streets. Share the instance buffers and skip child vegetation.
  let perimeter
  if (far) {
    perimeter = new T.InstancedMesh(far.geometry, mat, 0)
    perimeter.instanceMatrix = far.instanceMatrix
    perimeter.count = far.count
    perimeter.frustumCulled = false
    casters.add(perimeter)
  }
  casters.add(mass, details, extra)
  function draw(block, study = false) {
    camera.bottom = study ? -1650 : -540
    camera.top = study ? 1650 : 1050
    camera.updateProjectionMatrix()
    camera.position.copy(U.sun.value).multiplyScalar(3500)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    if (perimeter)
      perimeter.visible = far.visible && !block && U.omitted.value < 0
    details.visible = U.omitted.value < 0
    extra.visible = !!block
    if (block) {
      extra.position.copy(block.position)
      extra.scale.copy(block.scale)
    }
    renderer.setRenderTarget(target)
    renderer.render(casters, camera)
    renderer.setRenderTarget(null)
    U.sunDepth.value = target.depthTexture
    U.lightVP.value.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    )
  }
  draw()
  return draw
}
