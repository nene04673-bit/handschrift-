/* Zum ersten Mal geöffnet, noch ohne eigene Schrift: Einführung, Überschriften von Hand, Wege zur ersten Schrift */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
const s=await dateien();
for(const art of['handy','tablet']){const g=await geraet({url:s.url,leer:true,intro:true,geraet:art,dunkel:art==='handy'}),{p}=g,n=art+': ';await p.waitForTimeout(700);
  const hand=()=>p.evaluate(()=>[...document.querySelectorAll('.hw[data-hw]')].filter(e=>!e.classList.contains('hwon')).map(e=>e.dataset.hw));
  ok(n+'Überschriften stehen von Hand da',!(await hand()).length,await hand());
  const eng=k=>p.evaluate(k=>[...document.querySelectorAll(k+' button')].filter(b=>b.offsetParent).filter(b=>{const r=document.createRange();r.selectNodeContents(b);const t=r.getBoundingClientRect(),q=b.getBoundingClientRect();return t.width&&(t.left<q.left+3||t.right>q.right-3||q.right>innerWidth)}).map(b=>b.textContent),k);
  const oben=()=>p.evaluate(()=>document.querySelector('#inext').getBoundingClientRect().top);const h0=await oben();let gut=true;
  for(let i=0;i<4;i++){const b=await eng('#intro');gut=gut&&!b.length&&Math.abs(await oben()-h0)<2;if(i<3){await p.click('#inext');await p.waitForTimeout(400)}}
  ok(n+'Einführung: vier Blätter, Knöpfe bleiben an ihrem Platz',gut);await p.click('#inext');await p.waitForTimeout(300);ok(n+'danach ist sie zu',!await p.isVisible('#intro'));
  ok(n+'Begrüßung nur auf der ersten Seite',await p.isVisible('#welcome')&&(await p.click('#t-ws'),!await p.isVisible('#welcome')));
  await p.click('#t-text');await p.waitForTimeout(400);await p.locator('#pages').getByRole('button',{name:'Schnellstart'}).click();await p.waitForTimeout(400);
  ok(n+'Textseite führt zum Schnellstart',await p.isVisible('#qshead')&&/und/.test(await p.textContent('#bigc')));ok(n+'Knöpfe im Schnellstart haben Platz',!(await eng('#learn')).length,await eng('#learn'));
  if(art==='handy')await p.screenshot({path:process.env.BILD||'/dev/null',type:'png'}).catch(()=>{});
  /* sobald eine Schrift da ist, schreibt die App ihre Überschriften damit */
  const bild=()=>p.evaluate(()=>document.querySelector('#apptitle canvas').toDataURL());const vor=await bild();const{schrift}=await import('./kunstschrift.mjs');await p.evaluate(f=>setFont(importFont(f,'test')),schrift('Meine',3,9));await p.waitForTimeout(400);ok(n+'mit eigener Schrift wechseln die Überschriften',vor!==await bild());
  ok(n+'keine Fehlermeldungen',!g.fehler.length,g.fehler)}
await s.zu();await ende();
