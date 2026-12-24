const version='watar-57'
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(['./','index.html','style.css','cairo.css','tile.svg','studio.png','app.js','boot.js','defaults.js','en-app.js','en-model.js','en-music.js','en-beat.js','en-practice.js','en-editor.js','en-lab.js','en-coach.js','en-omr.js','en-midi.js','en-sheet.js','en-work.js','en-notation.js','en-follow.js','studio.js','beat.js','lab.js','fsrs.js','coach.js','work.js','sheet.js','bravura.css','editor.js','rast.js','listener.js','follow.js','practice.js','omr.js','scan.js','midi.js','notation.js','pdf.js','pdf.worker.js','music.js','model.js','manifest.webmanifest','192.png','512.png'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('watar-')&&k!==version).map(k=>caches.delete(k)))))
// Uploads and other non-GET requests go straight to the network from here; some browsers fail them when left unhandled.
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||new URL(r.url).pathname.includes('/api/'))return e.respondWith(fetch(r))
 e.respondWith(caches.open(version).then(c=>c.match(r)).then(hit=>hit||fetch(r)))
}























