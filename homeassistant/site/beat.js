export const countBars=()=>Math.min(8,Math.max(0,Math.round(Number(localStorage.getItem('watar-count-bars')??2)||0)))
export function delayControl(id){
 const bars=countBars()
 return '<label class="delayControl">العدّ التمهيدي <select id="'+id+'">'+Array.from({length:9},(_,i)=>'<option value="'+i+'" '+(i===bars?'selected':'')+'>'+(['بدون','مازورة','مازورتان'][i]||i+' مازورات')+'</option>').join('')+'</select></label>'
}
export function saveDelay(input){
 localStorage.setItem('watar-count-bars',input.value)
 for(const field of document.querySelectorAll('.delayControl select'))field.value=input.value
}
export const rhythms=[
['المقسوم',4,4,'DT-TD-T-','اعزف مع الدم على الأولى والثالثة.'],
['البلدي',4,4,'DD-TD-T-','لاحظ ضربتي الدم في البداية.'],
['الصعيدي',4,4,'DT-DD-T-','ركّز على الدم المتتالية في الوسط.'],
['الملفوف',2,4,'D--T--T-','عدّ التقسيمات في مجموعات ٣ ثم ٣ ثم ٢.'],
['الفالس',3,4,'DTT','شدّد النبضة الأولى وخفّف التاليتين.'],
['السماعي الثقيل',10,8,'D-T--DDT--','قسّم الدورة إلى ٣ ثم ٢ ثم ٢ ثم ٣.'],
['الوحدة',4,4,'D--T--T-','حافظ على طول السكتات بعد الدم.'],
['الوحدة الكبيرة',8,4,'D-----T---T-T---','عدّ ثماني نبضات ببطء.'],
['المصمودي الكبير',8,4,'D-D---T-D---T-T-','ابدأ بدمّين واضحين.'],
['المصمودي الصغير',4,4,'DD-TD-TT','قارن هذه الصيغة المزخرفة بالبلدي.'],
['الأقصاق',9,8,'D-T-D-T--','عدّ ٢ ثم ٢ ثم ٢ ثم ٣.'],
['الجورجينا',10,8,'D--T--D-T-','قسّمها ٣ ثم ٣ ثم ٢ ثم ٢.'],
['الخبيتي',4,4,'D-TD-TT-','صفّق مع التك ثم اعزف مع الدم.'],
['الرومبا',4,4,'D--TD-T-','حافظ على النبض أثناء الضربات المتأخرة.']]
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export const interval=(bpm,sub)=>60/bpm/sub
export function hit(p,k,bar){
 const beat=Math.floor(k/p.sub)
 if(bar<0)return k%p.sub?'':beat?'n':'a'
 if(p.gap&&bar% (p.gap+1)===p.gap)return ''
 if(p.pattern)return p.pattern[k]
 if(p.acc[beat]==='-')return ''
 return k%p.sub?'s':p.acc[beat]
}
export function sound(ctx,bus,t,kind,voice){
 if(!kind||kind==='-')return
 const drum='DT'.includes(kind)||voice===2
 const bass=kind==='D'||(voice===2&&kind==='a')
 const f=drum?(bass?145:530):[950,560][voice]*(kind==='a'?1.55:kind==='s'?.76:1)
 const len=drum?(bass?.28:.1):.047
 const amp=kind==='s'?.11:kind==='n'?.32:.55
 for(const [ratio,vol] of drum?[[1,1],[1.58,.33],[2.63,.21],[4.27,.09]]:[[1,1],[2,.14]]){
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type=voice===1&&!drum?'triangle':'sine'
 o.frequency.setValueAtTime(f*ratio*1.24,t)
 o.frequency.exponentialRampToValueAtTime(f*ratio,t+.012)
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp*vol,t+.001)
 g.gain.exponentialRampToValueAtTime(.0001,t+len/Math.sqrt(ratio))
 o.connect(g).connect(bus);o.start(t);o.stop(t+len+.01)
 }
}

