const C='handschrift-v61',F=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'],P='handschrift-pdfjs-2',X=['vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs','vendor/pdf-lib/pdf-lib.min.mjs'];
self.addEventListener('install',e=>e.waitUntil(Promise.all([caches.open(C).then(c=>c.addAll(F)),caches.open(P).then(c=>Promise.allSettled(X.map(u=>c.match(u).then(m=>m||c.add(u))))).catch(()=>{})]).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==P).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
/* Immer zuerst das Netz. Ist es weg, der Server aus (Fehler 5xx) oder braucht die Seite länger als 4 Sekunden, kommt die gespeicherte Fassung */
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url),seite=q.mode==='navigate';if(q.method!=='GET'||u.origin!==location.origin)return;
  const alt=()=>seite?caches.match('./'):caches.match(q,{ignoreSearch:true});
  const app=seite&&/\/(index\.html)?$/.test(u.pathname);
  const netz=fetch(q).then(r=>{if(r.ok&&(!seite||app)&&!r.redirected){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(app?'./':q,c)))}return r});
  e.waitUntil(netz.catch(()=>{}));
  const bald=app?new Promise(r=>setTimeout(r,4000)).then(alt).then(r=>r||netz):netz;
  e.respondWith(Promise.race([netz,bald]).then(async r=>r.status>=500&&await alt()||r).catch(async()=>await alt()||Response.error()))});
