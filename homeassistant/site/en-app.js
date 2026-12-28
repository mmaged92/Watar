import {coach} from './en-coach.js'
import {defaults} from './defaults.js'
import {lab,mountLab,closeLab,data as labData,chooseTool,names as tools} from './en-lab.js'
import {studio,mount,showPractice} from './en-practice.js'
import {date,total,practiceCycle,duration,names,levels} from './en-model.js'
                                   
const exercises=[
['Alternate picking','Choose an open string. Play slowly, alternating downstrokes and upstrokes. Repeat eight times with a relaxed wrist, then move to the next string.'],
['Steady beats','Count aloud from one to four and clap each beat. Repeat with a stronger first beat, then replace each clap with a pick stroke.'],
['A phrase in Rast','Sing C, D, E half-flat, F. Return gradually to C and listen for the resolution. This introduces Rast on C, just the first four notes.'],
['Musical memory','Play a comfortable note and listen as it fades. Sing it from memory and compare it with the string. Repeat with another note.'],
['From voice to string','Sing the first three notes of a familiar song. Find the first note on the oud and decide whether the next is higher or lower. Add the third and repeat without singing.'],
['Reading rhythms','In 4/4, read ♩ ♩ 𝅗𝅥 from the left. Play on beats one and two, then let the third note ring through beat four.']]
const lessons=[
['Getting to know the strings','Play each open string without pressing with your left hand. Listen to the different pitches and move from lowest to highest.'],
exercises[0],exercises[1],exercises[3],exercises[2],exercises[4],exercises[5],
['Putting it together','Sing a short phrase from memory to a steady beat, then play it three times. Notice where the beat changes.']]
const nav=['Home','My journey','Daily practice','Progress','Settings']
const key='watar1',root=document.querySelector('#root') 
const state=JSON.parse(localStorage.getItem(key)||'null')||{p:{name:'',minutes:30,goal:0,level:0},logs:{},done:[],dark:false}
const p=state.p
let page=9,currentTool=5,skill=0,lesson=0,running=false,last=0,day=date()
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));return true}catch{alert('Could not save. Check available storage.')}}
const esc=(v='')=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const log=(d=day)    =>state.logs[d]||{}
const seconds=(i       )=>(state.carry?.[i]||0)+(log()[i]?.s||0)
const fmt=(s       )=>Math.floor(s/60)+' min '+(s%60?s%60+' sec':'')
const percent=(s       ,t       )=>Math.min(100,Math.floor(100*s/t))
const bar=(n       )=>`<div class="track"><div style="width:${n}%"></div></div>`
const btn=(a       ,t       ,c='')=>`<button type="button" class="${c}" data-a="${a}">${t}</button>`
const heading=(t       )=>'<h1>'+t+'</h1>'
const num=(i       )=>(i+1).toLocaleString('en-US',{minimumIntegerDigits:2})
const ratings=['','Needs review','Fair','Confident']
                                                                                                                                         
