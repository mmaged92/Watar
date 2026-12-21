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
