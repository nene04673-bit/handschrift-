/* Weitertippen rechnet nur ab der geänderten Zeile weiter: Das Ergebnis muss genau dasselbe sein wie beim vollständigen Neurechnen.
   Dazu: Seiten außer Sichtweite geben ihr Bild wieder her und kommen beim Zurückscrollen wieder */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
const s=await dateien(),g=await geraet({url:s.url}),{p}=g;await p.click('#t-text');
const BAUSTEINE=['# Titel mit __Strich__ und **fett**','Das ist ==markiert==, ~~falsch~~ und ((wichtig)) hier.','- Punkt mit __zwei Wörtern__','  - Unterpunkt [rot]farbig[/]','1. Nummer eins','> Ein Kasten mit etwas mehr Text, damit er über eine Zeile geht und umbricht.','| Kopf | Zahl |','|---|---|','| Wert | 12 |','Formel $a^2+b^2=c^2$ und $\\frac{1}{2}$ -> weiter.','','Ein {{Lücke}} Text.','Frage :: Antwort','---','[mindmap]','[/mindmap]'];
const satz='Heute schreibe ich einen langen Text über das Meer und die Wolken, die dort langsam vorbeiziehen. ',lang=n=>Array.from({length:n},(_,i)=>`Absatz ${i+1}: `+satz.repeat(3)).join('\n');
await p.evaluate(()=>{window.abdruck=L=>L.pages.map(q=>{let h=7;const f=new Float64Array(1),u=new Uint32Array(f.buffer),n=v=>{f[0]=v;h=Math.imul(h^u[0],16777619);h=Math.imul(h^u[1],16777619)};
    for(const r of q.ink){n(r.w);r.p.forEach(n)}for(const P of q.ink.full)for(let i=0;i<P.length;i++)n(P[i]);let j=JSON.stringify([q.words,q.hl,q.ink.map(r=>r.c||0),q.ink.full.map(P=>P.c||0)]);for(let i=0;i<j.length;i++)h=Math.imul(h^j.charCodeAt(i),16777619);return h>>>0}).join()+'|'+L.missing.join('');
  window.setz=t=>{const a=document.querySelector('#ta');a.value=t;a.dispatchEvent(new Event('input',{bubbles:true}))};
  window.gleich=()=>{const t0=performance.now(),a=layout(),t1=performance.now(),b=layout({neu:1}),t2=performance.now();return{g:abdruck(a)===abdruck(b),weiter:t1-t0,voll:t2-t1,n:b.pages.length}}});
let z=4711;const r=()=>{z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);return((z^z>>>14)>>>0)/4294967296},aus=a=>a[Math.floor(r()*a.length)];
let t=BAUSTEINE.join('\n')+'\n'+lang(8)+'\n'+BAUSTEINE.join('\n');const falsch=[];
for(let i=0;i<40;i++){const L=t.split('\n'),q=r(),k=Math.floor(r()*L.length);
  if(q<.3)t+=aus([' wort','!','\n','\nNeue Zeile. ']);else if(q<.6){const c=Math.floor(r()*(L[k].length+1));L[k]=L[k].slice(0,c)+aus(['x',' neu ','**','__','ß,',''])+L[k].slice(c+(r()<.4?1:0));t=L.join('\n')}
  else if(q<.75){L.splice(k,1);t=L.join('\n')}else if(q<.95){L.splice(k,0,aus(BAUSTEINE));t=L.join('\n')}else{L.splice(k,8);t=L.join('\n')}
  const e=await p.evaluate(t=>{setz(t);return gleich()},t);if(!e.g)falsch.push(i)}
