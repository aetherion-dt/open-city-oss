import assert from 'node:assert/strict'
import { build } from 'esbuild'

const result = await build({
  stdin: {
    contents:
      "export * from './src/analysis';export * from './src/outlook';export * from './src/region'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  write: false,
  format: 'esm',
})
const moduleUrl =
  'data:text/javascript;base64,' +
  Buffer.from(result.outputFiles[0].contents).toString('base64')
for (const key of ['sel', 'dxb', 'sin', 'tyo', 'nyc']) {
  globalThis.location = { hash: '#lab/18//' + key }
  const a = await import(moduleUrl + '#' + key)
  const i = a.address,
    dir = a.direction(i)
  const site = a.exampleSite(i, dir)
  const add = a.proposal(site.x, site.z, site.w, site.d, site.h)
  const date = '2026-12-21'
  const report = a.profile(i, dir, date, site)
  const { rows } = report
  assert.equal(rows.length, a.floors(i))
  assert.equal(report.overlappingShapes, a.overlappingBlocks(add))
  for (const row of rows) {
    const o = a.eye(i, row.floor, dir)
    assert.equal(row.slots.length, 96)
    assert.equal(
      row.before.sunMinutes,
      a.sunshine(o, date, {}, 0, 24, 0.25) * 60,
    )
    if (!row.after) continue
    assert.equal(
      row.after.sunMinutes,
      a.sunshine(o, date, { add }, 0, 24, 0.25) * 60,
    )
    assert.ok(
      row.after.clear <= row.before.clear &&
        row.before.clear <= row.valid &&
        row.valid <= 37,
    )
    assert.ok(row.after.sunMinutes <= row.before.sunMinutes)
    if (row.valid < 19 || row.observerInsideMapGeometry)
      assert.equal(row.after.openPct, null)
  }
  const matches = a.matchingFloors(rows, 60, 120).map((r) => r.floor)
  const csv = a.floorCSV({ ...report, matches, osm: '=1+1' })
  assert.equal(csv.split('\r\n').length, rows.length + 1)
  assert.ok(csv.includes('"\'=1+1"'))
  const [x, , z] = a.eye(i, 1, dir)
  const inside = a.profile(i, dir, date, { ...site, x, z, h: 600 })
  assert.equal(inside.rows[0].after, null)
  assert.ok(!a.matchingFloors(inside.rows, 0, 0).some((r) => r.floor === 1))
  assert.equal(a.inArea(-a.region.width, 0), false)
  if (key === 'sel') {
    assert.ok(report.overlappingShapes > 0)
    assert.equal(matches[0], 26)
    const row = rows[21]
    assert.deepEqual(
      [
        row.before.openPct,
        row.after.openPct,
        row.before.sunMinutes,
        row.after.sunMinutes,
      ],
      [78, 59, 375, 345],
    )
    assert.equal(
      a.profile(i, dir, '2026-06-21', site).rows[21].after.sunMinutes,
      420,
    )
    assert.ok(
      a.buildings.some(
        (b, k) => a.profile(k, 0, date, site).rows[0].valid < 19,
      ),
    )
  }
  console.log(key, rows.length, 'floors verified')
}
