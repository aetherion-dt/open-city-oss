import record from "./readings.json" with {type:"json"};
export {record}
export const days = scene=> scene==="center"?record.counts:record.energy
export const limit=(v,min,max)=>Math.max(min,Math.min(max,v))
export const frames=s=>days(s.area)[s.day].hours
export const hour=s=>s.frame+(s.area==='campus'?0:9)
export const entry=(s,p=s.place,t=s.frame)=>frames(s)[t]?.[p]??null
export const magnitude=(s,p=s.place,t=s.frame)=>{
 const v=entry(s,p,t)
 return v==null?null:s.area==='campus'?Math.abs(v[3]):v[0]+v[1]
}
export const stories={
 center:[{place:1,frame:4,day:0},{place:5,frame:0,day:2},{place:11,frame:11,day:0}],
 campus:[{place:0,frame:14,day:0},{place:1,frame:14,day:1},{place:2,frame:2,day:2}]
}
export function restore(q){
 let area=q.get("area")==="campus"?"campus":"center"
 let d=days(area), initial=stories[area][0]
 const get=(name,f,highest,lowest=0)=>{
  const v=q.get(name);if(v===null||!/^\d+$/.test(v))return f
  return limit(Number(v),lowest,highest)
 }
 let day=d.findIndex(r=>r.date===q.get("date"));if(day<0)day=initial.day
 let offset=area==="center"?9:0
 return{area,day,frame:get("hour",initial.frame+offset,23,offset)-offset,place:get("place",initial.place+1,d[day].hours[0].length,1)-1}
}
export function link(s){
 return {area:s.area,date:days(s.area)[s.day].date,hour:hour(s),place:s.place+1}
}
export function toTable(area){
 const urban=area==='center'
 const rows=[urban?['date','start_hour_JST','survey_section','A_per_hour','B_per_hour','total_per_hour','observed_minutes']:
 ['date','hour_JST','load_series','supply_c','return_c','flow_m3_h','signed_load_kw']]
 for(const day of days(area)){
  day.hours.forEach((row,t)=>row.forEach((r,i)=>{
   if(!r)return
   if(urban)rows.push([day.date,t+9,i+1,r[0],r[1],r[0]+r[1],50])
   else rows.push([day.date,t,['Media','GYM','Measurement'][i],...r])
  }))
 }
 return rows.map(r=>r.join(",")).join("\r\n")+"\r\n"
}
export function comparison(s){
 const urban=s.area==="center"
 if(urban&&s.place===5&&hour(s)<19)return{...s,frame:hour(s)<13?8:0}
 if(!urban&&s.place===2)return{...s,frame:s.frame<10||s.frame>=19?13:2}
 return{...s,day:s.day===0?(urban?2:1):0}
}
export function rate(s){
 const value=magnitude(s)
 if(value===null)return null
 const other=comparison(s), old=magnitude(other)
 return old===null?null:{value,other,old,change:value-old}
}