const routine           =state.routine??=exercises.map(([title,info],id)=>({id,title,info}))
for(const x of routine){
 if(!exercises[x.id])continue
 for(const other of defaults){
  if(x.title===other[x.id][0])x.title=exercises[x.id][0]
  if(x.info===other[x.id][1])x.info=exercises[x.id][1]
 }
}
const findItem=(id       )=>routine.find(x=>x.id===id) 
const goal=(x         )=>duration(x)*60
state.rotation??=routine.map(x=>x.id)
const pool=()=>routine.filter(x=>state.rotation?.includes(x.id))
if(!state.rotationStart){state.rotationStart=day;save()}
const budget=()=>Number(p.minutes)||30
state.archived??=[]
const archived=(x         )=>state.archived.includes(x.id)
function cycle(){
 const base=practiceCycle(pool(),budget(),day,day)
 const groups=base.groups.map(g=>g.filter(x=>!archived(x)))
 const current=(state.groupIndex||0)%groups.length
 return {groups,current,today:groups[current]}
}
// Only roll forward once, even after a long absence. Keep actual log dates intact.
function rollPlan(){
 if(!state.planDate){
  const previous=state.rotationStart<day&&!total(log())?date(-1):day
  state.groupIndex=practiceCycle(pool(),budget(),previous,state.rotationStart).current
  state.planDate=previous
 }
 if(state.planDate<day){
  const {groups,current,today}=cycle()
  const carry                      ={}
  for(const x of today)carry[x.id]=(state.carry?.[x.id]||0)+(log(state.planDate)[x.id]?.s||0)
  if(today.every(x=>carry[x.id]>=goal(x))){
   const rotating=groups.some(g=>g.some(x=>!x.everyDay))
   for(let n=1;n<=groups.length;n++){
    const next=(current+n)%groups.length
    if(groups[next].some(x=>!rotating||!x.everyDay)){state.groupIndex=next;break}
   }
   state.carry={}
  }else state.carry=carry
  state.planDate=day
 }
 save()
}
rollPlan()
const archiveButton=(x         )=>btn('archive'+x.id,archived(x)?'Restore':'Archive')
const schedule=()=>cycle().today
const planned=()=>schedule().reduce((sum,x)=>sum+goal(x),0)
function targetControl(){
 const gap=budget()-planned()/60
 return '<form id="timePlan"><label>Daily practice minutes<input name="dailyMinutes" type="number" min="1" max="240" required value="'+budget()+'"></label>'+
 btn('minutes30','30 min')+btn('minutes60','60 min')+'<button class="primary">Apply</button></form>'+
 '<p class="planTotal">Scheduled · '+planned()/60+' / '+budget()+' min'+
 (gap>0?' · '+gap+' min unallocated':gap<0?' · Everyday exercises exceed the target':'')+'</p>'
}
const progress=()=>schedule().reduce((s,x)=>s+Math.min(seconds(x.id),goal(x)),0)
function planner(){
 const picks=pool()
 const {current,groups}=cycle()
 return btn('go2','→ Daily practice')+heading('Exercise library')+btn('addItem','＋ Add exercise','primary')+
 '<p>Use the arrows to set the exercise order. Daily exercises count first, then whole exercises fill the available time.</p>'+
 (picks.length?'<div class="cycleInfo"><strong>Day '+(current+1)+' / '+groups.length+'</strong>'+btn('restartCycle','Start with day 1')+'</div>':'')+
 routine.map((x,i)=>{
  const days=groups.flatMap((g,j)=>g.includes(x)?[j+1]:[])
  const move=(dir       ,label       ,arrow       ,disabled        )=>'<button type="button" data-a="'+dir+x.id+'" aria-label="'+label+' · '+esc(x.title)+'" '+(disabled?'disabled':'')+'>'+arrow+'</button>'
  return '<div class="poolRow"><label><input type="checkbox" name="pick" value="'+x.id+'" '+(picks.includes(x)?'checked':'')+'>'+esc(x.title)+'</label>'+
   '<small>'+duration(x)+' min'+(!picks.includes(x)||x.everyDay?'':days.length?' · Day '+days.join(', '):' · Does not fit')+'</small>'+
   '<label class="pinDaily"><input type="checkbox" name="dailyPin" value="'+x.id+'" '+(x.everyDay?'checked':'')+ '>'+(x.everyDay?pinBadge:'Every day')+'</label>'+
   '<div>'+move('upItem','Move up','↑',i===0)+move('downItem','Move down','↓',i===routine.length-1)+btn('play'+x.id,'Practice')+btn('editItem'+x.id,'Edit')+archiveButton(x)+'</div></div>'
 }).join('')
}
function refreshPlanner(){
 const y=scrollY
 save();render();scrollTo(0,y)
}
let editing=-1
const pinBadge='<span class="dailyBadge"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path transform="rotate(35 12 12)" d="M6 2h12v3h-2v6l3 3v2h-6l-1 7-1-7H5v-2l3-3V5H6z"/></svg>Pinned · Every day</span>'
function rows(){
 return schedule().map((x,j)=>{
  const s=seconds(x.id),t=goal(x)
  const details=[x.pdf?'PDF':'',names[x.id],x.score?'♫ '+x.score.notes.length+' notes':'',x.bpm?x.bpm+' beats':'',s?fmt(s):''].filter(Boolean).join(' · ')
  return '<div class="exercise">'+btn('play'+x.id,`<em>${num(j)}</em><span>${x.everyDay?pinBadge:''}${esc(x.title)}<small>${details}</small>${bar(percent(s,t))}</span><b>${fmt(t)}</b><i>${s>=t?'✓':'→'}</i>`,'line')+archiveButton(x)+'</div>'
 }).join('')
}
function dailyPage(){
 const x=findItem(editing)
 if(editing===-2)return planner()
 if(editing<0){
  const left=Math.max(0,planned()-progress())
  return heading('Daily practice')+btn('planner','Exercise library')+btn('restartCycle','Start with day 1')+targetControl()+
   (schedule().length?'<h2>'+(left?'Time left · '+fmt(left):'Daily plan complete ✓')+'</h2>'+bar(percent(progress(),planned()))+rows():pool().some(archived)?'<p>Daily plan complete ✓</p>':'<p>Choose at least one exercise</p>')
 }
 const staff=JSON.parse(localStorage.getItem('watarLab')||'{}').staff
 return heading(x?'Edit exercise':'New exercise')+`<form id="dailyForm">
 <label>Exercise name<input name="title" required maxlength="80" pattern=".*\\S.*" value="${esc(x?.title)}"></label>
 <label>Instructions (Optional)<input name="info" maxlength="500" value="${esc(x?.info)}"></label>
 <div class="fields"><label>Exercise duration in minutes<input name="duration" type="number" required min="1" max="240" value="${x?duration(x):5}"></label>
 <label>Metronome tempo<input name="bpm" type="number" required min="30" max="220" value="${x?.bpm||staff?.bpm||80}"></label></div>
 <label>Score<select name="sheet">${x?.score?'<option value="keep">Keep attached score</option>':''}<option value="">No score</option>
 ${staff?.notes?.length?'<option value="copy">Attach a copy of the current score · '+staff.notes.length+' notes</option>':''}</select></label>
 <small>Write or upload music in “Score” then attach a copy here.</small>
 <label>PDF · Optional<input type="file" name="attachment" accept=".pdf,application/pdf"></label>
 <small>The file is stored only in this browser</small>
 ${x?.pdf?'<p style="overflow-wrap:anywhere">'+esc(x.pdf.name)+' '+btn('viewPdf'+x.id,'Open file')+'</p><label class="integration"><input type="checkbox" name="detach">Remove file</label>':''}
 <p><button class="primary">Save exercise</button>${btn('planner','Cancel')}${x?btn('removeItem'+x.id,'Delete exercise'):''}</p></form>`
}
const counts         =state.courseCounts??=[0,0]
function course(){
 if(!state.showOudline)return ''
 const current=counts[0]<43?0:1
 const steps=['2','3'].map((name,i)=>{
 const max=i?47:43
 return `<section class="course"><h2>Oudline · Step ${name}</h2>
 <a href="https://oudline.me/portal/course/step-${i+2}/lessons" target="_blank" rel="noopener noreferrer">Open step ${name} on Oudline ↗</a>
 <p>${counts[i]} of ${max} lessons · ${percent(counts[i],max)}%</p>${bar(percent(counts[i],max))}
 ${page===7?`<label>Lessons completed in step ${name}<input type="number" name="step${i}" required min="0" max="${max}" value="${counts[i]}"></label>`:btn('go7','Update progress and see both steps →')}</section>`
 })
 return page===7?heading('My Oudline subscription')+'<p>Sign in and watch lessons on Oudline. Return to Watar to update your lesson count manually. Your count is saved in this browser only.</p><form>'+steps.join('')+'<button class="primary">Save progress</button></form>':steps[current]
}
function home(){
 const n=percent(progress(),budget()*60),next=schedule().find(x=>seconds(x.id)<goal(x))?.id??-1
 const today=new Intl.DateTimeFormat('en-US',{weekday:'long',day:'numeric',month:'long'}).format(new Date())
 return `<article class="spread"><section class="intro"><small>Eastern Oud Academy · ${levels[p.level]}</small>
 <h1>${p.name?'Welcome '+esc(p.name)+',<br>':''}Time for oud</h1>
 ${btn(!p.ready?'go4':next<0?'go2':'play'+next,!p.ready?'Personalize your plan →':next<0?'Practice more →':n?'Resume practice →':'Start practice →','ink')}</section>
 <section class="practice"><small>${today}</small><h2>Daily exercises <b>${fmt(progress())} of ${budget()} min</b></h2>${bar(n)}${rows()}</section>
 <section class="foot">${btn('go1','My learning journey →')}<small>${state.done.length} of ${lessons.length} introductory lessons</small>${bar(percent(state.done.length,lessons.length))}${course()}</section></article>`
}
function options(k       ,label       ,values         ){
return `<label>${label}<select name="${k}">${values.map((v,i)=>`<option value="${i}" ${+p[k]===i?'selected':''}>${v}</option>`).join('')}</select></label>`
}
async function pdfFile(key       ,value           )             {
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('watar-practice-pdf',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('files')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result
   const tx=db.transaction('files',value===undefined?'readonly':'readwrite')
   const store=tx.objectStore('files')
   const op=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key)
   tx.oncomplete=()=>resolve(op.result)
   tx.onabort=()=>reject(tx.error)
   db.close()
  }
 })
}
async function loadPdf(file     ){
 const lib=await import('./pdf.js')
 lib.GlobalWorkerOptions.workerSrc='./pdf.worker.js'
 const task=lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false})
 try{return await task.promise}catch(e){await task.destroy();throw e}
}
async function viewPdf(x         ){
 const dialog=document.createElement('dialog')
 dialog.style.cssText='width:min(94vw,960px);padding:10px;border:0;max-height:92vh'
 dialog.innerHTML='<div style="position:sticky;top:0;background:Canvas;color:CanvasText"><button>Close</button><button>Previous</button><span></span><button>Next</button></div><canvas style="width:100%"></canvas>'
 const [close,prev,next]=dialog.querySelectorAll('button')
 const canvas=dialog.querySelector('canvas') 
 const status=dialog.querySelector('span') 
 document.body.append(dialog)
 dialog.showModal()
 close.onclick=()=>dialog.close()
 let pdf    ,n=1
 dialog.onclose=()=>{dialog.remove();pdf?.destroy()}
 prev.disabled=next.disabled=true
 async function draw(){
  prev.disabled=next.disabled=true
  try{
   const page=await pdf.getPage(n)
   const base=page.getViewport({scale:1})
   const viewport=page.getViewport({scale:Math.min(1800/base.width,2400/base.height)})
   canvas.width=viewport.width;canvas.height=viewport.height
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
   status.textContent=n+' / '+pdf.numPages
   dialog.scrollTop=0
   prev.disabled=n===1;next.disabled=n===pdf.numPages
  }catch{status.textContent='Unable to display PDF'}
 }
 prev.onclick=()=>{n--;draw()}
 next.onclick=()=>{n++;draw()}
 status.textContent='…'
 try{
  pdf=await loadPdf(await pdfFile(x.pdf .key))
  if(!dialog.open){pdf.destroy();return}
  await draw()
 }catch{status.textContent='Unable to display PDF'}
}
function settings(){
 const ability=['Not yet','A little','Confidently']
 return heading('My plan')+btn('restartCycle','Start with day 1')+`<form><label class="integration"><input type="checkbox" name="oudlineEnabled" ${state.showOudline?'checked':''}>Show the Oudline link in Watar</label>
<small>Optional for subscribers. Sign in to Oudline and update your progress in Watar manually. Hiding the link keeps your progress.</small><h2>Practice profile</h2><div class="fields">${[['name','Name'],['experience','How long have you played?'],['style','Favorite music'],['tuning','Oud tuning']].map(([k,t])=>`<label>${t}<input name="${k}" maxlength="36" value="${esc(p[k])}"></label>`).join('')}
 ${options('level','Level',levels)}${options('goal','Focus',names)}
 <label>Daily practice minutes<input type="number" name="minutes" required min="1" max="240" value="${p.minutes}"></label></div>
 <h2>Self-assessment</h2><div class="fields">${options('read','I read music',ability)}${options('maq','I understand maqamat',ability)}${options('ear','I can distinguish notes',ability)}${options('play','I play by ear',ability)}</div>
 <h2>Optional skills test</h2><p>Clap four steady beats and play them on an open string. Sing three notes and try to play them on the oud.</p>
 ${options('test','How did it go?',['Skip test','Difficult','Partly successful','Easy'])}
 <p id="suggest"></p><button class="primary">Save plan</button> ${btn('theme',state.dark?'Light mode':'Dark mode')}
 </form><p>Your data stays in this browser.</p>`
}
function stats(){
 const days=Object.keys(state.logs).sort().reverse()
 let streak=0,start=total(log())?0:1
 while(total(log(date(-start-streak))))streak++
 return heading('Progress')+coach(state,labData,date,total)+`<h2>${fmt(days.reduce((a,d)=>a+total(log(d)),0))} of practice · ${streak} days in a row</h2>
 <div class="cols"><section><h2>Last seven days</h2>${Array.from({length:7},(_,i)=>{const d=date(-i),s=total(log(d));return '<p>'+d+' · '+fmt(s)+'</p>'+bar(percent(s,budget()*60))}).join('')}
 <p>Bars compare practice time with your current daily goal.</p>
 <details><summary>All daily sessions</summary>${days.map(d=>'<p>'+d+' · '+fmt(total(log(d)))+'</p>').join('')}</details></section>
 <aside><h2>Skills</h2>${names.map((v,i)=>{const r=days.map(d=>log(d)[i]?.r).find(Boolean);return '<p>'+v+' · '+fmt(days.reduce((a,d)=>a+(log(d)[i]?.s||0),0))+'<small>Last self-assessment: '+(ratings[r]||'No rating yet')+'</small></p>'}).join('')}</aside></div>`
}
function timer(){
 const x=findItem(skill)
 return btn('go2','→ Daily plan')+heading(esc(x.title))+(x.pdf?btn('viewPdf'+x.id,'Open file · PDF','primary'):'')+'<p>'+esc(x.info)+'</p><div class="clock" dir="ltr"></div>'+bar(0)+
 '<p>Daily goal: '+fmt(goal(x))+'</p>'+(schedule().includes(x)&&seconds(skill)>=goal(x)?'<button disabled data-a="toggle">Exercise complete ✓</button>':btn('toggle',running?'Pause':'Start timer','primary'))+btn('go2','Save and return')+btn('restartTimer','Restart exercise')+archiveButton(x)+
 '<h2>How did it go?</h2>'+ratings.slice(1).map((r,i)=>btn('rate'+(i+1),r,log()[skill]?.r===i+1?'active':'')).join('')+'<p id="note"></p>'
}
document.addEventListener('click',e=>{
 if(!(e.target           ).closest('.more')) document.querySelector('.more')?.removeAttribute('open')
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape') document.querySelector('.more')?.removeAttribute('open')
})
const studyTools=[1,3,2,4,6,9,10]
function study(){
 return heading('Practice')+'<div class="studyList">'+studyTools.map(i=>btn('train'+i,tools[i]+'<span aria-hidden="true"> →</span>')).join('')+btn('go1','Watar lessons →')+'</div>'
}
function render(){const dock=root.querySelector('#practice');closeLab()
 document.body.classList.toggle('dark',state.dark)
 const views=[home,()=>heading('My learning journey')+course()+'<h2>Watar lessons</h2>'+bar(percent(state.done.length,lessons.length))+lessons.map(([v],i)=>btn('lesson'+i,`<em>${num(i)}</em><span>${v}</span>${state.done.includes(i)?'✓':'→'}`,'line')).join(''),
 dailyPage,stats,settings,timer,
 ()=>btn('go1','→ My journey')+heading(lessons[lesson][0])+'<p>'+lessons[lesson][1]+'</p>'+btn('complete',state.done.includes(lesson)?'Mark incomplete':'Mark complete','primary'),course,()=>'',lab,study,()=>'']
 const scorePage=page===9&&currentTool===5
 const studying=[1,6,10].includes(page)||page===9&&studyTools.includes(currentTool)
 const extra=tools.map((name,i)=>i===5||studyTools.includes(i)?'':btn('train'+i,name)).join('')
 root.innerHTML=`<header><div>${btn('train5','Watar','logo')}
<nav aria-label=Navigation>${btn('train5','Score',scorePage?'active':'')}${btn('go11','Metronome & Tuner',page===11?'active':'')}${btn('go10','Practice',studying?'active':'')}
${btn('go2','Daily practice',[2,5].includes(page)?'active':'')}
<details class=more><summary class="${!studying&&!scorePage&&![2,5,8,11].includes(page)?'active':''}">More</summary>
<div class=menuPanel><strong>Tools</strong>${extra}<strong>My journey</strong>${nav.map((v,i)=>[1,2].includes(i)?'':btn('go'+i,v)).join('')}</div></details>
</nav><button type="button" class="language" data-a="language" lang="${document.dir==='rtl'?'en':'ar'}">${document.dir==='rtl'?'English':'العربية'}</button>${btn('theme',state.dark?'☀':'☾','moon')}</div></header>
<main class="${scorePage?'scorePage':[1,2,4,5,6,7,8,9,10].includes(page)?'narrow':''}">${views[page]()}</main>`
 document.querySelector('.moon') .setAttribute('aria-label','Switch theme')
 const main=root.querySelector('main') 
 if(dock)main.prepend(dock)
 else {
  main.insertAdjacentHTML('afterbegin',studio())
  mount((seconds       )=>{const today=state.logs[date()]??={};const entry=today[1]??={s:0};entry.s+=seconds;save()})
 }
 if(page===5)main.querySelector('[data-a=toggle]') .nextElementSibling .after(main.querySelector('#practice') )
 showPractice(page,page===5?findItem(skill):null,scorePage)
 if(page===9)mountLab();if(page===5)paint()
 if(page===4)suggest()
}
function suggest(){
 const f=new FormData(document.querySelector('form') )
 const sum=['read','maq','ear','play'].reduce((n,k)=>n+Number(f.get(k)),0)
 const score=sum+Number(f.get('test'))
 document.querySelector('#suggest') .textContent='Suggested starting level: '+levels[Math.floor(score/3)]+' · You can choose your level above.'
}
function paint(){
 const s=seconds(skill)
 document.querySelector('.clock') .textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
 document.querySelector             ('.track div') .style.width=percent(s,goal(findItem(skill)))+'%'
}
function tick(){
 if(date()!==day){running=false;day=date();rollPlan();if(page===5){page=2;editing=-1}if(page!==4&&page!==8&&page!==9)render();return}
 if(!running)return
 const delta=Math.floor((Date.now()-last)/1000)
 if(delta<1)return
 last+=delta*1000
 const today=state.logs[day]??={}
 const entry=today[skill]??={s:0}

 if(schedule().includes(findItem(skill))&&seconds(skill)+delta>=goal(findItem(skill))){
  entry.s=entry.s+Math.max(0,goal(findItem(skill))-seconds(skill))
  running=false;save();render();return
 }
 entry.s+=delta;save();paint()
}
setInterval(tick,250)
window.addEventListener('pagehide',()=>{closeLab();tick();running=false;if(page===5)render()})
root.addEventListener('change',e=>{
 if(page===4)suggest()
 const box=e.target                    
 if(page===2&&editing===-2&&['pick','dailyPin'].includes(box.name)){
  const x=findItem(+box.value)
  if(box.name==='dailyPin'){
   x.everyDay=box.checked
   if(box.checked&&!state.rotation.includes(x.id))state.rotation.push(x.id)
  }else{
   if(!box.checked)x.everyDay=false
   state.rotation=Array.from(root.querySelectorAll                  ('input[name=pick]:checked'),b=>Number(b.value))
  }
  refreshPlanner()
 }
})
function setBudget(minutes       ){
 if(minutes!==budget())state.groupIndex=0
 p.minutes=minutes
 save();render()
}
root.addEventListener('submit',async e=>{
 e.preventDefault()
 if((e.target                   ).id==='timePlan'){
  setBudget(Number(new FormData(e.target                   ).get('dailyMinutes')))
  return
 }
 if(page===2){
  const f=new FormData(e.target                   ),old=findItem(editing)
  const score=f.get('sheet')==='keep'?old?.score:f.get('sheet')==='copy'?JSON.parse(localStorage.getItem('watarLab')||'{}').staff:undefined
  const form=e.target                   
  const file=f.get('attachment')        
  let pdf=f.has('detach')?undefined:old?.pdf
  if(file?.name){
   const submit=form.querySelector('button.primary') 
   if(submit.hasAttribute('disabled'))return
   submit.setAttribute('disabled','')
   try{
    const doc=await loadPdf(file)
    await doc.destroy()
    pdf={key:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),name:file.name}
    await pdfFile(pdf.key,file)
    if(!form.isConnected){await pdfFile(pdf.key,null);return}
   }catch{alert('Could not save file. Choose a valid PDF and check available storage.');return}
   finally{submit.removeAttribute('disabled')}
  }
  const item={pdf,id:editing,everyDay:old?.everyDay,title:String(f.get('title')).trim(),info:String(f.get('info')),minutes:Number(f.get('duration')),bpm:Number(f.get('bpm')),score}
  if(old)routine[routine.indexOf(old)]=item
  else {routine.push(item);state.rotation?.push(item.id);state.nextItem=editing+1}
  if(!save()){
   if(old)routine[routine.indexOf(item)]=old
   else{routine.pop();state.rotation.pop();state.nextItem=editing}
   if(pdf&&pdf!==old?.pdf)await pdfFile(pdf.key,null)
   return
  }
  if(old?.pdf&&pdf!==old.pdf)pdfFile(old.pdf.key,null).catch(console.warn)
  editing=-2;render();scrollTo(0,0);return
 }
 if(page===7){
 const data=new FormData(e.target                   )
 counts[0]=Number(data.get('step0'));counts[1]=Number(data.get('step1'))
 save();page=0;render();scrollTo(0,0);return
 }
 const profile=new FormData(e.target                   )
 state.showOudline=profile.has('oudlineEnabled')
 profile.delete('oudlineEnabled')
 if(Number(profile.get('minutes'))!==budget())state.groupIndex=0
 Object.assign(p,Object.fromEntries(profile),{ready:true})
 save();page=0;render();scrollTo(0,0)
})
root.addEventListener('click',e=>{
 const action=(e.target           ).closest('button')?.dataset
 const a=action?.a
 if(!a)return
 if(a.startsWith('viewPdf')){viewPdf(findItem(Number(a.slice(7))));return}
 if(a==='restartTimer'){
  tick()
  if(page!==5||!confirm('Reset this timer to zero and keep practice history?'))return
  running=false
  state.carry??={}
  state.carry[skill]=-(log()[skill]?.s||0)
  save();render();return
 }
 if(a==='language'){
  tick()
  sessionStorage.setItem('watarView',JSON.stringify({page,skill,lesson,currentTool,library:page===2&&editing===-2}))
  localStorage.setItem('watarLanguage',document.dir==='rtl'?'en':'ar')
  location.reload()
  return
 }
 if(a==='theme'){state.dark=!state.dark;document.body.classList.toggle('dark',state.dark);save();document.querySelector('.moon') .textContent=state.dark?'☀':'☾';const b=document.querySelector('form [data-a=theme]');if(b)b.textContent=state.dark?'Light mode':'Dark mode';return}
 tick()
 if(a.startsWith('rate')){
 if(!seconds(skill)){document.querySelector('#note') .textContent='Start the timer and practice first.';return}
 const today=state.logs[day]??={}
 ;(today[skill]??={s:0}).r=Number(a.slice(-1));save();render();return}
 if(a==='toggle'){running=!running;last=Date.now();render();return}
 running=false
 const i=Number(a.match(/\d+$/)?.[0])
 if(a.startsWith('train')){currentTool=i;chooseTool(i);page=9}
 if(a.startsWith('go')){page=i;editing=-1}
 if(a==='minutes30'||a==='minutes60'){setBudget(i);return}
 if(a==='planner')editing=-2
 if(a==='restartCycle'){
  if(!confirm('Clear practice history and progress, restore archived exercises and restart at day one?'))return
  Object.assign(state,{rotationStart:day,planDate:day,groupIndex:0,carry:{},archived:[],logs:{},done:[]})
  editing=-1;page=2;save();render();scrollTo(0,0);return
 }
 if(a.startsWith('archive')){
  if(archived(findItem(i)))state.archived=state.archived.filter((id       )=>id!==i)
  else state.archived.push(i)
  if(page===5){page=2;editing=-1}
  refreshPlanner();return
 }
 if(a.startsWith('upItem')||a.startsWith('downItem')){
  const from=routine.indexOf(findItem(i)),to=from+(a.startsWith('upItem')?-1:1)
  if(from>=0&&to>=0&&to<routine.length){
   routine.splice(to,0,...routine.splice(from,1))
   refreshPlanner()
  }
  return
 }

 if(a==='addItem')editing=state.nextItem??exercises.length
 if(a.startsWith('editItem'))editing=i
 if(a.startsWith('removeItem')){
  if(!confirm('Remove this exercise? Your practice time will be kept.'))return
  const attachment=findItem(i).pdf
  routine.splice(routine.indexOf(findItem(i)),1);state.rotation=state.rotation.filter((id       )=>id!==i);editing=-2;if(save()&&attachment)pdfFile(attachment.key,null).catch(console.warn)
 }
 if(a.startsWith('play')){skill=i;page=5}
 if(a.startsWith('lesson')){lesson=i;page=6}
 if(a==='complete'){state.done=state.done.includes(lesson)?state.done.filter((n       )=>n!==lesson):[...state.done,lesson];save();page=1}
 render();scrollTo(0,0)
 if(action?.score==='new')document.querySelector                   ('#newScore')?.click()
 if(action?.score==='edit'){
  const note=document.querySelector             ('#staffLine [data-idx="'+Number(action.index??0)+'"]')
  if(note)note.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  else document.querySelector                   ('#correct')?.click()
 }
})
const resume=JSON.parse(sessionStorage.getItem('watarView')||'null')
if(resume){
 sessionStorage.removeItem('watarView')
 ;({page,skill,lesson,currentTool}=resume)
 if(resume.library)editing=-2
 if(page===8){page=9;currentTool=5}
 if(page===5&&!findItem(skill))page=2
 if(page===9)chooseTool(currentTool)
}
render()
if(window.top===window.self && ['/', '/index.html'].includes(location.pathname) && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')










