// One unit is a sixteenth. Pitch is a MIDI note number with half-step fractions.
export const values=[16,12,8,6,4,3,2,1]
const natural=[0,2,4,5,7,9,11]
export function spelling(p,acc){
 if(Number.isFinite(acc)&&Math.abs(acc)<=2){
  const root=p-acc,i=natural.indexOf(root%12),octave=Math.floor(root/12)-1
  if(i>=0)return {letter:'CDEFGAB'[i],octave,alter:acc,line:i+7*(octave-4)}
 }
 const chroma=p%12
 const i=[0,0,0,1,1,1,2,2,2,2,3,3,3,4,4,4,5,5,5,5,6,6,6,6][chroma*2]
 return {letter:'CDEFGAB'[i],octave:Math.floor(p/12)-1,alter:chroma-natural[i],line:i+7*(Math.floor(p/12)-5)}
}
// Offer a reversible repair only for a complete misread 3/4 bar.
export function repairBar(parts,beats,index){
 if(beats!==3)return
 const bar=parts.find(p=>p.index===index)?.bar
 const row=parts.filter(p=>p.bar===bar)
 if(row.map(p=>p.d).join()!=='1,2,1,2,4,2'||row.some((n,i)=>!n.begin||!n.end||(n.p===null)!==(i===5)))return
 const notes=row.slice(0,5).map(({p,acc,finger,tremolo,upBow},i)=>({p,acc,finger,tremolo,upBow,d:i===4?4:2}))
 if(notes.map(n=>spelling(n.p,n.acc).letter).join('')==='CBAGF'){
  const b=notes[1]
  b.p=b.p-spelling(b.p,b.acc).alter-1
  b.acc=-1
  b.finger??=3
 }
 return {start:row[0].index,notes}
}
export function timeline(notes,beats){
 let t=0
 const parts=[],bars=beats*4
 notes.forEach(({p,d,acc,tremolo,finger,upBow},index)=>{
 let left=d
 while(left>0){
 const span=values.find(v=>v<=left&&v<=bars-t%bars)
 if(!span)throw Error('مدة غير مدعومة')
 parts.push({p,tremolo,upBow:left===d&&upBow,finger:left===d?finger:undefined,d:span,acc,index,t,begin:left===d,end:span===left,bar:Math.floor(t/bars)})
 t+=span;left-=span
 }
 })
 groupBeams(parts)
 return {parts,total:t}
}
// Work on display fragments only. One beat in Watar's N/4 grid is four ticks.
function groupBeams(parts){
 for(let i=0;i<parts.length;){
  const first=parts[i],limit=first.t-first.t%4+4
  let end=i
  while(end<parts.length){
   const n=parts[end]
   if(n.bar!==first.bar||n.p===null||n.d>3||n.t+n.d>limit)break
   end++
  }
  if(end-i<2){i++;continue}
  const group=parts.slice(i,end)
  const ys=group.map(n=>122-spelling(n.p,n.acc).line*5)
  const up=Math.max(...ys)+Math.min(...ys)>184
  const dy=group.length===2?Math.max(-6,Math.min(6,(ys[1]-ys[0])*.5)):0
  const start=up?Math.min(...ys)-33-Math.max(0,dy):Math.max(...ys)+33-Math.min(0,dy)
  group.forEach((n,j)=>{
   const left=group[j-1],right=group[j+1]
   const levels=[!left?'begin':!right?'end':'continue']
   if(n.d===1){
    const l=left?.d===1,r=right?.d===1
    levels.push(l&&r?'continue':l?'end':r?'begin':left?'backward hook':'forward hook')
   }
   n.beam={up,y:start+(j?dy:0),levels}
  })
  i=end
 }
}
export function beamSVG(parts){
 let svg=''
 for(let i=0;i<parts.length;i++){
  const n=parts[i],b=n.beam
  if(!b)continue
  b.levels.forEach((kind,level)=>{
   if(kind==='end')return
   const next=parts[i+(kind==='backward hook'?-1:1)]
   const dx=next.x-n.x,dy=next.beam.y-b.y
   const portion=kind.endsWith('hook')?Math.min(.4,13/Math.abs(dx)):1
   const x=n.x+(b.up?5.5:-5.5),y=b.y+level*(b.up?7:-7)
   svg+='<path class="beam" pointer-events="none" stroke="currentColor" stroke-width="4" d="M'+x+' '+y+'l'+dx*portion+' '+dy*portion+'"/>'
  })
 }
 return svg
}
const type={16:'whole',8:'half',4:'quarter',2:'eighth',1:'16th'}
export const dotted=d=>[3,6,12].includes(d)
export const base=d=>dotted(d)?d*2/3:d
const flats='BEADGCF',sharps='FCGDAEB'
function symbol(a,x,y){
 let out=''
 const alt={'-2':'E264','-1.5':'E281','-1':'E260','0':'E261','1':'E262','1.5':'E283','2':'E263'}[a]
 if(Math.abs(a)===.5)out+='<path transform="translate('+(x-15)+' '+y+')" d="'+quarterPath(a)+'" stroke="currentColor" stroke-width="1.45" fill="none"/>'
 else out+=glyph(alt,x-20,y)
 return out
}
function keyXML(key){
 const steps=Object.keys(key)
 if(!steps.length)return ''
 for(const k of [-1,1]){
  const order=k<0?flats:sharps
  if([...order.slice(0,steps.length)].every(l=>key[l]===k))
   return '<key><fifths>'+k*steps.length+'</fifths></key>'
 }
 return '<key>'+steps.map(l=>'<key-step>'+l+'</key-step><key-alter>'+key[l]+'</key-alter>').join('')+'</key>'
}
export function header(beats,key={}){
 let x=50,svg=glyph('E050',6,102)
 for(const order of [flats,sharps])for(const l of order){
  const a=key[l]
  if(!(order===flats?a<0:a>0))continue
  const y=(order===flats?[92,77,97,82,102,87,107]:[72,87,67,82,97,77,92])[order.indexOf(l)]
  svg+=symbol(a,x+20,y)
  x+=16
 }
 x+=4
 svg+='<text class="sig" x="'+x+'" y="89">'+beats+'</text><text class="sig" x="'+x+'" y="110">4</text>'
 return {svg,offset:x-54}
}
export function showSign(s,seen,key={}){
 if(!s)return false
 const current=seen.get(s.line)??key[s.letter]??0
 seen.set(s.line,s.alter)
 return current!==s.alter
}
export function musicXML(notes,beats,bpm,key={}){
 const {parts}=timeline(notes,beats)
 const active=new Map()
 let xml='<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>وتر</part-name></score-part></part-list><part id="P1">'
 for(const {p,d,bar,t,begin,end,acc,beam,tremolo,finger,upBow} of parts){
 if(t%(beats*4)===0)active.clear()
 if(t%(beats*4)===0)xml+=(t?'</measure>':'')+'<measure number="'+(bar+1)+'">'
 if(!t)xml+='<attributes><divisions>4</divisions>'+keyXML(key)+'<time><beats>'+beats+'</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><sound tempo="'+bpm+'"/>'
 xml+='<note>'
 if(p===null)xml+='<rest/>'
 else{
 const {letter,alter,octave}=spelling(p,acc)
 xml+='<pitch><step>'+letter+'</step><alter>'+alter+'</alter><octave>'+octave+'</octave></pitch>'
 }
 const ties=p===null?[]:[...(!begin?['stop']:[]),...(!end?['start']:[])]
 xml+='<duration>'+d+'</duration>'+ties.map(t=>'<tie type="'+t+'"/>').join('')+'<type>'+type[base(d)]+'</type>'+(dotted(d)?'<dot/>':'')
 if(p!==null&&begin){
  const tone=spelling(p,acc),a=tone.alter
  if(showSign(tone,active,key))xml+='<accidental>'+accNames[a]+'</accidental>'
 }
 if(beam)xml+=beam.levels.map((value,i)=>'<beam number="'+(i+1)+'">'+value+'</beam>').join('')
 let marks=ties.map(t=>'<tied type="'+t+'"/>').join('')
 if(tremolo&&p!==null)marks+='<ornaments><tremolo type="single">1</tremolo></ornaments>'
 if(Number.isInteger(finger)&&finger>=0&&finger<=5)marks+='<technical><fingering>'+finger+'</fingering></technical>'
 if(upBow&&p!==null)marks+='<technical><up-bow/></technical>'
 if(marks)xml+='<notations>'+marks+'</notations>'
 xml+='</note>'
 }
 return xml+(parts.length?'</measure>':'')+'</part></score-partwise>'
}
// Restrict optical repairs to incomplete 3/4 rhythms with independent visual evidence.
function checkPrintedBar(info,{kind,tones},defaults){
 const events=info.events
 const pitches=events.filter(e=>e.p!==null)
 const matches=(e,t)=>t&&spelling(e.p,e.acc).line===t.line
 if(kind==='rests'&&pitches.length===0&&events.length===2&&events.every(e=>e.b-e.a===4)){
  const {line}=tones[0],i=(line+70)%7,acc=defaults['CDEFGAB'[i]]??0
  events.unshift({p:60+12*Math.floor(line/7)+natural[i]+acc,acc})
 }else if(kind==='pairs'&&tones.length===6&&events.length===4&&events.every(e=>e.p!==null)&&
   events.slice(0,3).every((e,i)=>matches(e,tones[i])&&e.b-e.a===2)&&
   matches(events[3],tones[4])&&events[3].b-events[3].a===6&&tones[3].line===tones[5].line&&
   !tones[3].flat&&!tones[5].flat){
  const {line}=tones[3],i=(line+70)%7,acc=defaults['CDEFGAB'[i]]??0
  const note={p:60+12*Math.floor(line/7)+natural[i]+acc,acc}
  events.splice(3,0,note);events.push({...note})
 }else if(events.length!==tones.length||!events.every((e,i)=>e.p!==null&&matches(e,tones[i])))return false
 let changed=false
 const flats=new Set()
 events.forEach((e,i)=>{
  const t=tones[i]
  if(!t)return
  if(t.finger)e.finger??=t.finger
  if(e.acc===0)flats.delete(t.line)
  if(t.flat)flats.add(t.line)
  if(flats.has(t.line)&&e.acc==null){
   e.p-=spelling(e.p,e.acc).alter+1;e.acc=-1;changed=true
  }
 })
 if(kind==='rests'||kind==='pairs'&&(info.len<12||events.some(e=>e.a==null))){
  let at=0
  events.forEach((e,i)=>{e.a=at;at+=kind==='rests'||i===4&&events.length===5?4:2;e.b=at})
  info.len=at
  return true
 }
 return changed
}

