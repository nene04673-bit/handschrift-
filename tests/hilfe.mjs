/* Gemeinsames für alle Tests: Browser, Server für die Dateien, künstliche Schrift */
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,extname,normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {schrift} from './kunstschrift.mjs';
export const REPO=join(fileURLToPath(new URL('.',import.meta.url)),'..');
const {chromium}=createRequire(import.meta.url)('playwright');
let schlecht=0;
export function ok(name,gut,info=''){if(!gut)schlecht++;console.log((gut?'ok     ':'FEHLER ')+name+(gut||info===''?'':'  →  '+(typeof info==='string'?info:JSON.stringify(info))))}
const ART={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
/* Einfacher Dateiserver, wie ein Gratis-Hoster. ersatz: {pfad: Inhalt} überschreibt einzelne Dateien */
export async function dateien(ersatz={}){const s=createServer(async(q,a)=>{const p=normalize(decodeURIComponent(new URL(q.url,'http://x').pathname)).replace(/^\/+/,'')||'index.html';
    try{const b=p in ersatz?Buffer.from(ersatz[p]):await readFile(join(REPO,p));a.writeHead(200,{'content-type':ART[extname(p)]||'application/octet-stream','cache-control':'no-cache'});a.end(b)}catch(e){a.writeHead(404);a.end('')}});
  await new Promise(r=>s.listen(0,'127.0.0.1',r));return{url:`http://127.0.0.1:${s.address().port}/`,zu:()=>{s.closeAllConnections();return new Promise(r=>s.close(r))}}}
/* server/server.py in einem Wegwerf-Ordner */
export async function eigenerServer(env={}){const d=mkdtempSync(join(tmpdir(),'hs-')),port=20000+Math.floor(Math.random()*20000);
  const k=spawn('python3',[join(REPO,'server/server.py')],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PORT:String(port),HOST:'127.0.0.1',APP:REPO,DATEN:d,...env},stdio:'ignore'}),url=`http://127.0.0.1:${port}/`;
  for(let i=0;;i++){try{if((await fetch(url+'api/info')).ok)break}catch(e){}if(i>60)throw new Error('server.py startet nicht');await new Promise(r=>setTimeout(r,100))}
  return{url,daten:d,zu:async()=>{k.kill();await new Promise(r=>k.once('exit',r));rmSync(d,{recursive:true,force:true})}}}
export const GERAET={tablet:{viewport:{width:1180,height:820},hasTouch:true},handy:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}};
let B=null;
/* Ein frisches Gerät. o: {url, geraet, leer:true = ohne Schrift, dunkel, intro} */
export async function geraet(o){B=B||await chromium.launch();const c=await B.newContext({...GERAET[o.geraet||'tablet'],colorScheme:o.dunkel?'dark':'light',acceptDownloads:true}),p=await c.newPage(),fehler=[];p.setDefaultTimeout(12000);
  p.on('pageerror',e=>fehler.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_/.test(m.text()))fehler.push(m.text())});p.on('dialog',d=>d.accept());
  /* Tests fragen nie das echte GitHub */
  await c.route('https://api.github.com/**',r=>r.abort());if(!o.intro)await c.addInitScript(()=>{try{localStorage.setItem('hw.intro.v1','1')}catch(e){}});
  if(o.vorher)await o.vorher(c,p);
  await p.goto(o.url);await p.waitForFunction(()=>typeof importFont==='function'&&!document.documentElement.classList.contains('boot'));await p.waitForTimeout(250);
  if(!o.leer)await p.evaluate(f=>setFont(importFont(f,'test')),schrift(o.name||'Kunstschrift',3,o.zufall||1));
  return{c,p,fehler,zu:()=>c.close(),text:async t=>{await p.click('#t-text');await p.fill('#ta',t);await p.waitForTimeout(700)},
    lade:async sel=>{const[d]=await Promise.all([p.waitForEvent('download',{timeout:30000}),p.click(sel)]);return{name:d.suggestedFilename(),b:await readFile(await d.path())}}}}
export async function ende(){if(B)await B.close();console.log(schlecht?schlecht+' FEHLER':'ALLES OK');process.exit(schlecht?1:0)}
