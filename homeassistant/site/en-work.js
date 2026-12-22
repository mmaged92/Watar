import {editor} from './en-editor.js'
let pdfView
import {label,hz,detect,cents} from './en-music.js'
import {sound} from './en-beat.js'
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
 const bpm='<label>BPM<input type="number" min="30" max="200" value="80" id="tempo"></label>'
 const tempo=()=>Math.min(200,Math.max(30,+$('#tempo').value||80))
 if(tab===5)pdfView=editor(el,data,save,bpm,tempo)
 if(tab===7){
 add('<p>Recording stays on this page. Save it before leaving.</p><label class="integration"><input id="video" type="checkbox">Include video</label>'+bpm+'<label class="integration"><input id="clicks" type="checkbox">Click while recording · Use headphones</label>'+button('start','Record')+button('finish','Finish recording')+'<p role="status"></p><video playsinline controls></video><div id="download"></div><div id="analysis"></div>')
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
 $('#download').innerHTML='<a download="watar.'+(blob.type.includes('mp4')?'mp4':'webm')+'" href="'+u+'">Save recording</a>'
 status('Recording finished')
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
 $('#analysis').textContent='Detected onsets: '+attacks.length+' · '+(errors.length>=3?'Average distance to nearest beat from first stroke: '+Math.round(1000*errors.reduce((a,b)=>a+b,0)/errors.length)+' ms. Estimate assumes one stroke per beat without latency correction.':'Too few strokes to estimate timing.')+' '+(pitches.length?'Frequency samples in Hz: '+pitches.slice(0,16).map(Math.round).join(', '):'')
 }catch{if(ticket===version)$('#analysis').textContent='Unsupported recording format.'}finally{engine.close();busy=false}
 }
 rec.start();status('Recording…');$('#download').textContent='';$('#analysis').textContent=''
 if(clicks){ctx=new AudioContext();await ctx.resume();if(ticket!==version||!ctx)return;let next=ctx.currentTime+.06;timer=setInterval(()=>{if(next<ctx.currentTime)next=ctx.currentTime+.02;while(next<ctx.currentTime+.12){sound(ctx,ctx.destination,next,'n',0);next+=step}},25)}
 }catch{busy=false;tracks?.getTracks().forEach(t=>t.stop());status('Could not record. Check permission and browser support.')}
 }
 }
 if(tab===8){
 add('<label>Song name<input id="song"></label><label>Artist, maqam and rhythm<input id="meta"></label><label>Comma-separated section names<input id="parts" placeholder="Intro, verse, chorus"></label><label>Optional YouTube link<input type="url" id="link"></label>'+button('song','Add to library')+'<div id="songs"></div><h2>Loop a phrase by ear</h2><label>Open local audio<input type="file" id="file" accept="audio/*,video/*"></label><audio controls></audio><label>Playback speed<select id="rate">'+[.25,.5,.75,1,1.25,1.5].map(x=>'<option '+(x===1?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+button('from','Phrase start')+button('to','Phrase end')+button('clear','Stop looping')+'<p id="loop"></p>')
 const draw=()=>{$('#songs').innerHTML=data.songs.map((s,i)=>'<h2>'+esc(s.title)+'</h2><small>'+esc(s.meta)+'</small>'+(s.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(s.link)+'">Listen on YouTube</a>':'')+'<progress value="'+s.done.length+'" max="'+s.parts.length+'"></progress>'+s.parts.map((v,j)=>button('part'+i+'-'+j,(s.done.includes(j)?'✓ ':'○ ')+esc(v))).join('')).join('')}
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
 if(link&&!/^https:\/\/(?:(?:www\.|music\.)?youtube\.com|youtu\.be)\//i.test(link)){alert('Enter a valid YouTube link');return}
 data.songs.push({title,meta:$('#meta').value,link,parts:($('#parts').value.trim()||'Full song').split(/[,,]/),done:[]})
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
 $('#loop').textContent=from.toFixed(2)+' — '+to.toFixed(2)+(to>from?' · Loop':'')
 }
 }
}



