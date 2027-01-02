import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cameraMap, localPoint } from '../src/camera-map.js'

const model = {
  lat:0,lon:1,width:200,map:{
    b:[['a','A',0,0,12,2,0,[-4,-2,4,-2,4,2,-4,2,-4,-2]],['b','B',22,0,8,0,0,[20,-2,24,1,22,3]]],
    t:[[7,[-30,0,30,0]],[8,[0,-30,0,30]],[5,[-4,-12,4,-12]]]
  }
}
const pack=cameraMap(model,{width:20})
assert.equal(pack.buildings.length,1)
assert.equal(pack.buildings[0][1].length,4)
assert.equal(pack.buildings[0][3],2)
assert.deepEqual(pack.roads,[[7,[[-10,0],[10,0]]],[8,[[0,-10],[0,10]]]])
assert.deepEqual(localPoint(model,1.001,.001),[111.32,-111.32])
assert.equal(cameraMap(model,{width:20,center:[25,0]}).buildings.length,1)
assert.throws(()=>cameraMap(model,{width:NaN}))
assert.throws(()=>localPoint(model,Infinity,0))
for (const id of ['tyo','sel','nyc','sf','sin']) {
  const region=JSON.parse(readFileSync(new URL('../data/'+id+'.json',import.meta.url)))
  const before=JSON.stringify(region.map)
  const out=cameraMap(region,{center:region.map.b[0].slice(2,4)})
  assert.ok(out.buildings.length)
  assert.equal(JSON.stringify(region.map),before)
  assert.deepEqual(JSON.parse(JSON.stringify(out)).bounds,out.bounds)
}
console.log('Camera maps · geometry, clipping, axes and five cities passed')

import { inspectFrame, paintGrid } from '../src/sight-state.js'
const sample={
  schema:'field-snapshot/1',scene:'custom',axes:'east,south,up',unit:'m',mode:'A+B',localTime:3,
  origin:pack.origin,bounds:pack.bounds,grid:{samples:5,visibleA:2,visibleB:2,union:3},
  surface:{w:3,h:2,mask:'.13402'},
  cameras:['drone','ptz'].map(lens=>({lens,position:[1,1,12],yaw:35,tilt:20,hfov:72,
    outline:Array.from({length:48},()=>[1,2,0]),enabled:true})),
  tracks:[{kind:'robot',id:'R01',position:[0,0,0],yaw:20,visibility:['in-view','blocked']}]
}
const payload=JSON.stringify(sample)
const frame=inspectFrame(payload,pack)
const dual=paintGrid(frame,true,new Uint8Array(24))
const single=paintGrid(frame,false,new Uint8Array(24))
assert.equal(dual[15],0) // The excluded northwest pixel becomes the start of the last texture row.
assert.equal(dual[19],162)
assert.equal(dual[23],162)
assert.equal(single[23],110)
assert.equal(frame.tracks[0].id,'R01')
assert.throws(()=>inspectFrame(payload,cameraMap(model,{center:[9,0],width:20})),/Map mismatch/)
assert.throws(()=>inspectFrame(payload,{...pack,origin:[1.01,0]}),/Map mismatch/)
for(const change of [
  {schema:'other'},{unit:'mm'},{scene:'campus'},{mode:'A'},{bounds:[]},{localTime:-1},
  {surface:{...sample.surface,mask:'8....a'}},{grid:{...frame.grid,union:6}},
  {tracks:[{...sample.tracks[0],id:'<button>'}]},{tracks:sample.tracks.concat(sample.tracks)},
  {cameras:[]},{cameras:[...sample.cameras.slice(0,1),{...frame.cameras[1],position:null}]}
])assert.throws(()=>inspectFrame(JSON.stringify({...sample,...change}),pack))
console.log('Coverage frame · matching region and bounds, row order, visibility and validation passed')
