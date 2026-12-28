'use strict'
// A wall value stores local calendar fields on a UTC scale. Only instants are
// absolute times. Derive the offset at each instant, never from today's offset.
const lessonClock = (() => {
  const MIN = 60000, DAY = 1440 * MIN
  const seoul = 'Asia/Seoul'
  const formats = new Map()
  function wall(t, zone) {
    if (!formats.has(zone)) formats.set(zone,new Intl.DateTimeFormat('en-US',{
      timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    }))
    const parts={}
    for (const {type,value} of formats.get(zone).formatToParts(t)) parts[type]=Number(value)
    return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour%24,parts.minute)
  }
  const day=t=>Math.floor(t/DAY)*DAY
  const offset=(t,z)=>wall(t,z)-Math.floor(t/MIN)*MIN
  function resolve(local,zone) {
    // Both sides of a clock change are candidates. Nonexistent times have none.
    const offsets=new Set([-DAY,0,DAY].map(d=>offset(local+d,zone)))
    return [...offsets].map(o=>local-o).filter(t=>wall(t,zone)===local)
  }
  const fmt=options=>new Intl.DateTimeFormat('en-US',{...options,timeZone:'UTC'})
  const monthDay=fmt({month:'short',day:'numeric'})
  const weekday=fmt({weekday:'short'})
  const fullDate=fmt({month:'short',day:'numeric',year:'numeric'})
  const time=fmt({hour:'numeric',minute:'2-digit',hour12:true})
  const zoneName=z=>z.split('/').pop().replaceAll('_',' ')
  function utcLabel(value) {
    const minutes=Math.abs(value/MIN)
    return 'UTC'+(value<0?'−':'+')+Math.floor(minutes/60)+(minutes%60?':'+String(minutes%60).padStart(2,'0'):'')
  }
  function build(hours,zone,now,week) {
    const first=day(wall(now,zone))+week*7*DAY
    const rows=Array.from({length:7},(_,i)=>({date:first+i*DAY,ranges:[]}))
    // Split at local midnight or a change in UTC offset. The timeline is
    // continuous even when a local clock repeats an hour or skips an hour.
    function add(start,end,booked) {
      while(start<end){
        const local=wall(start,zone), date=day(local), diff=local-start
        let stop=Math.min(end,date+DAY-diff)
        if(offset(stop-MIN,zone)!==diff){
          let lo=start,hi=stop
          while(hi-lo>MIN){
            const mid=lo+Math.floor((hi-lo)/MIN/2)*MIN
            if(offset(mid,zone)===diff)lo=mid
            else hi=mid
          }
          stop=hi
        }
        const row=rows[(date-first)/DAY]
        if(row)row.ranges.push({start,end:stop,booked,diff,
          text:time.format(local)+' – '+(stop+diff===date+DAY?'midnight':time.format(stop+diff))})
        start=stop
      }
    }
    // Pad both ends so lessons crossing date lines fall on the student's day.
    for(let k=-2;k<9;k++){
      const date=first+k*DAY
      const {hours:[open,close],booked}=hours[(new Date(date).getUTCDay()+6)%7]
      const origin=date-540*MIN
      let cursor=open
      for(const [a,b] of booked){
        add(origin+cursor*MIN,origin+a*MIN,false)
        add(origin+a*MIN,origin+b*MIN,true)
        cursor=b
      }
      add(origin+cursor*MIN,origin+close*MIN,false)
    }
    for(const row of rows){
      if(new Set(row.ranges.map(r=>r.diff)).size>1){
        for(const r of row.ranges)r.text+=' ('+utcLabel(r.diff)+')'
      }
    }
    const end=first+6*DAY
    const startLabel=new Date(first).getUTCFullYear()===new Date(end).getUTCFullYear()?monthDay:fullDate
    return {label:startLabel.format(first)+' – '+fullDate.format(end),rows}
  }
  return {build,resolve,wall,monthDay,weekday,fullDate,time,zoneName,utcLabel,offset,seoul}
})()

