export function coach(state,data,date,total){
 const days=Object.keys(state.logs)
 const sum=n=>Array.from({length:n},(_,i)=>total(state.logs[date(-i)]||{})).reduce((a,b)=>a+b,0)
 const active=days.filter(d=>total(state.logs[d])>=60)
 const week=active.filter(d=>d>=date(-6)).length
 const solved=data.results.filter(r=>r.ok).length
 const skills=[...new Set(data.results.map(r=>r.skill))].map(skill=>{
 const a=data.results.filter(r=>r.skill===skill).slice(-10)
 return {skill,n:a.length,rate:a.filter(r=>r.ok).length/a.length}
 }).sort((a,b)=>a.rate-b.rate)
 const weak=skills.find(x=>x.rate<.8)
 const tips={'Intervals':'Hold C and compare a quarter tone with a semitone. Sing the second note before answering.','Maqam jins':'Compare the first four degrees of Kurd and Hijaz on the same tonic. Listen to the third degree.','Higher or lower?':'Sing the first note and follow the direction of the next one.','Note relative to C':'Sing C, D, E. Repeat without looking at the oud.','Playing by ear':'Start with two notes. Repeat slowly and add a note after three successful attempts.'}
 const awards=[[active.length>=1,'First minute'],[week===7,'Seven-day streak'],[state.done.length>=8,'Basics complete'],[solved>=10,'Ten correct answers'],[data.songs.some(s=>s.done.length===s.parts.length),'Song complete'],[sum(30)>=3600,'One hour in a month']]
 return '<h2>Daily suggestion</h2><p>'+(weak?'In '+weak.skill+' Accuracy '+Math.round(weak.rate*100)+'% over the last '+weak.n+' attempts. '+tips[weak.skill]:skills.length?'Try a longer phrase by ear and recall it tomorrow.':'Start with five ear training questions to see what to review.')+'</p><button data-a="train'+(weak?.skill==='Playing by ear'?4:3)+'">Start practice →</button><h2>Weekly challenge</h2><progress max="7" value="'+week+'"></progress><small>'+week+' of 7 days with at least one minute of practice this week</small><p>Last 30 days · '+Math.floor(sum(30)/60)+' min<br>Last year · '+Math.floor(sum(365)/60)+' min</p><h2>Achievements</h2>'+awards.map(([earned,title])=>'<p>'+(earned?'✓ ':'○ ')+title+'</p>').join('')
}

