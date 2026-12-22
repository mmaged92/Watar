// Inspect the original pixels before expanding MusicXML repeats. Coordinates
// below are in staff spaces. Only match upright, single treble staves.
function staves(ink,w,h){
 const lines=[]
 for(let y=0;y<h;y++){
  let count=0,left=w,right=0
  for(let x=0;x<w;x++)if(ink[y*w+x]){count++;left=Math.min(left,x);right=x}
  if(count<w*.42)continue
  const last=lines.at(-1)
  if(last&&last.bottom===y-1){last.bottom=y;last.y=(last.top+y)/2}
  else lines.push({top:y,bottom:y,y,left,right})
 }
 const rows=[]
 for(let i=0;i+4<lines.length;i++){
  const set=lines.slice(i,i+5),d=(set[4].y-set[0].y)/4
  if(d<6||d>100||set.some((l,j)=>Math.abs(l.y-set[0].y-d*j)>d*.14))continue
  const median=k=>set.map(l=>l[k]).sort((a,b)=>a-b)[2]
  rows.push({left:median('left'),right:median('right'),bottom:set[4].y,d,set})
  i+=4
 }
 return rows
}

// A half-sharp has a single stem and two short crossbars. A half-flat
// has a bowl below a crossed ascender. Reject parallel stems and staff rules.
function detectAt(ink,w,row,cx,cy,radius){
 const {d,set}=row
 const rule=y=>set.some(l=>y>=l.top&&y<=l.bottom)
 const pixel=(x,y)=>!rule(y)&&ink[y*w+x]
 const matches=[]
 for(let x=Math.round(cx-radius);x<=cx+radius;x++){
  if(x<d||x>=w-d)continue
  const stem=(u,a,b)=>{
   let hits=0,n=0
   for(let y=Math.round(cy+a*d);y<=cy+b*d;y++){
    if(rule(y))continue
    n++;if(ink[y*w+u])hits++
   }
   return hits/Math.max(1,n)
  }
  if(stem(x,-1.05,.38)<.83)continue
  const bar=(a,b,left,right)=>{
   // Each side of the stem must carry ink in the same narrow band.
   for(let y=Math.round(cy+a*d);y<=cy+b*d;y++){
    let count=0,n=0
    for(let dx=Math.round(left*d);dx<=right*d;dx++){
     const v=Math.round(y-dx*.24)
     n++;if(pixel(x+dx,v)||pixel(x+dx,v-1)||pixel(x+dx,v+1))count++
    }
    if(count>=n*.79)return true
   }
   return false
  }
  let parallel=false
  for(let dx=Math.ceil(.26*d);dx<=.8*d;dx++){
   if(stem(x+dx,-.88,.84)>.71||stem(x-dx,-.88,.84)>.71){parallel=true;break}
  }
  if(parallel)continue
  if(stem(x,.5,1.1)>.77&&stem(x,-1.95,-1.42)<.4&&stem(x,1.42,1.95)<.4&&
     bar(-.77,-.24,-.38,.38)&&bar(.24,.77,-.38,.38))matches.push({x,a:.5})
  if(stem(x,-1.48,-.95)>.76&&stem(x,.65,1.17)<.25&&stem(x,-2.4,-2)<.4&&
     bar(-1.23,-.63,-.27,.47)){
   let bowl=0
   for(let dx=Math.round(.28*d);dx<=.74*d;dx++)if(stem(x+dx,-.42,.31)>.24)bowl++
   if(bowl>=d*.18)matches.push({x,a:-.5})
  }
 }
 if(matches.length&&!matches.some(m=>m.a!==matches[0].a))return matches[0]
}

