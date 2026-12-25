/* GoodNotes-Heft öffnen, Wort ändern, dazuschreiben, speichern, wieder öffnen */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const s=await dateien(),d=mkdtempSync(join(tmpdir(),'hs-'));
for(const art of['tablet','handy']){const g=await geraet({url:s.url,geraet:art,dunkel:art==='handy'}),{p}=g,n=art+': ';
  await p.addStyleTag({content:'#toast{visibility:hidden!important}'});
  await g.text('# Mein Heft\nDas hier ist die erste Zeile im Heft.\nUnd darunter steht noch eine zweite.');let f=await g.lade('#gnb');const heft=join(d,art+'.goodnotes');writeFileSync(heft,f.b);
  const auf=async x=>{await p.evaluate(()=>tab('ws'));await p.setInputFiles('#wsfile',x);await p.waitForFunction(()=>[...document.querySelectorAll('.wspg canvas')].some(c=>c.width>100));await p.waitForTimeout(500);return p.evaluate(()=>wsInfo())};
  const i0=await auf(heft),P=i0.pages[0];ok(n+'Heft geöffnet, Wörter gefunden',P.units.length>=8,P.units.length);
  const tipp=async(x,y)=>{const e=p.locator('.wspg').first(),b0=await e.boundingBox(),v=p.viewportSize();let q=b0.y+y/P.W*b0.width;if(q<200||q>v.height-150){await p.mouse.move(v.width/2,v.height/2);await p.mouse.wheel(0,q-v.height*.4);await p.waitForTimeout(400)}const b=await e.boundingBox();await p.mouse.click(b.x+x/P.W*b.width,b.y+y/P.W*b.width);await p.waitForTimeout(200)};
  const u=[...P.units].sort((a,b)=>(b.b[2]-b.b[0])-(a.b[2]-a.b[0]))[1];await tipp((u.b[0]+u.b[2])/2,(u.b[1]+u.b[3])/2);ok(n+'Wort angetippt, Feld offen',await p.isVisible('#wsta'));
  await p.fill('#wsta','geändert');await p.click('#wsok');await tipp(80,P.H*.7);await p.fill('#wsta','Hier kommt etwas Neues dazu.');await p.click('#wsok');
  const i1=await p.evaluate(()=>wsInfo());ok(n+'eine Änderung, ein neuer Text',i1.ents.length===2&&i1.ents.filter(e=>e.rep).length===1,i1.ents);
  await p.click('#wsundo');ok(n+'Rückgängig',(await p.evaluate(()=>wsInfo().ents.length))===1);await tipp(80,P.H*.7);await p.fill('#wsta','Hier kommt etwas Neues dazu.');await p.click('#wsok');
  f=await g.lade('#wsgn');const neu=join(d,art+'2.goodnotes');writeFileSync(neu,f.b);const i2=await auf(neu);ok(n+'gespeichert und wieder lesbar',i2.pages.length===1&&i2.pages[0].units.length>P.units.length,[P.units.length,i2.pages[0].units.length]);
  ok(n+'altes Wort ist weg',!i2.pages[0].units.some(x=>Math.abs(x.b[0]-u.b[0])<.3&&Math.abs(x.b[2]-u.b[2])<.3&&Math.abs(x.b[1]-u.b[1])<.3));
  f=await g.lade('#wspdf');ok(n+'als PDF',f.b.slice(0,5).toString()==='%PDF-');ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu()}
rmSync(d,{recursive:true});await s.zu();await ende();
