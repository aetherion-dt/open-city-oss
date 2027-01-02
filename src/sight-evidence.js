import { transitCrop,tile } from './sight-engine.js'
import { words as w } from './locale.js'

const small=(tag,cls)=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  return e
}
const limit=(v,a,b)=>Math.max(a,Math.min(v,b))
function filming(clip,trace,frame,paint){
  const bytes=atob(clip)
  const buffer=new Uint8Array(bytes.length)
  for(let i=0;i<buffer.length;i++)buffer[i]=bytes.charCodeAt(i)
  const url=URL.createObjectURL(new Blob([buffer],{type:'video/mp4'}))
  const movie=small('video')
  movie.muted=true;movie.playsInline=true;movie.preload='auto'
  const rewind=new Map()
  let pending=-1,next=-1,closed=false,failed=false
  function pump(){
    if(failed||closed||pending>=0||next<0||movie.seeking||movie.readyState<2)return
    const i=[0,1,2,3,4,5,6,-1].map(j=>next+j)
      .find(i=>i>=0&&i<(trace.depot?trace.depot.marks[0].length:trace.marks.length)&&!rewind.has(i))
    if(i==null)return
    pending=i
    movie.currentTime=trace.startTime+i/10+.009
  }
  function error(){
    if(closed)return
    failed=true
    frame.dataset.failed='true'
    paint()
  }
  movie.onloadeddata=pump
  movie.onerror=error
  movie.onseeked=async()=>{
    if(closed||pending<0)return
    const i=pending
    try{
      if(Math.abs(movie.currentTime-trace.startTime-i/10)>.035)throw Error('Timestamp mismatch')
      const pic=await createImageBitmap(movie)
      if(closed){pic.close();return}
      if(rewind.size>=11){
        const oldest=[...rewind.keys()].sort((a,b)=>Math.abs(b-next)-Math.abs(a-next))[0]
        rewind.get(oldest).close();rewind.delete(oldest)
      }
      rewind.set(i,pic)
      pending=-1
      if(i===next)paint()
      pump()
    }catch{error()}
  }
  movie.src=url
  return {
    get(i){next=i;pump();return rewind.get(i)},
    dispose(){
      closed=true
      movie.pause();movie.removeAttribute('src');movie.load()
      URL.revokeObjectURL(url)
      for(const img of rewind.values())img.close()
    }
  }
}
function samples(trace,canvas,paint){
  const cache=new Map()
  let requested=-1
  function load(index){
    if(cache.has(index)||!trace.clip.A[index])return
    const image=new Image()
    image.onload=()=>{if(index===requested&&image===cache.get(index))paint()}
    image.onerror=()=>{canvas.dataset.failed='true'}
    image.src=trace.clip.A[index]
    cache.set(index,image)
    while(cache.size>14){
      const far=[...cache.keys()].sort((a,b)=>Math.abs(b-requested)-Math.abs(a-requested))[0]
      cache.delete(far)
    }
  }
  return {
    get(index){
      requested=index
      for(let i=0;i<6;i++)load(index+i)
      const image=cache.get(index)
      return image?.naturalWidth?image:null
    },
    dispose(){cache.clear();requested=-1}
  }
}
function series(track){
  const v=track.samples
  return v.map(([time],i)=>{
    const a=v[Math.max(i-2,0)],b=v[Math.min(i+2,v.length-1)]
    return [time,3.6*Math.hypot(b[1]-a[1],b[2]-a[2])/Math.max(.001,b[0]-a[0])]
  })
}
function plot(ctx,points,x,y,xScale,yScale,at){
  ctx.beginPath()
  for(const [u,v]of points){
    if(u>at)break
    ctx.lineTo(x+u*xScale,y-v*yScale)
  }
  ctx.stroke()
}

