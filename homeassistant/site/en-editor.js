import {prepareTake,beginTake,endTake} from './en-practice.js'
import {follower} from './en-follow.js'
import {midiFile,readMidi} from './en-midi.js'
import {hz} from './en-music.js'
import {signIcon,writtenLabel,beamSVG,repairBar,header,showSign} from './en-notation.js'
import {sound,delayControl,countBars,saveDelay} from './en-beat.js'
import {sheet} from './en-sheet.js'
import {archiveScore,recognize,halfFlatOptions} from './en-omr.js'
import {values,base,dotted,spelling,timeline,musicXML,readXML,readAnyXML,glyph,line,mark} from './en-notation.js'
const options=(arr,v)=>arr.map(([n,t])=>'<option value="'+n+'" '+(n===v?'selected':'')+'>'+t+'</option>').join('')
const lengths=['Whole','Dotted half','Half','Dotted quarter','Quarter','Dotted eighth','Eighth','Sixteenth']
import {rastScore} from './rast.js'
export function editor(el,data,save,bpm,tempo,inputFactory){
 const $=s=>el.querySelector('#'+s)
 const score=data.staff??={notes:(data.score||[]).map(p=>({p,d:4})),beats:4,bpm:80}
 const pitches=Array.from({length:97},(_,i)=>[36+i/2,writtenLabel(36+i/2)])
 el.insertAdjacentHTML('beforeend',`<div class="scoreTop"><div class="meter">${bpm}<label>Meter<select id="beatsScore">${options(Array.from({length:16},(_,i)=>[i+1,(i+1)+'/4']),score.beats)}</select></label></div>
 <div class="omr"><button id="rastScore">Sama’i Darij Rast · 2</button><button id="newScore">＋ New score</button><label class="primary">Upload PDF or image<input id="omr" type="file" accept="application/pdf,image/png,image/jpeg"></label>
 </div></div><details class="importOptions"><summary>Upload options</summary><div class="meter"><label>Pages<input id="omrPages" placeholder="All" inputmode="numeric" maxlength="20"></label>
 <label>Quarter tones in key signature<select id="omrKey">${halfFlatOptions}</select></label></div>
 <small>Scans the staff for half-flats and half-sharps. Check the symbols after import and tap any note to correct it.</small></details>
 <p id="omrStatus" role="status"></p>
 <div id="scoreScroll" dir="ltr"><div id="staffLine"></div><div id="needle" hidden></div></div>
<div class="noteSeek" dir="ltr"><input type="range" min="1" value="1" id="seek" aria-label="Note position"><output for="seek" id="seekCount"></output></div>
  <p id="scoreStatus" role="status"></p>
 <div id="fixPanel" hidden>
 <div class="fixRow"><strong id="fixTitle"></strong><button id="cancelFix">Close</button></div>
 <div class="fixRow"><button id="lower">Lower ¼</button>
 <select id="fixPitch" aria-label="Correct pitch">${options([['r','Rest'],...pitches],60)}</select>
 <button id="raise">Raise ¼</button></div>
 <div class="fixRow quarterRow">
 <button id="halfFlat">${signIcon(-.5)} half-flat</button>
 <button id="restoreNatural">♮ Natural</button>
 <button id="halfSharp">${signIcon(.5)} نصف دييز</button>
 </div>
 <label>Duration<select id="duration"></select></label>
 <div class="fixRow"><label><input type="checkbox" id="strokeMark"> Tremolo stroke</label>
 <label>Fingering<select id="finger"><option value="">—</option>${options([0,1,2,3,4,5].map(i=>[i,i]))}</select></label></div>
 <button id="repairBar" hidden></button>
 <div class="fixRow"><button id="previewFix">Listen</button><button id="applyFix" class="primary">Save correction</button><button id="undoFix">Undo</button></div>
 <div class="fixRow"><button id="append">＋ Append</button><button id="beforeNote">Insert before</button><button id="afterNote">Insert after</button><button id="remove">Delete</button></div>
 <small id="fixResult" role="status"></small>
 </div>
 <div id="listening" hidden>● Microphone on · Press Stop to finish listening</div>
 <div id="evaluation" role="status"></div><details class="scoreOptions"><summary>Editing and playback</summary><details id="practiceScore"><summary>Play with me · Microphone tracking</summary>
 <p>Select the first and last notes below. Play one note at a time with a short gap between repeated notes. Audio is not saved.</p>
 <div class="meter"><label>Pitch tolerance in cents<select id="tolerance"><option>10</option><option selected>20</option><option>24</option></select></label>
 <label>Latency correction in milliseconds<input type="number" min="-500" max="500" id="latency" value="${data.delayMs||0}"></label></div>
  <button id="calibrate">Calibrate audio latency</button>
 <small>The device plays six short tones and listens through the microphone. Place the microphone near the speaker in a quiet room. Stable measurements save automatically. Enter zero to disable correction.</small>
 <button id="waitPitch" class="primary">Wait for the right note</button>
 <small>Skips rests and waits for the correct pitch. Counts first-try hits.</small>
 <button id="testPitch" class="primary">Grade my playing with the click</button>
 <small>Use headphones. One pass after at least one bar of count-in. The cursor continues through mistakes. Positive latency is subtracted from measured time. Results are approximate and fast notes may be missed.</small>
 <p>Green means correct, gold means close or corrected, red means different and gray means uncertain.</p>
 </details>

 <details><summary>Previous scores</summary><div id="historyList"></div></details>
 <details><summary>Section and looping</summary>
 <div class="meter"><label class="integration"><input type="checkbox" id="loopNotes">Loop</label></div>
  <div class="meter"><label>First note<input id="startAt" type="number" min="1" value="1"></label><label>Last note<input id="endAt" type="number" min="1"></label></div>
 <div class="scoreActions"><button id="run" class="primary">Play</button><button id="rangePlay">Play section</button><button id="fromNote">From selection</button><button id="halt">Stop</button></div></details>
 <details><summary>Import and export</summary><label>MIDI or MusicXML file (compressed or uncompressed)<input id="xml" type="file" accept=".xml,.musicxml,.mxl,.mid,.midi"></label><button id="export">Export MusicXML</button><button id="midiOut">Export MIDI</button><small>The top melody of the first part is used and repeats are expanded. MIDI uses a pitch bend range of two semitones each way.</small><p id="result"></p></details>
 <details><summary>View PDF only</summary><label>Open local sheet music<input type="file" id="pdf" accept="application/pdf"></label><div id="sheet"></div></details></details>`)
 $('tempo').value=score.bpm
 let seekStart=0,selected=score.notes.length?0:-1,undo=[],parts,total,audio,interval,frame,closed=false
 const actions=$('run').parentElement
 actions.before($('rangePlay'),$('fromNote'))
 $('seek').parentElement.after(actions)
 actions.insertAdjacentHTML('beforebegin','<div class="scoreTiming">'+delayControl('scoreDelay')+'<label class="integration"><input type="checkbox" id="scoreMetro"> Metronome</label><label class="clickVolume">Metronome volume<input type="range" min="0" max="100" id="clickVolume" dir="ltr"><output for="clickVolume" id="clickPercent" dir="ltr"></output></label></div><div id="scorePulse" dir="ltr" aria-hidden="true"></div>')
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
 $('halt').insertAdjacentHTML('afterend','<button type="button" id="scoreMute" title="Mute score playback"></button>')
 let output=null,muted=localStorage.getItem('watar-score-muted')==='1'
 function showMute(){
  $('scoreMute').setAttribute('aria-pressed',String(muted))
  $('scoreMute').textContent=muted?'🔇 Unmute melody':'🔊 Mute melody'
 }
 $('scoreMute').onclick=()=>{
  muted=!muted
  if(output)output.gain.setTargetAtTime(muted?0:1,output.context.currentTime,.004)
  showMute()
  localStorage.setItem('watar-score-muted',muted?'1':'0')
 }
 showMute()
 actions.append($('testPitch'),$('loopNotes').parentElement)
 actions.insertAdjacentHTML('beforeend','<button id="correct">Correct note</button>')
 $('testPitch').textContent='Play with me'
 $('testPitch').className='withMic'
 $('run').textContent='Play'
 $('evaluation').after($('listening'))
 $('practiceScore').querySelector('summary').textContent='Microphone and grading settings'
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
 $('run').textContent=seekStart?'Play from here':'Play';if(parts)select(selected,false)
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
 const caption=part.p===null?'Rest':writtenLabel(part.p,part.acc)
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
 seekStart=0;$('run').textContent='Play'
 $('seek').max=Math.max(1,score.notes.length)
 $('seek').parentElement.hidden=!score.notes.length
 select(selected,false)
 $('undoFix').disabled=!undo.length
 $('correct').textContent=parts.length?'Edit score':'Add note'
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
  $('run').textContent='Play from here'
 }
 function select(i,load=true){
 position(i)
 selected=i
 el.querySelectorAll('[data-idx]').forEach(g=>g.classList.toggle('chosen',+g.dataset.idx===i))
 const n=score.notes[i]
 $('scoreStatus').textContent=n?'Selected '+(i+1)+' of '+score.notes.length+' · '+total/4+' beats in score':'Add your first note or open a saved score.'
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
  $('fixTitle').textContent=!n?'Add first note':'Note '+(selected+1)+' · '+(n.p===null?'Rest':writtenLabel(n.p,n.acc))
  $('fixPitch').value=n?(n.p??'r'):60
  const d=n?.d??4
  const list=values.map((v,i)=>[v,lengths[i]+' · '+v+'/16'])
  if(!values.includes(d))list.unshift([d,'Original duration · '+d+'/16'])
  $('duration').innerHTML=options(list,d)
  $('strokeMark').checked=!!n?.tremolo
  $('finger').value=n?.finger??''
  const fix=repairBar(parts,score.beats,selected)
  $('repairBar').hidden=!fix
  if(fix)$('repairBar').textContent='Correct measure · ♫ ♫ ♩ · '+fix.notes.map(n=>writtenLabel(n.p,n.acc)).join(' · ')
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
  $('fixResult').textContent='Correction saved. Select another note or close the panel.'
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
  list.textContent=items.length?'':'No previous versions on this device.'
  for(const item of items){
   const button=document.createElement('button')
   button.textContent=new Date(item.date).toLocaleString('ar')+' · '+item.score.notes.length+' notes · '+item.score.beats+'/4'
   button.onclick=()=>{
    try{load(structuredClone(item.score));list.closest('details').open=false;$('omrStatus').textContent='Previous version opened.'}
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
 return 'Melody opened: '+score.notes.filter(n=>n.p!==null).length+' notes in '+score.beats+'/4. Use Undo to restore the previous version. '+warnings.join(' ')
 }
 $('rastScore').onclick=()=>{ $('omrStatus').textContent=load(rastScore())+' · A → B → B → A' }
 $('omr').onchange=async e=>{
 const f=e.target.files[0],input=e.target,status=$('omrStatus');input.value=''
 if(!f)return
 input.disabled=true;status.textContent='Uploading “'+f.name+'”…'
 try{
  const s=await recognize(f,{pages:$('omrPages').value,halfFlat:$('omrKey').value,cancelled:()=>closed,
   onStep:(sec,step)=>status.textContent='Reading score'+(step&&step!=='all'?' · Page '+step:'')+'… '+sec+' seconds. Each page may take a minute or more.'})
  if(!s||closed)return
  status.textContent=(s.page?'Read page '+s.page+'. ':'')+load(s)+' Select notes on the staff to review and correct them.'
 }catch(err){status.textContent=err.message}
 finally{input.disabled=false}
 }
 $('xml').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
 if(f.size>3000000)throw Error('File exceeds 3 MB.')
 const imported=/\.midi?$/i.test(f.name)?readMidi(new Uint8Array(await f.arrayBuffer())):await readAnyXML(await f.arrayBuffer())
 if(closed)return
 $('result').textContent=load(imported)
 }catch(err){$('result').textContent=err.message}
 e.target.value=''
 }
  async function run(index,endIndex=score.notes.length,practice=null){
 $('fixPanel').hidden=true
 if(!Number.isInteger(index)||!Number.isInteger(endIndex)||index<0||endIndex>score.notes.length||index>=endIndex){
 $('scoreStatus').textContent='Choose a valid section with the end at or after the start.'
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
  if(audio===ctx){stop();$('scoreStatus').textContent='Could not record. Check permission and browser support.'}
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
 $('run').textContent='Replay'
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
 $('scoreStatus').textContent=lead?'Get ready · '+(Math.floor(beat/score.beats)+1)+' / '+(lead/score.beats)+' · '+(beat%score.beats+1)+' / '+score.beats:'Get ready'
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










