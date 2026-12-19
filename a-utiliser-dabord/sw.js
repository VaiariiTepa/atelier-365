const name='atlas-a011-shell-v1';
const scope=new URL('./',location.href);const urls=['./','./index.html','./style.css','./app.js'].map(p=>new URL(p,scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('atlas-a011-shell-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!urls.includes(e.request.url))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();e.waitUntil(caches.open(name).then(c=>c.put(e.request,copy)).catch(()=>{}));}return r}).catch(async()=>await caches.match(e.request)||Response.error()));});
