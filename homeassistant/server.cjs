'use strict'
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const types={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json'}
const site=path.join(__dirname,'site')
const assets=new Set(fs.readdirSync(site).filter(file=>types[path.extname(file)]))
function handler(ingress){
 return (req,res)=>{
  const reject=code=>res.writeHead(code,{'Cache-Control':'no-store'}).end()
  if(ingress&&req.socket.remoteAddress!=='172.30.32.2')return reject(403)
  if(!['GET','HEAD'].includes(req.method))return reject(405)
  const pathname=req.url.split('?')[0]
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
module.exports={handler,assets}

