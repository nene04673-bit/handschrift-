/* Alle Ansichten und Fenster auf Tablet, Handy und Querformat: nichts ragt heraus, nichts ist abgeschnitten, alles ist groß genug zum Tippen.
   BILDER=ordner speichert zusätzlich Bildschirmfotos. */
import {ok,dateien,geraet,ende,GERAET} from './hilfe.mjs';
import {mkdirSync} from 'node:fs';
const O=process.env.BILDER;if(O)mkdirSync(O,{recursive:true});GERAET.schmal={viewport:{width:320,height:640},hasTouch:true,isMobile:true};GERAET.quer={viewport:{width:844,height:390},hasTouch:true,isMobile:true};GERAET.hoch={viewport:{width:820,height:1180},hasTouch:true};
const FENSTER=['drawer','setsheet','mvsheet','tplsheet','lnsheet','qssheet','aisheet','histsheet','lrsheet','pwsheet','gnrsheet','hlpsheet'];
/* Läuft in der Seite: sucht Fehler im sichtbaren Bereich */
function pruef(){const W=document.documentElement.clientWidth,o=[],name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):''))+' „'+(e.textContent||'').trim().slice(0,24)+'“';
  if(document.documentElement.scrollWidth>W+1)o.push('Seite breiter als Bildschirm: '+document.documentElement.scrollWidth+' > '+W);
  const rollt=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1)return true}return false};
  for(const e of document.querySelectorAll('button,a.b,input,select,textarea,h1,h2,h3,.seg,label')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||!r.height||s.visibility==='hidden'||+s.opacity===0||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;if(rollt(e))continue;
    if(r.left<-1||r.right>W+1)o.push('ragt heraus: '+name(e)+' '+Math.round(r.left)+'–'+Math.round(r.right));
    if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2&&s.overflow!=='visible'&&!e.querySelector('canvas'))o.push('Text abgeschnitten: '+name(e));
    if(e.tagName==='BUTTON'&&!e.disabled&&(r.height<28||r.width<24))o.push('zu klein zum Tippen: '+name(e)+' '+Math.round(r.width)+'×'+Math.round(r.height))}
  return[...new Set(o)].slice(0,8)}
const s=await dateien();
async function runde(art,dunkel){const g=await geraet({url:s.url,geraet:art,dunkel}),{p}=g,n=art+(dunkel?' dunkel':' hell')+' ';
  const schau=async(x,voll)=>{await p.waitForTimeout(330);const f=await p.evaluate(pruef);ok(n+x,!f.length,f);if(O)await p.screenshot({path:`${O}/${art}-${dunkel?'d':'h'}-${x.replace(/\W+/g,'_')}.png`,fullPage:!!voll})};
  await g.text('# Vulkane\nEin Vulkan entsteht, wenn **Magma** aufsteigt.\n- Lava fließt ins Tal\n- Asche steigt hoch\n');
  for(const t of['learn','text','ws','gal']){await p.evaluate(t=>{tab(t);scrollTo(0,0)},t);if(t==='gal')await p.waitForFunction(()=>document.querySelector('#galstat').textContent.length>0&&!/Lade/.test(document.querySelector('#galstat').textContent));await schau('Seite '+t,t!=='text')}
  ok(n+'alle vier Reiter sichtbar',await p.evaluate(()=>[...document.querySelectorAll('.tabs button')].every(b=>{const r=b.getBoundingClientRect(),w=document.querySelector('#tabw').getBoundingClientRect();return r.width>0&&r.left>=w.left-1&&r.right<=w.right+1})));
  await p.evaluate(()=>tab('gal'));await p.click('#shareopen');await schau('Schrift teilen');await p.evaluate(()=>tab('text'));
  for(const a of['gn','on','sn','mehr']){await p.locator(`#exapp [data-a=${a}]`).scrollIntoViewIfNeeded();await p.click(`#exapp [data-a=${a}]`);await schau('Export '+a)}
  await p.evaluate(()=>document.querySelector('#edopen').click());await schau('Bearbeiten');ok(n+'„Fertig“ ist erreichbar',await p.isVisible('#eddone'));await p.click('#eddone');await p.waitForTimeout(200);ok(n+'Leiste wieder da',await p.isVisible('#edopen'));
  for(const f of FENSTER){await p.evaluate(f=>{f==='mvsheet'?mvOpen():overlay(f,true)},f);await schau('Fenster '+f);await p.evaluate(f=>overlay(f,false),f);await p.waitForTimeout(230)}
  ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu()}
const alle=[['tablet',0],['handy',1],['schmal',0],['quer',1],['hoch',1],['handy',0]],nur=process.argv[2];
await Promise.all([0,1,2].map(async i=>{for(let k=i;k<alle.length;k+=3)if(!nur||alle[k][0]===nur)await runde(alle[k][0],!!alle[k][1])}));
await s.zu();await ende();