if(typeof module==='object' && module.exports)module.exports=lessonClock
const scheduleView = typeof document==='undefined'?null:(()=>{
  const el=id=>document.getElementById(id)
  const hours=JSON.parse(el('teaching-hours').textContent)
  const clock=lessonClock, seoul=clock.seoul
  const device=Intl.DateTimeFormat().resolvedOptions().timeZone||seoul
  const select=el('tz')
  let zone=device,mode='device',week=0,current
  const fallbackZones=['America/New_York','America/Chicago','America/Los_Angeles','America/Toronto','America/Sao_Paulo','Europe/London','Europe/Paris','Europe/Madrid','Europe/Berlin','Asia/Kolkata','Asia/Tokyo','Asia/Bangkok','Asia/Shanghai','Australia/Sydney','Pacific/Auckland','Africa/Cairo','Africa/Johannesburg']
  function populate(){
    if(select.options.length)return
    const zones=new Set([device,seoul,'UTC',...(Intl.supportedValuesOf?.('timeZone')||fallbackZones)])
    const sorted=[...zones].map(z=>[z,z.replaceAll('_',' ').split('/').reverse().join(' · ')]).sort((a,b)=>a[1].localeCompare(b[1]))
    for(const [z,label] of sorted)select.add(new Option(label,z))
    select.value=zone
  }
  function render(){
    populate()
    select.value=zone
    el('device-zone').setAttribute('aria-pressed',mode==='device')
    el('seoul-zone').setAttribute('aria-pressed',mode==='seoul')
    current=clock.build(hours,zone,Date.now(),week)
    el('prev-week').disabled=week===0
    el('week-label').textContent=current.label
    el('week-list').innerHTML=current.rows.map(row=>{
      const spans=row.ranges.map(r=>'<span class="'+(r.booked?'busy':'free')+'"><span class="sr-only">'+(r.booked?'Booked':'Available')+'</span>'+r.text+'</span>').join('')
      return '<div class="day-row"><div><strong>'+clock.weekday.format(row.date)+'</strong><small>'+clock.monthDay.format(row.date)+'</small></div><div class="ranges">'+(spans||'No lessons')+'</div></div>'
    }).join('')
  }
  function change(next,source){zone=next;mode=source;render()}
  el('device-zone').onclick=()=>change(device,'device')
  el('seoul-zone').onclick=()=>change(seoul,'seoul')
  select.onchange=()=>change(select.value,select.value===seoul?'seoul':select.value===device?'device':'custom')
  el('prev-week').onclick=()=>{week=Math.max(0,week-1);render()}
  el('next-week').onclick=()=>{week++;render()}
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && !select.closest('section').hidden)render()
  })
  function requestTime(value,duration=20){
    const local=Date.parse(value+'Z')
    if(!Number.isFinite(local))return {error:'Choose a date and time.'}
    const candidates=clock.resolve(local,zone)
    if(!candidates.length)return {error:'The clocks change at this time. Choose another time.'}
    if(candidates.length>1)return {error:'This hour occurs twice. Select Korea (KST) on Schedule to specify the exact time.'}
    const t=candidates[0],kst=clock.wall(t,seoul)
    if(t<=Date.now())return {error:'That time has passed. Try a future date or leave the time blank.'}
    const d=new Date(kst),start=d.getUTCHours()*60+d.getUTCMinutes()
    const {hours:[open,close],booked}=hours[(d.getUTCDay()+6)%7]
    if(start<open||start+duration>close||booked.some(([a,b])=>start<b&&start+duration>a)){
      return {error:'That time doesn’t fit a '+duration+'-minute session. Check my schedule or leave it blank.'}
    }
    const stamp=v=>clock.fullDate.format(v)+', '+clock.time.format(v)
    return {text:(zone===seoul?'':stamp(local)+' ('+zone+', '+clock.utcLabel(local-t)+')\nSeoul: ')+stamp(kst)+' (KST)'}
  }
  el('save-week').onclick=async()=>{
    await document.fonts.ready
    const image=document.createElement('canvas')
    const heights=current.rows.map(row=>Math.max(62,24+row.ranges.length*24))
    image.width=420*3;image.height=(172+heights.reduce((a,b)=>a+b,0)+34)*3
    const ctx=image.getContext('2d')
    ctx.scale(3,3)
    const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
    const text=(value,x,y,size,weight,color,max=380)=>{
      ctx.fillStyle=color;ctx.font=weight+' '+size+'px Roboto, sans-serif';ctx.fillText(value,x,y,max)
    }
    const navy='#0c2943',blue='#075b91',muted='#506070'
    rect('#fff',0,0,420,image.height/3)
    rect(navy,0,0,420,128)
    text('Korean with Dojun',20,29,15,500,'#98d3fa')
    text(current.label,20,68,25,700,'#fff')
    text(zone.replaceAll('_',' '),20,102,17,500,'#fff')
    rect('#edf6fc',0,128,420,44)
    text('DAY',20,155,12,700,navy)
    text('LOCAL TIME',108,155,12,700,navy)
    text('STATUS',338,155,12,700,navy)
    let top=172
    current.rows.forEach((row,i)=>{
      text(clock.weekday.format(row.date),20,top+25,16,700,navy)
      text(clock.monthDay.format(row.date),20,top+45,14,400,muted)
      if(!row.ranges.length)text('No lessons',108,top+35,15,400,muted)
      row.ranges.forEach((r,j)=>{
        const y=top+heights[i]/2-(row.ranges.length-1)*12+5+j*24
        text(r.text,108,y,16,550,r.booked?muted:blue,216)
        text(r.booked?'Booked':'Available',338,y,14,500,r.booked?muted:blue)
      })
      top+=heights[i];rect('#dce4eb',20,top,380,1)
    })
    text('Times are subject to confirmation.',20,top+22,13,400,muted)
    const a=document.createElement('a')
    a.download='Dojun-'+clock.zoneName(zone)+'-'+new Date(current.rows[0].date).toISOString().slice(0,10)+'.png'
    a.href=image.toDataURL('image/png')
    a.click()
  }
  return {render,requestTime,zoneLabel:()=>clock.zoneName(zone)+(zone===seoul?' · KST':'')}
})()

