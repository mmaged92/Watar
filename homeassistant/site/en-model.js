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
// Compare calendar dates, so crossing a daylight-saving boundary still advances one day.
export function rotationIndex(size       ,day       ,anchor       ){
 const groups=Math.max(1,Math.ceil(size/3))
 const elapsed=(Date.parse(day)-Date.parse(anchor))/86400000
 return ((elapsed%groups)+groups)%groups
}
export function rotate   (pool    ,day       ,anchor       ,daily               =()=>false){
 const start=rotationIndex(pool.length,day,anchor)*3
 const group=pool.slice(start,start+3)
 return [...pool.filter(daily),...group.filter(x=>!daily(x))]
}
export function total(log    ){return Object.values(log).reduce((a,b)=>a+b.s,0)}
export function date(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
