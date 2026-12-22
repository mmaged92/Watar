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
export function readXML(text){
 const doc=new DOMParser().parseFromString(text,'application/xml')
 if(doc.querySelector('parsererror,backup,forward,chord,grace,unpitched,repeat,transpose')||doc.documentElement.localName!=='score-partwise'||doc.querySelectorAll('part').length!==1)throw Error('يلزم ملف غير مضغوط للحن واحد بلا تآلفات أو تكرارات.')
 const notes=[]
 let div=0,beats=0,tied=false
 for(const m of doc.querySelectorAll('part > measure')){
 const time=m.querySelector('time')
 if(time){
 const n=Number(time.querySelector('beats')?.textContent)
 if((beats&&beats!==n)||+time.querySelector('beat-type')?.textContent!==4||!Number.isInteger(n)||n<1||n>16)throw Error('يلزم ميزان ثابت بوحدة السوداء.')
 beats=n
 }
 if(m.querySelector('divisions'))div=+m.querySelector('divisions').textContent
 for(const n of m.querySelectorAll(':scope > note')){
 const d=4*Number(n.querySelector('duration')?.textContent)/div
 if(!Number.isInteger(d)||d<1||d>64)throw Error('القيم الزمنية يجب أن تكون مضاعفات ذات السنّين.')
 let p=null
 if(!n.querySelector('rest')){
 const i='CDEFGAB'.indexOf(n.querySelector('step')?.textContent)
 p=12*(1+Number(n.querySelector('octave')?.textContent))+natural[i]+Number(n.querySelector('alter')?.textContent||0)
 if(!Number.isInteger(p*2)||p<36||p>84)throw Error('النغمة خارج المجال المدعوم.')
 }
 if(tied&&notes.at(-1)?.p===p&&n.querySelector('tie[type="stop"]'))notes.at(-1).d+=d
 else notes.push({p,d})
 tied=!!n.querySelector('tie[type="start"]')
 }
 }
 if(!notes.length||notes.length>1500)throw Error('اختر لحناً بين نغمة واحدة و١٥٠٠ نغمة.')
 return {notes,beats:beats||4,bpm:Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo'))}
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
