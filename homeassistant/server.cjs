'use strict'
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const os=require('node:os')
const {spawn}=require('node:child_process')
const types={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json'}
const site=path.join(__dirname,'site')
const assets=new Set(fs.readdirSync(site).filter(file=>types[path.extname(file)]))
function handler(ingress){
 return (req,res)=>{
  const reject=code=>res.writeHead(code,{'Cache-Control':'no-store'}).end()
  if(ingress&&req.socket.remoteAddress!=='172.30.32.2')return reject(403)
  const pathname=req.url.split('?')[0]
  if(pathname==='/api/omr'&&req.method==='POST')return omr(req,res,ingress)
  if(!['GET','HEAD'].includes(req.method))return reject(405)
  const file=pathname==='/'?'index.html':pathname.slice(1)
  if(!pathname.startsWith('/')||!assets.has(file)||ingress&&file==='sw.js')return reject(404)
  const full=path.join(site,file)
  const headers={
   'Content-Type':types[path.extname(file)],
   'Content-Length':fs.statSync(full).size,
   'Cache-Control':ingress?'private, no-store':'private, no-cache',
   'Referrer-Policy':'no-referrer',
   'X-Content-Type-Options':'nosniff',
   'Permissions-Policy':'camera=(self), microphone=(self), geolocation=()',
   'Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data: blob:; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; form-action 'self'"
  }
  res.writeHead(200,headers)
  if(req.method==='HEAD')return res.end()
  const stream=fs.createReadStream(full)
  stream.on('error',()=>res.destroy())
  stream.pipe(res)
 }
}
// Sheet recognition: PDF or image in, MusicXML (.mxl or .xml) out, using Audiveris.
const engine=process.env.AUDIVERIS||'/usr/local/bin/audiveris'
const LIMIT=20*1024*1024,TIMEOUT=8*60*1000
let busy=false
const recent=[]
function reply(res,code,body,type='application/json; charset=utf-8'){
 if(res.headersSent)return
 res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(typeof body==='string'?JSON.stringify({error:body}):body)
}
function kind(buf){
 if(buf.subarray(0,5).toString('latin1')==='%PDF-')return '.pdf'
 if(buf[0]===0x89&&buf.subarray(1,4).toString('latin1')==='PNG')return '.png'
 if(buf[0]===0xff&&buf[1]===0xd8)return '.jpg'
 return null
}
function find(dir){
 const out=[]
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const full=path.join(dir,e.name)
  if(e.isDirectory())out.push(...find(full))
  else if(/\.(mxl|xml|musicxml)$/i.test(e.name))out.push(full)
 }
 return out.sort()
}
function omr(req,res,ingress){
 if(!fs.existsSync(engine))return reply(res,501,'التعرّف على النوتة غير متاح في هذه النسخة.')
 const now=Date.now()
 while(recent.length&&now-recent[0]>3600000)recent.shift()
 if(!ingress&&recent.length>=30)return reply(res,429,'تم بلوغ الحد المسموح من الملفات في هذه الساعة. حاول لاحقاً.')
 if(busy)return reply(res,429,'يجري تحليل ملف آخر الآن. حاول بعد قليل.')
 const length=Number(req.headers['content-length']||0)
 if(length>LIMIT)return reply(res,413,'حجم الملف أكبر من ٢٠ ميغابايت.')
 busy=true;recent.push(now)
 let size=0,done=false
 const chunks=[]
 const finish=()=>{busy=false}
 req.on('data',c=>{
  size+=c.length
  if(size>LIMIT&&!done){done=true;finish();reply(res,413,'حجم الملف أكبر من ٢٠ ميغابايت.');req.destroy()}
  else chunks.push(c)
 })
 req.on('error',()=>{if(!done){done=true;finish()}})
 req.on('close',()=>{if(!done){done=true;finish()}})
 req.on('end',()=>{
  if(done)return
  done=true
  const buf=Buffer.concat(chunks),ext=kind(buf)
  if(!ext){finish();return reply(res,415,'اختر ملف PDF أو صورة PNG أو JPG.')}
  let dir
  try{dir=fs.mkdtempSync(path.join(os.tmpdir(),'omr-'))}catch{finish();return reply(res,500,'تعذّر تجهيز مجلد العمل.')}
  const input=path.join(dir,'sheet'+ext),output=path.join(dir,'out')
  fs.writeFileSync(input,buf);fs.mkdirSync(output)
  const cleanup=()=>{fs.rmSync(dir,{recursive:true,force:true});finish()}
  let log=''
  const child=spawn(engine,['-batch','-transcribe','-export','-output',output,'--',input],{
   env:{...process.env,HOME:process.env.HOME||os.tmpdir(),JAVA_TOOL_OPTIONS:'-Djava.awt.headless=true',GDK_SCALE:'1'},
   stdio:['ignore','pipe','pipe'],detached:true
  })
  const keep=d=>{log=(log+d).slice(-4000)}
  child.stdout.on('data',keep);child.stderr.on('data',keep)
  const timer=setTimeout(()=>{try{process.kill(-child.pid,'SIGKILL')}catch{}},TIMEOUT)
  res.on('close',()=>{if(child.exitCode===null){try{process.kill(-child.pid,'SIGKILL')}catch{}}})
  child.on('error',()=>{clearTimeout(timer);cleanup();reply(res,500,'تعذّر تشغيل محرّك التعرّف.')})
  child.on('close',code=>{
   clearTimeout(timer)
   try{
    const files=find(output)
    if(!files.length){
     console.log('OMR produced no MusicXML (exit '+code+'):\n'+log)
     return reply(res,422,'لم يتعرّف المحرّك على نوتة في هذا الملف. جرّب نسخة أوضح أو صفحة واحدة.')
    }
    console.log('OMR ok: '+files.map(f=>path.basename(f)).join(', '))
    const name=files[0]
    reply(res,200,fs.readFileSync(name),name.endsWith('.mxl')?'application/vnd.recordare.musicxml':'application/vnd.recordare.musicxml+xml')
   }catch{reply(res,500,'تعذّر قراءة نتيجة التعرّف.')}
   finally{cleanup()}
  })
 })
}
function options(){
 const file='/data/options.json'
 if(!fs.existsSync(file))return {}
 return JSON.parse(fs.readFileSync(file,'utf8'))
}
if(require.main===module){
 // Supervisor can mount /data/options.json as root-only. Drop privileges before binding.
 const standalone=options().standalone===true
 if(process.getuid?.()===0){
  process.setgroups([])
  process.setgid('node')
  process.setuid('node')
 }
 http.createServer(handler(true)).listen(8099,'0.0.0.0',()=>console.log('Watar ingress ready'))
 if(standalone)http.createServer(handler(false)).listen(8091,'0.0.0.0',()=>console.log('Standalone origin enabled. Protect with Cloudflare Access and firewall rules.'))
}
module.exports={handler,assets,kind}

