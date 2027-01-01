export const common={
 city:"기타큐슈|Kitakyushu|北九州",
 areas:"도심과 캠퍼스|Choose an area|エリアを選択",
 center:"고쿠라역 일대|Kokura Station|小倉駅周辺",
 campus:"대학 캠퍼스|Hibikino campus|ひびきの",
 dateTitle:"기록 날짜|Recorded on|記録日",
 placeLabel:"조사 지점|Count location|調査地点",
 building:"건물|Building|建物",
 clockLabel:"현지 시각|Local time|現地時刻",
 play:"시간 순서대로 보기|Play the day|時間を進める",
 pause:"일시 정지|Pause|一時停止",
 prev:"한 시간 전|Previous hour|1時間前",
 next:"한 시간 뒤|Next hour|1時間後",
 theme:"테마 전환|Switch theme|配色を切り替え",
 home:"처음 시점으로|Fit the scene|初期表示",
 left:"왼쪽으로 회전|Rotate left|左へ回転",
 right:"오른쪽으로 회전|Rotate right|右へ回転",
 plus:"확대|Zoom in|拡大",
 minus:"축소|Zoom out|縮小",
 seek:"기록 시각|Recorded hour|記録時刻",
 orbit:"건물 입체도|3D model|立体図",
 flat:"위에서 보기|Site plan|平面図",
 storyTitle:"다른 시점 보기|Explore|見どころ",
 chartHint:"막대를 눌러 이동|Select an hour|棒を押して移動",
 estimate:"시간당 환산|City estimate|市の推計",
 count:"명/시간|per hour|人/時",
 west:"서쪽|West|西向き",
 east:"동쪽|East|東向き",
 north:"북쪽|North|北向き",
 south:"남쪽|South|南向き",
 directions:"방향별 통행량|Hourly crossings|方向別通行量",
 loads:"냉난방 열부하|Thermal load|冷暖房の熱負荷",
 supply:"공급|Supply|往き",
 return:"환수|Return|戻り",
 flow:"유량|Flow|流量",
 cooling:"냉방|Cooling|冷房",
 heating:"난방|Heating|暖房",
 idle:"열부하 0|Zero load|負荷ゼロ",
 blank:"조사 안 함|No count|調査なし",
 unknown:"이 시간대는 6·11·12번 지점만 조사했습니다. 회색 표시는 통행량을 알 수 없는 곳입니다.|Only sites 6, 11 and 12 were counted after 19:00. Grey markers have no count.|19時以降は地点6・11・12のみ調査。灰色の地点は通行量が不明です。",
 questionCity:"아침과 저녁, 사람들은 어느 쪽으로 더 많이 걸을까요?|Which way do people walk at different hours?|時間帯によって歩く方向はどう変わる？",
 infoCity:"2025년 11월 · 지도에서 번호를 고르고 시간을 옮겨 보세요. 같은 지점의 두 방향을 비교할 수 있습니다.|November 2025 · Pick a numbered site and scrub the hour to compare both directions.|2025年11月。地図の番号を選び、時刻を動かして両方向の通行量を比べます。",
 questionCampus:"냉난방을 가장 많이 쓰는 시간은 건물마다 다를까요?|When does each campus building need heating or cooling?|同じキャンパスでも冷暖房が必要な時間は違う？",
 infoCampus:"2018년 히비키노 캠퍼스 · 건물과 시간을 고르면 냉온수의 온도와 유량에 따라 열부하가 어떻게 달라지는지 볼 수 있습니다.|Hibikino campus, 2018 · Select a building and see how flow and water temperatures shape the load.|ひびきのキャンパス、2018年。建物と時刻を選んで、冷温水の温度差と流量が熱負荷にどう影響するかを確認します。",
 metaCity:"50분 관측을 1시간으로 환산 · 지점은 대략적인 위치입니다.|50 minutes scaled to one hour · Approximate survey sites.|50分間の観測を1時間に換算。地点は概略位置です。",
 metaCampus:"건물은 명칭으로 추정했습니다. 수치는 냉난방 열부하(kW)입니다.|Approximate matches by name. Values describe thermal load, not electrical demand.|施設名で照合。表示は熱負荷です。消費電力とは異なります。",
 method:"자료 출처와 계산 방법|Data, method and limits|出典と算出方法",
 notice:"과거 기록 재생 · 실시간 관제 연결 없음|Historical replay · No live feed|過去の記録を再生・ライブ接続なし",
 data:"이 장면의 데이터 CSV ↓|Download this series ↓|表示中のデータ CSV ↓",
 between:"두 방향 차이|Directional gap|方向別の差",
 missingMsg:"수치가 없는 시간입니다|No observation for this hour|この時間は調査対象外です",
 focus:"지도에서 위치 선택|Choose a location|地図の地点を選択",
 timeAt:"시|:00|時",
 sourceLabel:"공개 자료|Open records|公開データ",
 move:"드래그로 회전 · 두 손가락으로 확대|Drag to orbit · Pinch to zoom|ドラッグで回転・ピンチで拡大",
 watts:"열부하 차이|Difference in thermal load|熱負荷の差",
 sites:"조사도 번호|Survey site|調査地点",
 more:"증가|more|増加",less:"감소|less|減少"
};
export const topics={
 center:[
 "일요일과 화요일 오후 1시|Sunday vs Tuesday at 13:00|日曜と火曜の13時",
 "아침과 저녁의 통행 방향|When the busier direction flips|朝と夕方、どちら向き？",
 "저녁에 숫자가 사라지는 이유|Why do counts vanish after 19:00?|夜に空欄が増える理由"
 ],
 campus:[
 "학술정보센터의 냉방 수요가 가장 큰 시간|Media Center cooling peak|学術情報センターの冷房ピーク",
 "체육관의 평일과 주말|Weekday vs Saturday in the gym|体育館の平日と土曜",
 "새벽에도 흐르는 온수|Heating water after midnight|深夜も流れる温水"
 ]};
