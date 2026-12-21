import {editor} from './editor.js'
let pdfView
import {label,hz,detect,cents} from './music.js'
import {sound} from './beat.js'
let urls=[],rec,tracks,timer,ctx,version=0
export function closeWorkspace(){
 pdfView?.close();pdfView=null;version++;if(rec?.state==='recording')rec.stop()
 tracks?.getTracks().forEach(t=>t.stop());clearInterval(timer)
 ctx?.close();ctx=null
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
}
function url(f){let u=URL.createObjectURL(f);urls.push(u);return u}
export function workspace(tab,el,{data,save,esc,play,silence}){
 const ticket=version
 const $=s=>el.querySelector(s)
 const add=html=>el.insertAdjacentHTML('beforeend',html)
 const button=(id,title)=>'<button type="button" data-w="'+id+'">'+title+'</button>'
 const opts=arr=>arr.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')
 const bpm='<label>نبضات في الدقيقة<input type="number" min="30" max="200" value="80" id="tempo"></label>'
 const tempo=()=>Math.min(200,Math.max(30,+$('#tempo').value||80))
 if(tab===5)pdfView=editor(el,data,save,bpm,tempo)
 if(tab===7){
 add('<p>يبقى التسجيل في هذه الصفحة. احفظه قبل المغادرة.</p><label class="integration"><input id="video" type="checkbox">تسجيل الفيديو مع الصوت</label>'+bpm+'<label class="integration"><input id="clicks" type="checkbox">نقر أثناء التسجيل · استخدم سماعات</label>'+button('start','تسجيل')+button('finish','إنهاء التسجيل')+'<p role="status"></p><video playsinline controls></video><div id="download"></div><div id="analysis"></div>')
 const status=t=>$('[role=status]').textContent=t
 let busy=false
 el.onclick=async e=>{
 const a=e.target.dataset.w
 if(a==='finish'&&rec?.state==='recording'){rec.stop();tracks.getTracks().forEach(t=>t.stop());clearInterval(timer);ctx?.close();ctx=null;return}
 if(a!=='start'||busy)return
 busy=true
 try{
 const video=$('#video').checked,clicks=$('#clicks').checked,step=60/tempo()
 const s=await navigator.mediaDevices.getUserMedia({audio:true,video})
 if(version!==ticket){s.getTracks().forEach(t=>t.stop());return}
 tracks=s;rec=new MediaRecorder(s)
 const chunks=[],player=$('video')
 player.srcObject=s;player.muted=true;player.play().catch(()=>{})
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 rec.onstop=async()=>{
 if(ticket!==version)return
 const blob=new Blob(chunks,{type:rec.mimeType}),u=url(blob)
 player.srcObject=null;player.muted=false;player.src=u
 $('#download').innerHTML='<a download="watar.'+(blob.type.includes('mp4')?'mp4':'webm')+'" href="'+u+'">حفظ التسجيل</a>'
 status('انتهى التسجيل')
 const engine=new AudioContext()
 try{
 const buffer=await engine.decodeAudioData(await blob.arrayBuffer())
 const x=buffer.getChannelData(0),rate=buffer.sampleRate
 const attacks=[],pitches=[]
 let prev=0
 for(let i=0;i<x.length;i+=Math.round(rate*.01)){
 let sum=0
 for(let j=i;j<Math.min(x.length,i+Math.round(rate*.01));j++)sum+=x[j]*x[j]
 const rms=Math.sqrt(sum/(rate*.01))
 if(rms>.025&&rms>prev*2.3&&i/rate-(attacks.at(-1)??-1)>.13)attacks.push(i/rate)
 prev=.8*prev+.2*rms
 if(i% (Math.round(rate*.01)*25)===0&&i+4096<x.length&&pitches.length<200){
 const r=detect(x.subarray(i,i+4096),rate)
 if(r)pitches.push(r.f)
 }
 }
 if(ticket!==version)return
 const errors=attacks.slice(1).map(t=>Math.abs((t-attacks[0])/step-Math.round((t-attacks[0])/step))*step)
 $('#analysis').textContent='بدايات صوتية مرصودة: '+attacks.length+' · '+(errors.length>=3?'متوسط البعد عن أقرب نبضة من أول ضربة: '+Math.round(1000*errors.reduce((a,b)=>a+b,0)/errors.length)+' مللي ثانية. تقدير يفترض ضربة على كل نبضة دون معايرة التأخير.':'الضربات لا تكفي لتقدير التوقيت.')+' '+(pitches.length?'عيّنات التردد بالهرتز: '+pitches.slice(0,16).map(Math.round).join('، '):'')
 }catch{if(ticket===version)$('#analysis').textContent='تعذّر تحليل صيغة التسجيل.'}finally{engine.close();busy=false}
 }
 rec.start();status('جارٍ التسجيل…');$('#download').textContent='';$('#analysis').textContent=''
 if(clicks){ctx=new AudioContext();await ctx.resume();if(ticket!==version||!ctx)return;let next=ctx.currentTime+.06;timer=setInterval(()=>{if(next<ctx.currentTime)next=ctx.currentTime+.02;while(next<ctx.currentTime+.12){sound(ctx,ctx.destination,next,'n',0);next+=step}},25)}
 }catch{busy=false;tracks?.getTracks().forEach(t=>t.stop());status('تعذّر التسجيل. تحقّق من الإذن ودعم المتصفح.')}
 }
 }
 if(tab===8){
 add('<label>اسم الأغنية<input id="song"></label><label>الفنان والمقام والإيقاع<input id="meta"></label><label>أسماء المقاطع مفصولة بفاصلة<input id="parts" placeholder="المقدمة، المذهب، اللازمة"></label><label>رابط يوتيوب اختياري<input type="url" id="link"></label>'+button('song','أضف إلى مكتبتي')+'<div id="songs"></div><h2>تكرار جملة بالسماع</h2><label>افتح تسجيلاً محلياً<input type="file" id="file" accept="audio/*,video/*"></label><audio controls></audio><label>سرعة التشغيل<select id="rate">'+[.25,.5,.75,1,1.25,1.5].map(x=>'<option '+(x===1?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+button('from','بداية الجملة')+button('to','نهاية الجملة')+button('clear','إلغاء التكرار')+'<p id="loop"></p>')
 const draw=()=>{$('#songs').innerHTML=data.songs.map((s,i)=>'<h2>'+esc(s.title)+'</h2><small>'+esc(s.meta)+'</small>'+(s.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(s.link)+'">استمع على يوتيوب</a>':'')+'<progress value="'+s.done.length+'" max="'+s.parts.length+'"></progress>'+s.parts.map((v,j)=>button('part'+i+'-'+j,(s.done.includes(j)?'✓ ':'○ ')+esc(v))).join('')).join('')}
 draw()
 let from=0,to=0
 const audio=$('audio')
 $('#file').onchange=e=>{const f=e.target.files[0];if(f){audio.src=url(f);audio.playbackRate=+$('#rate').value;from=to=0;$('#loop').textContent=''}}
 $('#rate').onchange=e=>audio.playbackRate=+e.target.value
 timer=setInterval(()=>{if(to>from&&!audio.paused&&audio.currentTime>=to)audio.currentTime=from},25)
 el.onclick=e=>{
 const a=e.target.dataset.w;if(!a)return
 if(a==='song'){
 const title=$('#song').value.trim(),link=$('#link').value.trim()
 if(!title)return $('#song').focus()
 if(link&&!/^https:\/\/(?:(?:www\.|music\.)?youtube\.com|youtu\.be)\//i.test(link)){alert('أدخل رابط يوتيوب صالحاً');return}
 data.songs.push({title,meta:$('#meta').value,link,parts:($('#parts').value.trim()||'الأغنية كاملة').split(/[،,]/),done:[]})
 for(const id of ['song','meta','link','parts'])$('#'+id).value=''
 save();draw()
 }
 if(a.startsWith('part')){
 const [i,j]=a.slice(4).split('-').map(Number),s=data.songs[i]
 s.done=s.done.includes(j)?s.done.filter(n=>n!==j):[...s.done,j];save();draw()
 }
 if(a==='from')from=audio.currentTime
 if(a==='to')to=audio.currentTime
 if(a==='clear')from=to=0
 $('#loop').textContent=from.toFixed(2)+' — '+to.toFixed(2)+(to>from?' · تكرار':'')
 }
 }
}



