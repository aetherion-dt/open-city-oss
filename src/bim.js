import * as T from 'three'
import demo from '../data/bim.json'
const colors = {
  IfcController: 0x254366,
  IfcDamper: 0x294a64,
  IfcValve: 0xfd5f51,
  IfcAirTerminal: 0x8ecdf0,
  IfcColumn: 0xc1cddd,
  IfcWall: 0xe6dfcf,
  IfcSlab: 0x657688,
  IfcPlate: 0x85d6fd,
  IfcUnitaryEquipment: 0xffac56,
  IfcPump: 0xf06b74,
  IfcSensor: 0xffed8a,
  IfcPipeSegment: 0x00dbcb,
  IfcDuctSegment: 0x589dfa,
  IfcFurniture: 0xc98f66,
}
const mep = (k) =>
  /Damper|Controller|Duct|Pipe|Flow|Terminal|Unitary|Pump|Sensor|Chiller|Fan|Cable|Boiler|Coil|Valve|Distribution/.test(
    k,
  )
export function bimViewer(camera, controls) {
  const scene = new T.Scene(),
    group = new T.Group(),
    anchor = new T.Group()
  const light = new T.DirectionalLight(0xfff4de, 2.35)
  light.position.set(10, 23, 6)
  scene.add(new T.HemisphereLight(0xe6f6ff, 0xbabfd2, 1.75), light, anchor)
  anchor.add(group)
  scene.background = new T.Color(0x101e2e)
  const grid = new T.GridHelper(160, 80, 0x426073, 0x1b3347)
  grid.position.y = -0.04
  scene.add(grid)
  let selected, model, levels, offset, span, radius
  function pick(obj) {
    if (selected) selected.material.emissive.setHex(0)
    selected = obj
    if (obj) obj.material.emissive.setHex(0x967128)
    return obj?.userData.row
  }
  function load(data = demo) {
    pick(null)
    group.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    group.clear()
    model = data
    const rows = data.objects.slice().sort((a, b) => a.level - b.level)
    levels = [...new Set(rows.map((o) => o.floor))]
    const box = new T.Box3()
    for (const row of rows) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(row.points, 3))
      geo.setIndex(row.faces)
      geo.computeVertexNormals()
      geo.rotateX(-Math.PI / 2)
      geo.computeBoundingBox()
      box.union(geo.boundingBox)
      const glass = /Plate|Window|CurtainWall/.test(row.kind)
      const mat = new T.MeshStandardMaterial({
        color:
          row.label === 'CHW return'
            ? 0xe56974
            : (colors[row.kind] ?? 0x9baebd),
        side: T.DoubleSide,
        roughness: 0.65,
        transparent: glass,
        opacity: glass ? 0.22 : 1,
        depthWrite: !glass,
        flatShading: true,
      })
      const obj = new T.Mesh(geo, mat)
      obj.userData = { row, glass }
      if (row.faces.length < 3000 && !glass) {
        const edges = new T.LineSegments(
          new T.EdgesGeometry(geo, 25),
          new T.LineBasicMaterial({
            color: 0x112131,
            transparent: true,
            opacity: 0.48,
          }),
        )
        obj.add(edges)
      }
      group.add(obj)
    }
    radius = box.getSize(new T.Vector3()).length() * 0.98 + 22
    offset = box.getCenter(new T.Vector3())
    offset.y = box.min.y
    span = Math.max(1, box.max.y - box.min.y)
    group.position.copy(offset).negate()
    return levels
  }
  function filter(floor, services, explode, open) {
    pick(null)
    for (const o of group.children) {
      const { row, glass } = o.userData
      o.visible =
        (!floor || row.floor === floor) &&
        (!services || mep(row.kind)) &&
        (!open || !glass)
      o.position.y = floor
        ? 0
        : ((levels.indexOf(row.floor) * span) / levels.length) * explode
    }
    return group.children.filter((o) => o.visible)
  }
  function fit(list) {
    if (!list.length) return
    anchor.updateMatrixWorld(true)
    const box = new T.Box3()
    for (const obj of list) box.expandByObject(obj)
    const center = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3())
    const distance = Math.max(
      0.2,
      (size.length() * 1.46) / Math.min(1, camera.aspect),
    )
    controls.target.copy(center)
    camera.position
      .copy(center)
      .addScaledVector(new T.Vector3(0.63, 0.71, 0.99).normalize(), distance)
    controls.update()
  }
  function place(city, point, yaw) {
    const host = point ? city : scene
    host.add(anchor)
    anchor.position.set(...(point || [0, 0, 0]))
    anchor.rotation.y = point ? (yaw * Math.PI) / 180 : 0
    if (point) {
      if (!anchor.userData.lit) {
        anchor.add(
          light.clone(),
          new T.HemisphereLight(0xe6f6ff, 0xbabfd2, 1.75),
        )
        anchor.userData.lit = true
      }
    }
    for (const child of anchor.children)
      if (child.isLight) child.visible = !!point
  }
  return {
    scene,
    group,
    load,
    filter,
    fit,
    pick,
    place,
    theme(lightMode) {
      scene.background.setHex(lightMode ? 0xeaf2f6 : 0x101e2e)
      const colors = grid.geometry.attributes.color
      const c = new T.Color(lightMode ? 0xc6d9e3 : 0x1b3347)
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b)
      colors.needsUpdate = true
    },
    get radius() {
      return radius
    },
    get model() {
      return model
    },
    get levels() {
      return levels
    },
  }
}
