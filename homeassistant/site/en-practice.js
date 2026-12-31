// One practice screen: tuner, metronome, a score to follow, and recording, sharing one audio clock and one microphone.
import {rhythms,clamp,sound,delayControl,countBars,saveDelay} from './en-beat.js'
import {label,hz,cents,detect} from './en-music.js'
import {lineStaff,writtenLabel} from './en-notation.js'
import {matcher} from './en-follow.js'
import {archiveScore,openScore,halfFlatOptions} from './en-omr.js'

const KEY='watar-practice'
const p={bpm:80,beats:4,sub:1,rhythm:-1,volume:70,halfFlat:'',loop:true,autoRec:false,...JSON.parse(localStorage.getItem(KEY)||'{}')}
const save=()=>localStorage.setItem(KEY,JSON.stringify(p))
const clickLevel=()=>p.muted?0:p.volume/100
function updateVolume(){
 $('#pPercent').textContent=p.volume+'%'
 const mute=$('[data-x=mute]')
 mute.setAttribute('aria-pressed',String(!!p.muted))
 mute.textContent=p.muted?'🔇 Unmute':'🔊 Mute'
 if(bus)bus.gain.value=clickLevel()
 save()
}
const lab=()=>JSON.parse(localStorage.getItem('watarLab')||'{}')
const $=s=>document.querySelector('#practice '+s)
const subs=[[1,'♩','beats'],[2,'♫','Duple'],[3,'³','Triple'],[4,'♬','Quadruple'],[5,'5','Quintuple'],[6,'6','Sextuple']]
const meters=[2,3,4,5,6,7]

let readyAt=0,pendingRec=false
let ctx,bus,loop=null,frame=0,queue=[],k=0,bar=0,next=0,start=0,taps=[],ticket=0,playedFrom=0
let mic=null,recorder=null,recChunks=[],recStart=0,closed=true
let seekStart=0,score=null,follow=null,pass=-1,shown=-1,done={},results=[]

