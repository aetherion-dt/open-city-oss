import { common,topics,buildings,sites,method } from './copy.js'
import {space} from './space.js'
import {restore,link,days,frames,hour,magnitude,entry,stories,rate,record,toTable} from './model.js'
const q=new URLSearchParams(location.search)
const inCollection=location.protocol==='file:'&&/\/(?:city|campus)\.html$/i.test(location.pathname)
if(!q.has('area')&&location.pathname.endsWith('/campus.html'))q.set('area','campus')
let locale=(q.get('lang')||(inCollection?'ko':navigator.language)||'en').slice(0,2).toLowerCase()
if(!['ko','en','ja'].includes(locale))locale='en'
let s=restore(q),mode=q.get('view')==='plan'?'plan':'3d'
let dark=q.get('theme')==='dark'||(!q.has('theme')&&matchMedia('(prefers-color-scheme: dark)').matches)
let interval=null,tempURL=null
const $=key=>document.getElementById(key)
const k=()=>s.area==='center',idx=()=>['ko','en','ja'].indexOf(locale)
const tr=text=>text.split('|')[idx()]||text.split('|')[0]
const word=id=>tr(common[id])
const put=(id,text)=>$(id).textContent=text
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
const fmt=(v,n=0)=>v===null?'—':v.toLocaleString(locale,{maximumFractionDigits:n,minimumFractionDigits:n})
const hours=h=>String(h).padStart(2,'0')+':00'
function tip(id,label=word(id)){$(id).title=label;$(id).setAttribute('aria-label',label)}
function selectable(box,labels,index){
 box.replaceChildren(...labels.map((text,i)=>new Option(text,i)))
 box.selectedIndex=index
}
const dayLabel=(id,short=false)=>{
 const date=new Date(days(s.area)[id].date+'T00:00:00Z')
 return new Intl.DateTimeFormat(locale,{timeZone:'UTC',month:short?'numeric':'short',day:'numeric',...short?{}:{weekday:'short'}}).format(date)
}
const names=()=>k()?sites:buildings
const name=i=>(k()?String(i+1).padStart(2,'0')+'　':'')+tr(names()[i])
const unit=()=>k()?word('count'):'kW'
const darkRoot=()=>document.documentElement.classList.toggle('dark',dark)

