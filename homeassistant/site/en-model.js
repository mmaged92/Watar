export const names=['Picking','Rhythm','Maqamat','Ear training','Playing by ear','Sight-reading']
export const levels=['Beginner','Advanced beginner','Intermediate','Upper intermediate','Advanced','Professional']
                                                   
export function plan(minutes       ,goal       ,log    ){
 const weights=names.map((_,i)=>2+Number(i===goal)*2+Number(log[i]?.r===1))
 const sum=weights.reduce((a,b)=>a+b)
 let left=minutes
 const out=weights.map(w=>{const n=Math.floor((minutes-6)*w/sum)+1;left-=n;return n})
 for(let i=0;i<left;i++)out[(goal+i)%6]++
 return out.map(n=>60*n)
}
                                                      
export const duration=(x              )=>Number(x.minutes)||5

// Keep the first waiting exercise in order, then find the fullest whole-exercise fit.
// Each entry is used at most once. Earlier entries win ties.
function fill                         (items    ,limit       ){
 const fits      =Array(limit+1)
 fits[0]=[]
 for(const x of items){
  const cost=duration(x)
  for(let m=limit;m>=cost;m--){
   if(!fits[m]&&fits[m-cost])fits[m]=[...fits[m-cost],x]
  }
  if(fits[limit])break
 }
 return fits.filter(Boolean).at(-1) 
}
export function practiceCycle                         (pool    ,budget       ,day       ,anchor       ){
 const pinned=pool.filter(x=>x.everyDay)
 const room=budget-pinned.reduce((sum,x)=>sum+duration(x),0)
 const rotating=pool.filter(x=>!x.everyDay&&duration(x)<=room)
 let pending=rotating.slice()
 const groups      =[]
 while(pending.length){
  const first=pending[0]
  const rest=room-duration(first)
  const waiting=new Set(pending)
  const candidates=pending.slice(1).concat(rotating.filter(x=>!waiting.has(x)))
  const chosen=[first,...fill(candidates,rest)]
  groups.push([...pinned,...chosen])
  const used=new Set(chosen)
  pending=pending.filter(x=>!used.has(x))
 }
 if(!groups.length)groups.push(pinned)
 // Calendar dates keep the cycle aligned across daylight saving changes.
 const elapsed=(Date.parse(day)-Date.parse(anchor))/86400000
 const current=((elapsed%groups.length)+groups.length)%groups.length
 return {groups,current,today:groups[current]}
}
export function total(log    ){return Object.values(log).reduce((a,b)=>a+b.s,0)}
export function date(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