ok('40 zufällige Änderungen: genau dasselbe Schriftbild',!falsch.length,falsch);
const e2=await p.evaluate(()=>{const R=[];for(const[k,v]of[['size',1.1],['thick',1.6],['messy',.7],['seed',99],['paper','kariert'],['format','a5'],['size',1]]){setS(k,v);R.push(gleich().g)}return R});
ok('geänderte Einstellungen rechnen neu',e2.every(Boolean),e2);
/* Wort verschieben, löschen, danach weiterschreiben */
await p.evaluate(t=>{setz(t);renderPreview()},lang(6));const e3=await p.evaluate(()=>{const o=[];const L0=layout(),w=L0.pages[0].words.filter(x=>x.core.length>3);const k=document.querySelector('#edopen');k.click();o.push(gleich().g);k.click();return[o,w.slice(0,3).map(x=>x.key)]});
await p.click('#edopen');const cv=p.locator('#pages canvas').first();await cv.scrollIntoViewIfNeeded();
const wo=await p.evaluate(()=>{const L=layout(),c=document.querySelector('#pages canvas').getBoundingClientRect(),k=c.width/L.g.W,w=L.pages[0].words.find(x=>x.core.length>6&&c.top+x.y0*k>500);return{x:c.left+(w.x0+w.x1)/2*k,y:c.top+(w.y0+(w.y1-w.y0)*.6)*k,key:w.key,x0:w.x0}});
await p.mouse.move(wo.x,wo.y);await p.mouse.down();await p.mouse.move(wo.x+30,wo.y+12,{steps:4});await p.mouse.up();await p.waitForTimeout(200);
const e4=await p.evaluate(k=>{const x0=layout().pages[0].words.find(w=>w.key===k).x0,a=gleich().g;setz(document.querySelector('#ta').value+' Und weiter.');const b=gleich().g,x1=layout().pages[0].words.find(w=>w.key===k).x0;return{a,b,x0,x1}},wo.key);
ok('verschobenes Wort bleibt an seiner Stelle, auch nach dem Weiterschreiben',e4.a&&e4.b&&Math.abs(e4.x0-e4.x1)<.001&&Math.abs(e4.x0-wo.x0)>3,[e3,wo,e4]);
await p.click('#edundo');const e5=await p.evaluate(k=>[gleich().g,layout().pages[0].words.find(w=>w.key===k).x0],wo.key);ok('Rückgängig setzt es zurück',e5[0]&&Math.abs(e5[1]-wo.x0)<.001,[e5,wo.x0]);await p.click('#edopen');
/* langer Text */
await p.evaluate(t=>{setz(t);renderPreview()},lang(70));const e6=await p.evaluate(()=>{const a=document.querySelector('#ta');gleich();const R=[];for(let i=0;i<3;i++){setz(a.value+' wort');R.push(gleich())}return R}),m=k=>e6.map(x=>x[k]).sort((a,b)=>a-b)[1];
ok(`langer Text (${e6[0].n} Seiten): Weitertippen braucht höchstens ein Drittel`,e6.every(x=>x.g)&&m('weiter')<m('voll')/3,e6);
await p.evaluate(()=>renderPreview());await p.waitForTimeout(400);const bild=()=>p.evaluate(()=>[...document.querySelectorAll('#pages canvas')].map(c=>c.width>300?1:0).join(''));
const n=e6[0].n,rolle=i=>p.evaluate(i=>document.querySelectorAll('#pages canvas')[i].scrollIntoView({block:'center'}),i);
for(let i=0;i<n;i++){await rolle(i);await p.waitForTimeout(60)}await p.waitForTimeout(300);const unten=await bild();await rolle(0);await p.waitForTimeout(400);const oben=await bild();
ok('Seiten außer Sichtweite geben ihr Bild her',unten.endsWith('1')&&unten.startsWith('00')&&unten.replace(/0/g,'').length<=5,unten);ok('beim Zurückscrollen sind sie wieder da',oben.startsWith('1')&&oben.endsWith('0'),oben);
const tinte=await p.evaluate(()=>{const c=document.querySelector('#pages canvas'),x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<x.length;i+=4)if(x[i]<110)n++;return n});ok('und auch wirklich gemalt',tinte>500,tinte);
ok('keine Fehlermeldungen',!g.fehler.length,g.fehler.slice(0,3));
await s.zu();await ende();
