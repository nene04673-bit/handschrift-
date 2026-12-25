/* Suchen und Ersetzen im GoodNotes-Heft. Hefte aus der App haben keine Schrifterkennung, deshalb bekommt das Testheft hier seine Wörter von Hand */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const s=await dateien(),d=mkdtempSync(join(tmpdir(),'hs-'));
for(const art of['tablet','handy']){const g=await geraet({url:s.url,geraet:art,dunkel:art==='handy'}),{p}=g,n=art+': ';await p.addStyleTag({content:'#toast{visibility:hidden!important}'});
  await g.text('Der Vulkan spuckt Lava.\nEin Vulkan ist heiß.\nVulkane gibt es viele.');const f=await g.lade('#gnb'),heft=join(d,art+'.goodnotes');writeFileSync(heft,f.b);
  await p.evaluate(()=>tab('ws'));await p.setInputFiles('#wsfile',heft);await p.waitForFunction(()=>[...document.querySelectorAll('.wspg canvas')].some(c=>c.width>100));await p.waitForTimeout(400);
  ok(n+'ohne erkannte Wörter kein Suchknopf',!(await p.isVisible('#wsfind')));
  /* Wörter in Lesereihenfolge beschriften */
  const zahl=await p.evaluate(()=>wsBeschriften('Der Vulkan spuckt Lava. Ein Vulkan ist heiß. Vulkane gibt es viele.'.split(' ')));ok(n+'Testheft beschriftet',zahl>=11,zahl);
  await p.click('#wsfind');const such=async t=>{await p.fill('#wsfq',t);await p.waitForTimeout(120);return p.textContent('#wsfn')};
  ok(n+'ganze Wörter',await such('vulkan')==='1 von 2',await such('vulkan'));await p.locator('#wsfw').evaluate(e=>e.click());ok(n+'auch in Wörtern',await such('vulkan')==='1 von 3');await p.locator('#wsfw').evaluate(e=>e.click());
  ok(n+'Satzzeichen stören nicht',await such('Lava')==='1 von 1');ok(n+'zwei Wörter',await such('Ein Vulkan')==='1 von 1');ok(n+'nichts gefunden',await such('Magma')==='Nichts gefunden'&&await p.isDisabled('#wsfa'));
  await such('Lava');await p.fill('#wsfr','Asche');await p.click('#wsf1');await p.waitForTimeout(150);let e=(await p.evaluate(()=>wsInfo().ents));ok(n+'Punkt bleibt beim Ersetzen',e.length===1&&e[0].t==='Asche.',e.map(x=>x.t));
  await such('Vulkan');await p.fill('#wsfr','Berg');await p.click('#wsfa');await p.waitForTimeout(200);e=await p.evaluate(()=>wsInfo().ents);ok(n+'alle ersetzt',e.length===3&&e.filter(x=>x.t==='Berg').length===2,e.map(x=>x.t));
  await p.click('#wsundo');ok(n+'ein Rückgängig für alle',(await p.evaluate(()=>wsInfo().ents.length))===1);
  ok(n+'Leiste passt auf den Bildschirm',await p.evaluate(()=>[...document.querySelectorAll('.wsbar button,.wsbar input')].every(x=>{const r=x.getBoundingClientRect();return!r.width||r.left>=0&&r.right<=innerWidth})));
  await p.keyboard.press('Escape');ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu()}
rmSync(d,{recursive:true});await s.zu();await ende();