export function scanPage(canvas){
 const {width:w,height:h}=canvas,rgba=canvas.getContext('2d').getImageData(0,0,w,h).data
 const ink=new Uint8Array(w*h)
 for(let i=0;i<ink.length;i++)ink[i]=Number(rgba[4*i+3]>120&&rgba[4*i+1]<145)
 return staves(ink,w,h).map(row=>{
  const {d,left,right,bottom}=row,marks=[]
  for(let line=-3;line<=14;line++){
   const y=bottom+(2-line)*d/2
   if(y<3*d||y>h-3*d)continue
   for(let x=left+2*d;x<right;x+=2*d){
    const m=detectAt(ink,w,row,x,y,d)
    if(!m)continue
    const prev=marks.at(-1)
    if(prev&&prev.line===line&&Math.abs(prev.x-m.x)<.35*d)continue
    marks.push({...m,line})
   }
  }
  return {marks,d,left,right}
 })
}

export async function scanFile(file,pages,cancelled){
 const canvas=document.createElement('canvas'),rows=[]
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
  const lib=await import('./pdf.js')
  lib.GlobalWorkerOptions.workerSrc='./pdf.worker.js'
  const task=lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false})
  try{
   const pdf=await task.promise
   const selected=pages&&pages!=='all'?pages.split(/\s+/).flatMap(s=>{
    const [a,b=a]=s.split('-').map(Number)
    return Array.from({length:Math.max(0,Math.min(12,b-a+1))},(_,i)=>a+i)
   }):Array.from({length:Math.min(12,pdf.numPages)},(_,i)=>i+1)
   for(const n of selected.slice(0,12)){
    if(cancelled?.())break
    const page=await pdf.getPage(n),box=page.getViewport({scale:1})
    const viewport=page.getViewport({scale:Math.min(2100/box.width,3200/box.height)})
    canvas.width=viewport.width;canvas.height=viewport.height
    await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
    rows.push(...scanPage(canvas));page.cleanup()
   }
  }finally{await task.destroy()}
 }else{
  const img=await createImageBitmap(file)
  const scale=Math.min(1,2400/img.width,3400/img.height)
  canvas.width=img.width*scale;canvas.height=img.height*scale
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  img.close();rows.push(...scanPage(canvas))
 }
 return rows
}

export function locateSigns(part,rows){
 const systems=[],signs=new Map(),keys=new Map()
 if(!rows?.length||part.querySelector('clef sign')?.textContent!=='G'||Number(part.querySelector('staves')?.textContent)>1)return {signs,keys}
 for(const measure of part.querySelectorAll('measure')){
  if(!systems.length||measure.querySelector('print[new-system="yes"],print[new-page="yes"]'))systems.push([])
  systems.at(-1).push(measure)
 }
 if(systems.length!==rows.length)return {signs,keys}
 systems.forEach((measures,i)=>{
  const {marks,d,left,right}=rows[i],notes=[]
  let width=0
  for(const m of measures){
   for(const n of m.querySelectorAll('note[default-x]')){
    const step=n.querySelector('pitch step')?.textContent
    if(!step)continue
    const line='CDEFGAB'.indexOf(step)+7*(Number(n.querySelector('octave').textContent)-4)
    notes.push({line,n,x:width+Number(n.getAttribute('default-x'))})
   }
   width+=Number(m.getAttribute('width'))
  }
  if(!width||!notes.length)return
  for(const note of notes)note.x=left+(right-left)*note.x/width
  for(const {x,a,line} of marks){
   const nearby=notes.filter(n=>n.line===line&&n.x-x>.35*d&&n.x-x<2.7*d)
   if(nearby.length===1){
    const n=nearby[0].n,s=n.querySelector('accidental')?.textContent
    if((!s||s===(a<0?'flat':'sharp'))&&Number.isInteger(Number(n.querySelector('alter')?.textContent||0)))signs.set(n,a)
   }else if(i===0&&line>=2&&line<=11&&x>left+3*d&&x<left+10*d&&x<notes[0].x-3*d){
    keys.set('CDEFGAB'[line%7],a)
   }
  }
 })
 return {signs,keys}
}
