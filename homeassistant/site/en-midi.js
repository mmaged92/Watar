// Single melody with a two-semitone pitch bend range, 480 ticks per quarter.
function vl(n){
 const bytes=[n&127]
 while(n>>=7)bytes.unshift((n&127)|128)
 return bytes
}
export function midiFile(notes,beats,bpm){
 const us=Math.round(60000000/bpm)
 const track=[0,255,81,3,us>>16,(us>>8)&255,us&255,0,255,88,4,beats,2,24,8]
 for(const [cc,v] of [[101,0],[100,0],[6,2],[38,0],[101,127],[100,127]])track.push(0,176,cc,v)
 let delay=0
 for(const {p,d} of notes){
 if(p===null){delay+=d*120;continue}
 const n=Math.floor(p)
 track.push(...vl(delay),224,0,n===p?64:80,0,144,n,90,...vl(d*120),128,n,0)
 delay=0
 }
 track.push(...vl(delay),224,0,64,0,255,47,0)
 const size=track.length
 return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,size>>>24,size>>>16,size>>>8,size,...track])
}
export function readMidi(bytes){
 let i=0
 const fail=()=>{throw Error('Use a single melody MIDI file with constant meter and tempo.')}
 const next=()=>i<bytes.length?bytes[i++]:fail()
 const word=()=>next()*256+next()
 const long=()=>word()*65536+word()
 function variable(){
 let n=0
 for(let j=0;j<4;j++){const b=next();n=n*128+(b&127);if(b<128)return n}
 fail()
 }
 if(long()!==0x4d546864||long()!==6||word()>1)fail()
 const tracks=word(),division=word()
 if(!division||division>=32768||!tracks||tracks>128)fail()
 let bpm,beats,events=[],endTime=0
 for(let tr=0;tr<tracks;tr++){
 if(long()!==0x4d54726b)fail()
 const end=long()+i
 if(end>bytes.length)fail()
 let t=0,running=0,active=null
 const bend=Array(16).fill(0)
 while(i<end){
 t+=variable()
 let s=next()
 if(s<128){if(!running)fail();i--;s=running}
 if(s===255){
 const type=next(),len=variable()
 if(type===81&&len===3){
 const v=Math.round(60000000/(next()*65536+word()))
 if(v<30||v>200||bpm&&v!==bpm)fail()
 bpm=v
 }else if(type===88&&len===4){
 const n=next()
 if(next()!==2||n<1||n>16||beats&&n!==beats)fail()
 beats=n;i+=2
 }else i+=len
 continue
 }
 if(s===240||s===247){const len=variable();i+=len;running=0;continue}
 if(s>=240)fail()
 running=s
 const op=s>>4,ch=s&15,a=next(),b=op===12||op===13?0:next()
 if(a>127||b>127)fail()
 if(op===14){
 if(active)fail()
 bend[ch]=(128*b+a-8192)/4096
 if(!Number.isInteger(bend[ch]*2))fail()
 }
 if(op===9&&b){
 if(active||ch===9||a+bend[ch]<36||a+bend[ch]>84)fail()
 active={t,p:a+bend[ch],ch,a}
 }else if(op===8||op===9){
 if(!active||active.ch!==ch||active.a!==a)fail()
 events.push({...active,end:t});active=null
 }
 }
 if(active||i!==end)fail()
 endTime=Math.max(t,endTime)
 }
 if(!events.length||events.length>1500)fail()
 events.sort((a,b)=>a.t-b.t)
 let last=0
 const notes=[]
 function add(p,ticks){
 const d=ticks*4/division
 if(!Number.isInteger(d)||d<=0||d>256)throw Error('Choose music on a sixteenth-note grid or slower.')
 notes.push({p,d})
 }
 for(const e of events){
 if(e.t!==last)add(null,e.t-last)
 add(e.p,e.end-e.t);last=e.end
 }
 if(endTime>last)add(null,endTime-last)
 return {notes,beats:beats||4,bpm:bpm||120}
}
