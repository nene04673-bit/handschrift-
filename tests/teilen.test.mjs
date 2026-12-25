/* Teilen-Menü wie auf dem iPad: klappt sofort, wird abgebrochen, kommt zu spät, geht gar nicht */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
const s=await dateien();
for(const art of['tablet','handy']){const n=art+': ',g=await geraet({url:s.url,geraet:art,dunkel:art==='handy',vorher:c=>c.addInitScript(()=>{window.TEIL=[];window.WIE='gut';window.LADEN=[];
    navigator.canShare=()=>true;navigator.share=async d=>{const w=window.WIE;TEIL.push([w,...d.files.map(f=>f.name)]);if(w==='spaet'){window.WIE='gut';throw new DOMException('x','NotAllowedError')}if(w==='nie')throw new DOMException('x','NotAllowedError');if(w==='ab')throw new DOMException('x','AbortError');if(w==='kaputt')throw new TypeError('x')};
    const k=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)LADEN.push(this.download);else k.call(this)}})}),{p}=g;
  await g.text('Der Vulkan spuckt Lava.');
  const los=async(wie,sel='#gnb')=>{await p.evaluate(w=>{WIE=w;TEIL.length=LADEN.length=0;document.querySelector('#pstat').textContent=''},wie);await p.click(sel);await p.waitForFunction(()=>TEIL.length>0);await p.waitForTimeout(250);return p.evaluate(()=>({teil:TEIL.length,laden:LADEN.length,leiste:!document.querySelector('#shbar').hidden,status:document.querySelector('#pstat').textContent}))};
  let r=await los('gut');ok(n+'sofort geteilt',r.teil===1&&!r.laden&&!r.leiste&&/gespeichert/.test(r.status),r);
  r=await los('ab');ok(n+'abgebrochen: nichts passiert',r.teil===1&&!r.laden&&!r.leiste&&!/gespeichert/.test(r.status),r);
  r=await los('spaet');ok(n+'zu spät: Leiste mit Knopf',r.leiste&&!r.laden&&!/gespeichert/.test(r.status),r);
  ok(n+'Leiste passt auf den Bildschirm',await p.evaluate(()=>{const b=document.querySelector('#shbar').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&b.height<120}));if(process.env.BILDER)await p.screenshot({path:process.env.BILDER+'/teilen-'+art+'.png'});
  await p.click('#shgo');await p.waitForTimeout(150);r=await p.evaluate(()=>({teil:TEIL.length,zu:document.querySelector('#shbar').hidden,status:document.querySelector('#pstat').textContent}));ok(n+'zweites Tippen teilt',r.teil===2&&r.zu&&/gespeichert/.test(r.status),r);
  await los('spaet');await p.click('#shx');ok(n+'Leiste lässt sich schließen',await p.isHidden('#shbar'));
  r=await los('nie');await p.click('#shgo');await p.waitForTimeout(150);ok(n+'Teilen verboten: Datei wird geladen',await p.evaluate(()=>LADEN.length===1&&document.querySelector('#shbar').hidden));
  r=await los('kaputt');ok(n+'Teilen defekt: Datei wird geladen',r.laden===1&&!r.leiste,r);
  await p.click('#exapp [data-a=sn]');r=await los('spaet','#pngs');ok(n+'auch bei Bildern',r.leiste,r);await p.click('#shgo');await p.waitForTimeout(100);ok(n+'Bilder geteilt',/Teilen-Menü/.test(await p.textContent('#pstat')));
  ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu()}
await s.zu();await ende();
