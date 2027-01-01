import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stories,restore,link,record,entry,rate,magnitude,hour,frames,days,toTable} from './model.js'
import campus from './campus.json' with {type:'json'}
import center from './center.json' with {type:'json'}

test('Routes are reproducible for every site, date and hour, even outside survey hours',()=>{
 for(const area of ['campus','center']){
  const n=area==='campus'?3:12
  days(area).forEach((day,i)=>day.hours.forEach((row,t)=>{
   assert.equal(row.length,n)
   for(let place=0;place<n;place++){
    const state={area,day:i,frame:t,place}
    assert.deepEqual(restore(new URLSearchParams(link(state))),state)
    const measured=entry(state)
    assert.equal(rate(state)?.value??null,magnitude(state))
    if(area==='center')assert.equal(!!measured,t<10?place<11:[5,10,11].includes(place))
    else assert.equal(measured.length,4)
   }
  }))
 }
 assert.equal(restore(new URLSearchParams('hour=9999&place=-3')).frame,14)
 assert.equal(restore(new URLSearchParams('area=campus&hour=000&date=0')).frame,0)
 assert.equal(restore(new URLSearchParams('area=other&hour=0')).frame,0)
})
test('Use the city subtotals, preserve unknowns, never sum different survey sites',()=>{
 const scene={area:'center',...stories.center[0]}
 assert.deepEqual(entry(scene).slice(0,2),[2603,3165])
 assert.equal(rate(scene).value,5768)
 assert.equal(rate(scene).old,2696)
 assert.equal(rate(scene).change,3072)
 assert.equal(magnitude({...scene,frame:10}),null)
 assert.equal(magnitude({...scene,place:11}),null)
 assert.equal(toTable(scene.area).trim().split('\r\n').length,376)
 const morning={area:'center',...stories.center[1]}
 assert.deepEqual(entry(morning),[294,113])
 assert.deepEqual(entry(rate(morning).other),[246,424])
 for(const d of record.counts)for(const row of d.hours)for(const r of row){
  if(!r)continue
  assert.ok(r[0]>=0&&r[1]>=0)
  if(r.length===3)for(const side of [0,1])assert.ok(Math.abs(r[2].reduce((s,v)=>s+v[side],0)-r[side])<=2)
 }
})
test('Load is signed, the card compares magnitudes, kW is not power at the electrical meter',()=>{
 const first={area:'campus',...stories.campus[0]}
 assert.equal(hour(first),14)
 assert.equal(entry(first)[3],-543.27)
 assert.equal(rate(first).old,358.097)
 assert.equal(magnitude(first),Math.max(...frames(first).map(r=>Math.abs(r[0][3]))))
 assert.equal(entry({area:'campus',...stories.campus[2]})[3],18.648)
 for(const d of record.energy)for(const row of d.hours)for(const [s,r,f,l] of row){
  assert.ok(Math.abs((s-r)*f*7/6-l)<=.000501)
 }
 assert.equal(toTable('campus').trim().split('\r\n').length,217)
})
test('Approximate campus links each have a single footprint and mapped ID',()=>{
 assert.equal(center.objects,1451)
 assert.equal(campus.objects,375)
 for(const [,id] of record.links){
  assert.equal(campus.masses.filter(m=>m[2]===id).length,1)
  assert.ok(campus.anchors[id].gml)
 }
})
