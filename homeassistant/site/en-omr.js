// Sheet recognition client: sends a PDF or image to the add-on, polls the job, returns parsed notes.
import {readAnyXML} from './en-notation.js'
import {readMidi} from './en-midi.js'
import {scanFile,locateSigns} from './scan.js'

const arabicDigits=s=>s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))

async function failure(r){
 let m='Score recognition failed.'
 try{m=(await r.json()).error||m}catch{}
 if(document.documentElement.lang==='en'){
  const errors={
   400:'Enter page numbers such as 2 or 2-3.',
   404:'This import expired or is unavailable. Upload again in the Watar Home Assistant app.',
   405:'Image recognition requires the Watar Home Assistant app.',
   413:'File exceeds 20 MB.',
   415:'Choose a PDF, PNG or JPG file.',
   422:'No score detected. Select a page with music or try a clearer image.',
   429:'The server is busy or the hourly upload limit was reached. Try later.',
   500:'The server could not process this score.',
   501:'Score recognition is unavailable in this version.'
  }
  return Error(errors[r.status]||'Score recognition failed.')
 }
 if(r.status===405||r.status===404&&!m.includes('Permission')||r.status===501&&!m.includes('unavailable'))m='Image recognition requires the Watar Home Assistant app.'
 return Error(m)
}

// opts: {pages:'2', halfFlat:'EB', onStep:(seconds,step)=>{}, cancelled:()=>bool}
export async function recognize(file,opts={}){
 if(file.size>20*1024*1024)throw Error('File exceeds 20 MB.')
 const pages=arabicDigits(String(opts.pages||'').trim()).replace(/\s*[,,]\s*/g,' ')
 const t0=Date.now()
 let step=''
 const tick=setInterval(()=>opts.onStep?.(Math.round((Date.now()-t0)/1000),step),1000)
 try{
  const r=await fetch('api/omr'+(pages?'?sheets='+encodeURIComponent(pages):''),{method:'POST',body:file,headers:{'Content-Type':file.type||'application/octet-stream'}})
  if(r.status!==202)throw await failure(r)
  const {job}=await r.json()
  let res
  for(;;){
   await new Promise(ok=>setTimeout(ok,3000))
   if(opts.cancelled?.())return null
   res=await fetch('api/omr/'+job,{cache:'no-store'})
   if(res.status!==202)break
   try{step=(await res.json()).step||''}catch{}
  }
  if(!res.ok)throw await failure(res)
  const page=res.headers.get('X-Watar-Pages')
  const buf=await res.arrayBuffer()
  let rows=[]
  try{rows=await scanFile(file,page||pages,opts.cancelled)}catch{ /* Keep the original OMR result available for manual correction. */ }
  const skipQuarter=opts.halfFlat==='off'
  if(skipQuarter)for(const row of rows)row.marks=[]
  const score=await readAnyXML(buf,{halfFlat:skipQuarter?'':opts.halfFlat,skipQuarter,locate:part=>locateSigns(part,rows)})
  return {...score,page:page&&page!=='all'?page:''}
 }catch(err){
  if(err.message==='Failed to fetch')throw Error('Connection lost. Reload and try again.')
  throw err
 }finally{clearInterval(tick)}
}

// Any score file the user picks: PDF/image goes to recognition, MusicXML/MIDI is read here.
export async function openScore(file,opts={}){
 if(/\.(pdf|png|jpe?g)$/i.test(file.name)||/^(application\/pdf|image\/)/.test(file.type))return recognize(file,opts)
 if(file.size>3000000)throw Error('File exceeds 3 MB.')
 const buf=await file.arrayBuffer()
 if(/\.midi?$/i.test(file.name))return {...readMidi(new Uint8Array(buf)),warnings:[]}
 return readAnyXML(buf,{halfFlat:opts.halfFlat})
}

export const halfFlatOptions='<option value="">Auto-detect</option><option value="off">No conversion</option><option value="EB">E and B half-flat (Rast, Sikah)</option><option value="E">E↓ (Bayati, Saba)</option><option value="B">B↓</option>'

// Preserve the current arrangement before starting another one.
export function archiveScore(score){
 if(!score?.notes?.length)return
 const key='watar-arrangements'
 const items=JSON.parse(localStorage.getItem(key)||'[]')
 const copy={key:score.key,notes:score.notes,beats:score.beats,bpm:score.bpm}
 const signature=JSON.stringify(copy)
 const rest=items.filter(item=>JSON.stringify(item.score)!==signature)
 try{localStorage.setItem(key,JSON.stringify([{date:Date.now(),score:copy},...rest]))}
 catch{throw Error('Insufficient space to save a copy. Export the score first.')}
}