const setState=(x,keep=false)=>{
 if(!keep)stop()
 Object.assign(s,x)
 refresh()
}
const stage=space($('plate'),$('north').querySelector('svg'),i=>setState({place:i}),(m,available)=>{
 mode=m
 pressed($('orbit'),mode==='3d')
 pressed($('flat'),mode==='plan')
 $('orbit').disabled=!available
 $('orbit').title=available?word('orbit'):tr('이 브라우저에서는 2D 지도를 제공합니다.|2D plan available in this browser|このブラウザでは平面図を表示します')
 $('left').hidden=$('right').hidden=mode==='plan'
})
function notes(){
 const src=$('reader')
 src.replaceChildren()
 function paragraph(text){const p=document.createElement('p');p.textContent=text;src.append(p);return p}
 function cite(text,url){
  const a=document.createElement('a');a.href=url;a.textContent=text+' ↗'
  const p=paragraph('');p.append(a)
 }
 method[s.area].forEach(t=>paragraph(tr(t)))
 if(k()){
  cite(tr('기타큐슈시 · 고쿠라역 주변 통행량 조사|Kitakyushu City · Kokura pedestrian survey|北九州市・小倉地区駅周辺の歩行者通行量調査')+' · CC BY','https://data.bodik.jp/dataset/401005_hokousyatsuukoutyousa')
 }else{
  cite('Wei Liao, Xiaoyu Jin & Yanxue Li · 20-year Data of Energy Station at Kitakyushu Campus · 2018 · CC BY 4.0','https://doi.org/10.6084/m9.figshare.24978645.v2')
  cite('Scientific Data · 2024','https://doi.org/10.1038/s41597-024-04244-6')
  cite(tr('기타큐슈 학술연구도시 안내도|KSRP campus guide|北九州学術研究都市案内図'),'https://www.ksrp.or.jp/info/map.html')
  cite(tr('기타큐슈시립대 시설 안내|University of Kitakyushu · campus facilities|北九州市立大学の施設案内'),'https://www.kitakyu-u.ac.jp/env/lang-en/map.html')
 }
 paragraph(tr('기타큐슈시 2020년 건물 모델과 2023년 도로·토지이용 레이어에서 일부를 추출했습니다. 건물 윤곽과 높이를 단순화하고 지면을 평평하게 표현했습니다. 그림자와 기둥은 설명을 위한 시각 요소입니다.|Extracts from Kitakyushu City’s 2020 building model and 2023 roads and land use. Footprints and heights are simplified on level ground. Shadows and columns are illustrative.|北九州市の2020年度建物モデルと2023年度道路・土地利用レイヤーの一部を抽出しました。平坦な地盤に建物形状と高さを簡略化して表示しています。影や棒は説明用です。'))
 paragraph(tr('지도 범위 안 건물 ID|Building IDs in this extract|範囲内の建物ID')+' · '+fmt(stage.count()))
 cite('© Kitakyushu City · Project PLATEAU · '+(k()?'40106':'40103')+' · 40100','https://www.mlit.go.jp/plateau/opendata/')
 cite('Creative Commons Attribution 4.0','https://creativecommons.org/licenses/by/4.0/')
}
function setup(){
 darkRoot()
 document.documentElement.lang=locale
 document.title=word(s.area)+' · '+word('city')+' · Open City'
 const offline=inCollection
 $('back').href=offline?'index.html':('https://city.atrn.ai/?lang='+locale)
 $('back').querySelector('b').textContent=offline?tr('기록 목록|Records|記録一覧'):'Open City'
 $('back').setAttribute('aria-label',$('back').textContent)
 $('lang').value=locale
 put('theme',dark?'☼':'☾')
 for(const id of ['city','storyTitle','dateTitle','clockLabel','method','notice','data','chartHint'])put(id,word(id))
 for(const id of ['plus','minus','left','right','home','orbit','flat','prev','next','seek','theme'])tip(id)
 $('areas').setAttribute('aria-label',word('areas'))
 $('areas').querySelectorAll('button').forEach(b=>{b.textContent=word(b.dataset.mode);pressed(b,b.dataset.mode===s.area)})
 selectable($('date'),days(s.area).map((d,i)=>dayLabel(i)),s.day)
 selectable($('place'),names().map((v,i)=>name(i)),s.place)
 put('placeLabel',word(k()?'placeLabel':'building'))
 put('ask',word(k()?'questionCity':'questionCampus'))
 put('intro',word(k()?'infoCity':'infoCampus'))
 put('mapMeta',word(k()?'metaCity':'metaCampus'))
 put('plotName',word(k()?'directions':'loads'))
 $('plate').setAttribute('aria-label',word('focus'))
 $('seek').max=frames(s).length-1
 $('ticks').innerHTML=(k()?[9,12,16,20,23]:[0,6,12,18,23]).map(n=>'<span>'+String(n).padStart(2,"0")+'</span>').join('')
 $('chapters').replaceChildren(...topics[s.area].map((text,i)=>{
  const btn=document.createElement("button")
  btn.innerHTML='<small>0'+(i+1)+'</small>'+tr(text)
  btn.onclick=()=>{
   stage.edit("home");setState(stories[s.area][i])
   const top=$('map').getBoundingClientRect().top
   if(top<0||top>innerHeight*.6){
     $('map').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
   }
  }
  return btn
 }))
 const pins=names().map((title,i)=>{
  const btn=document.createElement("button")
  btn.className='pin'+(k()?'':' site')
  btn.onclick=()=>setState({place:i})
  return btn
 })
 $('markers').replaceChildren(...pins)
 stage.load(s.area,dark,pins,mode)
 $('chart').replaceChildren(...frames(s).map((row,t)=>{
  const btn=document.createElement('button')
  btn.onclick=()=>setState({frame:t})
  return btn
 }))
 if(tempURL)URL.revokeObjectURL(tempURL)
 tempURL=URL.createObjectURL(new Blob([toTable(s.area)],{type:'text/csv;charset=UTF-8'}))
 $('data').href=tempURL
 $('data').download=k()?'kokura-counts.csv':'hibikino-load.csv'
 notes()
 refresh()
}
function sides(){
 return record.sites[s.place][2]>180?[word('west'),word('east')]:[word('north'),word('south')]
}
function drawGraph(){
 const axis=k()?6400:600, start=k()?9:0
 const pts=Array.from($("chart").children)
 const names=sidesSafe()
 pts.forEach((bar,i)=>{
  const r=entry(s,s.place,i),v=magnitude(s,s.place,i)
  let html=''
  const lines=k()?(r?[r[0],r[1]]:[]):r?[v]:[]
  for(let n=0;n<lines.length;n++){
    const warm=k()?n===1:r[3]>0
    html+='<i class="'+(warm?'warm':'')+'" style="height:'+Math.min(100,lines[n]*100/axis)+'%"></i>'
  }
  const cue=k()?[0,3,6,9,12,14]:[0,6,12,18,23]
  if(cue.includes(i))html+='<span>'+String(i+start).padStart(2,'0')+'</span>'
  bar.innerHTML=html
  const text=hours(i+start)+' · '+(!r?word('blank'):fmt(v,k()?0:1)+' '+unit()+(k()?' · '+names[0]+' '+fmt(r[0])+' / '+names[1]+' '+fmt(r[1]):' · '+word(r[3]===0?'idle':r[3]>0?'heating':'cooling')))
  bar.title=text;bar.setAttribute('aria-label',text)
  bar.className=(i===s.frame?'active ':'')+(!r?'empty':v===0?'now':'')
  bar.setAttribute('aria-current',String(i===s.frame))
 })
}
function sidesSafe(){return k()?sides():[word('cooling'),word('heating')]}
function detail(){
 const r=entry(s),value=magnitude(s),urban=k(),unitText=unit()
 put('mainValue',fmt(value,urban?0:1));put('unit',r?unitText:'')
 const kind=word(urban?(r?'estimate':'blank'):r[3]===0?'idle':r[3]>0?'heating':'cooling')
 put('type',kind)
 $('type').className=(!urban&&r[3]>0)?'warm':''
 const [first,second]=sidesSafe()
 const row=(a,b)=>'<span>'+a+' <b>'+b+'</b></span>'
 let key,inner=''
 if(urban){
  key='<i></i>'+first+'<i></i>'+second
  if(r){
   inner='<div class="from">'+row(first,fmt(r[0]))+row(second,fmt(r[1]))+'</div><div class="line"><i style="width:'+r[0]/(value||1)*100+'%"></i><i style="flex:1"></i></div>'
   inner+='<span class="qual">'+word('between')+'　'+fmt(Math.abs(r[0]-r[1]))+' '+unitText+'</span>'
  }else inner='<p class="qual">'+word('unknown')+'</p>'
 }else{
  const [supply,ret,flow,v]=r
  inner='<div class="from">'+row(word('supply'),fmt(supply,1)+'°C')+row(word('return'),fmt(ret,1)+'°C')+row(word('flow'),fmt(flow,2))+'</div>'
  inner+='<span class="qual">ΔT '+fmt(Math.abs(supply-ret),1)+' °C　×　'+fmt(flow,2)+' m³/h　×　7/6</span>'
  key='<i></i>'+first+'<i></i>'+second
 }
 $('legend').innerHTML=key
 $('split').innerHTML=inner
 if(!urban&&r){
  const pulse=document.createElement("div")
  pulse.className="waterflow"+(r[3]>0?" warm":"")+(r[2]===0?" stop":"")
  pulse.innerHTML='<i></i><i></i>'
  pulse.style.setProperty('--period',String(Math.max(.55,2-r[2]*.032))+'s')
  $('split').append(pulse)
 }
 const rel=rate(s)
 $('compare').setAttribute('aria-disabled',String(!rel))
 $('compare').tabIndex=rel?0:-1
 $('compare').setAttribute('role','button')
 if(!rel){
  put('compareTitle',word('missingMsg'))
  put('difference',tr('19시부터 조사 범위 변경|Survey coverage changes at 19:00|19時に調査範囲が変わります'))
  put('detail',hour(s)<19?tr('12번은 저녁 7시부터 조사했습니다. 앞 시간의 통행량은 알 수 없습니다.|Site 12 was counted only from 19:00. Earlier hours are unknown.|地点12は19時から調査。それ以前の通行量は不明です。'):word('unknown'))
  if(hour(s)<19)$('split').innerHTML='<p class="qual">'+tr('12번 지점은 야간 조사에만 포함됩니다.|Site 12 is in the evening survey only.|地点12は夜間のみ調査対象です。')+'</p>'
  return
 }
 const n=urban?0:1,compare=rel.other
 const x=dayLabel(compare.day,false)+' '+hours(hour(compare))
 put('compareTitle',x+' · '+fmt(rel.old,n)+' '+unitText+' ↔')
 const d=rel.change,change=fmt(Math.abs(d),n)
 put('difference',Math.abs(d)<.05?tr('두 값이 같습니다|Same recorded value|同じ値です'):tr(change+' '+unitText+' '+(d>0?'더 많음':'더 적음')+'|'+change+' '+unitText+' '+(d>0?'higher':'lower')+'|'+change+' '+unitText+(d>0?'多い':'少ない')))
 if(!urban){
  put('difference',(Math.abs(d)<.05?'':d>0?'+':'−')+change+' kW · '+word('watts'))
 }
 let msg
 if(urban){
  if(s.place===5&&hour(s)<19){
   msg=tr('통행량이 더 많은 쪽|Busier direction|多い方向')+' · '+[compare,s].sort((a,b)=>hour(a)-hour(b)).map(st=>{
     const v=entry(st)
     return hours(hour(st))+' '+(v[0]===v[1]?tr('같음|Tie|同数'):v[0]>v[1]?first:second)
    }).join(' → ')
  }else if(hour(s)>=19){
   msg=tr('이 시간에는 6·11·12번만 조사했습니다. 다른 번호의 유동 인구는 알 수 없습니다.|Only sites 6, 11 and 12 were observed at this hour.|この時間の調査地点は6・11・12だけです。')
  }else if(s.place===1){
   msg=tr('고쿠라성 출구 양쪽 계단과 승강기에서 집계했습니다. 역 전체 이용객 수는 알 수 없습니다.|Counts cover stairs and lifts at this exit. Total station use is unknown.|小倉城口の両側の階段とエレベーターの計です。駅全体の利用者数は分かりません。')
  }else msg=tr('같은 지점에서 다른 날의 같은 시간과 비교했습니다.|The comparison uses the same place and hour on a different day.|同じ地点、同じ時刻を別の日と比べています。')
 }else{
  const max=frames(s).map((_,i)=>magnitude(s,s.place,i)).reduce((a,b,i)=>a.v>=b?a:{i,v:b},{i:0,v:-1})
  msg=tr('이날 최대 열부하|Daily peak|この日の最大熱負荷')+' · '+hours(max.i)+'　'+fmt(max.v,1)+' kW'
  if(rel.old!==0&&Math.sign(r[3])!==Math.sign(entry(compare)[3]))msg+='　/　'+tr('비교 시점|Reference|比較時')+' '+word(entry(compare)[3]>0?'heating':'cooling')
 }
 put('detail',msg)
}
$('compare').onclick=()=>{
 const c=rate(s)
 if(c)setState(c.other)
}
$('compare').onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();$('compare').click()}
}
function refresh(){
 const rows=frames(s)[s.frame]
 $('date').selectedIndex=s.day
 $('place').selectedIndex=s.place
 const time=hours(hour(s))
 put('hour',time)
 $('seek').value=s.frame
 $('seek').setAttribute('aria-valuetext',time)
 const metrics=rows.map((v,i)=>{
  const value=magnitude(s,i),btn=$('markers').children[i]
  const p=i===s.place, count=v?fmt(value,k()?0:1):'—'
  btn.dataset.missing=!v
  btn.title=name(i)+' · '+(v?count+' '+unit():word('blank'))
  btn.setAttribute('aria-label',btn.title)
  pressed(btn,p)
  const short=k()?String(i+1):tr(buildings[i])
  btn.innerHTML=short+(p||!k()?'<b>'+count+(k()?'':' kW')+'</b>':'')
  return{dirs:v&&k()?v.slice(0,2):[0,0],empty:!v,main:p,warm:v&&!k()&&v[3]>0,f:Math.sqrt((value||0)/(k()?6400:600))}
 })
 stage.refresh(metrics,s.place)
 detail();drawGraph()
 Array.from($("chapters").children).forEach((b,i)=>{
  b.setAttribute('aria-current',String(Object.entries(stories[s.area][i]).every(([key,val])=>s[key]===val)))
 })
 sync()
}
function sync(){
 const search=new URLSearchParams({...link(s),lang:locale})
 if(dark)search.set('theme','dark')
 else if(matchMedia('(prefers-color-scheme: dark)').matches)search.set('theme','light')
 if(mode==='plan')search.set('view','plan')
 try{history.replaceState(null,'','?'+search.toString())}catch{}
}
function labelPlay(){
 pressed($('play'),!!interval)
 put('play',interval?'Ⅱ':'▶')
 tip('play',word(interval?'pause':'play'))
}
function stop(){clearInterval(interval);interval=null;labelPlay()}
function step(n,keep=false){setState({frame:(s.frame+n+frames(s).length)%frames(s).length},keep)}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
$('play').onclick=()=>{
 if(interval){stop();return}
 if(s.frame===frames(s).length-1)setState({frame:0},true)
 interval=setInterval(()=>{step(1,true);if(s.frame===frames(s).length-1)stop()},1250)
 labelPlay()
}
$('seek').oninput=e=>setState({frame:+e.target.value})
$('lang').onchange=e=>{locale=e.target.value;stop();setup()}
$('date').onchange=e=>setState({day:+e.target.value})
$('place').onchange=e=>setState({place:+e.target.value})
$('theme').onclick=()=>{dark=!dark;stop();setup()}
for(const id of ['home','plus','minus','left','right'])$(id).onclick=()=>stage.edit(id)
for(const id of ['orbit','flat'])$(id).onclick=()=>{stage.view(id==='orbit'?'3d':'plan');sync()}
for(const b of $('areas').querySelectorAll('button'))b.onclick=()=>{
 stop()
 const area=b.dataset.mode
 if(area!==s.area){s={area,...stories[area][0]};setup()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
stop();setup()
