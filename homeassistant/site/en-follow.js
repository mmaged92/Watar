import {hz,cents,detect,label} from './en-music.js'

export function estimateDelay(deltas){
 const clean=deltas.filter(v=>v>=0&&v<=500).sort((a,b)=>a-b)
 if(clean.length<4)return null
 const median=clean[Math.floor(clean.length/2)]
 const near=clean.filter(v=>Math.abs(v-median)<=30)
 return near.length<4?null:Math.round(near.reduce((a,b)=>a+b)/near.length)
}
export function targets(notes,start,end,unit){
 let time=0
 return notes.slice(start,end).map(({p,d},i)=>{
 const event={p,index:start+i,time,length:d*unit}
 time+=event.length
 return event
 }).filter(e=>e.p!==null)
}

// Permit one result per attack. Sustaining the same note cannot advance twice.
export function matcher(){
 let last=null,first=0,silence=0,stable=0,previous=null,level=0
 return function sample(time,pitch,rms){
 const attack=rms>.012&&rms>level*2.8
 level=.75*level+.25*rms
 if(attack){previous=null;stable=0}
 if(!pitch||pitch.confidence<.88){
 stable=0
 if(++silence>=3)previous=null
 return null
 }
 silence=0
 const f=pitch.f
 if(!stable||Math.abs(cents(f,last))>28){first=time;stable=1}
 else stable++
 last=f
 if(stable<2||previous&&Math.abs(cents(f,previous))<32)return null
 previous=f
 return {time:first,f}
 }
}
export function assess(target,f,a,tolerance){
 const difference=cents(f,hz(target,a))
 return {difference,grade:Math.abs(difference)<=tolerance?'good':Math.abs(difference)<40?'near':'wrong'}
}
export function timedResult(sequence,played,a,tolerance){
 let j=0
 return sequence.map((target,i)=>{
 const left=Math.min(.24,(target.time-(sequence[i-1]?.time??-1))*.5)
 const right=Math.min(.24,((sequence[i+1]?.time??Infinity)-target.time)*.5)
 while(j<played.length&&played[j].time<target.time-left)j++
 let best=null
 while(j<played.length&&played[j].time<target.time+right){
 const attempt=played[j++]
 if(!best||Math.abs(attempt.time-target.time)<Math.abs(best.time-target.time))best=attempt
 }
 if(!best)return {...target,grade:'unknown'}
 return {...target,...assess(target.p,best.f,a,tolerance),ms:Math.round(1000*(best.time-target.time))}
 })
}
export const summary=items=>{
 const heard=items.filter(x=>x.grade!=='unknown')
 const offsets=heard.filter(x=>Number.isFinite(x.ms))
 return {total:items.length,heard:heard.length,correct:heard.filter(x=>x.grade==='good').length,
 error:offsets.length?Math.round(offsets.reduce((s,x)=>s+Math.abs(x.ms),0)/offsets.length):null}
}
export function ratings(rows){
 const heard=rows.filter(r=>Number.isFinite(r.ms))
 if(!heard.length)return null
 const percentage=fn=>Math.round(100*heard.filter(fn).length/rows.length)
 return {pitch:percentage(r=>r.grade==='good'),timing:percentage(r=>Math.abs(r.ms)<=80),missed:rows.length-heard.length}
}
export function describe(s){
 return 'Pitch match: '+s.correct+' of '+s.heard+' detected · uncertain: '+(s.total-s.heard)+(s.error===null?'':' · Mean absolute timing error: '+s.error+' ms')
}
const colors=['good','near','wrong','unknown','fixed']
export function follower(el,data,save,score,scroll,getParts,stop,inputFactory){
 const $=id=>el.querySelector('#'+id)
 let calibration,stream,node,id=0,items=[],heard=[],test=false,unit,active=false
 function end(){
 clearTimeout(calibration);id++;active=false
 if(node){node.port.onmessage=null;node.disconnect();node=null}
 stream?.getTracks().forEach(t=>t.stop());stream=null
 $('listening').hidden=true
 }
 function reset(){
 el.querySelectorAll('[data-idx]').forEach(g=>g.classList.remove(...colors))
 $('evaluation').replaceChildren()
 }
 function paint(index,grade){
 el.querySelectorAll('[data-idx="'+index+'"]').forEach(g=>{g.classList.remove(...colors);g.classList.add(grade)})
 }
 function here(target){
 const part=getParts().find(p=>p.index===target.index)
 $('needle').hidden=false;$('needle').style.left=part.x+'px';scroll(part.x,target.index)
 $('scoreStatus').textContent='Play '+label(target.p)+' · '+hz(target.p,data.a).toFixed(1)+' Hz'
 }
 function finish(results,again=false){
 const stats=summary(results)
 if(!again)stop()
 else reset()
 for(const row of results)paint(row.index,row.grade)
 const report=$('evaluation')
 const title=document.createElement('p')
 title.textContent=describe(stats)
 report.replaceChildren()
 const rating=test?ratings(results):null
 if(test){
  const card=document.createElement('div')
  card.className='takeRating'
  if(rating){
   card.innerHTML='<div>Pitch accuracy<strong>'+rating.pitch+'%</strong></div><div>On the beat<strong>'+rating.timing+'%</strong></div>'
   title.textContent='Rated out of '+stats.total+' notes · Undetected: '+rating.missed+' · ±'+$('tolerance').value+' cents · ±80 ms'
  }else title.textContent='No notes detected for scoring'
  if(rating)report.append(card)
 }
 report.append(title)
 const detail=document.createElement('details')
 detail.innerHTML='<summary>Note details</summary>'
 report.append(detail)
 for(const row of results){
 const b=document.createElement('button')
 const status=({good:'correct',fixed:'corrected',near:'close',wrong:'different',unknown:'uncertain'})[row.grade]
 b.textContent=(row.index+1)+' · '+label(row.p)+' · '+status+
 (Number.isFinite(row.difference)?' · '+Math.round(row.difference)+' cents':'')+
 (Number.isFinite(row.ms)?' · '+Math.abs(row.ms)+' ms '+(row.ms<0?'early':row.ms>0?'late':''):'')
 b.onclick=()=>el.querySelector('[data-idx="'+row.index+'"]')?.scrollIntoView({block:'nearest',inline:'center'})
 detail.append(b)
 }
 if(stats.heard){
 data.performances=[{time:Date.now(),test,bpm:Math.round(15/unit),...stats,...rating},...(data.performances||[])].slice(0,50)
 save()
 }
 }
 async function open(ctx,start,endIndex,seconds,timed){
 reset();test=timed;unit=seconds
 items=targets(score.notes,start,endIndex,unit)
 if(!items.length&&timed!=='calibrate'){stop();$('scoreStatus').textContent='Choose a section with at least one note.';return}
 const token=++id
 $('scoreStatus').textContent='Waiting for microphone permission…'
 try{
 if(!ctx.audioWorklet)throw Error()
 await ctx.audioWorklet.addModule('./listener.js')
 if(token!==id)return
 const s=inputFactory?inputFactory(ctx,timed):await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
 if(token!==id){s.getTracks().forEach(t=>t.stop());return}
 stream=s
 const input=ctx.createMediaStreamSource(s)
 node=new AudioWorkletNode(ctx,'watar-listener')
 input.connect(node).connect(ctx.destination)
 active=true
 $('listening').hidden=false
 if(timed==='calibrate'){
 const begin=ctx.currentTime+.55
 const deltas=[]
 $('scoreStatus').textContent='Measuring latency · Listen without playing'
 for(let i=0;i<6;i++){
 const t=begin+i*.75,o=ctx.createOscillator(),g=ctx.createGain()
 o.frequency.value=i%2?740:880
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.006)
 g.gain.linearRampToValueAtTime(0,t+.12)
 o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.13)
 }
 node.port.onmessage=({data:{samples,time}})=>{
 if(token!==id)return
 const i=Math.floor((time-begin)/.75)
 if(i<0||i>=6||deltas[i]!=null)return
 const r=detect(samples,ctx.sampleRate)
 if(r&&r.confidence>.9&&Math.abs(cents(r.f,i%2?740:880))<25)deltas[i]=(time-begin-i*.75)*1000
 }
 calibration=setTimeout(()=>{
 if(token!==id)return
 const delay=estimateDelay(deltas)
 stop()
 if(delay===null){$('scoreStatus').textContent='Fewer than four consistent signals detected. Correction unchanged.';return}
 $('latency').value=delay;data.delayMs=delay;save()
 $('scoreStatus').textContent='Estimated latency: '+delay+' ms. Recalibrate after changing audio devices.'
 },5100)
 return
 }
 const tolerance=+$('tolerance').value
 const correction=Math.min(500,Math.max(-500,Number($('latency').value)||0))/1000
 data.delayMs=Math.round(correction*1000);save()
 const sample=matcher(),results=[]
 let index=0,wrong=false,origin=Infinity
 heard=[]
 const prompt=()=>{if(!timed)here(items[index])}
 prompt()
 s.getAudioTracks()[0].onended=()=>{
 if(token===id){stop();$('scoreStatus').textContent='Microphone disconnected. Try again.'}
 }
 node.port.onmessage=({data:{time,samples}})=>{
 if(token!==id)return
 if(timed&&time-origin-correction<-.25)return
 let energy=0
 for(const v of samples)energy+=v*v
 const event=sample(time,detect(samples,ctx.sampleRate),Math.sqrt(energy/samples.length))
 if(!event)return
 if(timed){heard.push({f:event.f,time:event.time-origin-correction});return}
 const target=items[index]
 const result=assess(target.p,event.f,data.a,tolerance)
 paint(target.index,result.grade)
 if(result.grade!=='good'){
 wrong=true
 $('scoreStatus').textContent='Target '+label(target.p)+' · '+(result.difference>0?'Lower':'Raise')+' pitch by '+Math.abs(Math.round(result.difference))+' cents'
 return
 }
 results.push({...target,...result,grade:wrong?'fixed':'good'})
 wrong=false
 if(++index===items.length){finish(results);return}
 prompt()
 }
 return {stream,start(t){origin=t},extra:Math.max(0,correction)+.28,
  finish(partial=false){
   if(!active)return
   const elapsed=ctx.currentTime-origin
   const played=partial?items.filter(x=>x.time<elapsed):items
   finish(timedResult(played,heard,data.a,tolerance))
  },
  next(span){
   const boundary=span-Math.min(.24,(span-items.at(-1).time+items[0].time)/2)+items[0].time
   finish(timedResult(items,heard.filter(x=>x.time<boundary),data.a,tolerance),true)
   heard=heard.filter(x=>x.time>=boundary).map(x=>({...x,time:x.time-span}))
   origin+=span
  }
 }
 }catch{
 if(token===id){stop();$('scoreStatus').textContent='Microphone unavailable. Check permission, audio support and secure connection.'}
 }
 }
 return {open,end,reset}
}



