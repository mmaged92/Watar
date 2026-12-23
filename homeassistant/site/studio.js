import {rhythms,hit,clamp,interval,sound} from './beat.js'
import {label,hz,cents,detect,scales,scoreNotes} from './music.js'
import {lineStaff} from './notation.js'
import {matcher} from './follow.js'
const key='watar-beat', defaults={bpm:80,beats:4,unit:4,sub:1,acc:'annnnnnnnnnnnnnn',volume:60,voice:0,count:0,gap:0,ramp:0,every:4,minutes:0,pattern:'',id:-1}
let p={...defaults,...JSON.parse(localStorage.getItem(key)||'{}')},saved=JSON.parse(localStorage.getItem(key+'s')||'[]')
let ctx,bus,loop,frame,k,bar,next,start,queue=[],taps=[],quiz=false
const $=s=>document.querySelector('#metro '+s)
const save=()=>localStorage.setItem(key,JSON.stringify(p))
const range=n=>Array.from({length:n},(_,i)=>i+1)
const labels={a:'قوي',n:'عادي','-':'سكتة',D:'دم',T:'تك'}
const opts=(arr,v)=>arr.map(x=>'<option '+(x===v?'selected':'')+'>'+x+'</option>').join('')
const select=(name,title,arr)=>'<label>'+title+'<select data-key="'+name+'">'+opts(arr,p[name])+'</select></label>'
const button=(id,t)=>'<button type="button" data-m="'+id+'">'+t+'</button>'
export function studio(){
return `<section id="metro"><h1>المترونوم والإيقاعات</h1>
<div class="deck"><div class="dial"><i></i></div>
<div class="tempo" dir="ltr">${button('minus','−')}<output>${p.bpm}</output>${button('plus','＋')}</div>
<small>نبضة في الدقيقة</small>
<input aria-label="السرعة" type="range" min="30" max="200" value="${p.bpm}" data-key="bpm">
<div class="transport">${button('play','▶ ابدأ')}${button('tap','انقر لضبط السرعة')} <b dir="ltr">00:00</b></div>
<div role="status"></div>
<div class="tune" aria-live="polite"><b id="tnote">—</b><small id="tcents">شغّل التونر واعزف نغمة</small><div class="needle" dir="ltr"><span></span><i></i></div><strong id="ttime"></strong><small id="tstats"></small></div>
<div class="transport">${button('listen','🎤 تشغيل التونر')}${button('resetstats','تصفير النتائج')}</div></div>
<div class="follow"><label>اتبع النوتة أثناء العزف<select id="follow"><option value="-1">بدون نوتة</option><option value="0">نوتتي المحفوظة (الأدوات ← النوتة)</option>${scales.map((s,i)=>'<option value="'+(i+1)+'">سلّم '+s[0]+' صعوداً وهبوطاً</option>').join('')}</select></label>
<div class="staff" id="fstaff" dir="ltr" hidden></div><strong id="fnow"></strong><small id="fsum"></small></div><button hidden data-m="log"></button>
<label>الإيقاع<select id="rhythm"><option value="-1">نبض منتظم</option>${rhythms.map(([name,b,u],i)=>'<option value="'+i+'" '+(p.id===i?'selected':'')+'>'+name+' · '+b+'/'+u+'</option>').join('')}<option value="-2" '+(p.id===-2?'selected':'')+'>إيقاع من تأليفي</option></select></label>
<div class="meter">${select('beats','النبضات',range(16))}${select('unit','وحدة النبض',[2,4,8,16])}${select('sub','التقسيم',[1,2,3,4,6,8])}</div>
<div id="beats" dir="ltr"></div><small id="tip"></small>
<div class="meter"><label>صوت النقر<select id="voice">${opts(['نقرة','خشب','طبلة'],['نقرة','خشب','طبلة'][p.voice])}</select></label><label>مستوى الصوت<input data-key="volume" type="range" value="${p.volume}" min="0" max="100"></label></div>
<details><summary>تمارين الإيقاع وإعدادات التدريب</summary>
<p>اعزف ريشة صد مع النبضة ورد في منتصفها. جرّب التقسيم الثلاثي ثم الرباعي. للسينكوب اعزف بين النبضات واترك النبضة الأولى صامتة.</p>
<small>الصفر يعطّل الخيار. السرعة محسوبة لكل وحدة نبض من الميزان.</small>
<div class="meter">${select('count','موازير العدّ التمهيدي',[0,1,2,4])}${select('minutes','مدّة التدريب بالدقائق',[0,1,2,3,5,10,15,20,30,45,60])}${select('gap','مازورة صامتة بعد كلّ',[0,1,2,3,4,8])}${select('ramp','زيادة السرعة',[0,1,2,3,5,10])}${select('every','عدد الموازير قبل الزيادة',[1,2,4,8,16])}</div></details>
<details><summary>إعداداتي المحفوظة</summary><input id="title" maxlength="45" aria-label="اسم الإعداد" placeholder="اسم الإعداد">${button('save','حفظ الإعداد')}<div id="saved"></div></details>
<details><summary>اختبر سمعك</summary><p>ميّز الإيقاع من صوت الطبلة.</p>${button('quiz','استمع إلى سؤال جديد')}<div id="answers"></div></details>
</section>`
}
function draw(){
 const el=$('#beats')
 el.innerHTML=range(p.pattern?p.pattern.length:p.beats).map(i=>{
 const c=(p.pattern||p.acc)[i-1]
 return '<button data-index="'+(i-1)+'" data-hit="'+c+'">'+(p.pattern?(c==='-'?'·':labels[c]):i)+'<small>'+(p.pattern?((i-1)%p.sub?'':1+(i-1)/p.sub):labels[c])+'</small></button>'
 }).join('')
 el.style.setProperty('--cols',Math.min(8,p.pattern?p.sub*(Math.min(p.beats,Math.floor(8/p.sub))):p.beats))
 $('#tip').textContent=(rhythms[p.id]?.[4]||'')+(p.pattern?' صيغة تدريبية مبسّطة. اضغط لتبديل دم وتك والسكتة.':' اضغط لتبديل قوي وعادي وسكتة. يبدأ العدّ من اليسار.')
 $('#rhythm').value=p.id
 $('#saved').replaceChildren(...saved.map((s,i)=>{let b=document.createElement('button');b.textContent=s.title;b.dataset.m='load'+i;return b}))
}
function status(t){$('[role=status]').textContent=t}
function tempo(v){
 p.bpm=clamp(Math.round(v),30,200);$('output').textContent=p.bpm;$('[data-key=bpm]').value=p.bpm;save()
}
let generation=0,unlogged=0,grid=[]
export function stopBeat(){
 if(loop&&ctx){
 const seconds=Math.max(0,Math.floor(ctx.currentTime-start))
 if(seconds){
 unlogged+=seconds
 const action=$('[data-m=log]')
 if(action){action.hidden=false;action.textContent='سجّل '+unlogged+' ثانية كتدريب إيقاع'}
 }
 }
 generation++
 clearInterval(loop);cancelAnimationFrame(frame);loop=null
 if(bus){bus.disconnect();bus=null}
 if(!$('#beats'))return
 $('[data-m=play]').textContent='▶ ابدأ'
 $('.dial i').style.transform=''
 $('#beats').querySelectorAll('.on').forEach(e=>e.classList.remove('on'))
 status('')
}
function schedule(){
 if(next<ctx.currentTime)next=ctx.currentTime+.008
 while(next<ctx.currentTime+.105){
 if(p.minutes&&next-start>=p.minutes*60)return
 if(!k&&bar>0&&p.ramp&&bar%p.every===0)tempo(p.bpm+p.ramp)
 const c=hit(p,k,bar)
 sound(ctx,bus,next,c,p.voice)
 queue.push({time:next,k,bar})
 if(bar>=0)grid.push(next)
 next+=interval(p.bpm,p.sub)
 if(++k===p.beats*p.sub){k=0;bar++}
 }
}
function animate(){
 const t=ctx.currentTime
 let e
 while(queue.length&&queue[0].time<=t)e=queue.shift()
 if(e){
 const i=p.pattern?e.k:Math.floor(e.k/p.sub)
 $('#beats').querySelectorAll('button').forEach((b,j)=>b.classList.toggle('on',j===i))
 if(!(e.k%p.sub)){
 $('.dial i').style.transitionDuration=60/p.bpm+'s'
 $('.dial i').style.transform='rotate('+(((e.bar*p.beats+e.k/p.sub)%2)?30:-30)+'deg)'
 }
 status(e.bar<0?'عدّ تمهيدي':(p.gap&&e.bar%(p.gap+1)===p.gap?'صمت · ':'')+'المازورة '+(e.bar+1)+' · النبضة '+(1+Math.floor(e.k/p.sub))+' · التقسيم '+(1+e.k%p.sub))
 }
 followFrame(t)
 const s=Math.max(0,Math.floor(t-start))
 $('.transport b').textContent=[Math.floor(s/60),s%60].map(x=>String(x).padStart(2,'0')).join(':')
 if(p.minutes&&s>=p.minutes*60){stopBeat();status('اكتمل التدريب');return}
 frame=requestAnimationFrame(animate)
}
async function play(test=false){
 stopBeat()
 const ticket=generation
 try{
 ctx??=new AudioContext()
 await ctx.resume()
 if(ticket!==generation)return
 bus=ctx.createGain();bus.gain.value=p.volume/100;bus.connect(ctx.destination)
 if(test){
 const answer=Math.floor(Math.random()*5)
 const [,, ,pat]=rhythms[answer]
 let time=ctx.currentTime+.04
 for(let i=0;i<2;i++)for(const c of pat){sound(ctx,bus,time,c,2);time+=60/90/(pat.length/rhythms[answer][1])}
 $('#answers').innerHTML=rhythms.slice(0,5).map(([n],i)=>button('answer'+i,n)).join('')+'<p></p>'
 quiz=answer;return
 }
 $('[data-m=play]').textContent='■ إيقاف'
 pass=-1;queue=[];grid=[];k=0;bar=-p.count;next=ctx.currentTime+.06;start=next+p.count*p.beats*60/p.bpm
 schedule();loop=setInterval(schedule,22);animate()
 }catch{stopBeat();status('تعذّر تشغيل الصوت. تحقّق من إعدادات المتصفح.')}
}
export function mount(logTime){
 draw()
 const el=document.querySelector('#metro')
 if(unlogged){const action=$('[data-m=log]');action.hidden=false;action.textContent='سجّل '+unlogged+' ثانية كتدريب إيقاع'}
 el.oninput=e=>{
 const key=e.target.dataset.key
 if(key==='bpm')tempo(+e.target.value)
 if(key==='volume'){p.volume=+e.target.value;if(bus)bus.gain.value=p.volume/100;save()}
 }
 el.onchange=e=>{
 const t=e.target,key=t.dataset.key
 if(t.tagName!=='SELECT')return
 if(t.id==='voice'){p.voice=t.selectedIndex;save();return}
 stopBeat()
 if(t.id==='rhythm'){
 p.id=+t.value
 if(p.id>=0){const [,b,u,pattern]=rhythms[p.id];Object.assign(p,{beats:b,unit:u,pattern,sub:pattern.length/b})}
 else p.pattern=p.id===-2?'D'+'-'.repeat(p.beats*p.sub-1):''
 }else if(t.id==='follow'){setFollow(+t.value)}else if(key){
 p[key]=+t.value
 if(p.pattern&&['beats','sub','unit'].includes(key)){p.id=-2;p.pattern=p.pattern.padEnd(p.beats*p.sub,'-').slice(0,p.beats*p.sub)}
 }
 sync()
 }
 function sync(){
 el.querySelectorAll('select[data-key]').forEach(t=>t.value=p[t.dataset.key])
 $('#voice').selectedIndex=p.voice;$('[data-key=volume]').value=p.volume;tempo(p.bpm);draw()
 }
 el.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const a=b.dataset.m
 if(b.dataset.index!==undefined){
 const i=+b.dataset.index,field=p.pattern?'pattern':'acc',cycle=p.pattern?'DT-':'an-',s=p[field]
 p[field]=s.slice(0,i)+cycle[(cycle.indexOf(s[i])+1)%3]+s.slice(i+1)
 if(p.pattern)p.id=-2
 save();draw();return
 }
 if(a==='log'){if(unlogged)logTime(unlogged);unlogged=0;b.hidden=true;status('حُفظ وقت التدريب');return}
 if(a==='play')return loop?stopBeat():play()
 if(a==='minus'||a==='plus')tempo(p.bpm+(a==='plus'?1:-1))
 if(a==='tap'){
 const now=performance.now()
 if(now-taps.at(-1)>2200)taps=[]
 taps=[...taps.slice(-5),now]
 if(taps.length>1)tempo(60000*(taps.length-1)/(now-taps[0]))
 else status('انقر مرة أخرى')
 }
 if(a==='save'){
 const title=$('#title').value.trim()||p.bpm+' · '+p.beats+'/'+p.unit
 saved=[{...p,title},...saved.filter(s=>s.title!==title)]
 localStorage.setItem(key+'s',JSON.stringify(saved));draw();$('#title').value=''
 }
 if(a.startsWith('load')){stopBeat();p={...saved[+a.slice(4)]};sync()}
 if(a==='quiz')play(true)
 if(a==='listen')return mic?stopMic():listen()
 if(a==='resetstats'){hits=[];stats()}
 if(a.startsWith('answer'))$('#answers p').textContent=+a.slice(6)===quiz?'صحيح! '+rhythms[quiz][4]:'حاول مرة أخرى'
 }
}
window.addEventListener('pagehide',stopBeat)



