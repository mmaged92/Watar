import {sound} from './en-beat.js'
export function sheet(el,tempo,stopScore){
 let task,context,clock,frame,marks=[],key='',session=0
 const get=id=>el.querySelector('#'+id)
 const area=get('sheet')
 area.innerHTML='<p>Open the score and tap each beat in order on the page. Positions are saved on this device. Reopen the same file to restore them.</p><div id="pdfTools" hidden><label>Beats per bar<input id="perBar" type="number" min="1" max="16" value="4"></label><button id="follow">Start following</button><button id="pdfStop">Stop</button><button id="undo">Undo last beat</button><label class="integration"><input type="checkbox" id="repeatPdf">Loop</label></div><p id="message"></p><div id="pages"></div>'
 const message=t=>get('message').textContent=t
 function stop(){
 clearInterval(clock);cancelAnimationFrame(frame)
 context?.close();context=null
 area.querySelector('.cursor')?.remove()
 }
 function close(){session++;stop();task?.destroy();task=null}
 function draw(){
 area.querySelectorAll('.mark').forEach(m=>m.remove())
 marks.forEach(([page,x,y],i)=>{
 const m=document.createElement('span')
 m.className='mark';m.style.left=x+'%';m.style.top=y+'%';m.textContent=i+1
 get('pages').children[page]?.append(m)
 })
 message('Selected beats: '+marks.length)
 }
 function update(){stop();localStorage.setItem(key,JSON.stringify(marks));draw()}
 get('undo').onclick=()=>{marks.pop();update()}
 get('pdfStop').onclick=stop
 get('pdf').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 close();stopScore()
 const current=session
 get('pages').replaceChildren();get('pdfTools').hidden=true;message('Opening score…')
 try{
 const lib=await import('./pdf.js')
 lib.GlobalWorkerOptions.workerSrc='./pdf.worker.js'
 const bytes=await f.arrayBuffer()
 if(current!==session)return
 task=lib.getDocument({data:bytes,isEvalSupported:false})
 const pdf=await task.promise
 if(current!==session)return
 key='watarSheet:'+pdf.fingerprints[0]
 marks=JSON.parse(localStorage.getItem(key)||'[]')
 for(let i=0;i<pdf.numPages;i++){
 const page=await pdf.getPage(i+1)
 if(current!==session)return
 const base=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(1300/base.width,1900/base.height)})
 const wrap=document.createElement('div'),c=document.createElement('canvas')
 c.width=viewport.width;c.height=viewport.height
 wrap.className='paper';wrap.append(c);get('pages').append(wrap)
 await page.render({canvasContext:c.getContext('2d'),viewport}).promise
 if(current!==session)return
 wrap.onclick=e=>{
 if(context)return
 const r=c.getBoundingClientRect()
 marks.push([i,100*(e.clientX-r.left)/r.width,100*(e.clientY-r.top)/r.height]);update()
 }
 }
 get('pdfTools').hidden=false;draw()
 }catch{if(current===session)message('Could not display file. Try an unprotected file or a newer browser.')}
 }
 get('follow').onclick=async()=>{
 stop();stopScore()
 if(!marks.length){message('Mark a beat on the score first.');return}
 const audio=context=new AudioContext()
 await audio.resume();if(audio!==context)return
 const start=audio.currentTime+.1,step=60/tempo(),beats=Math.max(1,Math.min(16,Math.round(+get('perBar').value)||4))
 let k=0,last=-1
 const cursor=document.createElement('div');cursor.className='cursor'
 function pump(){
 while(start+k*step<audio.currentTime+.12){
 if(!get('repeatPdf').checked&&k>=marks.length)break
 if(start+k*step>=audio.currentTime)sound(audio,audio.destination,start+k*step,(k%marks.length)%beats?'n':'a',0)
 k++
 }
 }
 function move(){
 const pos=(audio.currentTime-start)/step
 if(!get('repeatPdf').checked&&pos>=marks.length){stop();message('Tracking complete');return}
 if(pos>=0){
 const i=Math.floor(pos)%marks.length,[page,x,y]=marks[i],n=marks[i+1]
 const advance=n&&n[0]===page&&n[1]>x&&Math.abs(n[2]-y)<4?(n[1]-x)*(pos%1):0
 cursor.style.left=x+advance+'%';cursor.style.top=y+'%'
 if(last!==i){
 get('pages').children[page].append(cursor);last=i
 const r=cursor.getBoundingClientRect()
 if(r.bottom>innerHeight-115||r.top<90)cursor.scrollIntoView({block:'center'})
 }
 }
 frame=requestAnimationFrame(move)
 }
 pump();clock=setInterval(pump,25);move()
 }
 return {stop,close}
}

