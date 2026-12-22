import {follower} from './follow.js'
import {midiFile,readMidi} from './midi.js'
import {label,hz} from './music.js'
import {sound} from './beat.js'
import {sheet} from './sheet.js'
import {values,base,dotted,spelling,timeline,musicXML,readXML,readAnyXML,glyph,line,mark} from './notation.js'
const options=(arr,v)=>arr.map(([n,t])=>'<option value="'+n+'" '+(n===v?'selected':'')+'>'+t+'</option>').join('')
const lengths=['مستديرة','بيضاء منقوطة','بيضاء','سوداء منقوطة','سوداء','ذات سن منقوطة','ذات سن','ذات سنّين']
export function editor(el,data,save,bpm,tempo,inputFactory){
 const $=s=>el.querySelector('#'+s)
 const score=data.staff??={notes:(data.score||[]).map(p=>({p,d:4})),beats:4,bpm:80}
 const pitches=Array.from({length:97},(_,i)=>[36+i/2,label(36+i/2)])
 el.insertAdjacentHTML('beforeend',`<div class="meter">${bpm}<label>الميزان<select id="beatsScore">${options(Array.from({length:16},(_,i)=>[i+1,(i+1)+'/4']),score.beats)}</select></label></div>
 <div class="omr"><label class="primary">رفع نوتة من PDF أو صورة<input id="omr" type="file" accept="application/pdf,image/png,image/jpeg"></label>
 <label>الصفحات<input id="omrPages" placeholder="الكل" inputmode="numeric" maxlength="20"></label>
 <label>ربع التون في دليل المقام<select id="omrKey"><option value="">بلا تحويل</option><option value="EB">مي وسي نصف بيمول (راست، سيكاه)</option><option value="E">مي نصف بيمول (بياتي، صبا)</option><option value="B">سي نصف بيمول</option></select></label></div>
 <small>يقرأ المحرّك النغمات والميزان والتكرارات ويضعها في المدرّج لتراجعها. في النوتة العربية يظهر نصف البيمول كبيمول مشطوب، فاختر المقام ليُصحَّح تلقائياً.</small>
 <p id="omrStatus" role="status"></p>
 <div id="scoreScroll" dir="ltr"><div id="staffLine"></div><div id="needle" hidden></div></div>
  <p id="scoreStatus" role="status"></p>
 <div id="listening" hidden>● الميكروفون يعمل · اضغط إيقاف لإنهاء الاستماع</div>
 <details id="practiceScore"><summary>اعزف معي · متابعة بالميكروفون</summary>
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
 <div id="evaluation"></div>
 <div class="meter"><label>النغمة<select id="pitch">${options([['r','سكتة'],...pitches],60)}</select></label><label>القيمة الزمنية<select id="duration">${options(values.map((d,i)=>[d,lengths[i]]),4)}</select></label></div>
 <div id="editButtons"><button id="append" class="primary">إضافة</button><button id="replace">تعديل المحددة</button><button id="remove">حذف المحددة</button><button id="undoEdit">تراجع</button></div>
 <small>اختر النغمة من المدرّج لتعديلها. يبدأ العزف من اليسار، وكل نبضة تساوي سوداء.</small>
 <div class="meter"><label>التشغيل<select id="mode"><option>اللحن والنقر</option><option>اللحن فقط</option><option>النقر فقط</option></select></label><label class="integration"><input type="checkbox" id="loopNotes">تكرار</label></div>
  <div class="meter"><label>من النغمة<input id="startAt" type="number" min="1" value="1"></label><label>إلى النغمة<input id="endAt" type="number" min="1"></label><label>العدّ التمهيدي<select id="lead"><option value="0">بدون</option><option value="1">مازورة</option><option value="2">مازورتان</option></select></label></div>
 <div><button id="run" class="primary">عزف</button><button id="rangePlay">عزف المقطع</button><button id="fromNote">من المحددة</button><button id="halt">إيقاف</button></div>
 <details><summary>استيراد وتصدير النوتة</summary><label>ملف ميدي أو ميوزك إكس إم إل (مضغوط أو غير مضغوط)<input id="xml" type="file" accept=".xml,.musicxml,.mxl,.mid,.midi"></label><button id="export">تصدير ميوزك إكس إم إل</button><button id="midiOut">تصدير ميدي</button><small>يُؤخذ الخط اللحني الأعلى من الجزء الأول وتُفكّ التكرارات. يعتمد ميدي على مجال انحناء صوتي مقداره نصفا تون في كل اتجاه.</small><p id="result"></p></details>
 <h2>متابعة النوتة المصوّرة</h2><label>فتح ملف نوتة محلي<input type="file" id="pdf" accept="application/pdf"></label><div id="sheet"></div>`)
 $('tempo').value=score.bpm
 let selected=score.notes.length-1,undo=[],parts,total,audio,interval,frame,closed=false
 $('scoreScroll').after($('run').parentElement)
 const mic=follower(el,data,save,score,scroll,()=>parts,stop,inputFactory)
 const pdf=sheet(el,tempo,stop)
 function stop(){
 mic.end()
 clearInterval(interval);cancelAnimationFrame(frame);audio?.close();audio=null
 $('needle').hidden=true
 $('run').textContent='عزف';if(parts)select(selected,false)
 }
 function scroll(x){
 const pane=$('scoreScroll')
 if(x<pane.scrollLeft+22||x>pane.scrollLeft+pane.clientWidth-40)pane.scrollLeft=Math.max(0,x-85)
 }
 function draw(){
 mic.reset()
 ;({parts,total}=timeline(score.notes,score.beats))
 const beats=score.beats
 let width=100,svg=glyph('E050',6,102)
 const alterations=new Map()
 let previous=null
 for(const part of parts){
 if(!part.t||part.t%(4*beats)===0){alterations.clear()
 if(part.t)svg+=line(width-18,72,width-18,112)
 width+=10
 }
 const tone=part.p===null?null:spelling(part.p)
 const natural=tone&&tone.alter===0&&alterations.get(tone.line)
 if(tone)alterations.set(tone.line,tone.alter)
 if(previous&&(previous.p%1||part.p%1))width+=12
 part.x=width
 if(tone&&!part.begin){
 const y=122-tone.line*5+(tone.line<6?7:-7)
 const left=previous.x+6,right=width-7
 svg+='<path d="M'+left+' '+y+'Q'+((left+right)/2)+' '+(y+(tone.line<6?13:-13))+' '+right+' '+y+'" fill="none" stroke="currentColor" stroke-width="1.4"/>'
 }
 previous=part
 const caption=part.p===null?'سكتة':label(part.p)
 svg+='<g data-idx="'+part.index+'" tabindex="0" role="button" aria-label="'+caption+'"><rect x="'+(width-24)+'" y="8" width="49" height="222" rx="4"/>'+mark(part,width,natural)+'<text class="caption" text-anchor="middle" x="'+width+'" y="248">'+caption+'</text></g>'
 width+=(caption.length>8?84:55)+part.d*2
 }
 const size=Math.max(width,300)
 const lines=Array.from({length:5},(_,i)=>line(0,72+i*10,size,72+i*10)).join('')
 $('staffLine').innerHTML='<svg width="'+size+'" height="265" xmlns="http://www.w3.org/2000/svg">'+lines+svg+'<text class="sig" x="54" y="89">'+beats+'</text><text class="sig" x="54" y="110">4</text></svg>'
 select(selected,false)
 $('undoEdit').disabled=!undo.length
 $('endAt').value=score.notes.length||1; $('startAt').value=1; $('startAt').max=$('endAt').max=score.notes.length||1
 for(const id of ['waitPitch','testPitch','rangePlay','replace','remove','fromNote','export','midiOut','run'])$(id).disabled=!parts.length
 }
 function select(i,load=true){
 selected=i
 el.querySelectorAll('[data-idx]').forEach(g=>g.classList.toggle('chosen',+g.dataset.idx===i))
 const n=score.notes[i]
 if(load&&n){$('pitch').value=n.p??'r';$('duration').value=values.includes(n.d)?n.d:4}
 $('scoreStatus').textContent=n?'المحددة '+(i+1)+' من '+score.notes.length+' · '+total/4+' نبضة في اللحن':'أضف أول نغمة أو افتح نوتة محفوظة.'
 }
 function snapshot(){
 pdf.stop();stop()
 undo.push(structuredClone(score));if(undo.length>24)undo.shift()
 }
 function commit(){
 $('beatsScore').value=score.beats;$('tempo').value=score.bpm;save();draw()
 const part=parts.find(p=>p.index===selected)
 if(part)scroll(part.x)
 }
 $('staffLine').onclick=e=>{const g=e.target.closest('[data-idx]');if(g){stop();select(+g.dataset.idx)}}
 $('staffLine').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('staffLine').onclick(e)}}
 $('beatsScore').onchange=()=>{snapshot();score.beats=+$('beatsScore').value;commit()}
 $('tempo').onchange=()=>{stop();pdf.stop();score.bpm=tempo();$('tempo').value=score.bpm;save()}
 for(const id of ['append','replace','remove'])$(id).onclick=()=>{
 snapshot()
 const n={p:$('pitch').value==='r'?null:+$('pitch').value,d:+$('duration').value}
 if(id==='append'){score.notes.push(n);selected=score.notes.length-1}
 if(id==='replace')score.notes[selected]=n
 if(id==='remove'){score.notes.splice(selected,1);selected=Math.min(selected,score.notes.length-1)}
 commit()
 }
 $('undoEdit').onclick=()=>{stop();pdf.stop();Object.assign(score,undo.pop());selected=score.notes.length-1;commit()}
 for(const midi of [true,false]) $(midi?"midiOut":"export").onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([(midi?midiFile:musicXML)(score.notes,score.beats,tempo())],{type:midi?'audio/midi':'application/vnd.recordare.musicxml+xml'}))
 link.download=midi?'watar.mid':'watar.musicxml';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 function load(imported){
 const {warnings=[],...rest}=imported
 snapshot();Object.assign(score,rest,{bpm:rest.bpm>=30&&rest.bpm<=200?rest.bpm:80});selected=0
 commit()
 return 'تم فتح اللحن: '+score.notes.filter(n=>n.p!==null).length+' نغمة بميزان '+score.beats+'/4. استخدم تراجع لاستعادة السابق. '+warnings.join(' ')
 }
 $('omr').onchange=async e=>{
 const f=e.target.files[0],input=e.target,status=$('omrStatus');input.value=''
 if(!f)return
 if(f.size>20*1024*1024){status.textContent='حجم الملف أكبر من ٢٠ ميغابايت.';return}
 const sheets=$('omrPages').value.trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s*[،,]\s*/g,' ')
 const opts={halfFlat:$('omrKey').value}
 const t0=Date.now()
 let step=''
 const show=()=>status.textContent='جارٍ قراءة النوتة من «'+f.name+'»'+(step&&step!=='all'?' · الصفحة '+step:'')+'… '+Math.round((Date.now()-t0)/1000)+' ثانية. قد تستغرق كل صفحة دقيقة أو أكثر.'
 show();const tick=setInterval(show,1000);input.disabled=true
 const fail=async r=>{let m='تعذّر التعرّف على النوتة.';try{m=(await r.json()).error||m}catch{}if(r.status===404&&!m.includes('صلاحية')||r.status===405||r.status===501&&!m.includes('غير متاح'))m='قراءة النوتة المصوّرة تعمل من إضافة وتر في هوم أسيستنت فقط.';return Error(m)}
 try{
 const r=await fetch('api/omr'+(sheets?'?sheets='+encodeURIComponent(sheets):''),{method:'POST',body:f,headers:{'Content-Type':f.type||'application/octet-stream'}})
 if(r.status!==202)throw await fail(r)
 const {job}=await r.json()
 let res
 for(;;){
 await new Promise(ok=>setTimeout(ok,3000))
 if(closed)return
 res=await fetch('api/omr/'+job,{cache:'no-store'})
 if(res.status!==202)break
 try{step=(await res.json()).step||''}catch{}
 }
 if(!res.ok)throw await fail(res)
 const page=res.headers.get('X-Watar-Pages')
 const imported=await readAnyXML(await res.arrayBuffer(),opts)
 if(closed)return
 status.textContent=(page&&page!=='all'?'قُرئت الصفحة '+page+'. ':'')+load(imported)+' راجع النغمات واضبط ما يلزم بالضغط عليها في المدرّج.'
 }catch(err){status.textContent=err.message==='Failed to fetch'?'انقطع الاتصال. أعد تحميل الصفحة ثم حاول مجدداً.':err.message}
 finally{clearInterval(tick);input.disabled=false}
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
 if(!Number.isInteger(index)||!Number.isInteger(endIndex)||index<0||endIndex>score.notes.length||index>=endIndex){
 $('scoreStatus').textContent='حدّد بداية ونهاية ضمن اللحن، بحيث لا تسبق النهاية البداية.'
 return
 }
 pdf.stop();stop()
 mic.reset()
 const ctx=audio=new AudioContext()
 await ctx.resume();if(audio!==ctx)return
 const timed=practice==='test'
 const review=practice?await mic.open(ctx,index,endIndex,15/tempo(),timed):null
 if(audio!==ctx||practice==='wait'||(timed&&!review))return
 const origin=parts.find(p=>p.index===index).t
  const endTick=parts.find(p=>p.index===endIndex)?.t??total
 const unit=15/tempo(),span=endTick-origin,lead=Math.max(timed?1:0,+$('lead').value)*score.beats,start=ctx.currentTime+.08+lead*4*unit
 review?.start(start)
 const repeat=()=>!timed&&$('loopNotes').checked
 const mode=timed?2:$('mode').selectedIndex
 let cursor=-lead*4,pos=0
 $('run').textContent='إعادة العزف'
 $('needle').hidden=false
 const events=new Map(parts.filter(p=>p.begin).map(p=>[p.t,p.index]))
 function pump(){
 while(start+cursor*unit<ctx.currentTime+.14){
 if(cursor>=span&&!repeat())break
 if(cursor<0){
 const t=start+cursor*unit
 if(t>=ctx.currentTime)sound(ctx,ctx.destination,t,cursor%(score.beats*4)?'n':'a',0)
 cursor+=4;continue
 }
 const tick=origin+cursor%span,time=start+cursor*unit
 cursor++
 if(time<ctx.currentTime)continue
 if(mode!==1&&tick%4===0)sound(ctx,ctx.destination,time,tick%(score.beats*4)?'n':'a',0)
 const n=score.notes[events.get(tick)]
 if(mode===2||!n||n.p===null)continue
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.frequency.value=hz(n.p,data.a);o.type='triangle'
 g.gain.setValueAtTime(.0001,time);g.gain.linearRampToValueAtTime(.22,time+.008)
 g.gain.exponentialRampToValueAtTime(.09,time+n.d*unit*.88)
 g.gain.linearRampToValueAtTime(0,time+n.d*unit)
 o.connect(g).connect(ctx.destination);o.start(time);o.stop(time+n.d*unit)
 }
 }
 function move(){
 if(ctx.currentTime<start){
 $('needle').hidden=true
 $('scoreStatus').textContent=lead?'استعدّ · '+Math.min(lead,Math.ceil((start-ctx.currentTime)/(4*unit))):'استعدّ'
 frame=requestAnimationFrame(move);return
 }
 if($('needle').hidden){$('needle').hidden=false;select(selected,false)}
 const now=(ctx.currentTime-start)/unit
  if(now>=span&&!repeat()){
 if(!review){stop();return}
 if((now-span)*unit>=review.extra){review.finish();return}
 frame=requestAnimationFrame(move);return
 }
 const tick=origin+now%span
 if(parts[pos].t>tick)pos=0
 while(pos+1<parts.length&&parts[pos+1].t<=tick)pos++
 const p=parts[pos],x=p.x+((parts[pos+1]?.x??p.x+26)-p.x)*(tick-p.t)/p.d
 $('needle').style.left=x+'px';scroll(x)
 frame=requestAnimationFrame(move)
 }
 pump();interval=setInterval(pump,25);move()
 }
 $('run').onclick=()=>run(0);$('fromNote').onclick=()=>run(selected);$('halt').onclick=stop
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
 run(+$('startAt').value-1,+$('endAt').value,mode)
 }
 }
 draw();if(selected>=0)select(selected)
 return {close(){closed=true;stop();pdf.close()}}
}










