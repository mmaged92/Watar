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
 const tips={'المسافات':'ثبّت دو ثم قارن ربع التون بنصف التون. غنِّ النغمة الثانية قبل اختيار الجواب.','جنس المقام':'قارن أول أربع درجات من الكرد والحجاز من نفس القرار. انتبه إلى الدرجة الثالثة.','أعلى أم أخفض؟':'كرّر الصوت الأول بصوتك ثم تتبّع اتجاه النغمة التالية.','نغمة بالنسبة إلى دو':'غنّ دو ثم ري ثم مي. أعد الاختبار من دون النظر إلى العود.','العزف بالسماع':'ابدأ بنغمتين. أعدهما ببطء، ثم زد نغمة عند نجاح ثلاث محاولات.'}
 const awards=[[active.length>=1,'أول دقيقة'],[week===7,'أسبوع متواصل'],[state.done.length>=8,'إتمام الأساسيات'],[solved>=10,'عشر إجابات صحيحة'],[data.songs.some(s=>s.done.length===s.parts.length),'أغنية مكتملة'],[sum(30)>=3600,'ساعة في شهر']]
 return '<h2>اقتراح اليوم</h2><p>'+(weak?'في '+weak.skill+' أجبت بدقّة '+Math.round(weak.rate*100)+'٪ خلال آخر '+weak.n+' محاولات. '+tips[weak.skill]:skills.length?'جرّب جملة أطول بالسماع، وراجعها غداً من الذاكرة.':'ابدأ بخمسة أسئلة في تدريب الأذن لتحديد ما تحتاج إلى مراجعته.')+'</p><button data-a="train'+(weak?.skill==='العزف بالسماع'?4:3)+'">ابدأ التمرين ←</button><h2>تحدّي الأسبوع</h2><progress max="7" value="'+week+'"></progress><small>'+week+' من ٧ أيام بدقيقة تدريب على الأقل خلال آخر أسبوع</small><p>آخر ٣٠ يوماً · '+Math.floor(sum(30)/60)+' دقيقة<br>آخر سنة · '+Math.floor(sum(365)/60)+' دقيقة</p><h2>الإنجازات</h2>'+awards.map(([earned,title])=>'<p>'+(earned?'✓ ':'○ ')+title+'</p>').join('')
}

