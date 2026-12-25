import {prepareTake,beginTake,endTake} from './practice.js'
import {follower} from './follow.js'
import {midiFile,readMidi} from './midi.js'
import {hz} from './music.js'
import {signIcon,writtenLabel,beamSVG,repairBar,header,showSign} from './notation.js'
import {sound,delayControl,countBars,saveDelay} from './beat.js'
import {sheet} from './sheet.js'
import {archiveScore,recognize,halfFlatOptions} from './omr.js'
import {values,base,dotted,spelling,timeline,musicXML,readXML,readAnyXML,glyph,line,mark} from './notation.js'
const options=(arr,v)=>arr.map(([n,t])=>'<option value="'+n+'" '+(n===v?'selected':'')+'>'+t+'</option>').join('')
const lengths=['مستديرة','بيضاء منقوطة','بيضاء','سوداء منقوطة','سوداء','ذات سن منقوطة','ذات سن','ذات سنّين']
import {rastScore} from './rast.js'
export function editor(el,data,save,bpm,tempo,inputFactory){
 const $=s=>el.querySelector('#'+s)
 const score=data.staff??={notes:(data.score||[]).map(p=>({p,d:4})),beats:4,bpm:80}
 const pitches=Array.from({length:97},(_,i)=>[36+i/2,writtenLabel(36+i/2)])
 el.insertAdjacentHTML('beforeend',`<div class="scoreTop"><div class="meter">${bpm}<label>الميزان<select id="beatsScore">${options(Array.from({length:16},(_,i)=>[i+1,(i+1)+'/4']),score.beats)}</select></label></div>
 <div class="omr"><button id="rastScore">سماعي دارج راست · 2</button><button id="newScore">＋ نوتة جديدة</button><label class="primary">رفع نوتة PDF<input id="omr" type="file" accept="application/pdf,image/png,image/jpeg"></label>
 </div></div><details class="importOptions"><summary>خيارات الرفع</summary><div class="meter"><label>الصفحات<input id="omrPages" placeholder="الكل" inputmode="numeric" maxlength="20"></label>
 <label>ربع التون في دليل المقام<select id="omrKey">${halfFlatOptions}</select></label></div>
 <small>يفحص المدرّج بحثاً عن نصف بيمول ونصف دييز. راجع العلامات بعد الرفع واضغط على أي نغمة لتصحيحها.</small></details>
 <p id="omrStatus" role="status"></p>
 <div id="scoreScroll" dir="ltr"><div id="staffLine"></div><div id="needle" hidden></div></div>
<div class="noteSeek" dir="ltr"><input type="range" min="1" value="1" id="seek" aria-label="موضع النغمة"><output for="seek" id="seekCount"></output></div>
  <p id="scoreStatus" role="status"></p>
 <div id="fixPanel" hidden>
 <div class="fixRow"><strong id="fixTitle"></strong><button id="cancelFix">إغلاق</button></div>
 <div class="fixRow"><button id="lower">خفض ¼</button>
 <select id="fixPitch" aria-label="النغمة الصحيحة">${options([['r','سكتة'],...pitches],60)}</select>
 <button id="raise">رفع ¼</button></div>
 <div class="fixRow quarterRow">
 <button id="halfFlat">${signIcon(-.5)} نصف بيمول</button>
 <button id="restoreNatural">♮ طبيعي</button>
 <button id="halfSharp">${signIcon(.5)} نصف دييز</button>
 </div>
 <label>القيمة الزمنية<select id="duration"></select></label>
 <div class="fixRow"><label><input type="checkbox" id="strokeMark"> شرطة على الساق</label>
 <label>رقم الإصبع<select id="finger"><option value="">—</option>${options([0,1,2,3,4,5].map(i=>[i,i]))}</select></label></div>
 <button id="repairBar" hidden></button>
 <div class="fixRow"><button id="previewFix">استماع</button><button id="applyFix" class="primary">حفظ التصحيح</button><button id="undoFix">تراجع</button></div>
 <div class="fixRow"><button id="append">＋ إضافة للنهاية</button><button id="beforeNote">إدراج قبل</button><button id="afterNote">إدراج بعد</button><button id="remove">حذف</button></div>
 <small id="fixResult" role="status"></small>
 </div>
 <div id="listening" hidden>● الميكروفون يعمل · اضغط إيقاف لإنهاء الاستماع</div>
 <div id="evaluation" role="status"></div><details class="scoreOptions"><summary>التعديل وخيارات العزف</summary><details id="practiceScore"><summary>اعزف معي · متابعة بالميكروفون</summary>
 <p>حدّد أول نغمة وآخر نغمة في المقطع أدناه. اعزف نغمة واحدة في كل مرة وافصل النغمات المتكررة بسكتة قصيرة. لا يُحفظ صوتك.</p>
 <div class="meter"><label>هامش النغمة بالسنت<select id="tolerance"><option>10</option><option selected>20</option><option>24</option></select></label>
 <label>تعويض التأخير بالمللي ثانية<input type="number" min="-500" max="500" id="latency" value="${data.delayMs||0}"></label></div>
  <button id="calibrate">معايرة تأخير الصوت</button>
 <small>سيصدر الجهاز ست نغمات قصيرة ويلتقطها الميكروفون. ضع الميكروفون قرب مكبّر الصوت أو السماعة في مكان هادئ. تُحفظ النتيجة تلقائياً عند ثباتها. يمكنك إدخال صفر لإلغاء التعويض.</small>
 <button id="waitPitch" class="primary">انتظر النغمة الصحيحة</button>
 <small>يتخطّى السكتات وينتظر حتى تضبط النغمة. يحتسب الإصابات من المحاولة الأولى.</small>
 <button id="testPitch" class="primary">قيّم عزفي مع النقر</button>
 <small>استخدم سماعات. دورة واحدة بعد عدّ تمهيدي لا يقلّ عن مازورة. لا يتوقّف المؤشر عند الخطأ. تعويض التأخير الموجب يُطرح من الزمن المقاس. النتائج تقريبية، وقد يتعذّر رصد العزف السريع.</small>
 <p>أخضر للصحيح، ذهبي للقريب أو المصحّح، أحمر للمختلف، ورمادي لغير المحسوم.</p>
 </details>

 <details><summary>النوتات السابقة</summary><div id="historyList"></div></details>
 <details><summary>المقطع والتكرار</summary>
 <div class="meter"><label class="integration"><input type="checkbox" id="loopNotes">تكرار</label></div>
  <div class="meter"><label>من النغمة<input id="startAt" type="number" min="1" value="1"></label><label>إلى النغمة<input id="endAt" type="number" min="1"></label></div>
 <div class="scoreActions"><button id="run" class="primary">عزف</button><button id="rangePlay">عزف المقطع</button><button id="fromNote">من المحددة</button><button id="halt">إيقاف</button></div></details>
 <details><summary>استيراد وتصدير النوتة</summary><label>ملف ميدي أو ميوزك إكس إم إل (مضغوط أو غير مضغوط)<input id="xml" type="file" accept=".xml,.musicxml,.mxl,.mid,.midi"></label><button id="export">تصدير ميوزك إكس إم إل</button><button id="midiOut">تصدير ميدي</button><small>يُؤخذ الخط اللحني الأعلى من الجزء الأول وتُفكّ التكرارات. يعتمد ميدي على مجال انحناء صوتي مقداره نصفا تون في كل اتجاه.</small><p id="result"></p></details>
 <details><summary>عرض PDF فقط</summary><label>فتح ملف نوتة محلي<input type="file" id="pdf" accept="application/pdf"></label><div id="sheet"></div></details></details>`)
 $('tempo').value=score.bpm
 let seekStart=0,selected=score.notes.length?0:-1,undo=[],parts,total,audio,interval,frame,closed=false
 const actions=$('run').parentElement
 actions.before($('rangePlay'),$('fromNote'))
 $('seek').parentElement.after(actions)
 actions.insertAdjacentHTML('beforebegin','<div class="scoreTiming">'+delayControl('scoreDelay')+'<label class="integration"><input type="checkbox" id="scoreMetro"> المترونوم</label><label class="clickVolume">صوت المترونوم<input type="range" min="0" max="100" id="clickVolume" dir="ltr"><output for="clickVolume" id="clickPercent" dir="ltr"></output></label></div><div id="scorePulse" dir="ltr" aria-hidden="true"></div>')
 const metro=$('scoreMetro'),pulse=$('scorePulse')
 const volume=$('clickVolume')
 volume.value=localStorage.getItem('watar-click-volume')??'75'
 const clickGain=()=>metro.checked?volume.valueAsNumber/100:0
 function updateClick(){
  $('clickPercent').textContent=volume.value+'%'
  if(countBus)countBus.gain.setTargetAtTime(volume.valueAsNumber/100,countBus.context.currentTime,.004)
  if(clickBus)clickBus.gain.setTargetAtTime(clickGain(),clickBus.context.currentTime,.004)
 }
 volume.oninput=()=>{
  localStorage.setItem('watar-click-volume',volume.value)
  updateClick()
 }
 let clickBus=null,countBus=null
 metro.checked=localStorage.getItem('watar-score-click')!=='0'
 updateClick()
 metro.onchange=()=>{
  localStorage.setItem('watar-score-click',metro.checked?'1':'0')
  updateClick()
 }
 $('scoreDelay').onchange=()=>saveDelay($('scoreDelay'))
 function pulseAt(beat,cycle=beat){
  if(pulse.dataset.beat===String(cycle))return
  pulse.dataset.beat=cycle
  const active=pulse.children[beat]
  pulse.querySelector('.active')?.classList.remove('active')
  if(active){
   active.classList.add('active')
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    active.animate([{filter:'brightness(1.65)'},{filter:'brightness(1)'}],{duration:190,easing:'ease-out'})
   }
  }
 }
 $('halt').insertAdjacentHTML('afterend','<button type="button" id="scoreMute" title="كتم صوت النوتة"></button>')
 let output=null,muted=localStorage.getItem('watar-score-muted')==='1'
 function showMute(){
  $('scoreMute').setAttribute('aria-pressed',String(muted))
  $('scoreMute').textContent=muted?'🔇 تشغيل اللحن':'🔊 كتم اللحن'
 }
 $('scoreMute').onclick=()=>{
  muted=!muted
  if(output)output.gain.setTargetAtTime(muted?0:1,output.context.currentTime,.004)
  showMute()
  localStorage.setItem('watar-score-muted',muted?'1':'0')
 }
 showMute()
 actions.append($('testPitch'),$('loopNotes').parentElement)
 actions.insertAdjacentHTML('beforeend','<button id="correct">تصحيح النغمة</button>')
 $('testPitch').textContent='اعزف معي'
 $('testPitch').className='withMic'
 $('run').textContent='تشغيل'
 $('evaluation').after($('listening'))
 $('practiceScore').querySelector('summary').textContent='إعدادات الميكروفون والتقييم'
 const mic=follower(el,data,save,score,(x,i)=>{scroll(x);if(i!=null)position(i)},()=>parts,stop,inputFactory)
 const pdf=sheet(el,tempo,stop)
 let assessment=null
 function stop(){
 assessment=null
 endTake()
 output=null;clickBus=null;countBus=null;pulseAt(-1)
 $('scoreDelay').disabled=false
 mic.end()
 clearInterval(interval);cancelAnimationFrame(frame);audio?.close();audio=null
 $('needle').hidden=true
 $('run').textContent=seekStart?'تشغيل من هنا':'تشغيل';if(parts)select(selected,false)
 }
 let activeX=0
 function scroll(x){
 activeX=x
 $('scoreScroll').scrollLeft=x
 }
 function centerStaff(){
 const pane=$('scoreScroll'),staff=$('staffLine').firstElementChild
 if(!staff||!parts.length)return
 const half=pane.clientWidth/2
 const size=Number(staff.dataset.size)
 // Extend the staff on both ends while keeping note coordinates unchanged.
 staff.setAttribute('width',size+2*half)
 staff.setAttribute('viewBox',[-half,0,size+2*half,265].join(' '))
 $('needle').style.transform='translateX('+(half-1.5)+'px)'
 scroll(activeX)
 }
 const resizeStaff=new ResizeObserver(centerStaff)
 resizeStaff.observe($('scoreScroll'))
 function draw(){
 mic.reset()
 ;({parts,total}=timeline(score.notes,score.beats))
 const beats=score.beats
 pulse.innerHTML='<i></i>'.repeat(beats)
 pulse.dataset.beat=-1
 const head=header(beats,score.key)
 let width=100+head.offset,svg=''
 const alterations=new Map()
 let previous=null
 for(const part of parts){
 if(!part.t||part.t%(4*beats)===0){alterations.clear()
 if(part.t)svg+=line(width-18,72,width-18,112)
 width+=10
 }
 const tone=part.p===null?null:spelling(part.p,part.acc)
 const visible=showSign(tone,alterations,score.key)
 if(previous&&(previous.p%1||part.p%1))width+=12
 part.x=width
 if(tone&&!part.begin){
 const y=122-tone.line*5+(tone.line<6?7:-7)
 const left=previous.x+6,right=width-7
 svg+='<path d="M'+left+' '+y+'Q'+((left+right)/2)+' '+(y+(tone.line<6?13:-13))+' '+right+' '+y+'" fill="none" stroke="currentColor" stroke-width="1.4"/>'
 }
 previous=part
 const caption=part.p===null?'سكتة':writtenLabel(part.p,part.acc)
 svg+='<g data-idx="'+part.index+'" tabindex="0" role="button" aria-label="'+caption+'"><rect x="'+(width-24)+'" y="8" width="49" height="222" rx="4"/>'+mark(part,width,visible,visible)+'<text class="caption" text-anchor="middle" x="'+width+'" y="248">'+caption+'</text></g>'
 width+=(caption.length>8?84:55)+part.d*2
 }
 svg+=beamSVG(parts)
 const size=Math.max(width,300)
 const lines=Array.from({length:5},(_,i)=>'<line x1="-100%" x2="200%" y1="'+(72+i*10)+'" y2="'+(72+i*10)+'" stroke="currentColor"/>').join('')
 $('staffLine').innerHTML='<svg width="'+size+'" height="265" xmlns="http://www.w3.org/2000/svg">'+lines+svg+'</svg>'+
 '<svg id="staffHeader" width="'+(75+head.offset)+'" height="265">'+lines+head.svg+'</svg>'
 $('staffLine').firstElementChild.dataset.size=size
 activeX=parts.find(p=>p.index===selected)?.x??parts[0]?.x??0
 centerStaff()
 seekStart=0;$('run').textContent='تشغيل'
 $('seek').max=Math.max(1,score.notes.length)
 $('seek').parentElement.hidden=!score.notes.length
 select(selected,false)
 $('undoFix').disabled=!undo.length
 $('correct').textContent=parts.length?'تعديل النوتة':'إضافة نغمة'
 if(!$('fixPanel').hidden)showFix()
 $('endAt').value=score.notes.length||1; $('startAt').value=1; $('startAt').max=$('endAt').max=score.notes.length||1
 for(const id of ['waitPitch','testPitch','rangePlay','remove','fromNote','export','midiOut','run'])$(id).disabled=!parts.length
 }
 function position(i){
  if(i<0)return
  $('seek').value=i+1
  $('seekCount').textContent=(i+1)+' / '+score.notes.length
 }
 $('seek').oninput=()=>{
  const i=Number($('seek').value)-1
  stop();pdf.stop();seekStart=i;select(i)
  scroll(parts.find(part=>part.index===i).x)
  if(!$('fixPanel').hidden)showFix()
  $('run').textContent='تشغيل من هنا'
 }
 function select(i,load=true){
 position(i)
 selected=i
 el.querySelectorAll('[data-idx]').forEach(g=>g.classList.toggle('chosen',+g.dataset.idx===i))
 const n=score.notes[i]
 $('scoreStatus').textContent=n?'المحددة '+(i+1)+' من '+score.notes.length+' · '+total/4+' نبضة في اللحن':'أضف أول نغمة أو افتح نوتة محفوظة.'
 }
 function snapshot(){
 pdf.stop();stop()
 undo.push({score:structuredClone(score),selected});if(undo.length>24)undo.shift()
 }
 function commit(){
 $('beatsScore').value=score.beats;$('tempo').value=score.bpm;save();draw()
 const part=parts.find(p=>p.index===selected)
 if(part)scroll(part.x)
 }
 const draftPitch=()=>$('fixPitch').value==='r'?null:Number($('fixPitch').value)
 let draftAcc
 const buttons=[['halfFlat',-.5],['restoreNatural',0],['halfSharp',.5]]
 for(const [id,acc] of buttons)$(id).onclick=()=>{
  const p=draftPitch()
  if(p===null)return
  $('fixPitch').value=p-spelling(p,draftAcc).alter+acc
  draftAcc=acc
  updateFix()
 }
 function updateFix(){
  const value=draftPitch()
  for(const option of $('fixPitch').options){
   if(option.value!=='r')option.textContent=writtenLabel(+option.value,option.selected?draftAcc:undefined)
  }
  $('lower').disabled=value===null||value<=36
  $('raise').disabled=value===null||value>=84
  $('previewFix').disabled=value===null
  const n=score.notes[selected]
  for(const [id,acc] of buttons){
   const a=value===null?null:spelling(value,draftAcc).alter
   $(id).disabled=value===null||value-a+acc<36||value-a+acc>84
   $(id).setAttribute('aria-pressed',String(a===acc))
  }
  $('strokeMark').disabled=value===null||+$('duration').value===16
 $('finger').disabled=value===null
 $('applyFix').disabled=!n||(!($('strokeMark').checked!==!!n.tremolo||$('finger').value!==String(n.finger??''))&&(value===n.p&&draftAcc===n.acc&&+$('duration').value===n.d))
  $('fixResult').textContent=value===null?'':writtenLabel(value,draftAcc)
 }
 function showFix(){
  const n=score.notes[selected]
  $('fixPanel').hidden=false
  draftAcc=n?.acc
  $('fixTitle').textContent=!n?'أضف أول نغمة':'النغمة '+(selected+1)+' · '+(n.p===null?'سكتة':writtenLabel(n.p,n.acc))
  $('fixPitch').value=n?(n.p??'r'):60
  const d=n?.d??4
  const list=values.map((v,i)=>[v,lengths[i]+' · '+v+'/16'])
  if(!values.includes(d))list.unshift([d,'المدة الأصلية · '+d+'/16'])
  $('duration').innerHTML=options(list,d)
  $('strokeMark').checked=!!n?.tremolo
  $('finger').value=n?.finger??''
  const fix=repairBar(parts,score.beats,selected)
  $('repairBar').hidden=!fix
  if(fix)$('repairBar').textContent='تصحيح المازورة · ♫ ♫ ♩ · '+fix.notes.map(n=>writtenLabel(n.p,n.acc)).join(' · ')
  for(const id of ['beforeNote','afterNote','remove','applyFix'])$(id).hidden=!n
  $('append').className=n?'':'primary'
  updateFix()
 }
 $('correct').onclick=()=>{stop();pdf.stop();showFix()}
 $('cancelFix').onclick=()=>{$('fixPanel').hidden=true;stop()}
 $('repairBar').onclick=()=>{
  const fix=repairBar(parts,score.beats,selected)
  if(!fix)return
  snapshot()
  score.notes.splice(fix.start,6,...fix.notes)
  selected=fix.start
  commit()
 }
 function marks(){
  return {tremolo:!$('strokeMark').disabled&&$('strokeMark').checked||undefined,finger:$('finger').disabled||$('finger').value===''?undefined:+$('finger').value}
 }
 $('finger').onchange=$('strokeMark').onchange=$('duration').onchange=updateFix
 $('fixPitch').onchange=()=>{draftAcc=undefined;updateFix()}
 for(const [id,delta] of [['lower',-.5],['raise',.5]])$(id).onclick=()=>{
  $('fixPitch').value=draftPitch()+delta
  draftAcc=undefined
  updateFix()
 }
 $('previewFix').onclick=async()=>{
  const pitch=draftPitch()
  if(pitch===null)return
  stop();pdf.stop()
  const ctx=audio=new AudioContext()
  await ctx.resume()
  if(ctx!==audio)return
  const o=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
  o.type='triangle';o.frequency.value=hz(pitch,data.a)
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.2,t+.01)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.95)
  o.connect(gain).connect(ctx.destination)
  o.onended=()=>{if(audio===ctx){audio=null;ctx.close()}}
  o.start(t);o.stop(t+1)
 }
 $('applyFix').onclick=()=>{
  const pitch=draftPitch()
  snapshot()
  score.notes[selected]={...score.notes[selected],p:pitch,d:+$('duration').value,acc:draftAcc,...marks()}
  commit();select(selected)
  $('fixResult').textContent='حُفظ التصحيح. اختر نغمة أخرى أو أغلق اللوحة.'
 }

 $('staffLine').onclick=e=>{const g=e.target.closest('[data-idx]');if(g){stop();pdf.stop();seekStart=0;select(+g.dataset.idx);scroll(parts.find(x=>x.index===selected).x);showFix()}}
 $('staffLine').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('staffLine').onclick(e)}}
 $('beatsScore').onchange=()=>{snapshot();score.beats=+$('beatsScore').value;commit()}
 $('tempo').onchange=()=>{stop();pdf.stop();score.bpm=tempo();$('tempo').value=score.bpm;save()}
 for(const id of ['append','beforeNote','afterNote','remove'])$(id).onclick=()=>{
  const note={p:draftPitch(),d:+$('duration').value,acc:draftAcc,...marks()}
  snapshot()
  if(id==='remove'){
   score.notes.splice(selected,1)
   selected=Math.min(selected,score.notes.length-1)
  }else{
   selected=id==='append'?score.notes.length:selected+Number(id==='afterNote')
   score.notes.splice(selected,0,note)
  }
  commit()
 }
 $('undoFix').onclick=()=>{stop();pdf.stop();const prior=undo.pop();Object.assign(score,{key:{}},prior.score);selected=prior.selected;commit();if(selected>=0)select(selected)}
 for(const midi of [true,false]) $(midi?"midiOut":"export").onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([(midi?midiFile:musicXML)(score.notes,score.beats,tempo(),score.key)],{type:midi?'audio/midi':'application/vnd.recordare.musicxml+xml'}))
 link.download=midi?'watar.mid':'watar.musicxml';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 function historyList(){
  const items=JSON.parse(localStorage.getItem('watar-arrangements')||'[]')
  const list=$('historyList')
  list.textContent=items.length?'':'لا توجد نسخ سابقة على هذا الجهاز.'
  for(const item of items){
   const button=document.createElement('button')
   button.textContent=new Date(item.date).toLocaleString('ar')+' · '+item.score.notes.length+' نغمة · '+item.score.beats+'/4'
   button.onclick=()=>{
    try{load(structuredClone(item.score));list.closest('details').open=false;$('omrStatus').textContent='فُتحت النسخة السابقة.'}
    catch(err){$('omrStatus').textContent=err.message}
   }
   list.append(button)
  }
 }
 historyList()
 $('newScore').onclick=()=>{
  try{archiveScore(score)}catch(err){$('omrStatus').textContent=err.message;return}
  snapshot()
  score.key={};score.notes=[];selected=-1
  $('omrStatus').textContent=''
  $('result').textContent=''
  commit();historyList();showFix()
 }
 function load(imported){
 archiveScore(score);historyList()
 const {warnings=[],...rest}=imported
 snapshot();Object.assign(score,{key:{}},rest,{bpm:rest.bpm>=30&&rest.bpm<=200?rest.bpm:80});selected=0
 commit()
 return 'تم فتح اللحن: '+score.notes.filter(n=>n.p!==null).length+' نغمة بميزان '+score.beats+'/4. استخدم تراجع لاستعادة السابق. '+warnings.join(' ')
 }
 $('rastScore').onclick=()=>{ $('omrStatus').textContent=load(rastScore())+' · A → B → B → A' }
 $('omr').onchange=async e=>{
 const f=e.target.files[0],input=e.target,status=$('omrStatus');input.value=''
 if(!f)return
 input.disabled=true;status.textContent='جارٍ رفع «'+f.name+'»…'
 try{
  const s=await recognize(f,{pages:$('omrPages').value,halfFlat:$('omrKey').value,cancelled:()=>closed,
   onStep:(sec,step)=>status.textContent='جارٍ قراءة النوتة'+(step&&step!=='all'?' · الصفحة '+step:'')+'… '+sec+' ثانية. قد تستغرق كل صفحة دقيقة أو أكثر.'})
  if(!s||closed)return
  status.textContent=(s.page?'قُرئت الصفحة '+s.page+'. ':'')+load(s)+' راجع النغمات واضبط ما يلزم بالضغط عليها في المدرّج.'
 }catch(err){status.textContent=err.message}
 finally{input.disabled=false}
 }
 $('xml').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
 if(f.size>3000000)throw Error('حجم الملف أكبر من ثلاثة ميغابايت.')
 const imported=/\.midi?$/i.test(f.name)?readMidi(new Uint8Array(await f.arrayBuffer())):await readAnyXML(await f.arrayBuffer())
 if(closed)return
 $('result').textContent=load(imported)
 }catch(err){$('result').textContent=err.message}
 e.target.value=''
 }
  async function run(index,endIndex=score.notes.length,practice=null){
 $('fixPanel').hidden=true
 if(!Number.isInteger(index)||!Number.isInteger(endIndex)||index<0||endIndex>score.notes.length||index>=endIndex){
 $('scoreStatus').textContent='حدّد بداية ونهاية ضمن اللحن، بحيث لا تسبق النهاية البداية.'
 return
 }
 pdf.stop();stop()
 mic.reset()
 const ctx=audio=new AudioContext()
 await ctx.resume();if(audio!==ctx)return
 const timed=practice==='test'
 const mix=output=ctx.createGain()
 mix.gain.value=muted?0:1
 mix.connect(ctx.destination)
 const count=countBus=ctx.createGain()
 count.gain.value=volume.valueAsNumber/100
 count.connect(ctx.destination)
 const clicks=clickBus=ctx.createGain()
 clicks.gain.value=clickGain()
 clicks.connect(ctx.destination)
 const review=practice?await mic.open(ctx,index,endIndex,15/tempo(),timed):null
 if(audio!==ctx||practice==='wait'||(timed&&!review))return
 try{await prepareTake(()=>audio===ctx,review?.stream)}catch{
  if(audio===ctx){stop();$('scoreStatus').textContent='تعذّر التسجيل. تحقّق من الإذن ودعم المتصفح.'}
  return
 }
 if(audio!==ctx)return
 const origin=parts.find(p=>p.index===index).t
  const endTick=parts.find(p=>p.index===endIndex)?.t??total
 const unit=15/tempo(),span=endTick-origin,lead=Math.max(timed?1:0,countBars())*score.beats,ready=ctx.currentTime+.08,start=ready+lead*4*unit
 $('scoreDelay').disabled=true
 assessment=review
 review?.start(start)
 let round=0
 const repeat=()=>$('loopNotes').checked

 let cursor=-lead*4,pos=0
 $('run').textContent='إعادة العزف'
 $('needle').hidden=false
 const events=new Map(parts.filter(p=>p.begin).map(p=>[p.t,p.index]))
 function pump(){
 while(start+cursor*unit<ctx.currentTime+.14){
 if(cursor>=(round+1)*span&&!repeat())break
 if(cursor<0){
 const t=start+cursor*unit
 if(t>=ctx.currentTime)sound(ctx,count,t,cursor%(score.beats*4)?'n':'a',0)
 cursor+=4;continue
 }
 const tick=origin+cursor%span,time=start+cursor*unit
 cursor++
 if(time<ctx.currentTime)continue
 if(tick%4===0)sound(ctx,clicks,time,tick%(score.beats*4)?'n':'a',0)
 const n=score.notes[events.get(tick)]
 if(timed||!n||n.p===null)continue
 const step=n.tremolo?2:n.d
 for(let delta=0;delta<n.d;delta+=step){
 const onset=time+delta*unit,span=Math.min(step,n.d-delta)*unit
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.frequency.value=hz(n.p,data.a);o.type='triangle'
 g.gain.setValueAtTime(.0001,onset);g.gain.linearRampToValueAtTime(.22,onset+.008)
 g.gain.exponentialRampToValueAtTime(.09,onset+span*.88)
 g.gain.linearRampToValueAtTime(0,onset+span)
 o.connect(g).connect(mix);o.start(onset);o.stop(onset+span)
 }
 }
 }
 function move(){
 if(ctx.currentTime<start){
 $('needle').hidden=true
 const beat=Math.max(0,Math.floor((ctx.currentTime-ready)/(4*unit)))
 if(lead&&ctx.currentTime>=ready)pulseAt(beat%score.beats,'lead'+beat)
 $('scoreStatus').textContent=lead?'استعدّ · '+(Math.floor(beat/score.beats)+1)+' / '+(lead/score.beats)+' · '+(beat%score.beats+1)+' / '+score.beats:'استعدّ'
 frame=requestAnimationFrame(move);return
 }
 beginTake(tempo())
 if($('needle').hidden){$('needle').hidden=false;select(selected,false)}
 const now=(ctx.currentTime-start)/unit
 while(repeat()&&now>=(round+1)*span){review?.next(span*unit);round++}
  if(now>=(round+1)*span&&!repeat()){
 if(!review){stop();return}
 if((now-(round+1)*span)*unit>=review.extra){review.finish();return}
 frame=requestAnimationFrame(move);return
 }
 const tick=origin+now%span
 pulseAt(Math.floor(tick/4)%score.beats,Math.floor(now/span)+'/'+Math.floor(tick/4))
 if(parts[pos].t>tick)pos=0
 while(pos+1<parts.length&&parts[pos+1].t<=tick)pos++
 const p=parts[pos],x=p.x
 if(selected!==p.index)select(p.index,false)
 $('needle').style.left=x+'px';scroll(x)
 frame=requestAnimationFrame(move)
 }
 pump();interval=setInterval(pump,25);move()
 }
 $('run').onclick=()=>run(seekStart);$('fromNote').onclick=()=>run(selected);$('halt').onclick=()=>assessment?assessment.finish(true):stop()
 $('rangePlay').onclick=()=>run(+$('startAt').value-1,+$('endAt').value)
 $('calibrate').onclick=async()=>{
 pdf.stop();stop()
 const ctx=audio=new AudioContext()
 await ctx.resume()
 if(ctx!==audio)return
 $('scoreScroll').scrollIntoView({block:'start'})
 await mic.open(ctx,0,0,0,'calibrate')
 }
 for(const [id,mode] of [['waitPitch','wait'],['testPitch','test']]){
 $(id).onclick=()=>{
 $('scoreScroll').scrollIntoView({block:'start'})
 run(seekStart||+$('startAt').value-1,+$('endAt').value,mode)
 }
 }
 draw();if(selected>=0)select(selected)
 return {close(){closed=true;resizeStaff.disconnect();stop();pdf.close()}}
}










