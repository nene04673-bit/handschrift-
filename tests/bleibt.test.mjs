/* Ein angefangenes Arbeitsblatt oder Heft übersteht das Neuladen, und beim Öffnen einer anderen Datei geht nichts verloren */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
import {PDFDocument,StandardFonts} from '../vendor/pdf-lib/pdf-lib.min.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const d=mkdtempSync(join(tmpdir(),'hs-')),s=await dateien(),BI=process.env.BILDER;
const pdf=async(name,n)=>{const D=await PDFDocument.create(),F=await D.embedFont(StandardFonts.Helvetica);for(let k=0;k<n;k++){const p=D.addPage([595,842]);p.drawText(name+' '+(k+1),{x:60,y:770,size:20,font:F});for(let i=0;i<10;i++)p.drawLine({start:{x:60,y:690-i*40},end:{x:535,y:690-i*40},thickness:.7})}const f=join(d,name+'.pdf');writeFileSync(f,await D.save());return f};
const A=await pdf('Blatt A',3),Z=await pdf('Blatt B',1);
for(const art of['tablet','handy']){const n=art+': ',g=await geraet({url:s.url,geraet:art,dunkel:art==='handy'}),{p}=g;
  const info=()=>p.evaluate(()=>{const i=wsInfo();return{name:i.name,s:i.pages.length,t:i.ents.map(e=>e.t)}});
  const da=(nm,z)=>p.waitForFunction(([nm,z])=>wsInfo().name===nm&&document.querySelectorAll('.wspg').length===z&&[...document.querySelectorAll('.wspg canvas')].some(c=>c.width>100),[nm,z]);
  const schreib=async(i,t,fertig=true,fx=.2)=>{const e=p.locator('.wspg').nth(i);await e.evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(400);const b=await e.boundingBox(),v=p.viewportSize();await p.mouse.click(b.x+b.width*fx,Math.min(Math.max(b.y+b.height*.4,170),v.height-170));await p.waitForSelector('#wsta:visible');await p.fill('#wsta',t);if(fertig){await p.click('#wsok');await p.waitForTimeout(500)}};
  const neu=async()=>{await p.reload();await p.waitForFunction(()=>typeof importFont==='function'&&!document.documentElement.classList.contains('boot'))};
  /* Tinte des ersten Eintrags: muss nach dem Neuladen Punkt für Punkt gleich sein */
  const tinte=()=>p.evaluate(()=>JSON.stringify(wsInfo().ents.map(e=>[e.x,e.y,e.sz,e.id,e.pi])));
  await p.evaluate(()=>tab('ws'));await p.waitForTimeout(300);ok(n+'am Anfang leer',await p.isVisible('#wsempty')&&!(await p.isVisible('#wszu')));
  await p.setInputFiles('#wsfile',A);await da('Blatt A.pdf',3);await schreib(0,'Magma');await schreib(2,'Lava');const t0=await tinte();
  if(BI)await p.screenshot({path:`${BI}/bleibt-${art}.png`});
  await neu();await da('Blatt A.pdf',3);let i=await info();ok(n+'nach dem Neuladen wieder da',i.t.join()==='Magma,Lava'&&await tinte()===t0,i);ok(n+'Hinweis dazu',/vom letzten Mal/.test(await p.textContent('#wsstat')));
  await p.waitForTimeout(300);ok(n+'wieder auf derselben Seite',await p.locator('.wspg').nth(2).evaluate(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>innerHeight/2}));
  /* mitten im Schreiben in eine andere App gewechselt */
  await schreib(1,'halber Satz',false);await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});await p.waitForTimeout(250);
  await neu();await da('Blatt A.pdf',3);i=await info();ok(n+'auch der angefangene Eintrag',i.t.includes('halber Satz')&&i.t.length===3,i);
  await schreib(1,'noch eins',true,.65);ok(n+'weiterschreiben geht',(await info()).t.length===4);await p.click('#wsundo');await p.waitForTimeout(450);await neu();await da('Blatt A.pdf',3);ok(n+'Rückgängig wird auch gemerkt',(await info()).t.length===3);
  /* andere Datei öffnen, die alte zurückholen */
  await p.setInputFiles('#wsfile',Z);await da('Blatt B.pdf',1);ok(n+'andere Datei: leer, mit Angebot',(await info()).t.length===0&&await p.isVisible('#tact')&&await p.textContent('#tact')==='Zurückholen');
  ok(n+'andere Datei beginnt oben',await p.locator('.wspg').first().evaluate(e=>e.getBoundingClientRect().top>0));
  if(BI)await p.screenshot({path:`${BI}/zurueck-${art}.png`});
  await p.click('#tact');await da('Blatt A.pdf',3);ok(n+'zurückgeholt',(await info()).t.length===3);await p.waitForTimeout(300);await neu();await da('Blatt A.pdf',3);ok(n+'auch das ist gemerkt',(await info()).t.length===3);
  /* zwei Dateien schnell hintereinander, die erste braucht länger */
  await p.evaluate(()=>{const a=File.prototype.arrayBuffer;let k=0;File.prototype.arrayBuffer=async function(){if(!k++)await new Promise(r=>setTimeout(r,700));return a.call(this)}});
  await p.setInputFiles('#wsfile',A);await p.setInputFiles('#wsfile',Z);await p.waitForTimeout(1500);i=await info();ok(n+'die zuletzt gewählte Datei zählt',i.name==='Blatt B.pdf'&&i.s===1,i);
  /* Heft mit angehängter Seite */
  await g.text('Der Vulkan spuckt Lava.');const f=await g.lade('#gnb'),heft=join(d,art+'.goodnotes');writeFileSync(heft,f.b);await p.evaluate(()=>tab('ws'));await p.setInputFiles('#wsfile',heft);await da(art+'.goodnotes',1);
  await p.click('#wsadd');await schreib(1,'neue Seite');await neu();await da(art+'.goodnotes',2);ok(n+'Heft mit angehängter Seite',(await info()).t.join()==='neue Seite');
  const h=await g.lade('#wsgn');ok(n+'Heft lässt sich danach speichern',h.b.length>1000);
  ok(n+'nichts davon in der Sicherung',await p.evaluate(()=>!fullBackup().includes('neue Seite')));
  await p.click('#wszu');ok(n+'geschlossen',await p.isVisible('#wsempty')&&!(await p.isVisible('#wszu')));await p.click('#tact');await da(art+'.goodnotes',2);ok(n+'Schließen lässt sich zurücknehmen',(await info()).t.join()==='neue Seite');
  await p.click('#wszu');await p.waitForTimeout(300);await neu();await p.waitForTimeout(700);ok(n+'nach dem Schließen bleibt es zu',await p.isVisible('#wsempty')&&(await info()).s===0);
  ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu();
  /* Gerät ohne Speicher dafür: alles andere geht trotzdem */
  if(art==='tablet'){const o=await geraet({url:s.url,vorher:c=>c.addInitScript(()=>{const k=indexedDB.open.bind(indexedDB);indexedDB.open=(a,b)=>{if(a==='handschrift-blatt')throw new Error('gesperrt');return k(a,b)}})});
    await o.p.evaluate(()=>tab('ws'));await o.p.setInputFiles('#wsfile',Z);await o.p.waitForFunction(()=>wsInfo().name==='Blatt B.pdf');await o.p.waitForTimeout(500);const x=await o.lade('#wspdf');ok('ohne Speicher: Öffnen und Speichern gehen',x.b.length>500&&!o.fehler.length,o.fehler);await o.zu()}}
rmSync(d,{recursive:true});await s.zu();await ende();
