import { roadTiles, driveRun, driveFlow, driveVision, storageRun, lensSamples, plazaSurvey, buildingPlans, observationRegions } from './sight-sites.js'
import { evidence } from './sight-evidence.js'
import { Vector3 } from 'three'
import { words as w } from './locale.js'
import { sightLayer } from './sight-layer.js'
import { inspectFrame } from './sight-state.js'
import { cameraMap } from './camera-map.js'
import { driftStudy,roadStudy,warehouseStudy,sensorStudy,crossingStudy,plazaStudy,stackStudy,cameraStudy,stationView,onStage,inView } from './sight-engine.js'

const $=id=>document.getElementById(id)
export const dynamicSight=!!cameraStudy
const hidden=c=>c==='blocked'||c==='outside'
const seconds=t=>t.toFixed(1)+w('초',' s','秒')
function badge(kind){
  if(kind==='bike')return w('이륜차','Motorcycle','二輪車')
  if(kind==='person')return w('보행자','Person','歩行者')
  if(kind==='robot')return w('배송 로봇','Delivery robot','配送ロボット')
  if(kind==='bus')return w('버스','Bus','バス')
  if(kind==='truck')return w('트럭','Truck','トラック')
  return w('자동차','Car','車')
}

export function sightReview({el,scene,cam,model,pose,region,exit,setTitle,refresh}){
  const U=model.U
  const record=observationRegions[region.id]
  const crossing=record?.trace.id==='tallinn'
  const junction=record?.trace.id==='songdo'
  const depot=record?.trace.id==='depot'
  let stopLens=0
  const street=record?.trace.id==='tokyo'
  const raised=record?.trace.id==='chicago'
  let inset
  const labelOf=tr=>badge(tr.kind)+' '+tr.id+((street||junction)&&tr.id==='R01'?w(' · 모의',' · Sim','・仮想'):'')
  function pickTarget(id){
    if(engine?.recorded){stop();elapsed=engine.nearest(id,elapsed)}
    target=id;draw()
  }
  let layer,engine,frame,pan,tilt,zoom,servo,elapsed,dual,playing,target,cut,overhead
  let clock=0,last=0,revision=0,only=false
  const filtered=tr=>only&&!onStage(tr,dual)
  const rendered=()=>only?{...frame,reference:false,tracks:frame.tracks.filter(tr=>!filtered(tr))}:frame
  let pins,following=false
  const stationary=new Map()
  const name=()=>engine?.recorded?(crossing?w('탈린 · 배송 로봇','Tallinn · Delivery robot','タリン・配送ロボット'):depot?w('MUTC · 버스 정류장','MUTC · Bus stop','MUTC・バス停'):junction?w('송도 · 가로수 아래','Songdo · Under the trees','松島・街路樹の下'):raised?w('시카고 · 고가도로','Chicago · Interchange','シカゴ・高架道路'):street?w('시부야 · 보행자와 버스','Shibuya · People and bus','渋谷・歩行者とバス'):
    w('프리크 · 회전교차로','Frick · Roundabout','フリック・環状交差点')):w('드론과 회전형 카메라','Drone and PTZ camera','ドローンと旋回カメラ')
  let requestId=0
  async function sample(source){
    const current=++requestId, area=$('sArea')
    const status=document.createElement('span')
    status.setAttribute('role','status')
    status.textContent=w('자료 불러오는 중…','Loading study…','読み込み中…')
    area?.after(status)
    try{
      const data=await source()
      status.remove()
      return current===requestId && area?.isConnected ? data : null
    }catch{
      status.textContent=w('자료를 다시 선택해 주세요.','Select the study to retry.','もう一度選んでください。')
      setTimeout(()=>status.remove(),5000)
      return null
    }
  }
  function stop(){
    playing=false;last=0
    if($('sPlay'))$('sPlay').textContent=w('▶ 재생','▶ Play','▶ 再生')
  }
  function leave(){
    revision++
    if(!layer)return
    stop();following=false
    inset?.dispose();inset=null
    layer.dispose();layer=null;engine=null
    pins.remove()
    U.cameraCut.value=10000
    if(depot||crossing)model.city.visible=true
    model.grove.visible=true
    $('lab').classList.remove('sightOpen')
    $('work').removeAttribute('translate')
    $('legend').removeAttribute('translate')
    $('sceneInfo').removeAttribute('translate')
    $('context').hidden=false
  }
  function reset(){
    const close=following
    following=false
    if(close)layer.update(rendered(),dual,target,false,engine?.speed||stationary)
    if($('sFollow'))describe()
    const [l,t,r,b]=frame.bounds,x=(l+r)/2,z=(t+b)/2,span=r-l
    const k=Math.max(1,1.07/cam.aspect)
    const y=span*k*1.14
    const height=depot?4.5:cut?0:Math.min(span*.44,115)
    if(crossing&&!overhead)pose([4+.363*y,1.85+.446*y,6.3+.193*y],[4,1.85,6.3],42)
    else if(depot&&!overhead)pose([x+.295*y-7,height+.395*y,z+.47*y],[x-7,2.8,z],44)
    else if(overhead)pose([x,height+y*1.27,z+.001],[x,0,z],47)
    else pose([x+.42*y,height+.99*y,z+1.02*y],[x,height*.44,z],47)
    refresh()
  }
  function panel(){
    const modal=$('panel')
    $('context').hidden=true
    $('sceneInfo').setAttribute('translate','no')
    $('legend').setAttribute('translate','no')
    $('work').setAttribute('translate','no')
    const tag=crossing?w('차량 촬영','DASHCAM','車載映像'):depot?w('동기화 영상','SYNCED VIDEO','同期映像'):raised||junction?w('드론 촬영','DRONE FOOTAGE','ドローン映像'):street?w('영상 추정','VIDEO TRACKS','映像推定'):w('실측 경로','MEASURED','実測軌跡')
    setTitle(name(),engine?.recorded?tag:w('가상 배치 · 구역 내 시야','Simulated coverage','区画内の模擬視野'))
    $('legend').textContent=w('드래그로 회전','Drag to orbit','ドラッグで回転')
    modal.innerHTML=`<section id="sightStudy">
      <div class="sTop"><small>${engine?.recorded?tag:engine?w('배치 시뮬레이션','PLACEMENT STUDY','配置シミュレーション'):w('저장한 분석 시점','SAVED FRAME','保存した時点')}</small>
        <select id="sArea" aria-label="${w('도시 선택','City','都市を選択')}"></select><button id="sExit">${w('분석 닫기','Exit study','分析を閉じる')} ×</button></div>
      <h3>${w('카메라를 더하면 어디까지 보일까요?','What does a second camera add?','カメラを追加するとどこまで見える？')}</h3>
      <div class="sKpi"><div>${w('보이는 구역','Visible','可視範囲')}<strong id="sSeen"></strong></div>
        <div>${w('사각지대','Blind area','死角')}<strong id="sBlind"></strong></div>
        <div>${w('B의 추가 범위','Gain from B','Bの追加分')}<strong id="sPlus"></strong></div>
      </div>
      <div class="sSwitch">
        <button id="sA">${engine?.recorded&&street?w('고정 A','Fixed A','固定A'):w('드론 A','Drone A','ドローンA')}</button>
        <button id="sAB">${w('A + 회전형 B','A + PTZ B','A＋旋回B')}</button>
        <button id="sWatch" hidden aria-pressed="false"></button>
      </div>
      <div class="sKey"><span>A</span><span>B</span><span>${w('가림','Blocked','遮蔽')}</span><span>${w('시야 밖','Outside','範囲外')}</span></div>
      ${engine?`<div class="sClock"><button id="sPlay"></button><input id="sTime" type="range" min="0" max="${engine.duration}" step=".1" aria-label="${w('경과 시간','Elapsed time','経過時間')}"><output for="sTime" id="sTick"></output></div>
        <div class="sAngle"><button id="sMotor" aria-pressed="false">${w('B 자동 회전','Auto pan B','Bの自動旋回')}</button><input id="sAngle" aria-label="${w('B 좌우 회전','B pan offset','Bの旋回角')}" type="range" min="-180" max="180" step="1"><output for="sAngle" id="sDeg"></output></div>
        <div class="sAngle"><label for="sZoom">${w('B 확대','B zoom','Bズーム')}</label><input id="sZoom" type="range" min="1" max="4" step=".01"><output for="sZoom" id="sFactor"></output></div>`:`<div class="sFrozen">${w('저장 시점','Saved time','保存時点')} · ${seconds(elapsed)}</div>`}
      <div id="sDrive" hidden></div>
      <div id="sTrackRow"><select id="sTrack" aria-label="${w('대상 선택','Choose a target','対象を選択')}"></select><strong id="sVisibility"></strong></div>
      <div class="sSwitch sView"><button id="sPlan"></button><button id="sCut"></button></div>
      <div class="sSwitch sNear">
        <button id="sFollow">${w('따라가기','Follow','追従')}</button>
        ${engine?`<button id="sAim">${w('B 방향 맞추기','Aim B','Bを向ける')}</button>`:''}
      </div>
      <div id="sSubjects"></div>
      <p class="sCaveat">${w('지도에 가상 카메라와 모의 경로를 배치했습니다. 흰 테두리 안에서 건물을 제외한 지상 1.05m 지점을 셉니다. 단면에서도 원래 높이로 가림을 계산합니다.',
        'Virtual cameras and simulated routes. Samples are 1.05 m above open ground inside the white outline. The cutaway retains full heights in the calculations.',
        '仮想カメラと模擬経路です。白枠内で建物を除いた地上1.05 mの点を集計します。断面でも元の高さで遮蔽を計算します。')}</p>
      <div id="sLabs">
        <button id="sBuilding" hidden aria-haspopup="dialog">${w('탈린 · 4개 층 ↗','Tallinn · Floors ↗','タリン・4フロア ↗')}</button>
        <button id="sPlaza" hidden aria-haspopup="dialog">${w('드론과 지게차 ↗','Drone & forklift ↗','ドローンと車両 ↗')}</button>
      </div>
      <a id="sMatch" hidden>${w('두 카메라 영상 비교 ↗','See both camera feeds ↗','カメラ映像を比較 ↗')}</a>
      <button id="sImport">${w('저장한 시점 열기','Load a saved frame','保存した時点を開く')}</button>
      <p id="sNotice" role="status"></p>
    </section>`
    if(engine?.recorded){
      const content=modal.querySelector('.sCaveat')
      const label=modal.querySelector('h3')
      label.textContent=street?w('버스 뒤로 가려진 곳은 어디일까요?','Where does the bus block the view?','バスの陰になるのはどこ？'):w('회전교차로에서 버스가 언제 보일까요?','When does the bus come into view?','バスが見えるのはいつ？')
      content.textContent=street?w(
        '영상을 눌러 사람이나 버스를 고르세요. 짧은 검출 구간을 평면에 맞춘 추정 경로입니다. R01과 B는 가상입니다. 숫자는 인원수가 아닙니다.',
        'Tap the footage to pick a person or bus. Short tracks are projected onto a plane. R01 and B are simulated. IDs are not a headcount.',
        '映像から歩行者やバスを選べます。短い検出区間を平面に投影しています。R01とBは仮想で、番号は人数を示しません。'):
        w('드론이 기록한 차량 15대의 위치를 재생합니다. 그래프는 실측 위치에서 계산한 속도입니다. 두 카메라의 위치와 시야는 가정입니다.',
          'Positions of 15 vehicles from a drone survey. The chart estimates speed from positions. Both camera setups are virtual.',
          'ドローンで記録した車両15台の位置を再生します。速度は実測位置から計算し、2台のカメラは仮想です。')
      if(raised){
        label.textContent=w('다시 나타난 차는 같은 차일까요?','Is it the same car after the gap?','再び現れたのは同じ車？')
        content.textContent=w(
          '영상에서 지정한 차량 지점을 도로에 맞췄습니다. 고가도로 높이와 비행 경로는 추정값이며 B는 가상입니다. 도로 위 표본의 가시율을 계산합니다.',
          'Vehicle marks from the footage are fitted to roads. Heights and flight poses are approximate. B is simulated. Coverage is measured over road sample points.',
          '映像で指定した車の位置を道路に合わせています。道路高と飛行位置は推定値で、Bは仮想です。可視率は道路の標本点で計算します。')
        const jumps=document.createElement('div')
        jumps.id='sChapters'
        const stages=[w('진입','Approach','進入'),w('가림','Gap','遮蔽'),w('재등장','Candidate','再出現')]
        record.trace.moments.forEach((time,i)=>{
          const b=document.createElement('button')
          b.textContent=seconds(time)+' '+stages[i]
          b.onclick=()=>{stop();elapsed=time;target='C01';draw()}
          jumps.append(b)
        })
        $('sTime').step='.001'
        $('sTrackRow').after(jumps)
      }
      if(crossing){
        $('sA').textContent=w('차량 A','Dashcam A','車載 A')
        label.textContent=w('배송 로봇을 두 번 놓친 이유는?','Why does tracking stop twice?','配送ロボットを2回見失った理由は？')
        content.textContent=w(
          'A는 탈린의 차량 카메라 영상, B는 가상입니다. 기둥과 보행자 뒤의 로봇 위치는 일부 보이는 윤곽으로 추정했습니다. 라이다로 측정한 값은 지면 높이입니다.',
          'A is recorded. B is simulated. The robot position in both gaps was estimated from partial contours. Laser data describe the terrain.',
          'Aは実際の車載映像、Bは仮想です。遮蔽中の位置は残った輪郭から推定。レーザーで測ったのは地表です。')
        const jumps=document.createElement('div')
        jumps.id='sChapters'
        const names=[w('횡단','Crossing','横断'),w('기둥','Pole','支柱'),w('보행자','Person','歩行者')]
        record.trace.moments.forEach((time,i)=>{
          const button=document.createElement('button')
          button.textContent=seconds(time)+' '+names[i]
          button.onclick=()=>{stop();elapsed=time;target='R01';draw()}
          jumps.append(button)
        })
        const look=document.createElement('button')
        look.id='sCrossing';look.textContent=w('가림·영상 추적 · 25fps','Tracking · 25 fps','遮蔽・追跡・25fps')
        look.setAttribute('aria-haspopup','dialog')
        look.onclick=()=>{
          stop()
          const lang=document.documentElement.lang,dark=document.documentElement.dataset.theme==='dark'
          crossingStudy(record.trace,{lang,dark,at:elapsed,id:target,close:(at,id)=>{
            if(at!=null){target=id||'R01';elapsed=at;draw()}
            look.focus({preventScroll:true})
          }})
        }
        $('sTrackRow').after(jumps,look)
      }
      if(junction){
        label.textContent=w('나무 아래를 지나는 로봇은 어디서 보일까요?','Which camera sees under the trees?','木の下が見えるのはどちら？')
        content.textContent=w(
          '송도 교차로의 드론 영상과 차량 경로입니다. 보행자 P01과 P02는 가림 전후의 별도 기록입니다. 로봇 R01과 지상 카메라 B는 가상이고 나무 높이는 추정값입니다.',
          'Drone footage and vehicle tracks in Songdo. P01 and P02 are separate pedestrian segments. R01 and B are simulated. Tree heights are approximate.',
          '松島のドローン映像と車両軌跡です。P01とP02は別々の記録です。R01とBは仮想で、木の高さは推定です。')
        const jumps=document.createElement('div')
        jumps.id='sChapters'
        for(const [id,t,title]of [['P01',2,w('보행자','Person','歩行者')],['R01',5.7,w('나무 아래','Tree','木の下')],['B46',6,w('버스','Bus','バス')]]){
          const key=document.createElement('button')
          key.textContent=title+' '+id
          key.onclick=()=>{
            stop();elapsed=t;target=id
            draw()
          }
          jumps.append(key)
        }
        $('sTrackRow').after(jumps)
        if(roadTiles&&driftStudy){
          const trigger=document.createElement('button')
          trigger.id='sDrift';trigger.textContent=w('드론 흔들림 보정','Drone stabilisation','ドローンの揺れ補正')
          trigger.setAttribute('aria-haspopup','dialog')
          jumps.after(trigger)
          async function show(route=false,topic){
            stop()
            const sampleData=await sample(roadTiles)
            if(!sampleData)return
            const lang=document.documentElement.lang,dark=document.documentElement.dataset.theme==='dark'
            driftStudy(sampleData,record.trace,record.clip,{lang,dark,topic,
              at:route?undefined:elapsed,id:route?undefined:target,
              close:(at,id)=>{
                if(at!=null&&engine){
                  elapsed=at;only=false;overhead=false
                  if(id){target=id;following=true}
                  else reset()
                  draw()
                }
                trigger.focus({preventScroll:true})
              }})
          }
          trigger.onclick=()=>show()
          const url=new URL(location.href)
          if(url.searchParams.has('drift')){
            const topic=url.searchParams.get('drift')
            url.searchParams.delete('drift')
            try{history.replaceState(null,'',url)}catch{}
            queueMicrotask(()=>{if(trigger.isConnected)show(true,topic)})
          }
        }
      }
      if(depot){
        $('sAB').textContent=w('A + 지상 B','A + Ground B','A + 地上B')
        label.textContent=w('드론에서 가려진 사람은 어디서 보일까요?','Who sees under the platform roof?','屋根の下の人はどこから見える？')
        content.textContent=w(
          'MEVA의 연출 영상 세 편을 맞췄습니다. 길 건너와 승강장 안을 바꾸면 같은 순간의 시야가 달라집니다. 지형은 공개 3D 모델, 지붕은 영상 기반 추정입니다. B를 회전하면 가상 시야만 바뀝니다.',
          'Three aligned MEVA recordings of a staged scene. Switch between roadside and platform views. Terrain from the public 3D model, roof estimated from footage. Turning B changes only the simulation.',
          'MEVAの演習映像3本を同期しました。道路向かいと乗り場を切り替えられます。地形は公開3Dモデル、屋根は映像からの推定。Bの回転はシミュレーションです。')
        const jumps=document.createElement('div')
        jumps.id='sChapters'
        const names=[w('드론','Drone','ドローン'),w('길 건너','Roadside','道路向かい'),w('승강장 안','Platform','乗り場')]
        for(const [i,name]of names.entries()){
          const key=document.createElement('button')
          key.textContent=name
          key.onclick=()=>{
            stop()
            stopLens=i
            engine=cameraStudy(section,stationView(record.trace,i===2))
            target=i?'P01':'B01'
            dual=true
            pan=tilt=0;servo=null;zoom=1
            inset.setView(i)
            if(!following)reset()
            draw()
          }
          jumps.append(key)
        }
        $('sTrackRow').after(jumps)
      }
      const links=crossing?[
        ['Sillerkiil · Tallinn 2022 · adapted','https://commons.wikimedia.org/wiki/File:Delivery_robot_of_Starship_Technologies_crossing_the_Suur-Ameerika_street_in_Tallinn_(Spring_2022).webm'],
        ['CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'],
        ['Republic of Estonia Land and Spatial Development Board · Orthophotos & elevation data 2022','https://geoportaal.maaruum.ee/opendata-licence']
      ]:depot?[
        ['MEVA · Kitware, Inc. / IARPA','https://mevadata.org/'],
        ['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']
      ]:junction?[
        ['Fonod et al. · Songdo Traffic v3','https://doi.org/10.5281/zenodo.24528900'],
        ['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']
      ]:raised?[
        ['Sea Cow · Jane M. Byrne Interchange Traffic','https://commons.wikimedia.org/wiki/File:Jane_M._Byrne_Interchange_Traffic.webm'],
        ['CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']
      ]:street?[
        ['Basile Morin · Shibuya Crossing','https://commons.wikimedia.org/wiki/File:Shibuya_Crossing,_Tokyo,_Japan_%28video%29.webm'],
        ['CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/']
      ]:[
        ['Espadaler-Clapés et al. · F2','https://doi.org/10.5281/zenodo.15077435'],
        ['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']
      ]
      for(const [title,url] of links){
        const a=document.createElement('a')
        a.href=url;a.textContent=title;a.target='_blank';a.rel='noopener noreferrer'
        content.append(' · ',a)
      }
      $('sImport').hidden=true
      $('sSubjects').hidden=true
      $('sTrackRow').classList.add('sRecorded')
      if(street)$('sA').textContent=w('고정 A','Fixed A','固定A')
      inset?.refresh()
    }
    $('work').scrollTop=0
    $('sightStudy').onclick=e=>e.stopPropagation()
    const places={
      sel:w('서울 · 잠실','Seoul','ソウル'),tyo:w('도쿄 · 신주쿠','Tokyo','東京'),
      nyc:w('뉴욕 · 맨해튼','New York','ニューヨーク'),sin:w('싱가포르','Singapore','シンガポール')
    }
    if(observationRegions.tallinn)places.tallinn=w('탈린 · 배송 로봇','Tallinn · Delivery robot','タリン・配送ロボット')
    if(observationRegions.depot)places.depot=w('MUTC · 정류장','MUTC · Bus stop','MUTC・バス停')
    if(observationRegions.songdo)places.songdo=w('송도 · 드론','Songdo · Drone','松島・ドローン')
    if(observationRegions.chicago)places.chicago=w('시카고 · 드론','Chicago · Drone','シカゴ・ドローン')
    if(observationRegions.shibuya)places.shibuya=w('시부야 · 영상','Shibuya · Video','渋谷・映像')
    if(observationRegions.frick)places.frick=w('프리크 · 실측','Frick · Survey','フリック・実測')
    if(driveRun&&roadStudy&&engine)places.drive=w('독일 · 차량 주변 3D','Germany · Around the car','ドイツ・車両周辺の3D表示')
    if(storageRun&&warehouseStudy&&engine)places.warehouse=w('물류창고 · 실내 드론','Warehouse · Indoor drone','倉庫・屋内ドローン')
    if(lensSamples&&sensorStudy&&engine)places.lenses=w('드론 광각·줌·열화상','Drone · Three lenses','ドローン・3つのレンズ')
    if(plazaSurvey&&plazaStudy&&engine)places.plaza=w('도르트문트 · 드론 비행','Dortmund · Drone flight','ドルトムント・ドローン')
    if(buildingPlans&&stackStudy&&engine)places.campus=w('탈린 · 건물 4개 층','Tallinn · 4 floors','タリン・4フロア')
    $('sArea').hidden=!engine||!places[region.id]
    if(!$('sArea').hidden){
      for(const [value,name] of Object.entries(places))$('sArea').add(new Option(name,value))
      $('sArea').value=region.id
      $('sArea').onchange=e=>{
        if(e.target.value==='drive'){
          e.target.value=region.id
          openDrive()
        }else if(e.target.value==='warehouse'){
          e.target.value=region.id
          openWarehouse()
        }else if(e.target.value==='lenses'){
          e.target.value=region.id
          openLenses()
        }else if(e.target.value==='plaza'){
          e.target.value=region.id
          $('sPlaza').click()
        }else if(e.target.value==='campus'){
          e.target.value=region.id
          $('sBuilding').click()
        }else location.hash='#lab/7/'+(['tallinn','depot'].includes(e.target.value)?0:12)+'/'+e.target.value+'/sight'
      }
    }
    const pair=document.querySelector('meta[name="field-view"]')
    async function openDrive(query=new URLSearchParams()){
      stop()
      const sampleData=await sample(driveRun)
      if(!sampleData)return
      const lang=document.documentElement.lang,dark=document.documentElement.dataset.theme==='dark'
      roadStudy(sampleData,{
        lang,dark,topic:query.get('drive'),skin:query.get('skin'),ride:query.get('ride')==='1',tracking:query.get('tracking'),art:query.get('art'),before:query.get('before'),cut:query.get('cut'),artEye:query.get('artEye'),heat:query.get('heat')==='1',
        match:query.get('match')==='1',start:query.has('tick')?Number(query.get('tick')):undefined,
        engine:query.has('ai')?Number(query.get('ai')):undefined,
        flow:driveFlow,vision:driveVision,close:()=>$('sArea')?.focus({preventScroll:true})
      })
    }
    if(driveRun&&roadStudy&&engine){
      const url=new URL(location.href)
      if(url.searchParams.has('drive')){
        const query=new URLSearchParams(url.searchParams)
        for(const k of ['drive','skin','heat','match','tick','ai','ride','tracking','art','before','cut','artEye'])url.searchParams.delete(k)
        try{history.replaceState(null,'',url)}catch{}
        const link=$('sArea')
        queueMicrotask(()=>{if(link.isConnected)openDrive(query)})
      }
    }
    async function openWarehouse(topic){
      stop()
      const sampleData=await sample(storageRun)
      if(!sampleData)return
      const lang=document.documentElement.lang,dark=document.documentElement.dataset.theme==='dark'
      warehouseStudy(sampleData,{lang,dark,topic,close:()=>$('sArea').focus({preventScroll:true})})
    }
    if(storageRun&&warehouseStudy&&engine){
      const url=new URL(location.href)
      if(url.searchParams.has('warehouse')){
        const topic=url.searchParams.get('warehouse')
        url.searchParams.delete('warehouse')
        try{history.replaceState(null,'',url)}catch{}
        const link=$('sArea')
        queueMicrotask(()=>{if(link.isConnected)openWarehouse(topic)})
      }
    }
    async function openLenses(topic){
      stop()
      const sampleData=await sample(lensSamples)
      if(!sampleData)return
      const lang=document.documentElement.lang,dark=document.documentElement.dataset.theme==='dark'
      sensorStudy(sampleData,{lang,dark,topic,close:()=>$('sArea').focus({preventScroll:true})})
    }
    if(lensSamples&&sensorStudy&&engine){
      const url=new URL(location.href)
      if(url.searchParams.has('lenses')){
        const topic=url.searchParams.get('lenses')
        url.searchParams.delete('lenses')
        try{history.replaceState(null,'',url)}catch{}
        const link=$('sArea')
        queueMicrotask(()=>{if(link.isConnected)openLenses(topic)})
      }
    }
    const park=$('sPlaza')
    if(engine&&plazaStudy&&plazaSurvey){
      park.hidden=false
      const show=async options=>{
        stop()
        const sampleData=await sample(plazaSurvey)
        if(!sampleData)return
        const lang=document.documentElement.lang,dark=document.documentElement.dataset.theme==='dark'
        plazaStudy(sampleData,{lang,dark,...options,close:()=>park.focus({preventScroll:true})})
      }
      park.onclick=()=>show({})
      const url=new URL(location.href)
      if(url.searchParams.has('plaza')){
        const params=url.searchParams
        const subject=params.get('plaza'),mode=params.get('rig'),view=params.get('look')
        const at=params.has('plazaAt')?Number(params.get('plazaAt')):undefined
        for(const key of ['plaza','plazaAt','rig','look'])params.delete(key)
        try{history.replaceState(null,'',url)}catch{}
        queueMicrotask(()=>{if(park.isConnected)show({subject,at,view,mode})})
      }
    }
    const tower=$('sBuilding')
    if(engine&&stackStudy&&buildingPlans){
      tower.hidden=false
      const launch=async level=>{
        stop()
        const sampleData=await sample(buildingPlans)
        if(!sampleData)return
        const lang=document.documentElement.lang,theme=document.documentElement.dataset.theme||'dark'
        stackStudy(sampleData,{lang,level,dark:theme==='dark',
          apply:pair?choice=>{
            const url=new URL(pair.content,location.href)
            url.search=new URLSearchParams({site:'campus',lang,theme,...choice})
            location.assign(url)
          }:null})
      }
      tower.onclick=()=>launch(4)
      const url=new URL(location.href)
      if(url.searchParams.has('building')){
        const key=Number(url.searchParams.get('building'))
        url.searchParams.delete('building')
        try{history.replaceState(null,'',url)}catch{}
        queueMicrotask(()=>{if(tower.isConnected)launch(key)})
      }
    }
    const match=$('sMatch')
    if(pair&&engine&&places[region.id]&&((location.protocol==='file:'&&pair.content==='index.html')||pair.content==='https://vision.atrn.ai/field-view/')&&(engine.recorded||location.hash.split('/')[2]==='12')){
      match.hidden=false
      const link=()=>{
        const url=new URL(pair.content,location.href)
        url.search=new URLSearchParams({...(engine.recorded?{site:record.trace.id}:{map:region.id}),lang:document.documentElement.lang,theme:document.documentElement.dataset.theme||'dark',
          at:+elapsed.toFixed(6),pan,tilt,zoom,focus:target||'',eyes:dual?2:1,
          ...(servo?{speed:servo.rate,delay:servo.delay}:{})})
        if(depot&&stopLens===2)url.searchParams.set('view','platform')
        if(only)url.searchParams.set('only','1')
        if(junction&&['R01','P01','P02'].includes(target))url.hash='sidewalk'
        match.href=url.href
      }
      if(street){
        const crowd=document.createElement('a')
        crowd.id='sCrowdStudy'
        crowd.textContent=w('군중 속 3D 동작 비교 ↗','Compare crowd poses ↗','群衆の3D姿勢を比較 ↗')
        const locate=()=>{
          link()
          const url=new URL(match.href)
          // Preserve an explicit pedestrian selection. Use the crossing
          // example if the current target is the bus or delivery robot.
          if(!target?.startsWith('P')){
            url.searchParams.set('focus','P01')
            url.searchParams.set('at','0.7')
          }
          url.hash='crowd'
          crowd.href=url.href
        }
        crowd.onfocus=crowd.onpointerdown=crowd.onclick=locate
        locate()
        match.after(crowd)
      }
      if(raised){
        const demo=document.createElement('a')
        demo.id='sImageStudy'
        const url=new URL(pair.content,location.href)
        url.search=new URLSearchParams({site:'chicago',lang:document.documentElement.lang,
          theme:document.documentElement.dataset.theme||'dark',at:'4.004',focus:'C02'})
        url.hash='pixels'
        demo.href=url.href
        demo.textContent=w('영상에서 차량 4대 추적 ↗','Track four cars from pixels ↗','映像で4台を追跡 ↗')
        match.after(demo)
      }
      match.onfocus=match.onpointerdown=match.onclick=link
      link()
    }
    $('sTrackRow').hidden=!engine?.recorded&&!frame.tracks.length
    $('sTrack').onchange=e=>pickTarget(e.target.value)
    $('sExit').onclick=exit
    $('sWatch').hidden=!engine
    $('sWatch').onclick=()=>{only=!only;draw()}
    $('sA').onclick=()=>{dual=false;draw()}
    $('sAB').onclick=()=>{dual=true;draw()}
    $('sPlan').onclick=()=>{overhead=!overhead;reset();describe()}
    $('sCut').onclick=()=>{cut=!cut;relief();reset();describe()}
    $('sImport').onclick=()=>pick()
    $('sFollow').onclick=()=>{
      if(following)reset()
      else{following=true;draw()}
      describe()
    }
    if(engine){
      $('sMotor').onclick=()=>{
        servo=servo?null:{rate:45,delay:.3}
        dual=true
        draw()
      }
      $('sAim').onclick=()=>{
        if(servo){servo=null;draw()}
        const pt=frame.tracks.find(tr=>tr.id===target)
        if(!pt)return
        const c=frame.cameras[1],x=pt.position[0]-c.position[0],z=pt.position[1]-c.position[1]
        const yaw=Math.atan2(x,-z)*180/Math.PI
        pan=Math.round(((pan+yaw-c.yaw+900)%360)-180)
        const h=pt.kind==='robot'?.435:pt.kind==='person'?.998:pt.kind==='bus'?1.81:pt.kind==='truck'?1.77:.882
        const pitch=Math.atan2(c.position[2]-h-pt.position[2],Math.hypot(x,z))*180/Math.PI
        tilt=Math.max(-45,Math.min(60,Math.round(pitch-c.tilt+tilt)))
        dual=true;draw()
      }
      $('sPlay').onclick=()=>{
        if(playing){stop();return}
        if(elapsed>=engine.duration)elapsed=0
        playing=true;last=0;clock=elapsed;describe()
      }
      $('sTime').oninput=e=>{stop();elapsed=Number(e.target.value);draw()}
      $('sAngle').oninput=e=>{pan=Number(e.target.value);draw()}
      $('sZoom').oninput=e=>{zoom=Number(e.target.value);draw()}
    }
    if(engine?.recorded){
      const order=tr=>tr.kind==='robot'?-4:junction&&tr.kind==='person'?-3:tr.kind==='bus'?-2:frame.tracks.some(v=>v.id===tr.id)?-1:0
      for(const tr of engine.subjects.slice().sort((a,b)=>order(a)-order(b)))$('sTrack').add(new Option(labelOf(tr),tr.id))
      return
    }
    const host=$('sSubjects')
    for(const tr of frame.tracks){
      const row=document.createElement('button')
      row.type='button';row.dataset.track=tr.id
      const label=document.createElement('span')
      label.textContent=badge(tr.kind)+' '+tr.id
      $('sTrack').add(new Option(label.textContent,tr.id))
      row.append(label,document.createElement('strong'))
      row.onclick=()=>{target=tr.id;draw()}
      host.append(row)
    }
  }
  function relief(){
    U.pick.value=-1;U.isolate.value=-1
    U.cameraCut.value=cut?11:10000
    model.grove.visible=!cut&&!depot&&!crossing
    model.far.visible=!cut&&!depot&&!crossing
    if(depot||crossing){model.city.visible=false;layer.section(cut)}
  }
  function describe(){
    const {samples:n,visibleA:a,union:b}=frame.grid
    const count=dual?b:a
    const pct=q=>n?(100*q/n).toFixed(1)+'%':'—'
    $('sSeen').textContent=pct(count)
    $('sBlind').textContent=pct(n-count)
    $('sPlus').textContent=n?'+'+(100*(b-a)/n).toFixed(1)+w('%p',' pp',' pt'):'—'
    $('sTrack').value=target||''
    $('sFollow').setAttribute('aria-pressed',String(following))
    $('sFollow').textContent=following?w('전체 구역','All','全体'):w('따라가기','Follow','追従')
    const tracked=frame.tracks.find(tr=>tr.id===target)
    const inScope=tracked&&!filtered(tracked)
    $('sFollow').disabled=!inScope&&!following
    if(engine){
      $('sAim').disabled=!inScope
      const monitor=$('sWatch')
      const result=inView(frame.tracks,dual)
      const n=result.visible.length
      monitor.dataset.count=String(n)
      monitor.setAttribute('aria-pressed',String(only))
      monitor.textContent=w('시야 안','In view','視野内')+' '+n
      const {person,vehicle,robot}=result.lanes
      const tip=w('3D에 시야 안의 대상만 표시','Show only tracks in view in 3D','視野内の対象だけを3D表示')+' · '+
        w('사람','People','人')+' '+person.length+' · '+w('차량','Vehicles','車両')+' '+vehicle.length+' · '+w('로봇','Robots','ロボット')+' '+robot.length+
        w(' · 모의 경로 포함 ',' · Simulated tracks in view ','・うち仮想 ')+result.simulated
      monitor.title=tip;monitor.setAttribute('aria-label',tip)
    }
    $('sA').setAttribute('aria-pressed',String(!dual))
    $('sAB').setAttribute('aria-pressed',String(dual))
    $('sPlan').textContent=overhead?'3D':w('위에서','Top','上から')
    $('sCut').textContent=cut?w('원래 높이','Height','元の高さ'):w('단면 보기','Cutaway','断面表示')
    if(engine){
      $('sPlay').textContent=playing?w('Ⅱ 정지','Ⅱ Pause','Ⅱ 停止'):w('▶ 재생','▶ Play','▶ 再生')
      $('sTime').value=elapsed
      $('sTick').textContent=seconds(elapsed)
      const turn=frame.motor?Math.round(((frame.motor.pan%360)+540)%360-180):pan
      $('sAngle').value=turn
      $('sAngle').disabled=!dual||!!servo
      $('sDeg').textContent=turn+'°'
      $('sMotor').disabled=!target
      $('sMotor').setAttribute('aria-pressed',String(!!servo))
      $('sDrive').hidden=!servo||!dual
      if(servo&&dual){
        const cue=frame.motor.relay
        const title=cue<0?w('방향 유지','Holding','方向維持'):w('입력 ','Cue ','入力 ')+(cue?'B':'A')
        $('sDrive').textContent=title+' · '+w('가정','Model','仮定')+' '+servo.rate+'°/s · '+Math.round(servo.delay*1000)+' ms'
      }
      $('sZoom').value=zoom
      $('sZoom').disabled=!dual
      $('sFactor').textContent=zoom.toFixed(2)+'×'
    }
    if(engine?.recorded){
      const a=tracked?.visibility[0],b=dual&&tracked?.visibility[1]
      const v=$('sVisibility')
      v.dataset.seen=String(!tracked?.tentative&&(a==='in-view'||b==='in-view'))
      v.textContent=tracked?.tentative?w('연결 미확정','Unconfirmed','同一性未確認'):!tracked?w('기록 없음','No sample','記録なし'):
        a==='in-view'?b==='in-view'?'A + B':'A':b==='in-view'?'B':
        a==='blocked'||b==='blocked'?w('가림','Blocked','遮蔽'):w('시야 밖','Outside','範囲外')
      if(depot){
        for(const [j,el]of [...$('sChapters').children].entries())el.setAttribute('aria-pressed',String(j===stopLens))
        $('sAB').textContent=pan||tilt||zoom!==1||servo?w('A + 가상 B','A + Virtual B','A + 仮想B'):w('A + 지상 B','A + Ground B','A + 地上B')
      }
      if(raised||crossing){
        for(const [j,el]of [...$('sChapters').children].entries())el.setAttribute('aria-pressed',String(Math.abs(record.trace.moments[j]-elapsed)<.14))
      }
      inset?.draw(elapsed,target)
      return
    }
    for(const [i,tr]of frame.tracks.entries()){
      const [a,b]=tr.visibility
      const active=!hidden(a)||dual&&!hidden(b)
      const row=$('sSubjects').children[i]
      row.setAttribute('aria-pressed',String(tr.id===target))
      row.lastElementChild.dataset.seen=String(active)
      row.lastElementChild.textContent=active?(a==='in-view'?(dual&&b==='in-view'?'A + B':'A'):'B'):
        (a==='blocked'||dual&&b==='blocked'?w('가림','Blocked','遮蔽'):w('시야 밖','Outside','範囲外'))
      if(tr.id===target){
        $('sVisibility').dataset.seen=String(active)
        $('sVisibility').textContent=row.lastElementChild.textContent
      }
    }
  }
  function follow(){
    const tr=frame.tracks.find(tr=>tr.id===target&&!filtered(tr))
    if(!tr)return
    const [x,z]=tr.position
    const human=tr.kind==='person',robot=tr.kind==='robot'
    const range=(robot?3.31:human?5.43:13.9)*Math.max(1,.88/cam.aspect)
    const h=(human?1.34:robot?.88:tr.kind==='bus'||tr.kind==='truck'?1.78:1.25)+tr.position[2]
    const side=(depot&&human?-115:tr.yaw+114)*Math.PI/180
    pose([x+Math.sin(side)*range,h+range*.61,z-Math.cos(side)*range],[x,h,z],43)
  }
  function draw(){
    if(engine)frame=engine.frame(elapsed,pan,dual,tilt,zoom,servo&&{...servo,id:target})
    if(following)follow()
    layer.update(rendered(),dual,target,following,engine?.speed||stationary);describe();refresh()
  }
  function update(t){
    if(!layer||!engine||!playing)return
    clock=Math.min(engine.duration,clock+(last?Math.min(.25,(t-last)/1000):0))
    last=t
    const step=raised?.1001:.1
    const next=Math.min(engine.duration,Math.floor(clock/step+.0001)*step)
    if(clock>=engine.duration)stop()
    if(next!==elapsed){elapsed=next;draw()}
  }
  const tmp=new Vector3()
  function place(){
    if(!layer)return
    const r=el.getBoundingClientRect()
    const active=frame.tracks.find(tr=>tr.id===target&&!filtered(tr))
    const list=[frame.cameras[0],dual?frame.cameras[1]:null,active]
    const info=$('sceneInfo').getBoundingClientRect()
    const taken=[]
    list.forEach((tr,i)=>{
      const marker=pins.children[i]
      marker.hidden=true
      if(!tr)return
      const [x,z,y]=tr.position
      tmp.set(x,y+(i===2?(tr.kind==='robot'?1.36:2.38):0),z).project(cam)
      if(Math.abs(tmp.z)>1||Math.abs(tmp.x)>.94||Math.abs(tmp.y)>.9)return
      let u=(tmp.x+1)*.5*r.width,v=(1-tmp.y)*.5*r.height
      if(u+r.left<info.right+21&&v+r.top<info.bottom+35)v=info.bottom-r.top+38
      if(taken.some(p=>Math.abs(p.x-u)<44&&Math.abs(p.y-v)<32))v+=34
      taken.push({x:u,y:v})
      if(i===2)marker.textContent=tr.id+(tr.tentative?' ?':'')
      marker.hidden=false
      marker.style.left=(r.left+u)+'px';marker.style.top=(r.top+v)+'px'
    })
  }
  let section
  function open(map,stored){
    stopLens=0
    if(depot){
      const options=new URL(location.href).searchParams
      if(options.get('study')===region.id){
        if(options.get('view')==='platform')stopLens=2
        else if(options.get('focus')==='P01')stopLens=1
      }
    }
    const driver=stored?null:cameraStudy(map,depot?stationView(record.trace,stopLens===2):record?.trace)
    const current=stored||driver.frame(driver.start)
    leave()
    section=map
    engine=driver
    frame=current
    layer=sightLayer(scene,current,record?.trace)
    dual=current.mode==='A+B';only=false
    pan=0;tilt=0;zoom=1;servo=null;elapsed=frame.localTime;playing=false;cut=!depot&&!crossing;overhead=false
    target=(street&&engine?.recorded?'P04':engine?.selected)||frame.tracks.find(p=>p.kind==='robot')?.id||frame.tracks[0]?.id
    const url=new URL(location.href)
    const key=url.searchParams
    if(engine&&key.get('study')===region.id&&key.has('at')){
      const q=(k,min,max,def)=>{
        if(!key.has(k))return def
        const value=Number(key.get(k))
        return Number.isFinite(value)&&value>=min&&value<=max?value:def
      }
      elapsed=q('at',0,engine.duration,engine.start)
      pan=q('pan',-180,180,0)
      tilt=q('tilt',-45,60,0)
      zoom=q('zoom',1,4,1)
      dual=key.get('eyes')!=='1'
      only=key.get('only')==='1'
      const focus=key.get('focus')
      if((engine.subjects||frame.tracks).some(p=>p.id===focus))target=focus
      const rate=q('speed',1,180,0)
      if(rate&&target)servo={rate,delay:q('delay',0,2,.3)}
      frame=engine.frame(elapsed,pan,dual,tilt,zoom,servo&&{...servo,id:target})
      for(const k of ['study','at','pan','tilt','zoom','eyes','focus','speed','delay','view','only'])key.delete(k)
      try{history.replaceState(null,'',url)}catch{}
    }
    if(engine?.recorded)inset=evidence(record,pickTarget,time=>{stop();elapsed=time;draw()})
    if(depot)inset?.setView(stopLens)
    $('lab').classList.add('sightOpen')
    $('weather').hidden=true
    pins=document.createElement('div')
    pins.id='sPins';pins.setAttribute('aria-hidden','true')
    pins.innerHTML='<i>A</i><i>B</i><i></i>'
    $('lab').append(pins)
    relief();panel();reset();draw()
    if(document.querySelector(':focus-visible'))$('sExit').focus({preventScroll:true})
  }
  function release(){if(following){following=false;draw()}}
  function pick(center){
    stop()
    const map=center?cameraMap(region,{center}):section
    const token=++revision
    const input=document.createElement('input')
    input.type='file';input.accept='.json,application/json'
    input.onchange=async()=>{
      const file=input.files[0]
      if(!file)return
      try{
        if(file.size>1500000)throw Error('size')
        const stored=inspectFrame(await file.text(),map)
        if(token===revision)open(map,stored)
      }catch(err){
        if(token!==revision)return
        const message=err.message==='Map mismatch'?
          w('현재 건물과 분석 구역이 다릅니다. 내보낸 건물을 먼저 선택해 주세요.',
            'Select the building used for this export first.',
            '書き出しに使った建物を先に選択してください。'):
          w('도시 지도를 분석한 시점 파일을 선택해 주세요.',
            'Choose a city coverage snapshot.',
            '都市の視野分析結果を選択してください。')
        if($('sNotice'))$('sNotice').textContent=message
        else alert(message)
      }
    }
    input.click()
  }
  new MutationObserver(()=>{if(layer){panel();describe()}}).observe(
    document.documentElement,{attributes:true,attributeFilter:['lang']})
  document.addEventListener('keydown',e=>{
    if(layer&&e.key==='Escape'&&!document.querySelector('dialog[open]'))exit()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&layer)stop()})
  return {
    update,place,leave,reset,pick,release,
    get active(){return !!layer},
    start(center){
      if(!cameraStudy)return
      const map=cameraMap(region,{center})
      if(record||map.buildings.length||map.roads.length)open(map)
    }
  }
}
