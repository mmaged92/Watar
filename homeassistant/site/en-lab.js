import {describe} from './en-follow.js'
import {fsrs,createEmptyCard} from './fsrs.js'
const scheduler=fsrs()
import {label,hz,cents,detect,scales,scoreNotes,phrases} from './en-music.js'
import {workspace,closeWorkspace} from './en-work.js'
import {scaleStaff,writtenLabel,spelling} from './en-notation.js'
let audio,bus,stream,interval,token=0
const load=()=>JSON.parse(localStorage.getItem('watarLab')||'{}')
export const data={a:440,offset:0,length:60,tuning:[36,41,45,50,55,60],results:[],cards:{},songs:[],...load()}
export const save=()=>localStorage.setItem('watarLab',JSON.stringify(data))
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
export const names=['Oud tuning','Maqamat','Flashcards','Ear training','Playing by ear','Score','Oud techniques','Recordings','My library','Taqasim','Skill log']
const $=s=>document.querySelector('#lab '+s)
const b=(a,t)=>'<button type="button" data-l="'+a+'">'+t+'</button>'
const opts=(list,v=0)=>list.map((n,i)=>'<option value="'+i+'" '+(v===i?'selected':'')+'>'+n+'</option>').join('')
const sel=(id,t,list,v)=>'<label>'+t+'<select id="'+id+'">'+opts(list,v)+'</select></label>'
const rand=n=>Math.floor(Math.random()*n)
export function lab(){return '<section id="lab"><article></article></section>'}
let tab=5,target=-1,scale=0,transpose=0,question,deckIndex=0,phrase=[],hint=0,attempt=[],root=60
function silence(){bus?.disconnect();bus=null}
export function closeLab(){
 clearTimeout(maqTimer)
 token++;silence();clearInterval(interval);stream?.getTracks().forEach(t=>t.stop());stream=null;closeWorkspace()
}
export function play(seq,step=.52,drone=false){
 silence();audio??=new AudioContext();audio.resume()
 bus=audio.createGain();bus.connect(audio.destination)
 seq.forEach((n,i)=>{
 if(n==null)return
 const t=audio.currentTime+.05+i*step
 for(const [ratio,volume] of [[1,.17],[2,.052],[3,.025],[4,.012]]){
 const o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=hz(n,data.a)*ratio;g.gain.setValueAtTime(0,t)
 g.gain.linearRampToValueAtTime(volume,t+.009)
 if(!drone)g.gain.exponentialRampToValueAtTime(.0001,t+step*1.15)
 o.connect(g).connect(bus);o.start(t);o.stop(t+(drone?120:step*1.2))
 }
 })
}
async function mic(callback){
 closeLab();const ticket=token
 try{
 audio??=new AudioContext();await audio.resume()
 const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false}})
 if(ticket!==token){s.getTracks().forEach(t=>t.stop());return}
 stream=s
 const source=audio.createMediaStreamSource(stream),an=audio.createAnalyser()
 an.fftSize=4096;source.connect(an)
 const samples=new Float32Array(an.fftSize)
 interval=setInterval(()=>{an.getFloatTimeDomainData(samples);callback(detect(samples,audio.sampleRate))},85)
 }catch{if(ticket===token)$('#feedback').textContent='Microphone unavailable. Check permissions and secure connection.'}
}
function tuner(){
 const pitches=Array.from({length:97},(_,i)=>36+i/2)
 return '<div class="meter">'+sel('preset','Tuning',['Arabic','Turkish','Custom'],data.preset||0)+'<label>Reference A in Hz<input type="number" min="400" max="480" id="ref" value="'+data.a+'"></label></div>'+
 '<small>Strings from low to high. Tap to hear the reference and set the target.</small>'+data.tuning.map((n,i)=>b('string'+i,label(n))).join('')+
 (data.preset===2?'<div class="meter">'+data.tuning.map((n,i)=>sel('course'+i,'Watar '+(i+1),pitches.map(label),2*(n-36))).join('')+'</div>'+b('addstring','Add string')+b('delstring','Remove string'):'')+
 sel('target','Target note',['Automatic · Nearest quarter tone',...pitches.map(label)],target<0?0:1+2*(target-36))+
 '<div class="meter"><label>Target adjustment in cents<input type="number" id="offset" value="'+data.offset+'" min="-50" max="50"></label><label>String length in cm<input id="length" type="number" min="30" max="90" value="'+data.length+'"></label></div>'+
 '<div class="deck"><strong id="note">Play one note</strong><div id="hz"></div><meter min="-50" max="50" value="0"></meter><div id="feedback"></div><canvas width="540" height="90"></canvas></div>'+
 b('mic','Start microphone')+b('stop','Stop')+b('ref','Hear target')+
 '<p id="finger">'+finger()+'</p><small>A teaching model with 24 equal steps per octave. Choose a fixed target to measure pitch deviation.</small>'
}
function finger(){
 if(target<0)return 'Choose a note to see finger position from the nut.'
 return data.tuning.map((n,i)=>[i,target+data.offset/100-n]).filter(([,d])=>d>=0&&d<=12).map(([i,d])=>'String '+(i+1)+' · '+(data.length*(1-2**(-d/12))).toFixed(1)+' cm').join(', ')||'Outside the first octave of the selected strings'
}
let history=[]
function meter(result){
 if(!result){$('#note').textContent='Play one note';$('#hz').textContent='';$('#feedback').textContent='';$('meter').value=0;history=[];return}
 const {f,confidence}=result
 const n=target<0?Math.round((69+12*Math.log2(f/data.a))*2)/2:target
 const goal=hz(n+data.offset/100,data.a),c=cents(f,goal)
 $('#note').textContent=label(n)+' · '+f.toFixed(2)+' Hz'
 $('#hz').textContent='Target '+goal.toFixed(2)+' Hz · '+Math.round(c)+' cents'
 $('meter').value=c
 history=[...history.slice(-59),c]
 const recent=history.slice(-10)
 $('#feedback').textContent=(Math.abs(c)<7?'In tune':c>0?'Sharp by':'Flat by')+' · Detection confidence '+Math.round(confidence*100)+'%'+(recent.length===10?' · Pitch variation '+Math.round(Math.max(...recent)-Math.min(...recent))+' cents':'')
 const g=$('canvas').getContext('2d');g.clearRect(0,0,540,90);g.fillStyle='#aaa';g.fillRect(0,45,540,1);g.strokeStyle='#ffd28e';g.lineWidth=3;g.beginPath();history.forEach((v,i)=>g.lineTo(i*9,45-Math.min(43,Math.max(-43,v))));g.stroke()
}
const scaleList=scales.map(s=>s[0])
const scaleSel=()=>sel('scale','Maqam',scaleList,scale)
const current=()=>scoreNotes(scales[scale],scales[scale][1]+transpose)
function scaleAcc(seq){
 const root=spelling(seq[0]).line
 return seq.map((p,i)=>{
  const line=root+i
  const a=p-(60+12*Math.floor(line/7)+[0,2,4,5,7,9,11][(line+70)%7])
  return Math.abs(a)<=2&&a!==0?a:undefined
 })
}
const motifs=[[0,1,2,1,0],[0,1,2,3,1,0],[0,1,2,3,2,1,0],[3,2,1,0],[0,2,4,3,2,1,0],[0,2,4,2,0],[0,1,2,3,2,0],[0,1,2,1,0]]
// Zero-based ranges for the displayed variants. Saba overlaps Hijaz on F and G-flat.
const ajnas=[
 [4,4,'Upper Rast',7],
 [3,3,'Nahawand',7],
 [3,3,'Nahawand',7],
 [3,3,'Nahawand',7],
 [4,4,'Kurd',7],
 [4,4,'Upper Ajam',7],
 [3,2,'Hijaz',5],
 [2,2,'Upper Rast',5]
]
function jinsParts(){
 const [rootEnd,branchStart,branchName,branchEnd]=ajnas[scale]
 const range=(start,end)=>Array.from({length:end-start+1},(_,i)=>start+i)
 return {lower:['Root jins',scaleList[scale],range(0,rootEnd)],upper:['Branch jins',branchName,range(branchStart,branchEnd)]}
}
const intervalLabel=q=>(q>=4?String(Math.floor(q/4)):'')+['','¼','½','¾'][q%4]
let maqTimer,maqMode=0,echoIndex=0,quiz=null
function maqNotes(seq,index,accs=scaleAcc(seq)){
 const keys=seq.map((n,i)=>'<button data-l="tone'+i+'" aria-label="'+writtenLabel(n,accs[i])+'">'+writtenLabel(n,accs[i],true)+'</button>').join('')
 return scaleStaff(seq,i=>'tone'+i,writtenLabel,accs)+'<div class="maqSteps" dir="ltr" aria-label="Intervals in whole tones">'+scales[index][2].slice(1).map((q,i)=>'<span>'+intervalLabel(q-scales[index][2][i])+'</span>').join('')+'</div><div class="maqKeys" dir="ltr">'+keys+'</div>'
}
function academy(){
 const seq=current(),saved=JSON.parse(localStorage.getItem('watarMaqamat')||'{}')
 echoIndex=0;quiz=null
 const tabs=['Listen','Echo','Quiz']
 const modes=tabs.map((t,i)=>'<button data-l="mode'+i+'" aria-pressed="'+(maqMode===i)+'">'+t+'</button>').join('')
 const stars=scaleList.filter((_,i)=>saved[i]).length
 const head='<div class="maq"><div class="maqModes">'+modes+'</div>'
 if(maqMode===2)return head+'<div class="maqQuiz"><h2>'+'Which maqam?'+'</h2>'+b('ask','▶ '+'Listen')+'<div id="quizNotes" style="margin-top:16px"></div><div id="maqChoices"></div><p id="maqStatus" role="status"></p></div></div>'
 const accs=scaleAcc(seq)
 const groups=Object.entries(jinsParts()).map(([action,[title,name,steps]])=>
  b(action,'<strong>'+title+'</strong><span>▶ '+name+'</span><small dir="ltr">'+steps.map(i=>writtenLabel(seq[i],accs[i],true)).join(' · ')+'</small>')).join('')
 return head+'<div class="maqSelect">'+scaleSel()+'<span id="maqStars">★ '+stars+' / 8</span></div>'+
 '<div class="maqActions">'+(maqMode?b('example','▶ Listen and repeat'):b('up','▶ Scale')+b('example','Practice phrase')+'<label class="integration"><input type="checkbox" id="maqLoop">Loop</label>')+b('stop','Stop')+'</div>'+
 maqNotes(seq,scale,accs)+
 (maqMode?'':'<div class="ajnas">'+groups+'</div>')+
 '<p role="status" id="maqStatus">'+(maqMode?'Listen, then repeat the phrase on the keys.':scales[scale][4])+'</p>'+
 '<details><summary>'+'Maqam details and comparison'+'</summary>'+maqDetails()+'</details></div>'
}
function highlight(i){
 document.querySelectorAll('.maq .sounding').forEach(el=>el.classList.remove('sounding'))
 if(i!=null)document.querySelectorAll('.maq [data-l="tone'+i+'"]').forEach(el=>el.classList.add('sounding'))
}
function maqAction(a,i){
 const status=$('#maqStatus'),pattern=motifs[scale],seq=current()
 if(a.startsWith('mode')){maqMode=i;view();if(i===2)maqAction('ask');return true}
 if(a==='ask'){
  if(!quiz||quiz.done){
   const index=rand(scales.length),choices=new Set([index])
   while(choices.size<3)choices.add(rand(scales.length))
   quiz={index,done:false,notes:scoreNotes(scales[index],60)}
   $('#quizNotes').innerHTML=maqNotes(quiz.notes,index)
   $('#maqChoices').innerHTML=[...choices].sort((x,y)=>x-y).map(j=>b('answer'+j,scaleList[j])).join('')
   status.textContent=''
   $('[data-l=ask]').textContent='▶ '+'Repeat'
  }
  clearTimeout(maqTimer)
  const degrees=[0,1,2,3,4,0],step=.52
  play(degrees.map(j=>quiz.notes[j]),step)
  let pos=0
  function advanceQuiz(){
   highlight(degrees[pos++])
   if(pos<=degrees.length)maqTimer=setTimeout(advanceQuiz,step*1000)
  }
  advanceQuiz()
  return true
 }
 if(maqMode===2&&quiz&&a.startsWith('tone')){
  clearTimeout(maqTimer)
  highlight(i);play([quiz.notes[i]])
  maqTimer=setTimeout(()=>highlight(),450)
  return true
 }
 if(a.startsWith('answer')&&quiz&&!quiz.done){
  quiz.done=true
  status.textContent=(i===quiz.index?'✓ '+'Correct':'✗ '+'Correct answer')+' · '+scaleList[quiz.index]
  $('#maqChoices').querySelectorAll('button').forEach(el=>{el.disabled=true})
  $('[data-l=ask]').textContent='New question'
  return true
 }
 clearTimeout(maqTimer);highlight()
 if(a==='stop'){echoIndex=0;status.textContent='';return false}
 if(['example','up','down','lower','upper'].includes(a)){
  const degrees=seq.map((_,j)=>j)
  const steps=jinsParts()[a]?.[2]??(a==='example'?pattern:a==='down'?degrees.reverse():degrees)
  const step=60/(Number(document.querySelector('#ptempo')?.value)||80)
  play(steps.map(j=>seq[j]),step)
  echoIndex=-1
  let k=0
  function advance(){
   if(k===steps.length){
    highlight();echoIndex=0
    if($('#maqLoop')?.checked){maqAction(a,i);return}
    status.textContent=maqMode?'Your turn'+' · 0 / '+steps.length:scales[scale][4]
    return
   }
   const j=steps[k++];highlight(j);status.textContent=writtenLabel(seq[j],scaleAcc(seq)[j])+' · '+k+' / '+steps.length
   maqTimer=setTimeout(advance,step*1000)
  }
  maqTimer=setTimeout(advance,50)
  return true
 }
 if(a.startsWith('tone')){
  highlight(i);play([seq[i]]);maqTimer=setTimeout(()=>highlight(),450)
  if(!maqMode){status.textContent=writtenLabel(seq[i],scaleAcc(seq)[i]);return true}
  if(echoIndex<0||echoIndex===pattern.length)echoIndex=0
  if(i!==pattern[echoIndex]){
   status.textContent='Try key'+' · '+writtenLabel(seq[pattern[echoIndex]],scaleAcc(seq)[pattern[echoIndex]])
  }else if(++echoIndex===pattern.length){
   const saved=JSON.parse(localStorage.getItem('watarMaqamat')||'{}')
   saved[scale]=true;localStorage.setItem('watarMaqamat',JSON.stringify(saved))
   $('#maqStars').textContent='★ '+Object.keys(saved).length+' / 8'
   status.textContent='★ '+'Well done'+' · '+scaleList[scale]
  }else status.textContent='✓ '+echoIndex+' / '+pattern.length
  return true
 }
 return false
}
function maqDetails(){
 const s=scales[scale],seq=current()
 return '<details><summary>Before you play · Notes and ajnas</summary><p>An octave contains twelve semitones. A half-flat lowers pitch by a quarter tone in this model. A jins is a group of notes with a distinct melodic character. The tonic is the point of resolution. The ghammaz is an important pivot for modulation. Sayr describes how a maqam unfolds through its phrases.</p></details>'+
 sel('transpose','Transpose tonic in semitones',Array.from({length:13},(_,i)=>i-6),transpose+6)+
 '<p>Root jins · '+s[3]+' – tonic · '+label(seq[0])+'</p><small>Intervals in whole tones · 1 = Whole tone · ½ = Semitone · ¼ = Quarter tone</small><p>'+s[4]+'</p>'+
 b('down','Descending')+b('drone','Drone')+b('stop','Stop')+
 sel('compare','Compare on the same tonic',scaleList,(scale+1)%8)+b('both','Listen and compare')+'<p id="feedback"></p><small>Equal-step teaching examples. Pitch and phrasing vary by performance. Transposed note names are approximate.</small>'
}
const cardNotes=i=>scoreNotes(scales[i]).slice(0,4)
const cards=[...scales.map((s,i)=>['Play the first four degrees of '+s[0],cardNotes(i).map((p,j,seq)=>writtenLabel(p,scaleAcc(seq)[j])).join(', ')]),['What does a half-flat do?','Lowers pitch by a quarter tone in this model.'],['What is the tonic?','The main note of resolution.'],['How many quarter tones in a whole tone?','Four.'],['How many eighth notes in a quarter note?','Two.']]
function review(){
 const all=[...cards,...(data.custom||[])]
 deckIndex=all.findIndex((_,i)=>(data.cards[i]?.due||0)<=Date.now())
 return (deckIndex<0?'<p>Daily review complete.</p>':'<h2>'+esc(all[deckIndex][0])+'</h2><details><summary>Show answer</summary><p>'+esc(all[deckIndex][1])+'</p>'+(deckIndex<scales.length?scaleStaff(cardNotes(deckIndex),i=>'card'+i,writtenLabel,scaleAcc(cardNotes(deckIndex))):'')+['Forgot','Difficult','Good','Easy'].map((n,i)=>b('rate'+i,n)).join('')+'</details>')+'<label>Question<input id="q"></label><label>Answer<input id="a"></label>'+b('custom','Add card')
}
function record(skill,ok){
 data.results.push({time:Date.now(),skill,ok});save()
}
function ear(){
 return sel('type','Test type',['Higher or lower?','Intervals','Maqam jins','Note relative to C'],data.type||0)+b('ask','New question')+b('repeat','Repeat')+'<div id="choices"></div><p id="feedback"></p>'
}
function ask(){
 const mode=data.type||0
 const lists=[['Lower','Same','Higher'],['Quarter tone','Semitone','Three quarters','Whole tone'],scaleList,['C','D','E','F','G']]
 const list=lists[mode],i=rand(list.length)
 question={i,seq:[[60,59+i],[60,60+(i+1)/2],scoreNotes(scales[i],60).slice(0,4),[60,[60,62,64,65,67][i]]][mode],list,mode}
 $('#choices').innerHTML=list.map((n,j)=>b('guess'+j,n)).join('');$('#feedback').textContent='';play(question.seq)
}
function hearing(){
 return scaleSel()+sel('size','Phrase length',Array.from({length:10},(_,i)=>i+1),2)+b('new','New phrase')+b('again','Repeat')+b('slow','Slowly')+b('hint','Hint')+'<p id="hint"></p><small>Sing the phrase and try playing it. Enter notes or play them separately with a short pause between notes.</small><div dir="ltr">'+current().map((n,i)=>b('input'+i,label(n))).join('')+'</div>'+b('listen','Listen to my playing')+b('retry','Try again')+b('stop','Stop')+'<p id="feedback"></p>'
}
function addPitch(n){
 if(!phrase.length||attempt.length>=phrase.length)return
 attempt.push(n)
 $('#feedback').textContent=attempt.map(label).join(', ')
 if(attempt.length===phrase.length){
 closeLab()
 const wrong=attempt.map((v,i)=>v===phrase[i]?0:i+1).filter(Boolean)
 $('#feedback').textContent+=wrong.length?' · Review notes numbered '+wrong.join(', '):' · Well done!'
 record('Playing by ear',!wrong.length)
 }
}
const technique=['Relax your wrist and alternate downstrokes and upstrokes on one string.','Alternate between two strings while maintaining pick direction.','Keep the first finger down and add the second, third and fourth in sequence.','Play a gentle tremolo for four beats and rest.','Slide between two notes, then play them separately.']
function skills(){return technique.map((v,i)=>'<label>'+v+'<small>Best self-rated tempo</small><input id="speed'+i+'" type="number" min="30" max="200" value="'+(data['speed'+i]||'')+'"></label>').join('')+b('goBeat','Practice with metronome')}
function improv(){return scaleSel()+b('drone','Drone')+b('phrase','Melodic question')+b('stop','Stop')+'<p>Answer with just three notes. Pause briefly, then repeat with a different ending. End on '+label(current()[0])+' and listen for the resolution.</p>'}
function report(){
 const attempts=(data.performances||[]).map(s=>'<p>'+new Date(s.time).toLocaleDateString('en-US')+' · '+(s.test?'With click · '+s.bpm+' BPM':'First-try match')+'<small>'+describe(s)+'</small></p>').join('')
 return (attempts?'<h2>Score following</h2>'+attempts+'<h2>Ear training</h2>':'')+['Higher or lower?','Intervals','Maqam jins','Note relative to C','Playing by ear'].map(s=>{
 const a=data.results.filter(r=>r.skill===s),ok=a.filter(r=>r.ok).length
 return '<p>'+s+' · '+(a.length?ok+' correct answers out of '+a.length:'Not started')+'</p>'+(a.length?'<progress value="'+ok+'" max="'+a.length+'"></progress>'+(ok/a.length<.75?'<small>Repeat slowly today.</small>':''):'')
 }).join('')
}
function view(){
 closeLab();phrase=[];question=null;history=[]

 $('article').innerHTML='<h1>'+names[tab]+'</h1>'+([tuner,academy,review,ear,hearing,null,skills,null,null,improv,report][tab]?.()||'')
 if([5,7,8].includes(tab))workspace(tab,$('article'),{data,save,esc,play,silence})
}
export function mountLab(){
 Object.assign(data,load())
 view()
 const el=document.querySelector('#lab')
 el.onchange=e=>{
 const t=e.target,id=t.id,v=+t.value
 if(!t.checkValidity()){t.reportValidity();return}
 if(id==='preset'){data.preset=v;if(v<2)data.tuning=v?[38,42,47,52,57,62]:[36,41,45,50,55,60];target=-1}
 else if(id.startsWith('course'))data.tuning[+id.slice(6)]=36+v/2
 else if(id==='target')target=v?36+(v-1)/2:-1
 else if(id==='scale'){scale=v;transpose=0}
 else if(id==='transpose')transpose=v-6
 else if(id==='type')data.type=v
 else if(id.startsWith('speed')){data[id]=v;save();return}
 else if(['ref','length','offset'].includes(id)&&t.value)data[id==='ref'?'a':id]=v
 else return
 save();view()
 }
 el.onclick=e=>{
 const a=e.target.closest('[data-l]')?.dataset.l;if(!a)return
 const i=Number(a.match(/\d+$/)?.[0])
 if(tab===1&&maqAction(a,i))return
 if(a.startsWith('tab')){tab=i;view();return}
 if(a==='stop'){closeLab();if(!tab)meter(null)}
 if(a==='mic'){meter(null);mic(meter)}
 if(a.startsWith('string')){target=data.tuning[i];view();play([target+data.offset/100],1.6)}
 if(a==='ref')play([(target<0?69:target)+data.offset/100],2)
 if(a==='addstring'||a==='delstring'){if(a==='addstring'&&data.tuning.length<8)data.tuning.push(60);if(a==='delstring'&&data.tuning.length>1)data.tuning.pop();save();view()}
 if(a.startsWith('tone'))play([current()[i]])
 if(a.startsWith('card'))play([cardNotes(deckIndex)[i]])
 if(a==='up')play(current())
 if(a==='down')play(current().reverse())
 if(a==='phrase')play(phrases[rand(4)].map(j=>current()[j]))
 if(a==='drone')play([current()[0]-12],1,true)
 if(a==='both'){const other=scoreNotes(scales[+$('#compare').value],current()[0]);play([...current(),null,...other],.35);$('#feedback').textContent='Different degrees: '+current().map((n,j)=>n===other[j]?'':j+1).filter(Boolean).join(', ')}
 if(a.startsWith('rate')){
 const old=data.cards[deckIndex]?.card||createEmptyCard()
 const card=scheduler.next(old,new Date(),i+1).card
 data.cards[deckIndex]={card,due:+card.due};save();view() }
 if(a==='custom'&&$('#q').value.trim()&&$('#a').value.trim()){(data.custom??=[]).push([$('#q').value,$('#a').value]);save();view()}
 if(a==='ask')ask()
 if(a==='repeat'&&question)play(question.seq)
 if(a.startsWith('guess')&&question){
 const q=question
 record($('#type').selectedOptions[0].textContent,i===q.i)
 $('#feedback').textContent=(i===q.i?'Correct · ':'Correct answer · ')+q.list[q.i]+' · '+(q.mode===2?scales[q.i][4]:q.seq.map(label).join(', '))
 $('#choices').innerHTML=''
 }
 if(a==='new'){closeLab();attempt=[];hint=0;phrase=Array.from({length:+$('#size').value+1},()=>current()[rand(5)]);$('#hint').textContent='';$('#feedback').textContent='';play(phrase)}
 if(a==='again'||a==='slow')play(phrase,a==='slow'?.95:.52)
 if(a==='hint'&&phrase.length){hint++;$('#hint').textContent=phrase.slice(0,hint).map(label).join(', ')}
 if(a==='retry'){closeLab();attempt=[];$('#feedback').textContent=''}
 if(a.startsWith('input')){play([current()[i]]);addPitch(current()[i])}
 if(a==='listen'&&phrase.length){
 attempt=[];let armed=true,last,count=0
 $('#feedback').textContent='Play now'
 mic(r=>{if(!r){armed=true;count=0;return}
 const n=Math.round((69+12*Math.log2(r.f/data.a))*2)/2
 count=n===last?count+1:1;last=n
 if(armed&&count>=3){armed=false;addPitch(n)}})
 }
 if(a==='goBeat')document.querySelector('[data-a=go11]').click()
 }
}

export function chooseTool(index){tab=index;maqMode=0}


