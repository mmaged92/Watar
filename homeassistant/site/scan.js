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
function crossed(ink,w,x,cy,d){
 let count=0
 for(let i=0;i<12;i++){
  const xx=Math.round(x+d*(-.38+i*.08)),y=Math.round(cy-d*(.53+i*.1))
  if(ink[y*w+xx]||ink[y*w+xx-1]||ink[y*w+xx+1])count++
 }
 return count>=10
}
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
     (bar(-1.23,-.63,-.27,.47)||x<row.left+9*d&&crossed(ink,w,x,cy,d))){
   let bowl=0
   for(let dx=Math.round(.28*d);dx<=.74*d;dx++)if(stem(x+dx,-.42,.31)>.24)bowl++
   if(bowl>=d*.18)matches.push({x,a:-.5})
  }
 }
 if(matches.length&&!matches.some(m=>m.a!==matches[0].a))return matches[0]
}

// Find long stems anchored in a notehead, then look for a short, thick,
// rising stroke on both sides. Ignore the five horizontal staff rules.
function strokes(ink,w,h,{d,bottom,left,right,set}){
 const hits=[]
 const rule=y=>set.some(r=>y>=r.top&&y<=r.bottom)
 const pixel=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&ink[y*w+x]
 for(let x=Math.ceil(left+d);x<right-.6*d;x++){
  let first=-1
  const end=Math.min(h,Math.ceil(bottom+6*d))
  for(let y=Math.max(0,Math.floor(bottom-10*d));y<=end;y++){
   if(y<end&&pixel(x,y)){if(first<0)first=y;continue}
   if(first<0)continue
   const top=first,last=y-1,len=(y-first)/d
   first=-1
   if(len<2.6||len>5.6)continue
   for(const dir of [1,-1]){
    const head=dir===1?last:top
    const line=Math.round(2+2*(bottom-head)/d),cy=bottom+(2-line)*d/2
    const density=(a,b,v,z,slope=0)=>{
     let n=0,k=0
     for(let dx=Math.round(a*d);dx<=Math.round(b*d);dx++){
      for(let yy=Math.round(v-slope*dx);yy<=Math.round(z-slope*dx);yy++){
       if(rule(yy))continue
       n++;if(pixel(x+dx,yy))k++
      }
     }
     return n?k/n:0
    }
    if(density(dir>0?-.94:.2,dir>0?-.2:.94,cy-.28*d,cy+.28*d)<.48)continue
    const tip=dir===1?top:last
    for(let j=Math.round(.38*d);j<=1.55*d;j++){
     const mid=tip+dir*j
     if(Math.abs(mid-cy)<1.35*d)continue
     const band=(a,b)=>density(a,b,mid-.16*d,mid+.16*d,.27)
     if(band(-.49,-.21)<.65||band(.21,.49)<.65)continue
     if(band(-1.1,-.8)>.3||band(.8,1.1)>.3)continue
     if(density(-.5,.5,mid+.42*d,mid+.68*d,.27)>.4||
        density(-.5,.5,mid-.68*d,mid-.42*d,.27)>.4)continue
     const cx=x-dir*.55*d
     if(!hits.some(s=>s.line===line&&Math.abs(s.x-cx)<.55*d))hits.push({line,x:cx})
     break
    }
   }
  }
 }
 return hits
}


