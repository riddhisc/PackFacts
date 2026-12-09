const C='pf-v3',SHELL=['./','index.html','style.css','parse.js','app.js','manifest.webmanifest','icon.svg'],
LIBS=['https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js','https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js','https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap'];
const put=(r,n)=>{if(n.ok||n.type==='opaque'){const c=n.clone();caches.open(C).then(x=>x.put(r,c))}return n};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(async c=>{await c.addAll(SHELL);await Promise.allSettled(LIBS.map(u=>c.add(u)))}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.hostname.endsWith('openfoodfacts.org'))return;
 // own files: network first (updates show at once), cached copy when offline
 if(u.origin===location.origin)e.respondWith(fetch(r,{cache:'no-cache'}).then(n=>put(r,n)).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match('index.html'))));
 // libraries, fonts, OCR language data: cache first, saved the first time they load
 else e.respondWith(caches.match(r).then(h=>h||fetch(r).then(n=>put(r,n))))});
