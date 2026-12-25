/* Zusatz-Test in WebKit, der Engine von Safari. Nur unter Linux, läuft nicht bei „npm test“ mit:
     sudo apt install webkit2gtk-driver xvfb
     node tests/webkit.mjs            (BILDER=ordner speichert Bildschirmfotos)
     node tests/webkit.mjs firefox    (dasselbe in Firefox, braucht firefox, geckodriver und xvfb; Pfade auch über FIREFOX und GECKODRIVER)
   Es ist nicht Safari selbst: Teilen-Menü, Apple Pencil und Home-Bildschirm lassen sich nur auf einem echten Gerät ausprobieren. */
import {ok,dateien,ende,REPO} from './hilfe.mjs';
import {schrift} from './kunstschrift.mjs';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const O=process.env.BILDER,warte=ms=>new Promise(r=>setTimeout(r,ms));if(O)mkdirSync(O,{recursive:true});
const FX=process.argv[2]==='firefox',ART=FX?'firefox':'webkit',FXB=process.env.FIREFOX||'firefox',GD=process.env.GECKODRIVER||'geckodriver';
let mini='';if(FX)mini=FXB;else try{execFileSync('which',['WebKitWebDriver','Xvfb']);mini=execFileSync('sh',['-c','ls /usr/lib/*/webkit2gtk-4.*/MiniBrowser | head -1']).toString().trim()}catch(e){}
if(!mini){console.log('WebKit fehlt: sudo apt install webkit2gtk-driver xvfb');process.exit(2)}
/* Läuft vor der App: Fehler sammeln, Downloads abfangen */
const VOR=`<script>window.FEHLER=[];addEventListener('error',e=>FEHLER.push(e.message+' Zeile '+e.lineno));addEventListener('unhandledrejection',e=>FEHLER.push('Promise: '+(e.reason&&(e.reason.stack||e.reason.message)||e.reason)));{const c=console.error;console.error=(...a)=>{FEHLER.push(a.map(x=>x&&x.stack||String(x)).join(' ').slice(0,400));c.apply(console,a)}}
window.DL=[];{const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)DL.push({name:this.download,url:this.href});else c.call(this)}}try{localStorage.setItem('hw.intro.v1','1')}catch(e){}</script>`;
/* Sucht Layoutfehler, dieselbe Prüfung wie in ansicht.test.mjs */
const q=readFileSync(join(REPO,'tests/ansicht.test.mjs'),'utf8'),pruef=q.slice(q.indexOf('function pruef()'),q.indexOf('\nconst s=await')).trim();
async function runde(art,W,H,dunkel){const n=art+': ',dp=':'+(100+Math.floor(Math.random()*800)),port=20000+Math.floor(Math.random()*20000),html=readFileSync(join(REPO,'index.html'),'utf8').replace(/<head>/i,'<head>'+VOR),s=await dateien({'index.html':html});
  const xv=spawn('Xvfb',[dp,'-screen','0','1600x1400x24'],{stdio:'ignore'});await warte(700);const env={...process.env,DISPLAY:dp,GDK_BACKEND:'x11',LIBGL_ALWAYS_SOFTWARE:'1',no_proxy:'*'};for(const k of['http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY'])delete env[k];
  const wd=FX?spawn(GD,['--port',port,'--websocket-port',port+1],{env,stdio:'ignore'}):spawn('WebKitWebDriver',['--port='+port],{env,stdio:'ignore'});
  const rq=async(m,p,b)=>{const j=await(await fetch(`http://127.0.0.1:${port}${p}`,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined})).json();if(j.value&&j.value.error)throw new Error(j.value.error+': '+j.value.message);return j.value};
  for(let i=0;;i++){try{await rq('GET','/status');break}catch(e){if(i>60)throw e;await warte(100)}}
  const ses=await rq('POST','/session',{capabilities:{alwaysMatch:FX?{browserName:'firefox',...(process.env.FIREFOX?{'moz:firefoxOptions':{binary:mini}}:{})}:{'webkitgtk:browserOptions':{binary:mini,args:['--automation']}}}}),B='/session/'+ses.sessionId;
  try{await rq('POST',B+'/timeouts',{script:60000,pageLoad:30000});await rq('POST',B+'/window/rect',{x:0,y:0,width:W,height:H});
    const ev=async(f,...a)=>{const r=await rq('POST',B+'/execute/async',{script:`const cb=arguments[arguments.length-1],a=[].slice.call(arguments,0,-1);(async()=>{try{cb({w:await (${f})(...a)})}catch(e){cb({f:String(e)+' '+(e&&e.stack)})}})()`,args:a});if(r.f)throw new Error(r.f);return r.w};
    const bis=async(f,ms=20000)=>{for(let t=Date.now();Date.now()-t<ms;await warte(150))if(await ev(f))return true;return false};
    const start=async()=>{await rq('POST',B+'/url',{url:s.url});await bis(()=>typeof importFont==='function'&&!document.documentElement.classList.contains('boot'));await warte(300)};
    const schau=async x=>{await warte(300);await bis(()=>!document.getAnimations().some(a=>a.effect&&a.effect.getComputedTiming().iterations!==Infinity),4000);await warte(120);const f=await ev(pruef);ok(n+x,!f.length,f);if(O)writeFileSync(join(O,`${ART}-${art}-${x.replace(/\W+/g,'_')}.png`),Buffer.from(await rq('GET',B+'/screenshot'),'base64'))};
    const lade=async k=>{await ev(k=>{DL.length=0;document.querySelector(k).click()},k);if(!await bis(()=>DL.length,30000))throw new Error('kein Download bei '+k);return Buffer.from(await ev(async()=>{const b=new Uint8Array(await(await fetch(DL[0].url)).arrayBuffer());let t='';for(let i=0;i<b.length;i+=30000)t+=String.fromCharCode(...b.subarray(i,i+30000));return btoa(t)}),'base64')};
    const datei=(k,name,b)=>ev((k,n,b)=>{const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],n));const i=document.querySelector(k);i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}))},k,name,b.toString('base64'));
    const text=async t=>{await ev(t=>{tab('text');const a=document.querySelector('#ta');a.value=t;a.dispatchEvent(new Event('input'))},t);await warte(900)};
    const offen=()=>bis(()=>[...document.querySelectorAll('.wspg canvas')].some(c=>c.width>100)&&!document.querySelector('#wspdf').disabled);
    const tippe=async(x,y,t)=>{await ev((x,y,t)=>{const c=document.querySelector('.wspg canvas+canvas'),r=c.getBoundingClientRect(),o={clientX:r.left+r.width*x,clientY:r.top+r.width*y,bubbles:true,pointerId:1,pointerType:'pen'};c.setPointerCapture=()=>{};c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',o));const a=document.querySelector('#wsta');a.value=t;a.dispatchEvent(new Event('input'))},x,y,t);await warte(250)};
    await start();await ev((f,d)=>{setFont(importFont(f,'test'));document.querySelector('#setgo').click();const b=[...document.querySelectorAll('#setsheet .seg button')].find(b=>b.textContent.trim()===(d?'Dunkel':'Hell'));if(b)b.click();document.querySelector('#setclose').click()},schrift('Kunstschrift',3,1),dunkel);
    await text('# Vulkane\nEin Vulkan entsteht, wenn **Magma** aufsteigt: $x^2 = 4$\n- Lava fließt ins Tal\n\n| Art | Form |\n| Schild | flach |\n');
    for(const t of['learn','text','ws','gal']){await ev(t=>{tab(t);scrollTo(0,0)},t);await schau('Seite '+t)}await ev(()=>tab('text'));
    for(const f of['drawer','setsheet','mvsheet','tplsheet','aisheet','histsheet','pwsheet']){await ev(f=>f==='mvsheet'?mvOpen():overlay(f,true),f);await schau('Fenster '+f);await ev(f=>overlay(f,false),f)}
    const D={};for(const[k,a]of[['#pdf','%PDF'],['#gnb','PK'],['#onb','\x89PNG'],['#svgb','<'],['#xoppb','\x1f\x8b'],['#ttfb','\0\x01']]){D[k]=await lade(k);ok(n+'Export '+k,D[k].length>500&&D[k].toString('latin1').startsWith(a),D[k].length)}
    await ev(()=>tab('ws'));await datei('#wsfile','Heft.goodnotes',D['#gnb']);ok(n+'GoodNotes-Heft öffnen',await offen());await warte(500);await tippe(.4,.9,'Neu dazu');await ev(()=>document.querySelector('#wsok').click());await schau('Heft');
    const h=await lade('#wsgn');ok(n+'Heft speichern',h.toString('latin1',0,2)==='PK');
    await datei('#wsfile','Blatt.pdf',D['#pdf']);await warte(1000);ok(n+'PDF öffnen',await offen());await warte(500);await tippe(.3,.6,'Antwort');await schau('PDF ausfüllen');await ev(()=>document.querySelector('#wsok').click());
    const b=await lade('#wspdf');ok(n+'PDF bleibt scharf',b.toString('latin1',0,4)==='%PDF'&&!b.toString('latin1').includes('/DCTDecode'));
    ok(n+'Verschlüsseln und öffnen',await ev(async()=>{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode('geheim'),'PBKDF2',false,['deriveKey']),a=await crypto.subtle.deriveKey({name:'PBKDF2',salt:new Uint8Array(16),iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']),iv=new Uint8Array(12),c=await crypto.subtle.encrypt({name:'AES-GCM',iv},a,new Uint8Array([1,2,3]));return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},a,c))[2]===3}));
    await text('Bleibt nach dem Neuladen.');await warte(900);const f1=await ev(()=>FEHLER);await start();ok(n+'Text und Schrift nach dem Neuladen da',await ev(()=>document.querySelector('#ta').value==='Bleibt nach dem Neuladen.'&&/Kunstschrift/.test(document.querySelector('#font').selectedOptions[0].textContent)));
    await ev(()=>tab('ws'));ok(n+'angefangenes Blatt nach dem Neuladen da',await offen()&&await ev(()=>wsInfo().name==='Blatt.pdf'&&wsInfo().ents.length===1&&wsInfo().ents[0].t==='Antwort'),await ev(()=>wsInfo().ents));
    const f=[...f1,...await ev(()=>FEHLER)];ok(n+'keine Fehler im Browser',!f.length,f)
  }catch(e){ok(n+'durchgelaufen',false,String(e&&e.stack||e))}finally{try{await rq('DELETE',B)}catch(e){}wd.kill();xv.kill();await s.zu()}}
await Promise.all([runde('tablet',1180,860,false),warte(300).then(()=>runde('handy',470,844,true))]);await ende();