// Cross-check simple printed rhythms on single treble staves.
function printedBars(ink,w,h,{d,bottom,left,right,set}){
 const top=bottom-4*d
 const pixel=(x,y)=>ink[Math.round(y)*w+Math.round(x)]||0
 const rule=y=>set.some(l=>y>=l.top&&y<=l.bottom)
 const density=(x,y,a,b,c,e)=>{
  let k=0,n=0
  for(let j=Math.round(y+c*d);j<=y+e*d;j++)if(!rule(j))
   for(let i=Math.round(x+a*d);i<=x+b*d;i++){k+=pixel(i,j);n++}
  return k/Math.max(n,1)
 }
 const bars=[],heads=[]
 for(let x=Math.round(left+5*d);x<=right;x++){
  let start=-1
  for(let y=Math.round(top-3*d);y<=bottom+3*d;y++){
   if(pixel(x,y)){if(start<0)start=y;continue}
   if(start<0)continue
   const end=y-1,len=(y-start)/d,first=start
   start=-1
   if(len<2.7||len>5)continue
   if(Math.abs(first-top)<.23*d&&Math.abs(end-bottom)<.23*d){
    if(!bars.length||x-bars.at(-1)>d)bars.push(x)
    continue
   }
   for(const dir of [1,-1]){
    const edge=dir>0?end:first
    const line=Math.round(2+2*(bottom-edge)/d)
    const cy=bottom+(2-line)*d/2,cx=x-dir*.52*d
    if(density(cx,cy,-.36,.36,-.29,.29)<.74||density(cx,cy,-.36,.36,.55,.86)>.32||density(cx,cy,-.36,.36,-.86,-.55)>.32)continue
    if(density(cx,cy,-.3,.3,-.45,-.25)<.18||density(cx,cy,-.3,.3,.25,.45)<.18)continue
    if(!heads.some(v=>Math.abs(v.x-cx)<d))heads.push({x:cx,line,dir,tip:dir>0?first:end,stem:x})
   }
  }
 }
 // Require two distinct quarter-rest silhouettes beside an isolated quarter note.
 const rests=(lo,hi)=>{
  const groups=[]
  for(let x=Math.round(lo);x<hi;x++){
   const ys=[]
   for(let y=Math.round(top);y<=bottom;y++)if(!rule(y)&&pixel(x,y))ys.push(y)
   if(!ys.length)continue
   let g=groups.at(-1)
   if(!g||x-g.end>.22*d)groups.push(g={start:x,min:bottom,max:top})
   g.end=x;g.min=Math.min(g.min,ys[0]);g.max=Math.max(g.max,ys.at(-1))
  }
  return groups.filter(g=>g.end-g.start>.5*d&&g.end-g.start<1.4*d&&
   g.min>top+.12*d&&g.min<top+.92*d&&g.max>bottom-.94*d&&g.max<bottom-.12*d)
 }
 const paired=(a,b)=>{
  if(a.dir!==b.dir||b.x-a.x<1.6*d)return false
  let full=0
  for(let k=1;k<10;k++){
   const x=a.stem+(b.stem-a.stem)*k/10,y=a.tip+(b.tip-a.tip)*k/10
   if(pixel(x,y+a.dir*.2*d)&&pixel(x,y+a.dir*.34*d))full++
  }
  return full>=8
 }
 // Small isolated fingering digits beneath heads. Leave ambiguous shapes alone.
 const finger=n=>{
  const x=Math.round(n.x),y0=Math.round(Math.max(bottom+.55*d,n.dir<0?n.tip+.32*d:0))
  let first,last,x1=w,x2=0,wide=0
  for(let y=y0;y<bottom+4.6*d;y++){
   let count=0
   for(let i=x-Math.round(1.5*d);i<=x+.9*d;i++)if(pixel(i,y)){
    x1=Math.min(i,x1);x2=Math.max(i,x2);count++
   }
   if(count){first??=y;last=y;if(count>.87*d)wide=y}
   else if(last&&y-last>2)break
  }
  if(!first||first<=y0||last-first<1.3*d||last-first>1.9*d||x2-x1>1.25*d)return
  if(x2-x1<.78*d&&density(x1+(x2-x1)*.64,first,0,0,.38,1.25)>.89)return 1
  if(wide>first+.8*d&&wide<last-.2*d)return 4
  const mid=first+(last-first)/2
  if(x2-x1>.77*d&&density(x1,mid,0,.22,-.22,.22)<.08&&
    density(x1,mid,.7,.92,-.55,-.3)>.26&&density(x1,mid,.7,.92,.15,.51)>.25&&
    density(x1,mid,.3,.65,-.14,.09)>.23)return 3
 }
 const flat=n=>{
  const cy=bottom+(2-n.line)*d/2
  for(let x=Math.round(n.x-2.25*d);x<n.x-.92*d;x++){
   if(density(x,cy,0,0,-1.36,.29)>.85&&density(x,cy,.16,.63,-.42,.22)>.34&&
    density(x,cy,.15,.5,-1.1,-.62)<.2&&density(x,cy,0,0,.68,1)<.25)return true
  }
  return false
 }
 let lo=left+4.8*d
 const result=[]
 for(const hi of bars){
  if(hi-lo<3*d){lo=hi;continue}
  const ns=heads.filter(n=>n.x>lo&&n.x<hi)
  let kind=''
  if(ns.length===1&&ns[0].x<lo+(hi-lo)*.35&&rests(ns[0].x+1.5*d,hi-.35*d).length===2)kind='rests'
  if((ns.length===5||ns.length===6)&&paired(ns[0],ns[1])&&paired(ns[2],ns[3])&&(ns.length===5?!paired(ns[3],ns[4]):paired(ns[4],ns[5])))kind='pairs'
  result.push({kind,tones:ns.map(n=>({line:n.line,flat:flat(n),finger:finger(n)}))})
  lo=hi
 }
 return result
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
  return {marks,d,left,right,printed:printedBars(ink,w,h,row),strokes:strokes(ink,w,h,row)}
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
 const systems=[],signs=new Map(),keys=new Map(),slashes=new Set()
 if(!rows?.length||part.querySelector('clef sign')?.textContent!=='G'||Number(part.querySelector('staves')?.textContent)>1)return {signs,keys}
 for(const measure of part.querySelectorAll('measure')){
  if(!systems.length||measure.querySelector('print[new-system="yes"],print[new-page="yes"]'))systems.push([])
  systems.at(-1).push(measure)
 }
 // Repeated header signs survive missing MusicXML system breaks and coordinates.
 const votes=new Map()
 for(const row of rows){
  const letters=new Map()
  for(const {x,a,line} of row.marks)if(line>=2&&line<=11&&x>row.left+3*row.d&&x<row.left+6.35*row.d)
   letters.set('CDEFGAB'[line%7],a)
  for(const [l,a] of letters){
   const id=l+':'+a
   votes.set(id,(votes.get(id)||0)+1)
   if(votes.get(id)>rows.length/2&&rows.length>1)keys.set(l,a)
  }
 }
 if(systems.length!==rows.length)return {signs,keys}
 const printed=new Map()
 systems.forEach((measures,i)=>{
  const {marks,d,left,right}=rows[i],notes=[]
  const bars=rows[i].printed
  if(bars?.length){
   const nonempty=measures.filter((m,j)=>m.children.length||Number(m.getAttribute('width')||100)>55||
    bars[j]?.kind!=='rests'||measures[j+1]?.querySelectorAll('note > rest').length!==2)
   if(nonempty.length===bars.length){
    for(const m of measures)if(!nonempty.includes(m))printed.set(m,{skip:true})
    nonempty.forEach((m,j)=>printed.set(m,bars[j]))
   }
  }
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
  for(const stroke of rows[i].strokes||[]){
   const near=notes.filter(n=>n.line===stroke.line&&Math.abs(n.x-stroke.x)<1.65*d)
   if(near.length===1)slashes.add(near[0].n)
  }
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
 return {signs,keys,slashes,printed}
}