// Live tuner on the metronome clock. Each new attack is compared with the nearest click, minus the saved device delay.
let mic=null,hits=[]
const lab=()=>JSON.parse(localStorage.getItem('watarLab')||'{}')
function stopMic(){
 if(!mic)return
 mic.node.port.onmessage=null;mic.node.disconnect();mic.stream.getTracks().forEach(t=>t.stop());mic=null
 const b=$('[data-m=listen]');if(b)b.textContent='🎤 تشغيل التونر'
}
function stats(){
 const el=$('#tstats');if(!el)return
 if(!hits.length){el.textContent=(loop?'اعزف مع النقر لقياس التوقيت':'شغّل المترونوم لقياس التوقيت أيضاً')+' · تعويض التأخير '+(lab().delayMs||'40 (افتراضي للتحليل)')+' مللي ثانية (عايره من الأدوات ← النوتة ← اعزف معي، واستخدم سماعات)';return}
 const abs=hits.map(Math.abs)
 el.textContent=hits.length+' نغمة · متوسط الابتعاد '+Math.round(abs.reduce((a,b)=>a+b)/abs.length)+' مللي ثانية · في الوقت '+Math.round(100*abs.filter(v=>v<=50).length/abs.length)+'٪'
}
async function listen(){
 try{
  ctx??=new AudioContext();await ctx.resume()
  if(!ctx.audioWorklet)throw Error()
  await ctx.audioWorklet.addModule('./listener.js')
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
  if(!$('#tnote')){stream.getTracks().forEach(t=>t.stop());return}
  const node=new AudioWorkletNode(ctx,'watar-listener')
  ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination)
  mic={node,stream};$('[data-m=listen]').textContent='■ إيقاف التونر'
  const {a=440,delayMs=0}=lab(),sample=matcher()
  let quiet=0
  stats()
  node.port.onmessage=({data:{time,samples}})=>{
   if(!$('#tnote'))return stopMic()
   let energy=0
   for(const v of samples)energy+=v*v
   const rms=Math.sqrt(energy/samples.length),pitch=detect(samples,ctx.sampleRate)
   if(pitch&&pitch.confidence>.85){
    quiet=0
    const n=Math.round((69+12*Math.log2(pitch.f/a))*2)/2,c=cents(pitch.f,hz(n,a))
    $('#tnote').textContent=label(n)
    $('#tcents').textContent=(Math.abs(c)<8?'مضبوطة':c>0?'مرتفعة ':'منخفضة ')+(Math.abs(c)<8?'':Math.abs(Math.round(c))+' سنت')+' · '+pitch.f.toFixed(1)+' هرتز'
    const i=$('.needle i');i.style.insetInlineStart=50+Math.max(-50,Math.min(50,c))+'%';i.className=Math.abs(c)<8?'ok':''
   }else if(++quiet>12){$('#tnote').textContent='—';$('#tcents').textContent='اعزف نغمة'}
   const event=sample(time,pitch,rms)
   if(!event||!loop||!grid.length)return
   const t=event.time-(delayMs||40)/1000
   followHit(t,event.f,a)
   grid=grid.filter(g=>g>ctx.currentTime-3)
   const near=grid.reduce((x,g)=>Math.abs(g-t)<Math.abs(x-t)?g:x,grid[0])
   const d=Math.round((t-near)*1000),half=interval(p.bpm,p.sub)*500
   if(Math.abs(d)>half)return
   hits=[...hits.slice(-199),d]
   const el=$('#ttime');el.textContent=Math.abs(d)<=40?'في الوقت':(d<0?'مبكّر ':'متأخّر ')+Math.abs(d)+' مللي ثانية';el.className=Math.abs(d)<=40?'ok':'off'
   stats()
  }
 }catch{stopMic();$('#tcents').textContent='تعذّر فتح الميكروفون. تحقّق من الإذن والاتصال الآمن (HTTPS).'}
}
window.addEventListener('pagehide',stopMic)