export function studio(){
 const arc=(c,r)=>{const a=Math.PI*(1-(c+50)/100);return [150+r*Math.cos(a),150-r*Math.sin(a)]}
 const ticks=[-50,-25,-10,0,10,25,50].map(c=>{const [x1,y1]=arc(c,c%25?112:106),[x2,y2]=arc(c,122);return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>'}).join('')
 return `<section id="practice">
<div class="instruments">

<div class="pcard ptuner">
 <svg class="gauge" viewBox="0 0 300 175" aria-hidden="true"><path class="arc" d="M30 150A120 120 0 0 1 270 150"/><path class="zone" d="${'M'+arc(-8,120).join(' ')+'A120 120 0 0 1 '+arc(8,120).join(' ')}"/><g class="ticks">${ticks}</g><text x="20" y="172">♭</text><text x="272" y="172">♯</text><g class="needle"><line x1="150" y1="150" x2="150" y2="40"/><circle cx="150" cy="150" r="11"/></g></svg>
 <div class="pnote" id="pnote">—</div>
 <div class="pcents" id="pcents">Start the tuner and play a note</div>
 <button class="pbig" data-x="mic">Start tuner</button>
</div>
<div class="pcard pmetro">
 <h3>Metronome</h3>
 <div class="pbpm" dir="ltr"><button data-x="minus" aria-label="Slower">−</button><input id="pbpm" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" aria-label="Beats per minute" value="${p.bpm}"><button data-x="plus" aria-label="Faster">+</button></div>
 <small>BPM</small>
 <div class="prange" dir="ltr"><span>30</span><input type="range" min="30" max="220" value="${p.bpm}" id="ptempo" aria-label="Tempo"><span>220</span></div>
 
 <details><summary>Meter and sound</summary><div class="pchips" id="pmeter">${meters.map(b=>'<button data-meter="'+b+'">'+b+'/4</button>').join('')}</div><div class="pchips" id="psub">${subs.map(([n,s,t])=>'<button data-sub="'+n+'" title="'+t+'">'+s+'</button>').join('')}</div>
 <label class="prhythm">Rhythm<select id="prhythm"><option value="-1">Steady beat</option>${rhythms.map(([n,b,u],i)=>'<option value="'+i+'">'+n+' · '+b+'/'+u+'</option>').join('')}</select></label>
 </details>
 <div id="pdots" dir="ltr" aria-hidden="true"></div>
 <label class="pvol">Metronome volume<input type="range" min="0" max="100" value="${p.volume}" id="pvol" dir="ltr"><output for="pvol" dir="ltr" id="pPercent">${p.volume}%</output></label>
 <div class="prow"><button class="pbig" data-x="play">▶ Metronome</button><button data-x="mute" title="Mute metronome" aria-pressed="${!!p.muted}">${p.muted?'🔇 Unmute':'🔊 Mute'}</button><button data-x="tap">Tap tempo</button></div>
 
</div>
</div><div class="pgrid">
<div class="pcard pscore">

 <div class="prow">
  <button data-a="train5" data-score="new">＋ New score</button>
  <button data-a="train5" data-score="edit">Edit score</button>
  <label class="pbig pfile">Upload score<input type="file" id="pfile" accept="application/pdf,image/png,image/jpeg,.xml,.musicxml,.mxl,.mid,.midi"></label>
  
 </div>
 
 <p id="pscoreStatus" role="status"></p>
 <div class="staff" id="pstaff" dir="ltr"></div>
<div class="noteSeek" dir="ltr"><input type="range" min="1" value="1" id="pseek" aria-label="Note position"><output for="pseek" id="pseekCount"></output></div>
 <strong id="pnow"></strong>
 <div class="prow"><button class="pbig" data-x="along">▶ Play along</button>${delayControl('alongDelay')}<label class="integration"><input type="checkbox" id="ploop">Loop</label></div>
 <small id="psum"></small><details><summary>Import and practice options</summary><div class="prow"><label>Pages<input id="ppages" placeholder="All" maxlength="20" inputmode="numeric"></label>
  <label>Quarter tones<select id="phalf">${halfFlatOptions}</select></label><label class="integration"><input type="checkbox" id="pauto">Record as I play</label></div></details>
</div>
</div>
<div class="prec" hidden>
 <div class="prow"><button class="pbig" data-x="rec">● Record</button><b id="prectime" dir="ltr"></b><label class="integration"><input type="checkbox" id="scoreAutoRec">Record as I play</label><button data-x="takes" aria-expanded="false">My recordings</button></div>
 <small role="status" id="recordStatus"></small>
 <div id="recordLibrary" hidden>
 <small>Only microphone audio is recorded, without the click track. Recordings stay on this device.</small>
 <div id="ptakes"></div></div>
</div>
</section>`
}

// ---------- metronome ----------
const pattern=()=>p.rhythm>=0?rhythms[p.rhythm]:null
const perBar=()=>{const r=pattern();return r?r[3].length:p.beats*p.sub}
const stepTime=()=>{const r=pattern();return r?60/p.bpm*(4/r[2])/(r[3].length/r[1]):60/p.bpm/p.sub}
function hitAt(i,b){
 const r=pattern()
 if(b<0)return i%(r?r[3].length/r[1]:p.sub)?'':i?'n':'a'
 if(r)return r[3][i]
 return i%p.sub?'s':i?'n':'a'
}
function tempo(v){
 p.bpm=clamp(Math.round(v),30,220);save()
 $('#pbpm').value=p.bpm;$('#ptempo').value=p.bpm
 if(follow)layout()
}
function drawControls(){
 const r=pattern()
 $('#pmeter').querySelectorAll('button').forEach(b=>b.classList.toggle('on',!r&&+b.dataset.meter===p.beats))
 $('#psub').querySelectorAll('button').forEach(b=>b.classList.toggle('on',!r&&+b.dataset.sub===p.sub))
 $('#prhythm').value=p.rhythm
 const n=r?r[1]:p.beats
 $('#pdots').innerHTML=Array.from({length:n},(_,i)=>'<i'+(i?'':' class="first"')+'></i>').join('')
 $('[data-x=along]').classList.toggle('willRecord',p.autoRec);$('#ploop').checked=p.loop;$('#pauto').checked=p.autoRec;$('#phalf').value=p.halfFlat
}
function schedule(){
 if(next<ctx.currentTime)next=ctx.currentTime+.01
 while(next<ctx.currentTime+.11){
  sound(ctx,bus,next,hitAt(k,bar),0)
  queue.push({time:next,k,bar})
  next+=stepTime()
  if(++k===perBar()){k=0;bar++}
 }
}
function animate(){
 const t=ctx.currentTime
 if(follow&&pendingRec&&t>=readyAt){pendingRec=false;startRec()}
 let e
 while(queue.length&&queue[0].time<=t)e=queue.shift()
 if(e){
  const r=pattern(),per=r?r[3].length/r[1]:p.sub
  if(!(e.k%per)){
   const beat=e.k/per
   const panels=$('#pdots')
   panels.querySelector('.active')?.classList.remove('active')
   const active=panels.children[beat]
   if(active){
    active.classList.add('active')
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
     active.animate([{filter:'brightness(1.65)'},{filter:'brightness(1)'}],{duration:190,easing:'ease-out'})
   }
   if(e.bar<0)$('#pnow').textContent=follow?'Count-in… '+(Math.abs(e.bar)*(r?r[1]:p.beats)-beat):''
  }
 }
 followFrame(t)
 if(recorder)$('#prectime').textContent=clock((Date.now()-recStart)/1000)
 frame=requestAnimationFrame(animate)
}
async function audio(){
 ctx??=new AudioContext()
 await ctx.resume()
 return ctx
}
async function play(along=false){
 stopBeat()
 const mine=++ticket
 try{
  await audio()
  if(mine!==ticket)return
  if(along){
   if(!score)return say('Upload a score first.')
   p.rhythm=-1;p.beats=score.beats;p.sub=1;drawControls()
   await startMic()
   if(mine!==ticket)return
   follow={notes:score.notes.slice(seekStart),offset:seekStart};layout();pass=-1;done={};results=[]
   pendingRec=p.autoRec&&!recorder
   $('#alongDelay').disabled=true
  }
  bus=ctx.createGain();bus.gain.value=clickLevel();bus.connect(ctx.destination)
  const bars=along?countBars():0
  queue=[];k=0;bar=-bars;next=ctx.currentTime+.08
  start=next+bars*p.beats*60/p.bpm
  readyAt=start;playedFrom=Date.now()
  schedule();loop=setInterval(schedule,25);cancelAnimationFrame(frame);animate()
  $('[data-x=play]').textContent='■ Stop';if(along)$('[data-x=along]').textContent='■ Stop'
 }catch{stopBeat();say('Could not start audio. Check browser settings.')}
}
let logTime=()=>{}
export function stopBeat(){
 ticket++
 if(loop){
  const s=Math.round((Date.now()-playedFrom)/1000)
  if(s>=20&&!daily)logTime(s)
  if(follow&&pass>=0)finishPass()
 }
 clearInterval(loop);loop=null
 if(bus){bus.disconnect();bus=null}
 if(follow&&recorder&&p.autoRec)stopRec()
 if(follow&&(!recorder||p.autoRec))stopMic()
 pendingRec=false
 if(follow&&$('#pnow'))$('#pnow').textContent=''
 if($('#alongDelay'))$('#alongDelay').disabled=false
 follow=null
 if(!document.querySelector('#practice'))return
 $('[data-x=play]').textContent='▶ Metronome';$('[data-x=along]').textContent='▶ Play along'
 $('#pdots').querySelector('.active')?.classList.remove('active')
 $('#pstaff').querySelectorAll('g.now').forEach(g=>g.classList.remove('now'))
}

// ---------- tuner ----------
async function startMic(){
 const requestedVisit=visit
 if(mic)return mic
 await audio()
 if(!navigator.mediaDevices||!ctx.audioWorklet)throw say('The microphone requires a secure connection (HTTPS). Open Watar via watar.moneynut.online.')||Error()
 await ctx.audioWorklet.addModule('./listener.js')
 const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
 if(closed||requestedVisit!==visit||view===9&&!$('#practice .ptuner')?.offsetWidth){stream.getTracks().forEach(t=>t.stop());return null}
 const node=new AudioWorkletNode(ctx,'watar-listener')
 const sink=ctx.createGain();sink.gain.value=0
 ctx.createMediaStreamSource(stream).connect(node).connect(sink).connect(ctx.destination)
 mic={stream,node,sink}
 $('[data-x=mic]').textContent='■ Stop tuner'
 const {a=440,delayMs=0}=lab(),sample=matcher()
 let quiet=0
 node.port.onmessage=({data:{time,samples}})=>{
  if(closed)return stopMic()
  let energy=0
  for(const v of samples)energy+=v*v
  const rms=Math.sqrt(energy/samples.length),pitch=detect(samples,ctx.sampleRate)
  if(pitch&&pitch.confidence>.85){
   quiet=0
   const n=Math.round((69+12*Math.log2(pitch.f/a))*2)/2,c=cents(pitch.f,hz(n,a)),ok=Math.abs(c)<8
   $('#pnote').textContent=label(n)
   $('#pcents').textContent=(ok?'In tune ✓':(c>0?'Sharp by ':'Flat by ')+Math.abs(Math.round(c))+' cents')+' · '+pitch.f.toFixed(1)+' Hz'
   const needle=$('.gauge .needle');needle.style.transform='rotate('+clamp(c,-50,50)*1.8+'deg)'
   $('.ptuner').classList.toggle('ok',ok)
  }else if(++quiet>14){$('#pnote').textContent='—';$('#pcents').textContent='Play a note';$('.gauge .needle').style.transform='';$('.ptuner').classList.remove('ok')}
  const event=sample(time,pitch,rms)
  if(event&&loop&&follow)followHit(event.time-(delayMs||40)/1000,event.f,a)
 }
 return mic
}
function stopMic(){
 if(!mic)return
 mic.node.port.onmessage=null;mic.node.disconnect();mic.sink.disconnect()
 mic.stream.getTracks().forEach(t=>t.stop());mic=null
 if(document.querySelector('#practice')){$('[data-x=mic]').textContent='🎤 Start tuner';$('#pnote').textContent='—';$('#pcents').textContent='Start the tuner and play a note';$('.gauge .needle').style.transform=''}
}

// ---------- score and follower ----------
function say(t){const el=$('#pscoreStatus');if(el)el.textContent=t}
function loadScore(){
 const d=lab()
 const notes=d.staff?.notes||(d.score||[]).map(n=>({p:n,d:4}))
 score=notes?.length?{notes,key:d.staff?.key,beats:d.staff?.beats||4,bpm:d.staff?.bpm||p.bpm}:null
 drawScore()
}
function position(i){
 $('[data-score="edit"]').dataset.index=String(i)
 $('#pseek').value=i+1
 $('#pseekCount').textContent=(i+1)+' / '+score.notes.length
}
function drawScore(){
 seekStart=0
 if(score&&!loop){
  p.rhythm=-1;p.beats=score.beats;p.sub=1
  drawControls()
 }
 $('#pseek').parentElement.hidden=!score
 if(score){$('#pseek').max=score.notes.length;position(0)}
 const el=$('#pstaff')
 if(!score){el.innerHTML='';$('#pnow').textContent='No score yet. Upload a file or write music in Score.';return}
 try{el.innerHTML=lineStaff(score.notes,score.beats,score.key)}catch{el.innerHTML='';$('#pnow').textContent='Could not display this score.';return}
 $('#pnow').textContent=score.notes.filter(n=>n.p!==null).length+' notes · '+score.beats+'/4'
}
function saveScore(s){
 const d=lab()
 archiveScore(score)
 d.staff={key:s.key,notes:s.notes,beats:s.beats,bpm:s.bpm>=30&&s.bpm<=200?s.bpm:(d.staff?.bpm||80)}
 localStorage.setItem('watarLab',JSON.stringify(d))
 score={...d.staff}
 if(s.bpm>=30&&s.bpm<=220)tempo(s.bpm)
 drawScore()
}
function layout(){
 const u=60/p.bpm/4
 let t=0
 follow.items=follow.notes.map(({p:n,d,acc},i)=>{const e={acc,i:i+follow.offset,p:n,start:t,len:d*u};t+=d*u;return e})
 follow.total=t
}
function finishPass(){
 const pitched=follow.items.filter(e=>e.p!==null)
 const right=pitched.filter(e=>done[e.i]==='ok').length,late=pitched.filter(e=>done[e.i]==='slow').length,wrong=pitched.filter(e=>done[e.i]==='off').length
 results=[...results,{right,late,wrong,total:pitched.length}].slice(-6)
 $('#psum').textContent=results.map((r,i)=>'Round '+(i+1)+': ✓ '+r.right+' · ⏱ '+r.late+' · ✗ '+r.wrong+' of '+r.total).join('  |  ')
}
function followFrame(t){
 if(!follow?.items)return
 const rel=t-start
 if(rel<0)return
 const round=Math.floor(rel/follow.total)
 if(round!==pass){
  if(pass>=0)finishPass()
  if(round>0&&!p.loop){stopBeat();$('#pnow').textContent='Piece complete. See results below.';return}
  pass=round;done={};shown=-1
  $('#pstaff').querySelectorAll('g').forEach(g=>g.classList.remove('ok','off','slow','now'))
 }
 const pos=rel-round*follow.total,e=follow.items.findLast(x=>x.start<=pos)
 if(!e||e.i===shown)return
 shown=e.i;position(e.i)
 const box=$('#pstaff')
 box.querySelectorAll('g.now').forEach(g=>g.classList.remove('now'))
 const g=box.querySelectorAll('g[data-i="'+e.i+'"]');g.forEach(x=>x.classList.add('now'))
 if(g[0]){const r=g[0].getBBox();box.scrollLeft=Math.max(0,r.x-box.clientWidth/3)}
 if(!done[e.i])$('#pnow').textContent=e.p===null?'Rest':'Now: '+writtenLabel(e.p,e.acc)
}
function followHit(t,f,a){
 if(!follow?.items)return
 const rel=t-start
 if(rel<-.3)return
 const pos=rel-Math.max(0,pass)*follow.total
 let best=null
 for(const e of follow.items)if(e.p!==null&&(!best||Math.abs(e.start-pos)<Math.abs(best.start-pos)))best=e
 if(!best||Math.abs(best.start-pos)>Math.max(.12,Math.min(.35,best.len/2))||done[best.i]==='ok')return
 const c=Math.round(cents(f,hz(best.p,a))),d=Math.round((pos-best.start)*1000)
 const grade=Math.abs(c)>30?'off':Math.abs(d)>80?'slow':'ok'
 done[best.i]=grade
 $('#pstaff').querySelectorAll('g[data-i="'+best.i+'"]').forEach(g=>{g.classList.remove('ok','off','slow');g.classList.add(grade)})
 const heard=label(Math.round((69+12*Math.log2(f/a))*2)/2)
 $('#pnow').textContent=(grade==='off'?'✗ Target '+writtenLabel(best.p,best.acc)+' · Played '+heard:'✓ '+writtenLabel(best.p,best.acc))+(Math.abs(c)>8&&grade!=='off'?' ('+(c>0?'+':'')+c+' cents)':'')+' · '+(Math.abs(d)<=40?'On time':(d<0?'Early ':'Late ')+Math.abs(d)+' ms')
}
async function upload(file){
 const generation=visit
 const status=$('#pscoreStatus'),input=$('#pfile')
 input.disabled=true
 status.textContent='Opening “'+file.name+'”…'
 try{
  const s=await openScore(file,{pages:$('#ppages').value,halfFlat:p.halfFlat,cancelled:()=>closed||generation!==visit,
   onStep:(sec,step)=>status.textContent='Reading score'+(step&&step!=='all'?' · Page '+step:'')+'… '+sec+' seconds. Each page may take a minute or more.'})
  if(!s||closed||generation!==visit)return
  stopBeat();saveScore(s)
  status.textContent=(s.page?'Read page '+s.page+'. ':'')+'Done: '+s.notes.filter(n=>n.p!==null).length+' notes in '+s.beats+'/4. '+(s.warnings||[]).join(' ')+' Select any incorrect notes in Score to fix them.'
 }catch(err){if(generation===visit)status.textContent=err.message}
 finally{input.disabled=false;input.value=''}
}

// ---------- recording ----------
const clock=s=>[Math.floor(s/60),Math.floor(s%60)].map(x=>String(x).padStart(2,'0')).join(':')
function db(){
 return new Promise((ok,fail)=>{
  const r=indexedDB.open('watar-recordings',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('takes',{keyPath:'id'})
  r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
 })
}
async function store(mode,fn){
 const d=await db()
 return new Promise((ok,fail)=>{const tx=d.transaction('takes',mode),r=fn(tx.objectStore('takes'));tx.oncomplete=()=>ok(r?.result);tx.onerror=()=>fail(tx.error)})
}
let urls=[]
async function drawTakes(){
 const el=$('#ptakes');if(!el)return
 let takes=[]
 try{takes=(await store('readonly',s=>s.getAll()))||[]}catch{el.textContent='Recording unavailable in this browser.';return}
 urls.forEach(URL.revokeObjectURL);urls=[]
 takes.sort((a,b)=>b.id-a.id)
 el.innerHTML=takes.length?'':'<small>No recordings yet.</small>'
 for(const t of takes){
  const url=URL.createObjectURL(t.blob);urls.push(url)
  const row=document.createElement('div');row.className='ptake'
  const ext=t.blob.type.includes('mp4')?'m4a':t.blob.type.includes('ogg')?'ogg':'webm'
  row.innerHTML='<div><b>'+t.name+'</b><small>'+new Date(t.id).toLocaleString('ar')+' · '+clock(t.seconds)+'</small></div><audio controls preload="none" src="'+url+'"></audio><a download="watar-'+t.id+'.'+ext+'" href="'+url+'">Download</a><button data-del="'+t.id+'">Delete</button>'
  el.append(row)
 }
}
let preparing=false,armed=null,autoTake=null
const recordError=()=>{$('#recordStatus').textContent='Could not record. Check permission and browser support.'}
async function capture(){
 if(!window.MediaRecorder)throw Error()
 return mic?mic.stream.clone():navigator.mediaDevices.getUserMedia({audio:true})
}
function release(stream){stream?.getTracks().forEach(t=>t.stop())}
export async function prepareTake(valid,source){
 if(!$('#scoreAutoRec')?.checked||recorder||preparing)return
 const stream=source?source.clone():await capture()
 if(!valid()){release(stream);return}
 if(recorder||preparing){release(stream);return}
 armed=stream
 $('[data-x=rec]').disabled=true
 $('#scoreAutoRec').disabled=true
}
export function beginTake(bpm){
 if(!armed)return
 const stream=armed
 armed=null
 $('[data-x=rec]').disabled=false
 startRec(stream,bpm)
}
export function endTake(){
 if(armed){release(armed);armed=null;$('[data-x=rec]').disabled=false}
 if(autoTake&&autoTake===recorder)stopRec()
 autoTake=null
 $('#scoreAutoRec').disabled=false
}
async function startRec(stream=null,bpm=0){
 if(recorder||preparing){release(stream);return}
 const generation=visit
 preparing=true
 try{
 stream??=await capture()
 if(generation!==visit||closed||($('.prec').hidden&&!follow)){release(stream);return}
 $('#recordStatus').textContent=''
 recChunks=[]
 const name=bpm?'With score · '+bpm+' beats':follow?'With score · '+p.bpm+' beats':loop?'With metronome · '+p.bpm+' beats':'Free play'
 recorder=new MediaRecorder(stream)
 if(bpm)autoTake=recorder
 recorder.ondataavailable=e=>e.data.size&&recChunks.push(e.data)
 recorder.onstop=async()=>{
  release(stream)
  if(!follow&&$('.instruments')?.hidden)stopMic()
  const blob=new Blob(recChunks,{type:recorder?.mimeType||recChunks[0]?.type||'audio/webm'}),seconds=(Date.now()-recStart)/1000
  recorder=null
  if(document.querySelector('#practice')){$('[data-x=rec]').textContent='● Record';$('[data-x=rec]').classList.remove('live');$('#prectime').textContent=''}
  if(!blob.size)return
  try{
   const takes=(await store('readonly',s=>s.getAll()))||[]
   for(const old of takes.sort((a,b)=>a.id-b.id).slice(0,Math.max(0,takes.length-29)))await store('readwrite',s=>s.delete(old.id))
   await store('readwrite',s=>s.put({id:Date.now(),name,seconds,blob}))
   $('#recordStatus').textContent='Recording saved'
  }catch{$('#recordStatus').textContent='Could not save recording'}
  drawTakes()
 }
 recStart=Date.now();recorder.start(1000)
 $('[data-x=rec]').textContent='■ Stop recording';$('[data-x=rec]').classList.add('live')
 if(!loop){cancelAnimationFrame(frame);const tick=()=>{if(!recorder)return;$('#prectime').textContent=clock((Date.now()-recStart)/1000);frame=requestAnimationFrame(tick)};tick()}
 }catch{release(stream);recorder=null;recordError()}
 finally{preparing=false}
}
function stopRec(){if(recorder&&recorder.state!=='inactive')recorder.stop()}

// ---------- wiring ----------
export function mount(log){
 closed=false;logTime=log||(()=>{})
 const el=document.querySelector('#practice')
 drawControls();drawTakes()
 const bpm=$('#pbpm')
 bpm.onfocus=()=>bpm.select()
 bpm.onkeydown=e=>{
  if(e.key==='Escape')bpm.value=p.bpm
  else if(e.key!=='Enter')return
  e.preventDefault()
  bpm.blur()
 }
 bpm.onblur=()=>{
  const digits=bpm.value.trim().replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16)
  if(/^[0-9]+$/.test(digits))tempo(Number(digits))
  else bpm.value=p.bpm
 }
 el.oninput=e=>{
  if(e.target.id==='pseek'&&score){
   const i=+e.target.value-1
   if(follow)stopBeat()
   seekStart=i;position(i)
   const box=$('#pstaff')
   box.querySelectorAll('g.now').forEach(g=>g.classList.remove('now'))
   const g=box.querySelector('g[data-i="'+i+'"]')
   if(g){g.classList.add('now');box.scrollLeft=Math.max(0,g.getBBox().x-box.clientWidth/3)}
   const pitch=score.notes[i].p
   $('#pnow').textContent='Start here · '+(pitch===null?'Rest':writtenLabel(pitch,score.notes[i].acc))
   return
  }
  if(e.target.id==='ptempo')tempo(+e.target.value)
  if(e.target.id==='pvol'){p.volume=+e.target.value;p.muted=false;updateVolume()}
 }
 el.onchange=e=>{
  const t=e.target
  if(t.id==='scoreAutoRec')return
  if(t.id==='alongDelay')return saveDelay(t)
  if(t.id==='pseek'||t.id==='pvol')return
  if(t.id==='pfile'&&t.files[0])return upload(t.files[0])
  if(t.id==='prhythm'){p.rhythm=+t.value;if(p.rhythm>=0)p.beats=rhythms[p.rhythm][1]}
  if(t.id==='ploop')p.loop=t.checked
  if(t.id==='pauto')p.autoRec=t.checked
  
  if(t.id==='phalf')p.halfFlat=t.value
  save();drawControls()
  if(loop&&t.id==='prhythm')play(!!follow)
 }
 el.onclick=async e=>{
  const note=e.target.closest('#pstaff [data-i]')
  if(note&&daily){
   $('#pseek').value=Number(note.dataset.i)+1
   $('#pseek').dispatchEvent(new Event('input',{bubbles:true}))
   return
  }
  if(note){
   const edit=el.querySelector('[data-score="edit"]')
   edit.dataset.index=note.dataset.i
   edit.click()
   delete edit.dataset.index
   return
  }
  const b=e.target.closest('button');if(!b)return
  const a=b.dataset.x
  if(a==='mute'){p.muted=!p.muted;updateVolume()}

  if(b.dataset.meter){p.beats=+b.dataset.meter;p.rhythm=-1;save();drawControls();if(loop&&!follow)play()}
  if(b.dataset.sub){p.sub=+b.dataset.sub;p.rhythm=-1;save();drawControls();if(loop&&!follow)play()}
  if(b.dataset.del){try{await store('readwrite',s=>s.delete(+b.dataset.del))}catch{}drawTakes()}
  if(a==='play')return loop?stopBeat():play()
  if(a==='along')return loop&&follow?stopBeat():play(true)
  if(a==='minus'||a==='plus')tempo(p.bpm+(a==='plus'?1:-1))
  if(a==='tap'){
   const now=performance.now()
   if(now-taps.at(-1)>2200)taps=[]
   taps=[...taps.slice(-5),now]
   if(taps.length>1)tempo(60000*(taps.length-1)/(now-taps[0]))
  }
  if(a==='mic'){if(mic)return stopMic();try{await startMic()}catch{$('#pcents').textContent='Microphone unavailable. Allow access and use a secure connection (HTTPS).'}}
  if(a==='takes'){
   const list=$('#recordLibrary')
   list.hidden=!list.hidden
   b.setAttribute('aria-expanded',String(!list.hidden))
   if(!list.hidden)drawTakes()
   return
  }
  if(a==='rec')return recorder?stopRec():startRec()
 }
}
let daily=null,view=-1,visit=0
export function showPractice(page,item,scorePage=false){
 const el=document.querySelector('#practice')
 const full=page===11
 el.hidden=!(full||scorePage||item)
 $('.prec').hidden=!scorePage
 if(!scorePage)$('#scoreAutoRec').checked=false
 el.classList.toggle('instrumentPage',full)
 el.classList.toggle('scoreTuner',scorePage)
 el.classList.add('expanded')
 $('.instruments').hidden=!full&&!scorePage&&!item
 $('.ptuner').hidden=!!item
 $('.pmetro').hidden=!full&&!item
 if(page!==view||daily!==item)$('.pmetro details').open=full
 if(!scorePage&&!full&&page!==8&&!item?.score)stopMic()
 if(page===view&&daily===item)return
 visit++
 if(loop||follow)stopBeat()
 else ticket++
 if(recorder)stopRec()
 endTake()
 if(!full&&!scorePage)stopMic()
 view=page;daily=item
 el.classList.toggle('daily',!!item)
 el.querySelector('.pgrid').hidden=page!==8&&!item?.score
 say('');$('#psum').textContent=''
 if(item){
  if(item.bpm||item.score){
   p.rhythm=-1;p.sub=1;p.beats=item.score?.beats||4
   tempo(item.bpm||item.score.bpm||80);drawControls()
   if(loop)play()
  }
  score=item.score
  drawScore()
 }else if(page===8)loadScore()
}
export function closePractice(){closed=true;endTake();stopBeat();stopMic();cancelAnimationFrame(frame)}
window.addEventListener('pageshow',()=>{closed=false})
window.addEventListener('pagehide',closePractice)
