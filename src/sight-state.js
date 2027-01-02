// Snapshot coordinates are metres east, south and up in the active city.
// The image mask is north-up, row major, with a dot for each excluded cell.
const check = ok => { if (!ok) throw Error('Invalid camera snapshot') }
function tuple(p,n,limit=50000){
  check(Array.isArray(p) && p.length===n && p.every(a=>Number.isFinite(a)&&Math.abs(a)<=limit))
  return p.slice()
}
const close = (a,b,tol) => a.length===b.length && a.every((n,i)=>Math.abs(n-b[i])<=tol)
export function inspectFrame(raw,map){
  check(typeof raw==='string' && raw.length<=1500000)
  const frame=JSON.parse(raw)
  check(frame?.schema==='field-snapshot/1' && frame.scene==='custom')
  check(frame.axes==='east,south,up' && frame.unit==='m')
  if(!close(tuple(frame.origin,2),map.origin,1e-7) || !close(tuple(frame.bounds,4),map.bounds,.01))
    throw Error('Map mismatch')
  const {w,h,mask}=frame.surface||{}
  check(Number.isInteger(w) && w>0 && w<=256 && Number.isInteger(h) && h>0 && h<=256)
  check(typeof mask==='string' && mask.length===w*h && /^[.0-8]+$/.test(mask))
  check(['A','A+B'].includes(frame.mode) && Number.isFinite(frame.localTime) && frame.localTime>=0 && frame.localTime<=86400)
  const grid={samples:0,visibleA:0,visibleB:0,union:0}
  for(const ch of mask){
    if(ch==='.')continue
    const a=Number(ch)%3===1, b=Math.floor(Number(ch)/3)===1
    grid.samples++
    if(a)grid.visibleA++
    if(b)grid.visibleB++
    if(a||b)grid.union++
  }
  check(Object.keys(grid).every(k=>frame.grid?.[k]===grid[k]))
  check(Array.isArray(frame.cameras) && frame.cameras.length===2)
  const cameras=frame.cameras.map((c,i)=>{
    check(c && c.lens===(i?'ptz':'drone') && typeof c.enabled==='boolean' && c.enabled===(!i || frame.mode==='A+B'))
    check(Array.isArray(c.outline) && c.outline.length===48)
    const pose=tuple([c.yaw,c.tilt,c.hfov],3,360)
    return {position:tuple(c.position,3),outline:c.outline.map(p=>tuple(p,3)),enabled:c.enabled,
      yaw:pose[0],tilt:pose[1],hfov:pose[2],lens:c.lens}
  })
  check(Array.isArray(frame.tracks)&&frame.tracks.length<=100)
  const tracks=frame.tracks.map(track=>{
    check(track && ['person','robot','car','truck','bus','bike'].includes(track.kind))
    check(typeof track.id==='string' && /^[A-Z0-9_-]{1,16}$/.test(track.id))
    check(Number.isFinite(track.yaw)&&Math.abs(track.yaw)<=360)
    check(Array.isArray(track.visibility)&&track.visibility.length===2&&
      track.visibility.every(s=>['in-view','blocked','outside'].includes(s)))
    return {id:track.id,kind:track.kind,position:tuple(track.position,3),
      yaw:track.yaw,visibility:track.visibility.slice()}
  })
  check(new Set(tracks.map(tr=>tr.id)).size===tracks.length)
  return {bounds:map.bounds,grid,surface:{w,h,mask},mode:frame.mode,
    localTime:frame.localTime,cameras,tracks}
}

export function paintGrid(frame,dual,pixels) {
  const {mask,w,h}=frame.surface
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const code=mask[y*w+x]
    const i=((h-1-y)*w+x)*4
    if(code==='.'){ pixels[i+3]=0; continue }
    const a=+code%3,b=dual?Math.floor(+code/3):0
    const color=a===1?b===1?0xaeedea:0x29bba6:b===1?0x6ca9f4:
      a===2||b===2?(x+y)%4===0?0xffbf80:0xdc884a:0x172942
    pixels[i]=color>>16
    pixels[i+1]=(color>>8)&255
    pixels[i+2]=color&255
    pixels[i+3]=a||b?162:110
  }
  return pixels
}
