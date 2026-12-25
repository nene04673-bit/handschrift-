/* Fragen und Antworten in den Einstellungen */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
const s=await dateien(),B=process.env.BILDER;
for(const art of['tablet','handy']){const n=art+': ',g=await geraet({url:s.url,geraet:art,dunkel:art==='handy'}),{p}=g;
  await p.click('#setgo');await p.click('#shelp');ok(n+'öffnet sich, Einstellungen zu',await p.isVisible('#hlpsheet')&&!(await p.isVisible('#setsheet')));await p.waitForTimeout(400);
  const f=p.locator('#hlpsheet details'),z=await f.count();ok(n+'mindestens zehn Fragen',z>=10,z);
  for(let i=0;i<z;i++){await f.nth(i).locator('summary').click();if(!(await f.nth(i).locator('p').isVisible())||(await f.nth(i).locator('p').innerText()).length<40)ok(n+'Antwort '+i,false)}
  /* Was in Anführungszeichen steht, muss es in der App auch geben */
  const fehlt=await p.evaluate(()=>{const q=[...document.querySelectorAll('#hlpsheet p')].map(e=>e.textContent).join(' ').match(/„[^“]+“/g).flatMap(x=>x.slice(1,-1).split(' → ')),h=document.querySelector('#hlpsheet').cloneNode(true),d=document.body.cloneNode(true);d.querySelector('#hlpsheet').remove();const t=d.textContent.replace(/\u00a0/g,' ');return[...new Set(q)].filter(x=>!t.includes(x))});
  ok(n+'alle genannten Knöpfe gibt es',!fehlt.length,fehlt);
  ok(n+'passt auf den Bildschirm',await p.evaluate(()=>{const r=document.querySelector('#hlpsheet').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}));
  if(B){await p.evaluate(()=>{document.querySelectorAll('#hlpsheet details').forEach((d,i)=>d.open=i===1);document.querySelector('#hlpsheet').scrollTop=0});await p.waitForTimeout(250);await p.screenshot({path:B+'/hilfe-'+art+'.png'})}
  await p.click('#hlpclose');ok(n+'zurück zu den Einstellungen',await p.isVisible('#setsheet'));ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu()}
await s.zu();await ende();
