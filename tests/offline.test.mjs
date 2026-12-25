/* Offline-Betrieb: ohne Netz, bei ausgeschaltetem Heimserver und bei einem, der nicht antwortet */
import {ok,geraet,ende} from './hilfe.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const REPO=new URL('../',import.meta.url),ART={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',json:'application/json',png:'image/png',webmanifest:'application/manifest+json'};
let lage='an';
const s=createServer(async(q,a)=>{if(lage==='haengt')return;if(lage==='aus'){a.writeHead(502);return a.end('Bad Gateway')}
  const p=new URL(q.url,'http://x').pathname.slice(1)||'index.html';
  /* Wie Cloudflare Pages: /index.html leitet auf / um */
  if(q.url.startsWith('/index.html')){a.writeHead(308,{location:'/'});return a.end()}
  try{const b=await readFile(new URL(p,REPO));a.writeHead(200,{'content-type':ART[p.split('.').pop()]||'application/octet-stream'});a.end(b)}catch(e){a.writeHead(404);a.end()}});
await new Promise(r=>s.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${s.address().port}/`;
const {p,c,fehler,text}=await geraet({url});await text('Das soll offline noch da sein.');
const da=async()=>{await p.waitForFunction(()=>typeof importFont==='function'&&!document.documentElement.classList.contains('boot'),null,{timeout:10000});await p.waitForTimeout(300);return(await p.inputValue('#ta'))==='Das soll offline noch da sein.'};
/* Die App schaltet den Offline-Betrieb nur unter https ein, hier im Test von Hand */
await p.evaluate(async()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready});await p.waitForFunction(()=>navigator.serviceWorker.controller);await p.reload();await da();
ok('pdf.js liegt für offline bereit',await p.evaluate(async()=>!!(await caches.match('vendor/pdfjs/pdf.worker.min.mjs'))));
await c.setOffline(true);await p.reload();ok('ohne Netz',await da());ok('PDF-Werkzeug liegt für offline bereit',await p.evaluate(async()=>(await fetch('vendor/pdf-lib/pdf-lib.min.mjs')).ok));
await p.goto(url+'index.html');ok('ohne Netz über /index.html',await da());await c.setOffline(false);
lage='aus';await p.goto(url);ok('Server meldet 502',await da());
lage='haengt';const t=Date.now();await p.goto(url);const gut=await da();ok('Server antwortet nicht: gespeicherte Fassung nach 4 Sekunden',gut&&Date.now()-t<9000,(Date.now()-t)+' ms');
lage='an';s.closeAllConnections();await p.goto(url);ok('wieder online',await da());
await p.goto(url+'?text='+encodeURIComponent('Geteilter Satz'));await p.waitForTimeout(600);ok('geteilter Text kommt an',(await p.inputValue('#ta'))==='Geteilter Satz');
ok('geteilter Text steht in keinem Speicher',await p.evaluate(async()=>{for(const k of await caches.keys())for(const q of await(await caches.open(k)).keys())if(q.url.includes('text='))return false;return true}));
ok('keine Fehler im Browser',!fehler.length,fehler);
s.closeAllConnections();s.close();await ende();
