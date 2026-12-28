import {coach} from './coach.js'
import {defaults} from './defaults.js'
import {lab,mountLab,closeLab,data as labData,chooseTool,names as tools} from './lab.js'
import {studio,mount,showPractice} from './practice.js'
import {date,total,practiceCycle,duration,names,levels} from './model.js'
                                   
const exercises=[
['ريشة الصد والرد','اختر وتراً مطلقاً. اعزف ببطء ضربة إلى أسفل ثم ضربة إلى أعلى. كرّر ثماني مرات مع إرخاء المعصم، ثم انتقل إلى الوتر المجاور.'],
['نبضات متساوية','عدّ بصوت مسموع من واحد إلى أربعة وصفّق مع كل عدد. كرّر مع إبراز النبضة الأولى، ثم استبدل التصفيق بضربة ريشة.'],
['جملة من مقام الراست','غنِّ دو، ري، مي نصف بيمول، فا. ارجع بالتدريج إلى دو واستمع إلى الاستقرار. هذه بداية مقام الراست على دو، وليست السلم الكامل.'],
['الذاكرة السمعية','اعزف نغمة مريحة واستمع حتى يخفت الصوت. غنِّ النغمة من الذاكرة، ثم قارنها بالوتر. كرّر مع نغمة أخرى.'],
['من الصوت إلى الوتر','اختر بداية أغنية تحفظها وغنِّ أول ثلاث نغمات. ابحث عن الأولى على العود ثم حدّد إن كانت الثانية أعلى أو أخفض. أضف الثالثة وكرّر دون غناء.'],
['قراءة القيم الزمنية','في ميزان أربعة أرباع، اقرأ ♩ ♩ 𝅗𝅥 من اليسار. اعزف ضربة لكل من العدّتين الأولى والثانية ثم اترك الضربة الثالثة ترنّ حتى نهاية الرابعة.']]
const lessons=[
['التعرّف إلى الأوتار','اعزف كل وتر مطلقاً دون ضغط باليد اليسرى. أنصت إلى اختلاف الطبقات، ثم انتقل من أغلظ صوت إلى أحدّ صوت.'],
exercises[0],exercises[1],exercises[3],exercises[2],exercises[4],exercises[5],
['جمع المهارات','اختر جملة قصيرة من ذاكرتك، غنّها مع عدّ ثابت ثم اعزفها ثلاث مرات. لاحظ أي موضع يتغيّر فيه النبض.']]
const nav=['الرئيسية','رحلتي','تدريب اليوم','تقدّمي','الإعدادات']
const key='watar1',root=document.querySelector('#root') 
const state=JSON.parse(localStorage.getItem(key)||'null')||{p:{name:'',minutes:30,goal:0,level:0},logs:{},done:[],dark:false}
const p=state.p
let page=9,currentTool=5,skill=0,lesson=0,running=false,last=0,day=date()
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));return true}catch{alert('تعذّر الحفظ. تحقّق من مساحة التخزين.')}}
const esc=(v='')=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const log=(d=day)    =>state.logs[d]||{}
const seconds=(i       )=>(state.carry?.[i]||0)+(log()[i]?.s||0)
const fmt=(s       )=>Math.floor(s/60)+' د '+(s%60?s%60+' ث':'')
const percent=(s       ,t       )=>Math.min(100,Math.floor(100*s/t))
const bar=(n       )=>`<div class="track"><div style="width:${n}%"></div></div>`
const btn=(a       ,t       ,c='')=>`<button type="button" class="${c}" data-a="${a}">${t}</button>`
const heading=(t       )=>'<h1>'+t+'</h1>'
const num=(i       )=>(i+1).toLocaleString('ar-EG',{minimumIntegerDigits:2})
const ratings=['','أحتاج إلى مراجعة','مقبول','متقن في تقديري']
                                                                                                                                         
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
const archiveButton=(x         )=>btn('archive'+x.id,archived(x)?'استعادة':'أرشفة')
const schedule=()=>cycle().today
const planned=()=>schedule().reduce((sum,x)=>sum+goal(x),0)
function targetControl(){
 const gap=budget()-planned()/60
 return '<form id="timePlan"><label>دقائق التدريب اليومي<input name="dailyMinutes" type="number" min="1" max="240" required value="'+budget()+'"></label>'+
 btn('minutes30','30 دقيقة')+btn('minutes60','60 دقيقة')+'<button class="primary">تطبيق</button></form>'+
 '<p class="planTotal">مدة التمارين · '+planned()/60+' / '+budget()+' دقيقة'+
 (gap>0?' · '+gap+' دقيقة غير موزعة':gap<0?' · التمارين اليومية تتجاوز الهدف':'')+'</p>'
}
const progress=()=>schedule().reduce((s,x)=>s+Math.min(seconds(x.id),goal(x)),0)
function planner(){
 const picks=pool()
 const {current,groups}=cycle()
 return btn('go2','→ تدريب اليوم')+heading('مكتبة التمارين')+btn('addItem','＋ إضافة تمرين','primary')+
 '<p>رتّب التمارين بالأسهم. تُحسب التمارين اليومية أولاً ثم تضاف تمارين كاملة حسب الوقت المتاح.</p>'+
 (picks.length?'<div class="cycleInfo"><strong>اليوم '+(current+1)+' / '+groups.length+'</strong>'+btn('restartCycle','ابدأ من اليوم الأول')+'</div>':'')+
 routine.map((x,i)=>{
  const days=groups.flatMap((g,j)=>g.includes(x)?[j+1]:[])
  const move=(dir       ,label       ,arrow       ,disabled        )=>'<button type="button" data-a="'+dir+x.id+'" aria-label="'+label+' · '+esc(x.title)+'" '+(disabled?'disabled':'')+'>'+arrow+'</button>'
  return '<div class="poolRow"><label><input type="checkbox" name="pick" value="'+x.id+'" '+(picks.includes(x)?'checked':'')+'>'+esc(x.title)+'</label>'+
   '<small>'+duration(x)+' دقيقة'+(!picks.includes(x)||x.everyDay?'':days.length?' · اليوم '+days.join(', '):' · لا يتسع الوقت')+'</small>'+
   '<label class="pinDaily"><input type="checkbox" name="dailyPin" value="'+x.id+'" '+(x.everyDay?'checked':'')+ '>'+(x.everyDay?pinBadge:'كل يوم')+'</label>'+
   '<div>'+move('upItem','تحريك لأعلى','↑',i===0)+move('downItem','تحريك لأسفل','↓',i===routine.length-1)+btn('play'+x.id,'تمرّن')+btn('editItem'+x.id,'تعديل')+archiveButton(x)+'</div></div>'
 }).join('')
}
function refreshPlanner(){
 const y=scrollY
 save();render();scrollTo(0,y)
}
let editing=-1
const pinBadge='<span class="dailyBadge"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path transform="rotate(35 12 12)" d="M6 2h12v3h-2v6l3 3v2h-6l-1 7-1-7H5v-2l3-3V5H6z"/></svg>مثبت · كل يوم</span>'
function rows(){
 return schedule().map((x,j)=>{
  const s=seconds(x.id),t=goal(x)
  const details=[x.pdf?'PDF':'',names[x.id],x.score?'♫ '+x.score.notes.length+' نغمة':'',x.bpm?x.bpm+' نبضة':'',s?fmt(s):''].filter(Boolean).join(' · ')
  return '<div class="exercise">'+btn('play'+x.id,`<em>${num(j)}</em><span>${x.everyDay?pinBadge:''}${esc(x.title)}<small>${details}</small>${bar(percent(s,t))}</span><b>${fmt(t)}</b><i>${s>=t?'✓':'←'}</i>`,'line')+archiveButton(x)+'</div>'
 }).join('')
}
function dailyPage(){
 const x=findItem(editing)
 if(editing===-2)return planner()
 if(editing<0){
  const left=Math.max(0,planned()-progress())
  return heading('تدريب اليوم')+btn('planner','مكتبة التمارين')+btn('restartCycle','ابدأ من اليوم الأول')+targetControl()+
   (schedule().length?'<h2>'+(left?'الوقت المتبقي · '+fmt(left):'اكتملت خطة اليوم ✓')+'</h2>'+bar(percent(progress(),planned()))+rows():pool().some(archived)?'<p>اكتملت خطة اليوم ✓</p>':'<p>اختر تمريناً واحداً على الأقل</p>')
 }
 const staff=JSON.parse(localStorage.getItem('watarLab')||'{}').staff
 return heading(x?'تعديل التمرين':'تمرين جديد')+`<form id="dailyForm">
 <label>اسم التمرين<input name="title" required maxlength="80" pattern=".*\\S.*" value="${esc(x?.title)}"></label>
 <label>طريقة التدريب (اختياري)<input name="info" maxlength="500" value="${esc(x?.info)}"></label>
 <div class="fields"><label>مدة التمرين بالدقائق<input name="duration" type="number" required min="1" max="240" value="${x?duration(x):5}"></label>
 <label>سرعة المترونوم<input name="bpm" type="number" required min="30" max="220" value="${x?.bpm||staff?.bpm||80}"></label></div>
 <label>النوتة<select name="sheet">${x?.score?'<option value="keep">الاحتفاظ بالنوتة المرفقة</option>':''}<option value="">بدون نوتة</option>
 ${staff?.notes?.length?'<option value="copy">إرفاق نسخة من النوتة الحالية · '+staff.notes.length+' نغمة</option>':''}</select></label>
 <small>اكتب أو ارفع نوتة في «النوتة» ثم أرفق نسختها هنا.</small>
 <label>PDF · اختياري<input type="file" name="attachment" accept=".pdf,application/pdf"></label>
 <small>يحفظ الملف في هذا المتصفح فقط</small>
 ${x?.pdf?'<p style="overflow-wrap:anywhere">'+esc(x.pdf.name)+' '+btn('viewPdf'+x.id,'فتح الملف')+'</p><label class="integration"><input type="checkbox" name="detach">إزالة الملف</label>':''}
 <p><button class="primary">حفظ التمرين</button>${btn('planner','إلغاء')}${x?btn('removeItem'+x.id,'حذف التمرين'):''}</p></form>`
}
const counts         =state.courseCounts??=[0,0]
function course(){
 if(!state.showOudline)return ''
 const current=counts[0]<43?0:1
 const steps=['الثانية','الثالثة'].map((name,i)=>{
 const max=i?47:43
 return `<section class="course"><h2>عودلاين · الخطوة ${name}</h2>
 <a href="https://oudline.me/portal/course/step-${i+2}/lessons" target="_blank" rel="noopener noreferrer">فتح الخطوة ${name} على عودلاين ↗</a>
 <p>${counts[i]} من ${max} درساً · ${percent(counts[i],max)}٪</p>${bar(percent(counts[i],max))}
 ${page===7?`<label>عدد الدروس المكتملة في الخطوة ${name}<input type="number" name="step${i}" required min="0" max="${max}" value="${counts[i]}"></label>`:btn('go7','تحديث التقدّم وعرض الخطوتين ←')}</section>`
 })
 return page===7?heading('اشتراكي في عودلاين')+'<p>سجّل الدخول وشاهد الدروس على موقع عودلاين. عد إلى وتر لتحديث عدد الدروس يدوياً. يُحفظ العدد على هذا المتصفح فقط.</p><form>'+steps.join('')+'<button class="primary">حفظ التقدّم</button></form>':steps[current]
}
function home(){
 const n=percent(progress(),budget()*60),next=schedule().find(x=>seconds(x.id)<goal(x))?.id??-1
 const today=new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long'}).format(new Date())
 return `<article class="spread"><section class="intro"><small>أكاديمية العود المَشرقي · ${levels[p.level]}</small>
 <h1>${p.name?'أهلاً '+esc(p.name)+'،<br>':''}موعدٌ مع العود</h1>
 ${btn(!p.ready?'go4':next<0?'go2':'play'+next,!p.ready?'خصّص خطتك ←':next<0?'تدرّب أكثر ←':n?'تابع التدريب ←':'ابدأ التدريب ←','ink')}</section>
 <section class="practice"><small>${today}</small><h2>تمارين اليوم <b>${fmt(progress())} من ${budget()} دقيقة</b></h2>${bar(n)}${rows()}</section>
 <section class="foot">${btn('go1','رحلتي التعليمية ←')}<small>${state.done.length} من ${lessons.length} دروس تأسيسية</small>${bar(percent(state.done.length,lessons.length))}${course()}</section></article>`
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
 dialog.innerHTML='<div style="position:sticky;top:0;background:Canvas;color:CanvasText"><button>إغلاق</button><button>السابق</button><span></span><button>التالي</button></div><canvas style="width:100%"></canvas>'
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
  }catch{status.textContent='تعذر عرض الملف'}
 }
 prev.onclick=()=>{n--;draw()}
 next.onclick=()=>{n++;draw()}
 status.textContent='…'
 try{
  pdf=await loadPdf(await pdfFile(x.pdf .key))
  if(!dialog.open){pdf.destroy();return}
  await draw()
 }catch{status.textContent='تعذر عرض الملف'}
}
function settings(){
 const ability=['لم أبدأ بعد','قليلاً','بثقة']
 return heading('خطتي الشخصية')+btn('restartCycle','ابدأ من اليوم الأول')+`<form><label class="integration"><input type="checkbox" name="oudlineEnabled" ${state.showOudline?'checked':''}>إظهار رابط عودلاين في وتر</label>
<small>اختياري للمشتركين. سجّل الدخول لدى عودلاين وحدّث تقدّمك يدوياً في وتر. إخفاء الرابط يحفظ تقدّمك.</small><h2>بيانات التدريب</h2><div class="fields">${[['name','الاسم'],['experience','منذ متى تعزف؟'],['style','الموسيقى المفضلة'],['tuning','دوزان العود']].map(([k,t])=>`<label>${t}<input name="${k}" maxlength="36" value="${esc(p[k])}"></label>`).join('')}
 ${options('level','مستواي',levels)}${options('goal','أريد التركيز على',names)}
 <label>دقائق التدريب اليومي<input type="number" name="minutes" required min="1" max="240" value="${p.minutes}"></label></div>
 <h2>تقييم ذاتي</h2><div class="fields">${options('read','أقرأ النوتة',ability)}${options('maq','أفهم المقامات',ability)}${options('ear','أميّز النغمات',ability)}${options('play','أعزف بالسماع',ability)}</div>
 <h2>اختبار عملي اختياري</h2><p>صفّق أربع نبضات متساوية ثم اعزفها على وتر مطلق. غنِّ ثلاث نغمات وحاول تكرارها على العود.</p>
 ${options('test','كيف كان أداؤك؟',['تخطّي الاختبار','صعب','نجحت جزئياً','نجحت بسهولة'])}
 <p id="suggest"></p><button class="primary">حفظ الخطة</button> ${btn('theme',state.dark?'الوضع الفاتح':'الوضع الداكن')}
 </form><p>تُحفظ بياناتك على هذا المتصفح فقط.</p>`
}
function stats(){
 const days=Object.keys(state.logs).sort().reverse()
 let streak=0,start=total(log())?0:1
 while(total(log(date(-start-streak))))streak++
 return heading('تقدّمي')+coach(state,labData,date,total)+`<h2>${fmt(days.reduce((a,d)=>a+total(log(d)),0))} تدريب · ${streak} أيام متتالية</h2>
 <div class="cols"><section><h2>آخر سبعة أيام</h2>${Array.from({length:7},(_,i)=>{const d=date(-i),s=total(log(d));return '<p>'+d+' · '+fmt(s)+'</p>'+bar(percent(s,budget()*60))}).join('')}
 <p>الأشرطة تقارن وقت التدريب بهدفك اليومي الحالي.</p>
 <details><summary>كل الجلسات اليومية</summary>${days.map(d=>'<p>'+d+' · '+fmt(total(log(d)))+'</p>').join('')}</details></section>
 <aside><h2>المهارات</h2>${names.map((v,i)=>{const r=days.map(d=>log(d)[i]?.r).find(Boolean);return '<p>'+v+' · '+fmt(days.reduce((a,d)=>a+(log(d)[i]?.s||0),0))+'<small>آخر تقييم ذاتي: '+(ratings[r]||'لم تقيّم بعد')+'</small></p>'}).join('')}</aside></div>`
}
function timer(){
 const x=findItem(skill)
 return btn('go2','→ خطة اليوم')+heading(esc(x.title))+(x.pdf?btn('viewPdf'+x.id,'فتح الملف · PDF','primary'):'')+'<p>'+esc(x.info)+'</p><div class="clock" dir="ltr"></div>'+bar(0)+
 '<p>الهدف اليومي: '+fmt(goal(x))+'</p>'+(schedule().includes(x)&&seconds(skill)>=goal(x)?'<button disabled data-a="toggle">تم التمرين ✓</button>':btn('toggle',running?'إيقاف مؤقت':'ابدأ المؤقت','primary'))+btn('go2','حفظ وعودة')+btn('restartTimer','إعادة التمرين')+archiveButton(x)+
 '<h2>كيف كان أداؤك؟</h2>'+ratings.slice(1).map((r,i)=>btn('rate'+(i+1),r,log()[skill]?.r===i+1?'active':'')).join('')+'<p id="note"></p>'
}
document.addEventListener('click',e=>{
 if(!(e.target           ).closest('.more')) document.querySelector('.more')?.removeAttribute('open')
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape') document.querySelector('.more')?.removeAttribute('open')
})
const studyTools=[1,3,2,4,6,9,10]
function study(){
 return heading('التدريب')+'<div class="studyList">'+studyTools.map(i=>btn('train'+i,tools[i]+'<span aria-hidden="true"> ←</span>')).join('')+btn('go1','دروس وتر ←')+'</div>'
}
function render(){const dock=root.querySelector('#practice');closeLab()
 document.body.classList.toggle('dark',state.dark)
 const views=[home,()=>heading('رحلتي التعليمية')+course()+'<h2>دروس وتر</h2>'+bar(percent(state.done.length,lessons.length))+lessons.map(([v],i)=>btn('lesson'+i,`<em>${num(i)}</em><span>${v}</span>${state.done.includes(i)?'✓':'←'}`,'line')).join(''),
 dailyPage,stats,settings,timer,
 ()=>btn('go1','→ رحلتي')+heading(lessons[lesson][0])+'<p>'+lessons[lesson][1]+'</p>'+btn('complete',state.done.includes(lesson)?'إلغاء علامة الإكمال':'أتممت الدرس','primary'),course,()=>'',lab,study,()=>'']
 const scorePage=page===9&&currentTool===5
 const studying=[1,6,10].includes(page)||page===9&&studyTools.includes(currentTool)
 const extra=tools.map((name,i)=>i===5||studyTools.includes(i)?'':btn('train'+i,name)).join('')
 root.innerHTML=`<header><div>${btn('train5','وتر','logo')}
<nav aria-label=التنقل>${btn('train5','النوتة',scorePage?'active':'')}${btn('go11','المترونوم والتونر',page===11?'active':'')}${btn('go10','التدريب',studying?'active':'')}
${btn('go2','تدريب اليوم',[2,5].includes(page)?'active':'')}
<details class=more><summary class="${!studying&&!scorePage&&![2,5,8,11].includes(page)?'active':''}">المزيد</summary>
<div class=menuPanel><strong>الأدوات</strong>${extra}<strong>رحلتي</strong>${nav.map((v,i)=>[1,2].includes(i)?'':btn('go'+i,v)).join('')}</div></details>
</nav><button type="button" class="language" data-a="language" lang="${document.dir==='rtl'?'en':'ar'}">${document.dir==='rtl'?'English':'العربية'}</button>${btn('theme',state.dark?'☀':'☾','moon')}</div></header>
<main class="${scorePage?'scorePage':[1,2,4,5,6,7,8,9,10].includes(page)?'narrow':''}">${views[page]()}</main>`
 document.querySelector('.moon') .setAttribute('aria-label','تبديل المظهر')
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
 document.querySelector('#suggest') .textContent='نقطة بداية مقترحة حسب إجاباتك: '+levels[Math.floor(score/3)]+' · يمكنك اختيار مستواك أعلاه.'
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
   }catch{alert('تعذر حفظ الملف. اختر ملفاً صالحاً وتحقق من مساحة التخزين.');return}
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
  if(page!==5||!confirm('إعادة مؤقت هذا التمرين إلى الصفر مع الاحتفاظ بالسجل؟'))return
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
 if(a==='theme'){state.dark=!state.dark;document.body.classList.toggle('dark',state.dark);save();document.querySelector('.moon') .textContent=state.dark?'☀':'☾';const b=document.querySelector('form [data-a=theme]');if(b)b.textContent=state.dark?'الوضع الفاتح':'الوضع الداكن';return}
 tick()
 if(a.startsWith('rate')){
 if(!seconds(skill)){document.querySelector('#note') .textContent='ابدأ المؤقت وتدرّب أولاً.';return}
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
  if(!confirm('مسح سجل التدريب والتقدم وإعادة التمارين المؤرشفة والبدء من اليوم الأول؟'))return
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
  if(!confirm('حذف التمرين من الخطة؟ سيبقى وقت التدريب محفوظاً.'))return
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










