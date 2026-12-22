const test=require('node:test'),assert=require('node:assert/strict')
const {handler,assets,kind,pages}=require('../homeassistant/server.cjs')
const fs=require('node:fs'),path=require('node:path')
const site=path.join(__dirname,'../homeassistant/site')
const get=file=>fs.readFileSync(path.join(site,file),'utf8')
function request(ingress,ip,url,method='HEAD'){
 let response={}
 handler(ingress)({socket:{remoteAddress:ip},url,method,headers:{}},{writeHead(code,headers){response={code,headers};return this},end(){}})
 return response
}
test('Supervisor-only ingress and separate standalone server',()=>{
 assert.equal(request(true,'127.0.0.1','/').code,403)
 assert.equal(request(true,'172.30.32.2','/').code,200)
 assert.equal(request(true,'172.30.32.2','/sw.js').code,404)
 assert.equal(request(false,'127.0.0.1','/sw.js').code,200)
 assert.equal(request(false,'127.0.0.1','/','POST').code,405)
 const config=fs.readFileSync(path.join(site,'../config.yaml'),'utf8')
 assert.match(config,/standalone: false/)
 assert.match(config,/8091\/tcp: null/)
})
test('Only required static assets ship',()=>{
 const list=get('sw.js').match(/addAll\(\[(.*?)\]/)[1].replaceAll("'","").split(',').filter(x=>x!=='./')
 assert.deepEqual(new Set([...list,'sw.js']),assets)
 assert.deepEqual(new Set(fs.readdirSync(site)),assets)
 for(const file of assets){
  const r=request(false,'127.0.0.1','/'+file+'?v=1')
  assert.equal(r.code,200,file)
  assert(r.headers['Content-Length']>0)
  assert(r.headers['Content-Type'])
 }
 for(const x of ['score-test.html','server.cjs','options.json','../config.yaml','PLAN.md'])assert.equal(request(false,'127.0.0.1','/'+x).code,404)
 assert.match(get('app.js'),/window\.top===window\.self/)
 assert.match(get('app.js'),/location\.pathname/)
})
test('Real HTTP serves the Arabic app',async t=>{
 const server=require('node:http').createServer(handler(false))
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const page=await fetch(origin+'/')
 assert.match(await page.text(),/lang="ar" dir="rtl"/)
 assert.equal((await fetch(origin+'/listener.js')).status,200)
 assert.equal((await fetch(origin+'/config.yaml')).status,404)
})
test('Sheet recognition endpoint',()=>{
 assert.equal(kind(Buffer.from('%PDF-1.7 x')),'.pdf')
 assert.equal(kind(Buffer.from([0x89,0x50,0x4e,0x47,0x0d])),'.png')
 assert.equal(kind(Buffer.from([0xff,0xd8,0xff,0xe0])),'.jpg')
 assert.equal(kind(Buffer.from('<html>')),null)
 assert.equal(pages(Buffer.from('%PDF /Type /Pages /Type /Page x /Type/Page y')),2)
 assert.equal(request(false,'127.0.0.1','/api/omr/nojob','GET').code,404)
 assert.equal(request(true,'127.0.0.1','/api/omr','POST').code,403)
 assert.equal(request(false,'127.0.0.1','/api/omr','GET').code,404)
 if(!require('node:fs').existsSync('/usr/local/bin/audiveris'))assert.equal(request(false,'127.0.0.1','/api/omr','POST').code,501)
})