// Reads MusicXML from any editor or from sheet recognition. Takes the top line of the first part,
// expands repeats and voltas, and rounds timing to sixteenths.
export function readXML(text,opts={}){
 const doc=new DOMParser().parseFromString(text,'application/xml')
 if(doc.querySelector('parsererror'))throw Error('تعذّرت قراءة ملف ميوزك إكس إم إل.')
 if(doc.documentElement.localName==='score-timewise')throw Error('صيغة ميوزك إكس إم إل الزمنية غير مدعومة. صدّر الملف بالصيغة المعتادة.')
 if(doc.documentElement.localName!=='score-partwise')throw Error('الملف ليس نوتة ميوزك إكس إم إل.')
 const parts=doc.querySelectorAll('score-partwise > part')
 if(!parts.length)throw Error('لا توجد أجزاء في الملف.')
 const warn=new Set()
 if(opts.locate){
  const {signs,keys,slashes,printed}=opts.locate(parts[0])
  opts={...opts,signs,keys,slashes,printed}
  if(slashes?.size)warn.add('شرطات على الساق: '+slashes.size)
  if(!opts.skipQuarter){
  if(signs.size||keys.size)warn.add('علامات ربع التون المرصودة: '+(signs.size+keys.size)+' · راجعها على المدرّج.')
  else warn.add('لم تُرصد علامات ربع تون مؤكدة. راجع النوتة.')
  }
 }
 if(parts.length>1)warn.add('أُخذ الجزء الأول فقط من '+parts.length+' أجزاء.')
 const kid=(el,name)=>[...el.children].find(c=>c.localName===name)
 const num=(el,name)=>Number(el?.querySelector(name)?.textContent)
 const first=[...parts[0].querySelectorAll('note')].find(n=>!kid(n,'grace')&&!kid(n,'cue')&&!kid(n,'rest'))
 const voice=first?.querySelector('voice')?.textContent||'1'
 let div=1,meter=null,bar=null
 const measures=[],keyAcc=new Map()
 let signature
 for(const m of parts[0].querySelectorAll(':scope > measure')){
  const att=kid(m,'attributes')
  if(att){
   const key=kid(att,'key')
   if(key){
    keyAcc.clear()
    const fifths=num(key,'fifths')
    if(Number.isInteger(fifths)&&Math.abs(fifths)<=7)
     for(const l of (fifths<0?flats:sharps).slice(0,Math.abs(fifths)))keyAcc.set(l,Math.sign(fifths))
    const shifts=key.querySelectorAll('key-alter')
    key.querySelectorAll('key-step').forEach((n,i)=>{
     const a=Number(shifts[i]?.textContent)
     if(/^[A-G]$/.test(n.textContent.trim())&&Math.abs(a)<=2&&Number.isInteger(a*2))keyAcc.set(n.textContent.trim(),a)
    })
   }
   if(kid(att,'divisions'))div=num(att,'divisions')||div
   const time=kid(att,'time')
   if(time&&kid(time,'beats')){
    const b=String(kid(time,'beats').textContent).split('+').reduce((x,y)=>x+Number(y),0),t=num(time,'beat-type')
    const q=b*4/t
    if(meter&&meter!==q)warn.add('يتغيّر الميزان داخل القطعة. اعتُمد الميزان الأول لرسم المازورات.')
    if(!meter){meter=q;if(!Number.isInteger(q))warn.add('الميزان '+b+'/'+t+' قُرّب إلى أقرب عدد من السوداوات.')}
    bar=q
   }
  }
  const info={events:[],forward:false,backward:0,ending:null,endingStop:false,implicit:m.getAttribute('implicit')==='yes',len:0,dc:false,fine:false}
  const defaults=Object.fromEntries(keyAcc)
  for(const [l,a] of opts.keys||[])if(/^[A-G]$/.test(l))defaults[l]=a
  for(const l of opts.halfFlat||'')if('CDEFGAB'.includes(l))defaults[l]=-.5
  signature??=defaults
  const marked=new Map()
  let pos=0,max=0,last=null
  for(const c of m.children){
   const name=c.localName
   if(name==='backup')pos-=num(c,'duration')||0
   else if(name==='forward')pos+=num(c,'duration')||0
   else if(name==='barline'){
    const rep=kid(c,'repeat'),end=kid(c,'ending')
    if(rep?.getAttribute('direction')==='forward')info.forward=true
    if(rep?.getAttribute('direction')==='backward')info.backward=Number(rep.getAttribute('times'))||2
    if(end){
     const type=end.getAttribute('type')
     if(type==='start')info.ending=String(end.getAttribute('number')||'1').split(/[ ,]+/).map(Number).filter(Boolean)
     else info.endingStop=true
    }
   }
   else if(name==='direction'||name==='sound'){
    const snd=name==='sound'?c:c.querySelector('sound')
    const words=[...c.querySelectorAll('words')].map(w=>w.textContent).join(' ')
    if(snd?.getAttribute('dacapo')==='yes'||/D\.?\s*C\.?(\s|$)|da\s*capo/i.test(words))info.dc=true
    if(snd?.getAttribute('fine')||/\bfine\b/i.test(words)&&!/al\s+fine/i.test(words))info.fine=true
    if(/al\s+fine/i.test(words))info.alFine=true
    if(snd&&(snd.getAttribute('dalsegno')||snd.getAttribute('tocoda'))||/segno|coda|D\.?\s*S\./i.test(words))warn.add('لم تُنفَّذ علامات الإشارة أو الكودا. تُعزف القطعة كما تظهر مع التكرارات.')
   }
   else if(name==='note'){
    if(kid(c,'grace')||kid(c,'cue'))continue
    const dur=num(c,'duration')||0
    const chord=!!kid(c,'chord')
    const v=c.querySelector('voice')?.textContent||'1'
    const start=chord&&last?last.start:pos
    if(!chord)pos+=dur
    max=Math.max(max,pos)
    if(v!==voice){if(!chord)last={start};continue}
    let p=null,acc
    const pitch=kid(c,'pitch')
    if(!kid(c,'rest')&&pitch){
     const i='CDEFGAB'.indexOf(pitch.querySelector('step')?.textContent)
     if(i<0)continue
     let alter=Math.round(2*Number(pitch.querySelector('alter')?.textContent||0))/2
     const step=pitch.querySelector('step')?.textContent,where=step+num(pitch,'octave')
     const sign=kid(c,'accidental'),written=readSign(sign),scan=opts.signs?.get(c)
     if(scan!=null||written!=null||sign){
      alter=scan??(!Number.isInteger(alter)&&Number.isInteger(written)?alter:written??alter)
      marked.set(where,alter)
     }else if(marked.has(where)&&(!pitch.querySelector('alter')||opts.signs?.size&&Number.isInteger(alter)&&!Number.isInteger(marked.get(where))))alter=marked.get(where)
     else if(!marked.has(where)&&!pitch.querySelector('alter')&&defaults[step]!=null)alter=defaults[step]
     else if(!marked.has(where)&&opts.keys?.has(step)&&Number.isInteger(alter))alter=opts.keys.get(step)
     else if((alter===-1||alter===0)&&opts.halfFlat?.includes(step)&&!marked.has(where)){alter=-0.5;warn.add('صُحّح دليل المقام: '+[...opts.halfFlat].map(x=>({E:'مي',B:'سي',A:'لا',D:'ري'})[x]).join(' و')+' نصف بيمول.')}
     p=12*(1+num(pitch,'octave'))+natural[i]+alter
     if(alter||sign||defaults[step]||signature[step])acc=alter
    }else if(!kid(c,'rest'))continue
    const tieStart=[...c.querySelectorAll('tie')].some(t=>t.getAttribute('type')==='start')
    const tieStop=[...c.querySelectorAll('tie')].some(t=>t.getAttribute('type')==='stop')
    if(chord&&last?.event){
     if(p!==null&&(last.event.p===null||p>last.event.p)){last.event.p=p;last.event.acc=acc}
     if(chord)warn.add('النغمات المتزامنة (التآلفات) اختُصرت إلى النغمة العليا.')
     continue
    }
    const event={p,acc,a:start/div*4,b:(start+dur)/div*4,tieStart,tieStop}
    if(p!==null){
     if(c.querySelector('technical up-bow'))event.upBow=true
     const stroke=c.querySelector('notations tremolo')
     if(opts.slashes?.has(c)||stroke&&['single',null].includes(stroke.getAttribute('type'))&&Number(stroke.textContent)===1)event.tremolo=true
     const f=c.querySelector('technical fingering')?.textContent.trim()
     if(/^[0-5]$/.test(f))event.finger=Number(f)
    }
    info.events.push(event)
    last={start,event}
   }
  }
  info.len=max/div*4
  info.bar=(bar||4)*4
  const image=opts.printed?.get(m)
  if(image&&m.querySelector('barline[location="right"] bar-style')?.textContent==='light-heavy')info.finalBar=true
  if(image?.skip)continue
  if(image&&info.bar===12&&!m.querySelector('chord, grace, tie')&&new Set([...m.querySelectorAll('voice')].map(v=>v.textContent)).size<=1){
   if(checkPrintedBar(info,image,defaults))warn.add('رُوجع الإيقاع من الصورة في المازورة '+(measures.length+1))
  }
  measures.push(info)
 }
 if(parts[0].querySelector('note > grace'))warn.add('أُهملت الزخارف السريعة (الأبوجياتورا).')
 const voices=new Set([...parts[0].querySelectorAll('note voice')].map(v=>v.textContent))
 if(voices.size>1)warn.add('أُخذ الصوت الأول فقط من '+voices.size+' أصوات.')
 // Propagate volta numbers to every measure inside the bracket.
 let open=null
 for(const m of measures){
  if(m.ending)open=m.ending
  else if(open)m.ending=open
  if(m.endingStop)open=null
 }
 // Expand repeats into the order of performance.
 const order=[],jumps=new Map()
 let i=0,start=0,pass=1,guard=0
 while(i<measures.length&&guard++<5000){
  const m=measures[i]
  if(m.forward&&start!==i){start=i;pass=1}
  if(m.ending&&!m.ending.includes(pass)){i++;continue}
  order.push(m)
  if(m.backward&&(jumps.get(i)||0)<m.backward-1){jumps.set(i,(jumps.get(i)||0)+1);pass++;i=start;continue}
  if(m.backward){jumps.set(i,0);start=i+1;pass=1}
  else if(m.endingStop){start=i+1;pass=1}
  i++
 }
 // D.C. al Fine: back to the start without repeats, up to Fine.
 const dc=measures.findIndex(m=>m.dc)
 if(dc>=0){
  const fine=measures.findIndex(m=>m.fine)
  // OMR sometimes keeps the final double bar but drops the word Fine.
  const boundaries=measures.flatMap((m,i)=>i<dc&&m.finalBar&&measures[i+1]?.forward?[i]:[])
  const stop=fine>=0&&fine<=dc?fine:measures[dc].alFine&&boundaries.length===1?boundaries[0]:dc
  const later=measures.some(m=>m.ending?.some(n=>n>1))
  for(let k=0;k<=stop;k++){
   const m=measures[k]
   if(later&&m.ending&&m.ending.includes(1)&&!m.ending.some(n=>n>1))continue
   order.push(m)
  }
  warn.add(fine>=0||stop<dc?'نُفّذت العودة للبداية حتى «Fine».':'نُفّذت العودة للبداية.')
 }
 if(measures.some(m=>m.backward))warn.add('فُكّت علامات التكرار والأقواس فأصبحت القطعة متسلسلة كما تُعزف.')
 // Lay out the measures one after another, in sixteenths.
 const notes=[]
 let t=0,tied=false
 const push=(p,a,b,acc,event)=>{
  const d=Math.round(b)-Math.round(a)
  if(d<=0)return
  // Printed rests retain their own positions and durations.
  const n=acc==null?{p,d}:{p,d,acc}
  if(event?.upBow)n.upBow=true
  if(event?.tremolo)n.tremolo=true
  if(event?.finger!=null)n.finger=event.finger
  notes.push(n)
 }
 order.forEach((m,k)=>{
  const len=Math.max(m.len,k===0||m.implicit?0:m.bar)
  if(k===0&&len>0&&len<m.bar){push(null,0,m.bar-len);t+=m.bar-len}
  let cursor=0
  for(const e of m.events){
   if(e.a>cursor+0.01)push(null,t+cursor,t+e.a)
   if(tied&&e.tieStop&&e.p!==null&&notes.at(-1)?.p===e.p){
    const d=Math.round(t+e.b)-Math.round(t+e.a)
    if(d>0)notes.at(-1).d+=d
   }else push(e.p,t+e.a,t+e.b,e.acc,e)
   tied=e.tieStart
   cursor=Math.max(cursor,e.b)
  }
  if(k<order.length-1&&cursor<len-0.01)push(null,t+cursor,t+len)
  t+=len
 })

 const sounding=notes.filter(n=>n.p!==null).map(n=>n.p)
 if(!sounding.length)throw Error('لم يُعثر على نغمات في الملف.')
 let shift=0
 while(Math.min(...sounding)+shift<36)shift+=12
 while(Math.max(...sounding)+shift>84&&Math.min(...sounding)+shift-12>=36)shift-=12
 if(shift)warn.add('نُقلت القطعة '+(shift>0?'أوكتافاً للأعلى':'أوكتافاً للأسفل')+' لتناسب مجال العود.')
 for(const n of notes)if(n.p!==null){n.p+=shift;while(n.p<36)n.p+=12;while(n.p>84)n.p-=12}
 if(notes.length>1500){notes.length=1500;warn.add('اقتُصر على أول ١٥٠٠ نغمة.')}
 const per=doc.querySelector('metronome per-minute')
 const bpm=Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo'))||Number(per?.textContent)||0
 return {key:signature,notes,beats:Math.min(16,Math.max(1,Math.round(meter||4))),bpm:Math.round(bpm),warnings:[...warn]}
}
// Opens a compressed MusicXML (.mxl) zip in the browser.
export async function unzipMXL(bytes){
 const u=new Uint8Array(bytes),view=new DataView(u.buffer,u.byteOffset,u.byteLength)
 let eocd=-1
 for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){eocd=i;break}
 if(eocd<0)throw Error('ملف إم إكس إل تالف.')
 const count=view.getUint16(eocd+10,true)
 let p=view.getUint32(eocd+16,true)
 const files=new Map()
 for(let k=0;k<count;k++){
  if(view.getUint32(p,true)!==0x02014b50)break
  const method=view.getUint16(p+10,true),size=view.getUint32(p+20,true),nameLen=view.getUint16(p+28,true),extra=view.getUint16(p+30,true),comment=view.getUint16(p+32,true),local=view.getUint32(p+42,true)
  const name=new TextDecoder().decode(u.subarray(p+46,p+46+nameLen))
  files.set(name,{method,size,local})
  p+=46+nameLen+extra+comment
 }
 const read=async name=>{
  const f=files.get(name)
  const start=f.local+30+view.getUint16(f.local+26,true)+view.getUint16(f.local+28,true)
  const data=u.subarray(start,start+f.size)
  if(f.method===0)return new TextDecoder().decode(data)
  if(f.method!==8)throw Error('طريقة ضغط غير مدعومة.')
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
 }
 let root=null
 if(files.has('META-INF/container.xml')){
  const c=new DOMParser().parseFromString(await read('META-INF/container.xml'),'application/xml')
  root=c.querySelector('rootfile')?.getAttribute('full-path')
 }
 if(!root||!files.has(root))root=[...files.keys()].find(n=>/\.(xml|musicxml)$/i.test(n)&&!n.startsWith('META-INF'))
 if(!root)throw Error('لا توجد نوتة داخل ملف إم إكس إل.')
 return read(root)
}
// Accepts .musicxml/.xml text or .mxl bytes.
export async function readAnyXML(buffer,opts){
 const u=new Uint8Array(buffer)
 const text=u[0]===0x50&&u[1]===0x4b?await unzipMXL(u):new TextDecoder().decode(u)
 return readXML(text,opts)
}

