// One unit is a sixteenth. Pitch is a MIDI note number with half-step fractions.
export const values=[16,12,8,6,4,3,2,1]
const natural=[0,2,4,5,7,9,11]
export function spelling(p){
 const chroma=p%12
 const i=[0,0,0,1,1,1,2,2,2,2,3,3,3,4,4,4,5,5,5,5,6,6,6,6][chroma*2]
 return {letter:'CDEFGAB'[i],octave:Math.floor(p/12)-1,alter:chroma-natural[i],line:i+7*(Math.floor(p/12)-5)}
}
export function timeline(notes,beats){
 let t=0
 const parts=[],bars=beats*4
 notes.forEach(({p,d},index)=>{
 let left=d
 while(left>0){
 const span=values.find(v=>v<=left&&v<=bars-t%bars)
 if(!span)throw Error('مدة غير مدعومة')
 parts.push({p,d:span,index,t,begin:left===d,end:span===left,bar:Math.floor(t/bars)})
 t+=span;left-=span
 }
 })
 return {parts,total:t}
}
const type={16:'whole',8:'half',4:'quarter',2:'eighth',1:'16th'}
export const dotted=d=>[3,6,12].includes(d)
export const base=d=>dotted(d)?d*2/3:d
export function musicXML(notes,beats,bpm){
 const {parts}=timeline(notes,beats)
 let xml='<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>وتر</part-name></score-part></part-list><part id="P1">'
 for(const {p,d,bar,t,begin,end} of parts){
 if(t%(beats*4)===0)xml+=(t?'</measure>':'')+'<measure number="'+(bar+1)+'">'
 if(!t)xml+='<attributes><divisions>4</divisions><time><beats>'+beats+'</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><sound tempo="'+bpm+'"/>'
 xml+='<note>'
 if(p===null)xml+='<rest/>'
 else{
 const {letter,alter,octave}=spelling(p)
 xml+='<pitch><step>'+letter+'</step><alter>'+alter+'</alter><octave>'+octave+'</octave></pitch>'
 }
 const ties=p===null?[]:[...(!begin?['stop']:[]),...(!end?['start']:[])]
 xml+='<duration>'+d+'</duration>'+ties.map(t=>'<tie type="'+t+'"/>').join('')+'<type>'+type[base(d)]+'</type>'+(dotted(d)?'<dot/>':'')
 if(ties.length)xml+='<notations>'+ties.map(t=>'<tied type="'+t+'"/>').join('')+'</notations>'
 xml+='</note>'
 }
 return xml+(parts.length?'</measure>':'')+'</part></score-partwise>'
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
 if(parts.length>1)warn.add('أُخذ الجزء الأول فقط من '+parts.length+' أجزاء.')
 const kid=(el,name)=>[...el.children].find(c=>c.localName===name)
 const num=(el,name)=>Number(el?.querySelector(name)?.textContent)
 const first=[...parts[0].querySelectorAll('note')].find(n=>!kid(n,'grace')&&!kid(n,'cue')&&!kid(n,'rest'))
 const voice=first?.querySelector('voice')?.textContent||'1'
 let div=1,meter=null,bar=null
 const measures=[]
 for(const m of parts[0].querySelectorAll(':scope > measure')){
  const att=kid(m,'attributes')
  if(att){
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
  const marked=new Set()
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
    if(snd?.getAttribute('fine')||/\bfine\b/i.test(words))info.fine=true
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
    let p=null
    const pitch=kid(c,'pitch')
    if(!kid(c,'rest')&&pitch){
     const i='CDEFGAB'.indexOf(pitch.querySelector('step')?.textContent)
     if(i<0)continue
     let alter=Math.round(2*Number(pitch.querySelector('alter')?.textContent||0))/2
     // Arabic scores mark half-flats in the key signature with a slashed flat that recognition reads as a flat.
     // Arabic scores put a slashed flat (half-flat) in the key signature; recognition reads it as a flat or misses it.
     // With a maqam chosen, that letter becomes half-flat unless this bar wrote its own accidental for it.
     const step=pitch.querySelector('step')?.textContent,where=step+num(pitch,'octave')
     if(kid(c,'accidental'))marked.add(where)
     else if((alter===-1||alter===0)&&opts.halfFlat?.includes(step)&&!marked.has(where)){alter=-0.5;warn.add('صُحّح دليل المقام: '+[...opts.halfFlat].map(x=>({E:'مي',B:'سي',A:'لا',D:'ري'})[x]).join(' و')+' نصف بيمول.')}
     p=12*(1+num(pitch,'octave'))+natural[i]+alter
    }else if(!kid(c,'rest'))continue
    const tieStart=[...c.querySelectorAll('tie')].some(t=>t.getAttribute('type')==='start')
    const tieStop=[...c.querySelectorAll('tie')].some(t=>t.getAttribute('type')==='stop')
    if(chord&&last?.event){
     if(p!==null&&(last.event.p===null||p>last.event.p)){last.event.p=p}
     if(chord)warn.add('النغمات المتزامنة (التآلفات) اختُصرت إلى النغمة العليا.')
     continue
    }
    const event={p,a:start/div*4,b:(start+dur)/div*4,tieStart,tieStop}
    info.events.push(event)
    last={start,event}
   }
  }
  info.len=max/div*4
  info.bar=(bar||4)*4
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
  const stop=fine>=0&&fine<=dc?fine:dc
  const later=measures.some(m=>m.ending?.some(n=>n>1))
  for(let k=0;k<=stop;k++){
   const m=measures[k]
   if(later&&m.ending&&m.ending.includes(1)&&!m.ending.some(n=>n>1))continue
   order.push(m)
  }
  warn.add(fine>=0?'نُفّذت العودة للبداية حتى «Fine».':'نُفّذت العودة للبداية.')
 }
 if(measures.some(m=>m.backward))warn.add('فُكّت علامات التكرار والأقواس فأصبحت القطعة متسلسلة كما تُعزف.')
 // Lay out the measures one after another, in sixteenths.
 const notes=[]
 let t=0,tied=false
 const push=(p,a,b)=>{
  const d=Math.round(b)-Math.round(a)
  if(d<=0)return
  if(p===null&&notes.at(-1)?.p===null)notes.at(-1).d+=d
  else notes.push({p,d})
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
   }else push(e.p,t+e.a,t+e.b)
   tied=e.tieStart
   cursor=Math.max(cursor,e.b)
  }
  if(cursor<len-0.01)push(null,t+cursor,t+len)
  t+=len
 })
 while(notes.length&&notes.at(-1).p===null)notes.pop()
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
 return {notes,beats:Math.min(16,Math.max(1,Math.round(meter||4))),bpm:Math.round(bpm),warnings:[...warn]}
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
export function mark({p,d},x,natural){
 const len=base(d)
 const dot=(x,y)=>dotted(d)?glyph('E1E7',x,y):''
 if(p===null)return glyph(({16:'E4E3',8:'E4E4',4:'E4E5',2:'E4E6',1:'E4E7'})[len],x-5,len===16?82:92)+dot(x+11,87)
 const s=spelling(p),y=122-s.line*5
 const up=y>92
 let out=''
 for(let i=122;i<=y;i+=10)out+=line(x-11,i,x+11,i)
 for(let i=62;i>=y;i-=10)out+=line(x-11,i,x+11,i)
 const alt={'-1':'E260','-0.5':'E280','0':'E261','0.5':'E282','1':'E262'}[s.alter]
 if(s.alter||natural)out+=glyph(alt,x-20,y)
 out+=glyph(len===16?'E0A2':len===8?'E0A3':'E0A4',x-6,y)
 if(len!==16){
 const sx=x+(up?5.5:-5.5),sy=y+(up?-34:34)
 out+=line(sx,y,sx,sy)
 if(len<=2)out+=glyph(len===2?(up?'E240':'E241'):(up?'E242':'E243'),sx,sy)
 }
 out+=dot(x+15,y-(s.line%2?0:5)) 
 return out
}
// A scale or short phrase as whole notes on a treble staff. act(i) adds a data-l attribute so lab buttons can play each note.
export function scaleStaff(pitches,act,caption){
 let x=70,svg=glyph('E050',6,102)
 const seen=new Map()
 for(const [i,p] of pitches.entries()){
  const s=spelling(p)
  const natural=s.alter===0&&seen.has(s.line)&&seen.get(s.line)!==0
  seen.set(s.line,s.alter)
  if(s.alter||natural)x+=12
  const name=caption?caption(p):''
  svg+='<g'+(act?' data-l="'+act(i)+'" tabindex="0" role="button" aria-label="'+name+'"':'')+'><rect x="'+(x-30)+'" y="34" width="60" height="152" rx="4"/>'+mark({p,d:16},x,natural)+(name?'<text class="caption" text-anchor="middle" x="'+x+'" y="178">'+name+'</text>':'')+'</g>'
  x+=72
 }
 const size=x+10
 const lines=Array.from({length:5},(_,i)=>line(0,72+i*10,size,72+i*10)).join('')
 return '<div class="staff" dir="ltr"><svg viewBox="0 30 '+size+' 160" width="'+size+'" height="160" xmlns="http://www.w3.org/2000/svg">'+lines+svg+'</svg></div>'
}
// A melody on one line with bar lines. Each group carries data-i with the note index so a follower can colour it.
export function lineStaff(notes,beats){
 const {parts}=timeline(notes,beats)
 let x=96,svg=glyph('E050',6,102)+'<text class="sig" x="54" y="89">'+beats+'</text><text class="sig" x="54" y="110">4</text>'
 const seen=new Map()
 for(const part of parts){
  if(part.t%(beats*4)===0){seen.clear();if(part.t){svg+=line(x-16,72,x-16,112);x+=10}}
  const s=part.p===null?null:spelling(part.p)
  const natural=s&&s.alter===0&&seen.has(s.line)&&seen.get(s.line)!==0
  if(s)seen.set(s.line,s.alter)
  if(s&&(s.alter||natural))x+=12
  svg+='<g data-i="'+part.index+'"><rect x="'+(x-24)+'" y="34" width="48" height="120" rx="4"/>'+mark(part,x,natural)+'</g>'
  x+=34+part.d*4
 }
 const size=x+10
 const lines=Array.from({length:5},(_,i)=>line(0,72+i*10,size,72+i*10)).join('')
 return '<svg viewBox="0 30 '+size+' 130" width="'+size+'" height="130" xmlns="http://www.w3.org/2000/svg">'+lines+svg+line(size-2,72,size-2,112)+'</svg>'
}
