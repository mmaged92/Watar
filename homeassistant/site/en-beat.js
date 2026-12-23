export const countBars=()=>Math.min(8,Math.max(0,Math.round(Number(localStorage.getItem('watar-count-bars')??2)||0)))
export function delayControl(id){
 const bars=countBars()
 return '<label class="delayControl">Count-in <select id="'+id+'">'+Array.from({length:9},(_,i)=>'<option value="'+i+'" '+(i===bars?'selected':'')+'>'+(['None','1 bar','2 bars'][i]||i+' bars')+'</option>').join('')+'</select></label>'
}
export function saveDelay(input){
 localStorage.setItem('watar-count-bars',input.value)
 for(const field of document.querySelectorAll('.delayControl select'))field.value=input.value
}
export const rhythms=[
['Maqsum',4,4,'DT-TD-T-','Play with the dum on beats one and three.'],
['Baladi',4,4,'DD-TD-T-','Notice the two opening dum strokes.'],
['Saidi',4,4,'DT-DD-T-','Focus on the consecutive dum strokes in the middle.'],
['Malfuf',2,4,'D--T--T-','Count subdivisions in groups of 3, 3, 2.'],
['Waltz',3,4,'DTT','Accent beat one and soften the next two.'],
['Samai Thaqil',10,8,'D-T--DDT--','Group the cycle as 3, 2, 2, 3.'],
['Wahda',4,4,'D--T--T-','Keep the full rests after the dum.'],
['Wahda Kabira',8,4,'D-----T---T-T---','Count eight slow beats.'],
['Masmudi Kabir',8,4,'D-D---T-D---T-T-','Start with two clear dum strokes.'],
['Masmudi Saghir',4,4,'DD-TD-TT','Compare this decorated pattern with Baladi.'],
['Aksak',9,8,'D-T-D-T--','Count 2, 2, 2, 3.'],
['Jurjina',10,8,'D--T--D-T-','Group as 3, 3, 2, 2.'],
['Khabiti',4,4,'D-TD-TT-','Clap the tak and play the dum.'],
['Rumba',4,4,'D--TD-T-','Keep the pulse through the delayed strokes.']]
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

