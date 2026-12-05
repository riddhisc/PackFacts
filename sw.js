const C='qr-v6',A=['./','index.html','style.css','app.js','manifest.webmanifest','icon.svg'];
const put=(r,n)=>{const c=n.clone();caches.open(C).then(x=>x.put(r,c));return n};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(A)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
 // own files: network first, so updates show immediately; cache only as offline fallback
 if(new URL(r.url).origin===location.origin)e.respondWith(fetch(r,{cache:'no-cache'}).then(n=>put(r,n)).catch(()=>caches.match(r)));
 // third-party libraries and fonts: cache first
 else e.respondWith(caches.match(r).then(h=>h||fetch(r).then(n=>put(r,n))))});