export const buildings=[
 "학술정보센터|Media Center|学術情報センター",
 "체육관|Gymnasium|体育館",
 "계측·분석센터|Measurement Center|計測・分析センター"
 ];
export const sites=[
 "신칸센 출구 · 1~2층|Shinkansen exit · floors 1–2|新幹線口 1・2階",
 "고쿠라성 출구 2~3층|Castle exit · floors 2–3|小倉城口 2〜3階",
 "역 앞 동서 통로|Station approach|駅前の東西通路",
 "상점가 서쪽|Western shops|商店街西側",
 "큰길 북쪽|North of the avenue|大通りの北側",
 "헤이와도리 서쪽|West of Heiwa-dori|平和通りの西側",
 "상점가 남북 통로|Shopping street|商店街の南北通路",
 "고몬지도리 북쪽|North of Komonji-dori|小文字通りの北側",
 "강변 쪽 상점가|Riverside shops|川沿いの商店街",
 "강변 북쪽|North riverside|川沿い北側",
 "강변 남쪽|South riverside|川沿い南側",
 "헤이와도리 동쪽|East of Heiwa-dori|平和通りの東側"
];
export const method={
 center:[
 "기타큐슈시 2025년도 고쿠라역 주변 보행자 통행량 조사입니다. 11월 2·3·4일 조사원이 지점별로 매시간 50분간 센 뒤 60/50을 곱했습니다. 같은 사람이 여러 지점을 지나거나 되돌아올 수 있습니다. 통행량으로 고유 방문자 수, 체류 시간, 광고 주목도를 알 수 없습니다.|Kitakyushu City counted pedestrians near Kokura Station on November 2, 3 and 4, 2025. Surveyors counted for 50 minutes per hour and scaled by 60/50. Repeat crossings are possible. The counts do not measure unique visitors, dwell time or attention to ads.|北九州市の2025年度歩行者通行量調査。11月2・3・4日に毎時50分間計測し、60/50倍した推計値です。同じ人の再通過も含み得ます。来訪者の実人数、滞在時間、広告への注目度は分かりません。",
 "1번은 신칸센 출구 세 지점, 2번은 고쿠라성 출구 2~3층 계단과 승강기 두 지점의 공식 소계를 사용했습니다. 세부 수치는 반올림으로 차이가 날 수 있습니다. 9~18시에는 1~11번, 19~23시에는 6·11·12번만 조사했습니다. A와 B 방향은 조사도 화살표를 따릅니다. 11월 4일은 시트 제목에 전년이 남아 있어 조사 개요와 표 본문의 날짜를 사용했습니다.|Site 1 combines three Shinkansen exits. Site 2 covers stairs and lifts between floors 2 and 3 at the Castle exit. The published subtotals can differ from rounded components. Sites 1–11 were observed from 09:00 to 18:59 and sites 6, 11 and 12 from 19:00 to 23:59. A/B follow survey arrows. November 4 uses the table heading and survey description, as the worksheet tab retains the previous year.|1は新幹線口3地点、2は小倉城口2〜3階の階段とエレベーター2地点の公式小計です。端数処理で細目とずれる場合があります。9〜18時台は1〜11、19〜23時台は6・11・12のみ。A/Bは調査図の矢印に対応します。11月4日はシート名に前年が残っているため、調査概要と表内の日付を採用しました。"
 ],
 campus:[
 "2018년 1월 24일, 7월 18일, 8월 4일의 시간별 기록입니다. 원자료의 Media building, GYM, Measurement building을 대학과 연구단지의 시설 안내도에 대조했습니다. 학술정보센터에는 도서관과 정보 시설이 함께 있습니다. 계량기의 좌표나 공급 구역 경계가 없어 건물 연결은 추정입니다. 나머지 계량기를 임의로 배정하지 않았습니다.|Hourly readings on January 24, July 18 and August 4, 2018. We matched Media building, GYM and Measurement building by name and position on campus guides. The Media Center includes a library and computing facilities. Meter locations and service boundaries were unavailable. These matches are approximate. Other meters are unassigned.|2018年1月24日・7月18日・8月4日の毎時の記録。Media building、GYM、Measurement buildingを施設名と案内図で照合しました。学術情報センターには図書館と情報処理設備があります。計器の座標や供給範囲が不明なため、建物との対応は推定です。他の計器は割り当てていません。",
 "열부하는 원본 Load (kW) 열의 절댓값입니다. 공급 온도에서 환수 온도를 뺀 값에 유량(m³/h)과 7/6을 곱해 검산했습니다. 음수는 냉방, 양수는 난방입니다. 원자료의 별도 누계 항목은 섞지 않았습니다. 이 수치만으로 전기요금이나 낭비 여부를 판단할 수 없습니다.|The value is the magnitude of Load (kW). We checked each row as (supply − return) × flow in m³/h × 7/6. A negative sign denotes cooling and a positive sign heating. Separate load columns are excluded. The numbers cannot establish electricity cost or waste.|元データのLoad (kW)の絶対値を表示します。往きと戻りの温度差に流量（m³/h）と7/6を掛けて検算しました。負が冷房、正が暖房。別の負荷列は含みません。この数値だけで電気代や無駄は判定できません。"
 ]};