// Follow a written melody against the metronome clock: cursor, expected note, and a grade for each attack.
let follow=null,pass=-1,shown=-1,done={}
const sixteenth=()=>60/p.bpm*p.unit/16
function setFollow(v){
 follow=null;const el=$('#fstaff');el.hidden=true;$('#fnow').textContent='';$('#fsum').textContent=''
 if(v<0)return
 let notes,beats=4
 if(v===0){const d=lab();notes=d.staff?.notes||(d.score||[]).map(p=>({p,d:4}));beats=d.staff?.beats||4}
 else{const up=scoreNotes(scales[v-1]);notes=[...up,...up.slice(0,-1).reverse()].map(p=>({p,d:4}));notes.at(-1).d=8}
 if(!notes?.length){$('#fnow').textContent='لا توجد نوتة محفوظة بعد. أضف نغمات من الأدوات ← النوتة.';return}
 try{el.innerHTML=lineStaff(notes,beats,v===0?lab().staff?.key:undefined)}catch{$('#fnow').textContent='تعذّر رسم هذه النوتة.';return}
 el.hidden=false;follow={notes};p.beats=beats;p.unit=4;p.pattern='';p.id=-1;p.acc=('a'+'n'.repeat(15)).slice(0,16);p.count=Math.max(p.count,1);save()
 $('#fnow').textContent='اضغط ابدأ. يبدأ المؤشر بعد العدّ التمهيدي.'
}
function layout(){
 const u=sixteenth();let t=0
 follow.items=follow.notes.map(({p:n,d},i)=>{const e={i,p:n,start:t,len:d*u};t+=d*u;return e})
 follow.total=t
}
function finishPass(){
 const pitched=follow.items.filter(e=>e.p!==null),right=pitched.filter(e=>done[e.i]==='ok'||done[e.i]==='slow').length,missed=pitched.filter(e=>!done[e.i]).length
 $('#fsum').textContent='الجولة '+(pass+1)+' · نغمات صحيحة '+right+' من '+pitched.length+' · فائتة '+missed
}
function followFrame(t){
 if(!follow||!loop)return
 if(pass<0){layout();done={};shown=-1}
 const rel=t-start;if(rel<0)return
 const round=Math.floor(rel/follow.total)
 if(round!==pass){
  if(pass>=0)finishPass()
  pass=round;done={};$('#fstaff').querySelectorAll('g').forEach(g=>g.classList.remove('ok','off','slow','now'))
 }
 const pos=rel-round*follow.total,e=follow.items.findLast(x=>x.start<=pos)
 if(!e||e.i===shown)return
 shown=e.i
 const box=$('#fstaff')
 box.querySelectorAll('g.now').forEach(g=>g.classList.remove('now'))
 const g=box.querySelectorAll('g[data-i="'+e.i+'"]');g.forEach(x=>x.classList.add('now'))
 if(g[0]){const r=g[0].getBBox();box.scrollLeft=Math.max(0,r.x-box.clientWidth/3)}
 if(!done[e.i])$('#fnow').textContent=e.p===null?'سكتة':'المطلوب الآن: '+label(e.p)
}
function followHit(t,f,a){
 if(!follow?.items||!loop)return
 const rel=t-start;if(rel<-.3)return
 const pos=rel-Math.max(0,pass)*follow.total
 let best=null
 for(const e of follow.items)if(e.p!==null&&(!best||Math.abs(e.start-pos)<Math.abs(best.start-pos)))best=e
 if(!best||Math.abs(best.start-pos)>Math.max(.12,Math.min(.35,best.len/2)))return
 const c=Math.round(cents(f,hz(best.p,a))),d=Math.round((pos-best.start)*1000)
 const grade=Math.abs(c)>30?'off':Math.abs(d)>80?'slow':'ok'
 if(done[best.i]==='ok')return
 done[best.i]=grade
 $('#fstaff').querySelectorAll('g[data-i="'+best.i+'"]').forEach(g=>{g.classList.remove('ok','off','slow');g.classList.add(grade)})
 const heard=label(Math.round((69+12*Math.log2(f/a))*2)/2)
 $('#fnow').textContent=(grade==='off'?'✗ ':'✓ ')+'المطلوب '+label(best.p)+' · عزفت '+heard+(Math.abs(c)>8?' ('+(c>0?'+':'')+c+' سنت)':'')+' · '+(Math.abs(d)<=40?'في الوقت':(d<0?'مبكّر ':'متأخّر ')+Math.abs(d)+' مللي ثانية')
}
