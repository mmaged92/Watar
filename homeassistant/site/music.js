export const notes='دو|دو نصف دييز|دو دييز|ري نصف بيمول|ري|ري نصف دييز|مي بيمول|مي نصف بيمول|مي|مي نصف دييز|فا|فا نصف دييز|فا دييز|صول نصف بيمول|صول|صول نصف دييز|لا بيمول|لا نصف بيمول|لا|لا نصف دييز|سي بيمول|سي نصف بيمول|سي|سي نصف دييز'.split('|')
export const label=n=>notes[(Math.round(n*2)%24+24)%24]+' '+(Math.floor(n/12)-1)
export const hz=(n,a=440)=>a*2**((n-69)/12)
export const cents=(f,target)=>1200*Math.log2(f/target)
export function detect(x,rate){
 let energy=0
 for(const v of x)energy+=v*v
 if(energy/x.length<.000015)return null
 const size=Math.floor(x.length/2),max=Math.min(size-1,Math.ceil(rate/55)),d=new Float32Array(max+1)
 let sum=0,best=0
 for(let lag=1;lag<=max;lag++){
 let s=0
 for(let j=0;j<size;j+=2){const a=x[j]-x[j+lag];s+=a*a}
 sum+=s;d[lag]=sum?s*lag/sum:1
 if(lag>rate/1100&&lag>2&&d[lag-1]<.15&&d[lag]>d[lag-1]){best=lag-1;break}
 }
 if(!best)return null
 const l=d[best-1],m=d[best],r=d[best+1]
 return {f:rate/(best+.5*(l-r)/(l+r-2*m||1)),confidence:1-m}
}
export const scales=[
['راست',60,[0,4,7,10,14,18,21,24],'راست','اصعد إلى الدرجة الثالثة المحايدة ثم استقر على القرار.'],
['بياتي',62,[0,3,6,10,14,16,20,24],'بياتي','ركّز على الثانية بين الصغيرة والكبيرة.'],
['حجاز',62,[0,2,8,10,14,16,20,24],'حجاز','استمع إلى القفزة بين الثانية والثالثة.'],
['كرد',62,[0,2,6,10,14,16,20,24],'كرد','قارن الثالثة بثالثة الحجاز من نفس القرار.'],
['نهاوند',60,[0,4,6,10,14,16,20,24],'نهاوند','هذه صيغة من دون الحسّاس. جرّب العودة من الخامسة إلى القرار.'],
['عجم',60,[0,4,8,10,14,18,22,24],'عجم','قارن الثالثة الكبيرة بثالثة النهاوند.'],
['صبا',62,[0,3,6,8,14,16,20,22],'صبا','لاحظ انخفاض الرابعة عن البياتي. يعرض المثال امتداداً لا ينتهي بجواب القرار.'],
['سيكاه',63.5,[0,3,7,11,14,17,21,24],'سيكاه','ابدأ من مي نصف بيمول واستقر عليها بعد المرور بفا وصول.']]
export const scoreNotes=(s,root=s[1])=>s[2].map(q=>root+q/2)
export const phrases=[[0,1,2,1,0],[0,2,3,2,1,0],[0,1,2,3,4,3,2,0],[2,1,0,1,3,2,1,0]]


// Confirm a sustained note before updating the needle during loudspeaker bleed.
// Use the audio clock, so microphone frame timing survives main-thread stalls.
export function tunerFilter(){
 let first=0,last=-Infinity,reference=0
 return (pitch,time,clickUntil,drumUntil)=>{
  if(!pitch||pitch.confidence<=.85){reference=0;return null}
  if(!reference||time-last>.06||Math.abs(cents(pitch.f,reference))>25){
   first=time
   reference=pitch.f
  }
  last=time
  // Require longer confirmation for the actual oscillator frequencies and
  // their subharmonics. A sustained instrument at the same pitch still passes.
  const matches=f=>Math.abs(cents(pitch.f*Math.max(1,Math.round(f/pitch.f)),f))<55
  const drum=time<=drumUntil&&[145,229.1,383,619].some(matches)
  const click=[950,1472.5,722,530].some(matches)
  const hold=time>clickUntil ? 0 : drum ? .22 : click ? .12 : .065
  return time-first>=hold?pitch:null
 }
}