export const glyph=(code,x,y)=>'<text x="'+x+'" y="'+y+'">&#x'+code+';</text>'
export const line=(x,y,X,Y)=>'<path d="M'+x+' '+y+'L'+X+' '+Y+'" stroke="currentColor"/>'
const accNames={'-2':'flat-flat','-1.5':'three-quarters-flat','-1':'flat','-0.5':'quarter-flat',0:'natural',0.5:'quarter-sharp',1:'sharp',1.5:'three-quarters-sharp',2:'double-sharp'}
function readSign(el){
 if(!el)return
 const name=el.textContent.trim(),font=el.getAttribute('smufl')||''
 if(/(Half|QuarterTone)Flat/i.test(font)||name==='slash-flat'||name==='flat-up'||name==='natural-down')return -.5
 if(/(Half|QuarterTone)Sharp/i.test(font)||name==='slash-quarter-sharp'||name==='sharp-down'||name==='natural-up')return .5
 for(const [value,s] of Object.entries(accNames))if(s===name)return Number(value)
}
// Coordinates use ten units per staff space, relative to the pitch line.
export function quarterPath(a){
 return a<0?'M-3 -17V5Q7 -1 3 -4Q0 -6 -3 -1M-6 -6L3 -17':'M0 -13V13M-5 -4L5 -7M-5 7L5 4'
}
export function signIcon(a){
 return '<svg aria-hidden="true" class="quarterSign" viewBox="-7 -18 14 33"><path d="'+quarterPath(a)+'" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>'
}
export function writtenLabel(p,acc,compact=false){
 const {letter,alter,octave}=spelling(p,acc)
 const name=['دو','ري','مي','فا','صول','لا','سي']['CDEFGAB'.indexOf(letter)]
 const sign={'-2':'♭♭','-1.5':'♭↓','-1':'♭',0:'',1:'♯',1.5:'♯↑',2:'𝄪'}[alter]
 if(compact)return '<bdi dir="ltr">'+name+(sign??signIcon(alter))+'</bdi>'
 const a=alter<0?'نصف بيمول':'نصف دييز'
 return name+(sign??(document.documentElement.lang==='en'?(alter<0?' half-flat':' half-sharp'):' '+a))+' '+octave
}
export function mark({p,d,acc,beam,tremolo,finger,upBow},x,natural,visible=true){
 const len=base(d)
 const dot=(x,y)=>dotted(d)?glyph('E1E7',x,y):''
 if(p===null)return glyph(({16:'E4E3',8:'E4E4',4:'E4E5',2:'E4E6',1:'E4E7'})[len],x-5,len===16?82:92)+dot(x+11,87)
 const s=spelling(p,acc),y=122-s.line*5
 const up=beam?.up??(y>92)
 let out=''
 for(let i=122;i<=y;i+=10)out+=line(x-11,i,x+11,i)
 for(let i=62;i>=y;i-=10)out+=line(x-11,i,x+11,i)
 if(visible&&(s.alter||natural||acc===0))out+=symbol(s.alter,x,y)
 out+=glyph(len===16?'E0A2':len===8?'E0A3':'E0A4',x-6,y)
 if(len!==16){
 const sx=x+(up?5.5:-5.5),sy=beam?.y??(y+(up?-34:34))
 out+=line(sx,y,sx,sy)
 if(tremolo){
  const cy=sy+(up?1:-1)*(beam||len<=2?17:8)
  out+='<path class="strokeMark" d="M'+(sx-6)+' '+cy+'l12 -4v5l-12 4Z" fill="currentColor" pointer-events="none"/>'
 }
 if(len<=2&&!beam)out+=glyph(len===2?(up?'E240':'E241'):(up?'E242':'E243'),sx,sy)
 }
 if(Number.isInteger(finger)&&finger>=0&&finger<=5)out+='<text x="'+x+'" y="'+Math.max(139,y+19,up?0:(beam?.y??y+34)+17)+'" text-anchor="middle" style="font:16px serif">'+finger+'</text>'
 if(upBow)out+='<path d="M'+(x-5)+' 40l5 13 5 -13" fill="none" stroke="currentColor" stroke-width="1.6"/>'
 out+=dot(x+15,y-(s.line%2?0:5)) 
 return out
}
// A scale or short phrase as whole notes on a treble staff. act(i) adds a data-l attribute so lab buttons can play each note.
export function scaleStaff(pitches,act,caption,accs=[]){
 let x=70,svg=glyph('E050',6,102)
 const seen=new Map()
 for(const [i,p] of pitches.entries()){
  const acc=accs[i],s=spelling(p,acc)
  const natural=s.alter===0&&seen.has(s.line)&&seen.get(s.line)!==0
  seen.set(s.line,s.alter)
  if(s.alter||natural)x+=12
  const name=caption?caption(p,acc):''
  svg+='<g'+(act?' data-l="'+act(i)+'" tabindex="0" role="button" aria-label="'+name+'"':'')+'><rect x="'+(x-30)+'" y="34" width="60" height="152" rx="4"/>'+mark({p,d:16,acc},x,natural)+(name?'<text class="caption" text-anchor="middle" x="'+x+'" y="178">'+name+'</text>':'')+'</g>'
  x+=72
 }
 const size=x+10
 const lines=Array.from({length:5},(_,i)=>line(0,72+i*10,size,72+i*10)).join('')
 return '<div class="staff" dir="ltr"><svg viewBox="0 30 '+size+' 160" width="'+size+'" height="160" xmlns="http://www.w3.org/2000/svg">'+lines+svg+'</svg></div>'
}
// A melody on one line with bar lines. Each group carries data-i with the note index so a follower can colour it.
export function lineStaff(notes,beats,key={}){
 const {parts}=timeline(notes,beats)
 const head=header(beats,key)
 let x=96+head.offset,svg=head.svg
 const seen=new Map()
 for(const part of parts){
  if(part.t%(beats*4)===0){seen.clear();if(part.t){svg+=line(x-16,72,x-16,112);x+=10}}
  const s=part.p===null?null:spelling(part.p,part.acc)
  const visible=showSign(s,seen,key)
  if(visible)x+=12
  part.x=x
  svg+='<g data-i="'+part.index+'"><rect x="'+(x-24)+'" y="34" width="48" height="120" rx="4"/>'+mark(part,x,visible,visible)+'</g>'
  x+=34+part.d*4
 }
 const size=x+10
 const lines=Array.from({length:5},(_,i)=>line(0,72+i*10,size,72+i*10)).join('')
 return '<svg viewBox="0 30 '+size+' 130" width="'+size+'" height="130" xmlns="http://www.w3.org/2000/svg">'+lines+svg+beamSVG(parts)+line(size-2,72,size-2,112)+'</svg>'
}
