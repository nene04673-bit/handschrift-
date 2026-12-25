/* Kaputte und bösartige Dateien: Die App lehnt sie ab oder übernimmt nur das Brauchbare, und sie startet danach noch */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
import {schrift} from './kunstschrift.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const d=mkdtempSync(join(tmpdir(),'hs-')),gute=schrift('Gute Schrift',3,5),F=(glyphs,x={})=>({format:'handschrift-font',version:1,name:'Fremd',glyphs,...x});
const kopie=()=>JSON.parse(JSON.stringify(gute.glyphs)),mit=f=>{const g=kopie();f(g);return g},a0=gute.glyphs.a.v[0];
const BOESE={
  'riesige Zahlen':F(mit(g=>{g.a.v=[{w:1e9,s:[[0,0,.5,1e9,1e9,.5]]}];g.b.v[0].w=1e300})),
  'keine Zahlen':F(mit(g=>{g.a.v=[{w:.3,s:[[null,'x',{}]]},{w:'3',s:[]},null,7];g.b=null;g.c='c';g.d={v:'nein'}})),
  'halbe Striche':F(mit(g=>{g.a.v=[{w:.3,s:[[0,0],[],[0,0,.5,.1]]}]})),
  'zu viele Punkte':F(mit(g=>{g.a.v=[{w:.3,s:[Array.from({length:600000},(_,i)=>i%3===2?.5:.1)]}]})),
  'falsche Zusätze':F(mit(g=>{g.a.v.forEach(v=>{v.m=[[0,1e9,0]];v.x=['a'];v.y=5});g.Hallo={w:1,v:[{w:1,s:[[0,0,.5,1,.3,.5]],m:[[99]]},{w:1,s:[[0,0,.5,1,.3,.5]],m:'nein'}]}})),
  'wilde Regler':F(kopie(),{style:{size:1e9,gap:-50,wsp:null,thick:'dick',messy:NaN,quatsch:1},prof:{v:1,r:{a:1},sp:{g:1e9,r:{a:-1e9}}}}),
  'komische Namen':{...F(kopie()),name:{x:1},writing:[1,2]},
};
const s=await dateien();
const lebt=async p=>{await p.reload();await p.waitForFunction(()=>typeof importFont==='function'&&!document.documentElement.classList.contains('boot'));await p.click('#t-text');await p.fill('#ta','Hallo, aber bitte klar: abc.');await p.waitForTimeout(500);
  return p.evaluate(()=>{const c=document.querySelector('#pages canvas');if(!c)return'keine Seite';const x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<x.length;i+=4)if(x[i]<110&&x[i+2]>x[i]+30)n++;return n>100&&document.querySelectorAll('#pages canvas').length<4?true:[n,document.querySelectorAll('#pages canvas').length]})};
for(const n in BOESE){const g=await geraet({url:s.url}),{p}=g,f=join(d,'f.json');writeFileSync(f,JSON.stringify(BOESE[n]));
  await p.setInputFiles('#file',f);await p.waitForTimeout(400);const l=await lebt(p);ok(n+': App läuft weiter',l===true&&!g.fehler.length,[l,g.fehler.slice(0,2)]);
  const r=await p.evaluate(()=>{const o=JSON.parse(fullBackup());let bad=0;for(const f in o.glyphs)for(const c in o.glyphs[f])for(const v of o.glyphs[f][c].v){if(!(v.w>=0&&v.w<80))bad++;for(const s of v.s)for(const x of s)if(typeof x!=='number'||Math.abs(x)>80)bad++}return{bad,size:o.settings.size,gap:o.settings.gap,n:Object.values(o.glyphs).length}});ok(n+': nur Brauchbares gespeichert',r.bad===0&&r.size<=1.4&&r.gap>=0,r);await g.zu()}
/* Sicherung mit einer kaputten und einer guten Schrift */
{const g=await geraet({url:s.url,leer:true}),{p}=g,f=join(d,'s.json');writeFileSync(f,JSON.stringify({format:'handschrift-backup',version:3,fonts:[{id:'main',name:'Kaputt',st:{size:1e9}},{id:'gut',name:'Gute Schrift',pf:{r:{a:9e9}}},null,{id:5}],glyphs:{main:{a:{v:[{w:1e9,s:[]}]}},gut:gute.glyphs},settings:{font:'gut',size:1e9,gap:'x'},docs:[{id:'d1',name:'Doku',t:1,text:'Hallo Doku'},{id:'d2',text:5},null]}));
  await p.setInputFiles('#file',f);await p.waitForTimeout(600);const l=await lebt(p);ok('Sicherung: gute Schrift kommt an, App läuft',l===true&&/Gute Schrift/.test(await p.evaluate(()=>document.querySelector('#font').selectedOptions[0].textContent))&&!g.fehler.length,[l,g.fehler.slice(0,2)]);await g.zu()}
/* Eine ältere Fassung hat die kaputte Schrift schon gespeichert: der nächste Start räumt auf */
{const g=await geraet({url:s.url}),{p}=g;await p.waitForTimeout(500);await p.evaluate(b=>new Promise((ok,no)=>{const r=indexedDB.open('handschrift',1);r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite'),o=t.objectStore('kv'),k=o.getAllKeys();k.onsuccess=()=>{for(const q of k.result)if(/glyphs/.test(q)){const v=o.get(q);v.onsuccess=()=>{const j=JSON.parse(v.result);j.a.v.push({w:1e9,s:[[0,0,.5,1e9,1e9,.5]]});o.put(JSON.stringify(j),q)}}};t.oncomplete=()=>{r.result.close();ok()};t.onerror=no}}));
  const l=await lebt(p);const n=await p.evaluate(()=>{const o=JSON.parse(fullBackup());return Object.values(o.glyphs).find(x=>x.a).a.v.length});ok('schon gespeicherter Unsinn wird beim Start aussortiert',l===true&&n===3&&!g.fehler.length,[l,n,g.fehler.slice(0,2)]);await g.zu()}
/* Geteilte Schrift auf der Liste */
{const z=await dateien({'fonts/index.json':JSON.stringify([{file:'boese.json'},{file:'gut.json'}]),'fonts/boese.json':JSON.stringify(BOESE['riesige Zahlen']),'fonts/gut.json':JSON.stringify(gute)}),g=await geraet({url:z.url}),{p}=g;await p.evaluate(()=>tab('gal'));await p.waitForTimeout(1200);
  ok('Liste geteilter Schriften zeigt beide',await p.locator('.gcard').count()===2,await p.locator('.gcard').allInnerTexts());await p.locator('.gcard',{hasText:'Fremd'}).getByText('Übernehmen').click();await p.waitForTimeout(400);const l=await lebt(p);ok('übernommen, App läuft',l===true&&!g.fehler.length,[l,g.fehler.slice(0,2)]);await g.zu();await z.zu()}
rmSync(d,{recursive:true});await s.zu();await ende();