export function evidence({trace,clip},pick,seek){
  const root=small('section'),toolbar=small('div'),caption=small('strong'),toggle=small('button')
  root.setAttribute('translate','no')
  root.id='sEvidence'
  const canvas=small('canvas'),text=small('p')
  canvas.width=960;canvas.height=(clip||trace.clip)?540:344
  canvas.setAttribute('role','img')
  toggle.id='sLarge'
  toolbar.append(caption,toggle)
  root.append(toolbar,canvas,text)
  const ctx=canvas.getContext('2d',{alpha:false})
  const aerial=trace.id==='chicago'
  const junction=trace.id==='songdo'
  let eye=0
  let tick=0,focus='',marks=[],last=-1
  const trackMap=new Map(trace.tracks.map(p=>[p.id,clip||aerial?p:series(p)]))
  function video(){
    const pic=movie.get(tick)
    marks=[]
    if(!pic){
      if(last!==tick)ctx.clearRect(0,0,960,540)
      caption.textContent=canvas.dataset.failed?w('녹화본 재생 불가','Video unavailable','録画を再生できません'):w('영상 맞추는 중','Syncing video','映像を同期中')
      text.textContent=''
      canvas.removeAttribute('data-frame')
      return
    }
    last=tick
    canvas.dataset.frame=String(tick)
    if(trace.crossing){
      const box=trace.marks[tick][focus]
      const wide=root.classList.contains('wide')
      const estimated=trace.crossing.robot[trace.crossing.frame[tick]-trace.crossing.first]
      const ref=box||(focus==='R01'?estimated.slice(0,4).map(n=>n/2):null)
      const scale=wide||!ref?1:focus==='R01'?2.65:1.6
      const width=960/scale,height=540/scale
      const x=scale>1?limit((ref[0]+ref[2]-width)/2,0,960-width):0
      const y=scale>1?limit((ref[1]+ref[3]-height)/2,0,540-height):0
      const ratio=pic.width/960
      ctx.drawImage(pic,x*ratio,y*ratio,width*ratio,height*ratio,0,0,960,540)
      for(const [id,bounds]of Object.entries(trace.marks[tick])){
        const [a,b,c,d]=bounds.map((v,j)=>scale*(v-(j%2?y:x)))
        if(a>960||b>540||c<0||d<0)continue
        marks.push({id,x:(a+c)/2,y:(b+d)/2,a,b,c,d})
        ctx.lineWidth=id===focus?5:3;ctx.strokeStyle=id===focus?'#ffbc5f':'#64e8de'
        ctx.strokeRect(a,b,c-a,d-b)
      }
      const missed=focus==='R01'&&!box
      caption.textContent=w('차량 A · 실사','Dashcam A','車載 A・実写')+' '+(tick/10).toFixed(1)+'s'
      text.textContent=missed?w('자동 추적 끊김 · 3D는 추정','Track lost · 3D estimated','追跡中断・3Dは推定'):
        box?focus+' · '+w('영상 추적','In footage','映像追跡'):w('관측 없음','No detection','検出なし')
      return
    }
    if(trace.depot){
      const [ox,oy]=tile(eye)
      const [x,y,width,height]=root.classList.contains('wide')?[0,0,960,540]:transitCrop(trace,eye,tick)
      ctx.drawImage(pic,ox+x,oy+y,width,height,0,0,960,540)
      for(const [id,box]of Object.entries(trace.depot.marks[eye][tick])){
        const [a,b,c,d]=box.map((v,j)=>j%2?(v-y)*540/height:(v-x)*960/width)
        marks.push({id,x:(a+c)/2,y:(b+d)/2,a,b,c,d})
        if(eye===1&&id==='P01')ctx.setLineDash([9,7])
        ctx.lineWidth=9;ctx.strokeStyle='#162932';ctx.strokeRect(a,b,c-a,d-b)
        ctx.lineWidth=5;ctx.strokeStyle=id===focus?'#ffc163':'#70ffdf';ctx.strokeRect(a,b,c-a,d-b)
        ctx.setLineDash([])
      }
      caption.textContent=[w('드론 추적','Drone','ドローン'),w('길 건너','Roadside','道路向かい'),w('승강장 안','Platform','乗り場')][eye]+' · '+(tick/10).toFixed(1)+'s'
      text.textContent=eye===1?w('점선은 투영한 위치','Dashes show projection','点線は投影位置'):
        eye===2?w('승강장 고정 카메라','Fixed platform camera','乗り場の固定カメラ'):w('버스 지붕 추적','Bus roof track','バスの屋根を追跡')
      canvas.dataset.lens=eye
      return
    }
    if(junction)root.classList.remove('sVehicle')
    if(junction&&['P01','P02','R01'].includes(focus)&&root.classList.contains('wide')){
      const [x,y,wid,h]=trace.walkCrop
      ctx.drawImage(pic,x-2560,720+y-572,wid,h,0,0,960,540)
      for(const id of ['P01','P02']){
        const box=trace.marks[tick][id]
        if(!box)continue
        const [a,b,c,d]=box.map((k,j)=>j%2?(4*k-y)*540/h:(4*k-x)*960/wid)
        marks.push({id,x:(a+c)/2,y:(b+d)/2,a,b,c,d})
        ctx.strokeStyle='#062a3a';ctx.lineWidth=10;ctx.strokeRect(a,b,c-a,d-b)
        ctx.strokeStyle='#55ffdf';ctx.lineWidth=5;ctx.strokeRect(a,b,c-a,d-b)
        ctx.fillStyle='#082a39';ctx.fillRect(a,b-52,95,52);ctx.font='bold 34px system-ui'
        ctx.fillStyle='#aaffec';ctx.fillText(id,a+12,b-13)
      }
      caption.textContent=w('송도 · 보도','Songdo · Sidewalk','松島・歩道')+' '+(tick/10).toFixed(1)+'s'
      text.textContent=marks.length?w('보행자 영상 · 로봇은 가상','Recorded person · Robot simulated','歩行者は実写・ロボットは仮想'):
        w('보행자 위치 미확인','No confirmed pedestrian position','歩行者の位置不明')
      return
    }
    if(junction)ctx.drawImage(pic,0,0,1280,720,0,0,960,540)
    else ctx.drawImage(pic,0,0,960,540)
    if(aerial){
      const tr=trackMap.get(focus)
      const candidate=tr&&tr.doubt!=null&&tick*.1001>=tr.doubt
      for(const [id,[u,v]]of Object.entries(trace.marks[tick])){
        const x=u*.75,y=v*.75
        const chosen=id===focus
        marks.push({id,x,y,a:x-7,b:y-7,c:x+7,d:y+7})
        ctx.beginPath();ctx.arc(x,y,chosen?19:11,0,Math.PI*2)
        ctx.lineWidth=chosen?9:6;ctx.strokeStyle='#112234c0';ctx.stroke()
        ctx.lineWidth=chosen?5:3;ctx.strokeStyle=chosen?'#ffd664':'#73ffeb'
        if(chosen&&candidate)ctx.setLineDash([10,7])
        ctx.stroke();ctx.setLineDash([])
      }
      const active=marks.find(v=>v.id===focus)
      if(active){
        ctx.font='bold 31px system-ui'
        ctx.fillStyle='#102e40';ctx.fillRect(active.x-57,active.y-76,114,48)
        ctx.fillStyle='#ffda6f';ctx.fillText(focus+(candidate?' ?':''),active.x-48,active.y-41)
      }
      caption.textContent=w('드론 촬영','Drone footage','ドローン映像')+' · '+(tick*.1001).toFixed(1)+'s'
      text.textContent=active?candidate?w('다시 보이는 차 · 연결 미확정','Candidate only · link unresolved','再出現・同一車両か未確認'):
        w('차량의 표시를 눌러 선택','Select a vehicle marker','車の印を押して選択'):
        w('고가도로 아래 · 관측 공백','No observation under the ramp','高架下・観測なし')
      return
    }
    const boxes=Object.entries(trace.marks[tick])
    for(const [id,[a,b,c,d]]of boxes) {
      marks.push({id,x:(a+c)/2,y:(b+d)/2,a,b,c,d})
      if(id===focus)continue
      ctx.fillStyle='#a2fcef'
      ctx.beginPath();ctx.arc((a+c)/2,d,3.5,0,2*Math.PI);ctx.fill()
    }
    const p=marks.find(m=>m.id===focus)
    if(p){
      ctx.beginPath();ctx.rect(p.a-5,p.b-5,p.c-p.a+10,p.d-p.b+10)
      ctx.lineWidth=8;ctx.strokeStyle='#172639aa';ctx.stroke()
      ctx.lineWidth=5;ctx.strokeStyle='#ffd551';ctx.stroke()
      const x=limit(p.x-48,6,856),y=limit(p.b-54,4,485)
      ctx.fillStyle='#123144';ctx.fillRect(x,y,96,44)
      ctx.font='bold 30px system-ui';ctx.fillStyle='#ffe078';ctx.fillText(focus,x+10,y+32)
    }
    if(junction){
      const ms=41419+Math.round(1000*trace.ticks[tick])
      caption.textContent=w('송도','Songdo','松島')+' · 17:44:'+Math.floor(ms/1000)+'.'+String(ms%1000).padStart(3,'0')
      const tr=trackMap.get(focus)
      const kmh=tr?.kmh?.[tr.samples.findIndex(x=>Math.round(10*x[0])===tick)]
      root.classList.toggle('sVehicle',kmh!=null)
      if(['P01','P02','R01'].includes(focus)){
        const [a,b,c,d]=trace.walkCrop.map(x=>x/4)
        ctx.strokeStyle='#fffbbc';ctx.lineWidth=4;ctx.strokeRect(a,b,c,d)
        text.textContent=w('확대하면 보도가 보입니다','Enlarge to inspect the sidewalk','拡大で歩道を表示')
      }else text.textContent=kmh!=null?focus+' · '+kmh.toFixed(1)+' km/h':w('영상에서 차량을 선택하세요','Pick a vehicle','車両を選択')
      return
    }
    caption.textContent=w('시부야 · 촬영본','Shibuya · Footage','渋谷・撮影映像')+' '+(tick/10).toFixed(1)+'s'
    text.textContent=p?focus+' · '+w('영상을 눌러 대상 선택','Tap to select a track','映像を押して選択'):
      focus==='R01'?w('R01은 가상 로봇입니다','R01 is simulated','R01は仮想ロボットです'):
      w('이 프레임에는 표시가 없습니다','No mark in this frame','このフレームに印はありません')
  }
  function speed(){
    const data=trackMap.get(focus)||[]
    const index=data.findIndex(([t])=>Math.abs(t-tick/10)<.05)
    const speed=index<0?'—':data[index][1].toFixed(1)
    const max=10*Math.ceil(Math.max(20,...data.map(p=>p[1]))/10)
    const width=888/trace.duration,height=180/max
    ctx.fillStyle='#112637';ctx.fillRect(0,0,960,344)
    ctx.lineWidth=3;ctx.strokeStyle='#365060'
    ctx.font='500 30px system-ui';ctx.fillStyle='#b6cddd'
    const compact=canvas.clientWidth<238
    if(compact)ctx.font='500 48px system-ui'
    for(let i=0;i<=4;i++){
      ctx.beginPath();ctx.moveTo(36+222*i,82);ctx.lineTo(36+222*i,285);ctx.stroke()
      if(!compact||i%2===0)ctx.fillText((i*5)+' s',i===4?812:36+222*i,332)
    }
    ctx.lineWidth=9;ctx.strokeStyle='#587789';ctx.lineJoin='round'
    plot(ctx,data,36,270,width,height,Infinity)
    ctx.strokeStyle='#60e0ce'
    plot(ctx,data,36,270,width,height,tick/10)
    ctx.fillStyle='#f6fbff';ctx.font=compact?'bold 61px system-ui':'bold 46px system-ui'
    ctx.fillText(focus+'   '+speed+' km/h',34,58)
    ctx.fillStyle='#cee4f5';ctx.font='34px system-ui'
    if(!compact)ctx.fillText('0 – '+max+' km/h',662,58)
    ctx.fillStyle='#ffe3a0'
    ctx.fillRect(33+width*tick/10,78,6,208)
    if(index>=0){
      ctx.beginPath();ctx.arc(36+width*tick/10,270-data[index][1]*height,13,0,2*Math.PI);ctx.fill()
    }
    caption.textContent=w('실측 경로 · 계산 속도','Speed from positions','実測軌跡・推定速度')
    const seconds=trace.clock+Math.floor(tick/10)
    text.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+tick%10+' · '+
      w('그래프를 눌러 이동','Tap chart to seek','グラフで時刻を選択')
  }
  const movie=aerial?samples(trace,canvas,video):clip?filming(clip,trace,canvas,video):null
  canvas.onclick=e=>{
    e.stopPropagation()
    const r=canvas.getBoundingClientRect(),x=960*(e.clientX-r.left)/r.width,y=540*(e.clientY-r.top)/r.height
    if(!movie){seek(limit(Math.round((x-36)/888*200),0,200)/10);return}
    const distance=q=>Math.hypot(Math.max(q.a-x,x-q.c,0),Math.max(q.b-y,y-q.d,0))+.045*Math.hypot(x-q.x,y-q.y)
    const next=marks.slice().sort((a,b)=>distance(a)-distance(b))[0]
    if(next&&distance(next)<Math.min(79,12*960/r.width))pick(next.id)
  }
  function size(){
    const large=root.classList.contains('wide')
    toggle.setAttribute('aria-pressed',String(large))
    toggle.textContent=large?w('축소','Reduce','縮小'):w('확대','Enlarge','拡大')
    canvas.setAttribute('aria-label',movie?w('영상을 눌러 대상을 선택하세요','Pick a target in the recording','映像から対象を選択'):
      w('실측 위치에서 계산한 속도','Speed derived from positions','実測位置から計算した速度'))
  }
  toggle.onclick=e=>{e.stopPropagation();root.classList.toggle('wide');size();if(junction||trace.depot||trace.crossing)video()}
  root.onclick=e=>e.stopPropagation()
  document.getElementById('lab').append(root)
  size()
  return {
    refresh:size,
    setView(i){eye=i},
    draw(t,id){
      tick=aerial?limit(Math.round(t/.1001),0,120):Math.min(Math.round(trace.duration*10),Math.round(t*10))
      focus=id
      if(movie)video()
      else speed()
    },
    dispose(){movie?.dispose();root.remove()}
  }
}
