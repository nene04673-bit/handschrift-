/* Text schreiben und in alle Formate speichern */
import {ok,dateien,geraet,ende,REPO} from './hilfe.mjs';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const TEXT='# Vulkane\n## Entstehung\nEin Vulkan entsteht, wenn **Magma** aus dem Erdinneren aufsteigt. Das ist ==wichtig== für die Klausur.\n- Lava fließt langsam ins Tal\n- Asche steigt hoch in die Luft\n\n| Art | Form |\n| Schild | flach |\n| Schicht | steil |\n';
const s=await dateien(),g=await geraet({url:s.url}),{p}=g,d=mkdtempSync(join(tmpdir(),'hs-'));
await g.text(TEXT);ok('Vorschau zeigt eine Seite',await p.locator('#pages canvas').count()===1);
const tinte=()=>p.evaluate(()=>{const c=document.querySelector('#pages canvas'),x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<x.length;i+=4)if(x[i]<110&&x[i+2]>x[i]+20)n++;return n});
ok('Vorschau enthält Tinte',await tinte()>1500,await tinte());
/* PDF */
let f=await g.lade('#pdf');ok('PDF',f.b.slice(0,5).toString()==='%PDF-'&&/%%EOF\s*$/.test(f.b.toString('latin1'))&&f.name.endsWith('.pdf'),f.name);
/* GoodNotes, geprüft mit dem unabhängigen Leser */
const GN='#gnb';f=await g.lade(GN);writeFileSync(join(d,'a.goodnotes'),f.b);const info=execFileSync('python3',[join(REPO,'goodnotes/goodnotes.py'),'info',join(d,'a.goodnotes')]).toString();ok('GoodNotes-Datei lesbar',/Strich/i.test(info)&&/[1-9]\d\d/.test(info),info.slice(0,300));
/* Weitere Formate */
const mehr=async a=>p.click(`#exapp [data-a=${a}]`);
await mehr('on');f=await g.lade('#onb');const i=f.b.indexOf('pHYs'),cm=f.b.readUInt32BE(16)/(f.b.readUInt32BE(i+4)*.0254)*2.54;ok('PNG kennt seine Größe',i===37&&cm>10&&cm<30,cm.toFixed(1)+' cm');
await mehr('mehr');f=await g.lade('#xoppb');const x=gunzipSync(f.b).toString(),st=[...x.matchAll(/<stroke [^>]*width="([^"]*)"[^>]*>([^<]*)</g)];
ok('Xournal++: gültiges XML mit Strichen',st.length>100&&await p.evaluate(x=>!new DOMParser().parseFromString(x,'text/xml').querySelector('parsererror'),x),st.length);
ok('Xournal++: eine Breite je Teilstück',st.every(m=>{const w=m[1].split(' ').length,k=m[2].split(' ').length/2;return w===1||w===k}));
f=await g.lade('#svgb');ok('SVG',/^<svg|^<\?xml/.test(f.b.toString())&&/<path/.test(f.b.toString()));
/* Formeln: unter einem Bruch bleibt genau eine Zeile frei, Hochzahlen sind klein, aber nicht dünn */
const y=async t=>{await g.text(t);return p.evaluate(()=>{const g=geo(),w=layout(g).pages[0].words;return Math.round((w[w.length-1].y1-w[0].y1)/g.LS)})};
ok('Bruch lässt eine Zeile frei',await y('$a/b = 2$\nWeiter')===2);ok('Leerzeile nach dem Bruch zählt mit',await y('$a/b = 2$\n\nWeiter')===2);ok('Formel ohne Bruch braucht keinen Platz',await y('$x^2 = 4$\nWeiter')===1);
const hoch=await p.evaluate(()=>{const F=buildWord(parseInline('$x^2$'),5,20,0),b=F.items.map(it=>{const o=[];inkGlyph(o,it.v,it.gx,it.dy,F.em,it.s,it.r,it.wp);let a=1e9,z=-1e9,w=0;for(const r of o){w=Math.max(w,r.w);for(let j=1;j<r.p.length;j+=2){a=Math.min(a,r.p[j]);z=Math.max(z,r.p[j])}}return{a,z,w}});return b.length===2&&b[1].a<b[0].a-2&&b[1].w>.6*b[0].w&&b[1].w<1.2*b[0].w});ok('Hochzahl steht oben und ist nicht zu dünn',hoch);
/* Langer Text: mehrere Seiten, alle im PDF */
await mehr('gn');await g.text('Lava: rot/gelb?.');f=await g.lade('#pdf');ok('sauberer Dateiname',f.name==='Lava rotgelb.pdf',f.name);
await g.text(('Das ist ein ganz normaler Satz für viele Seiten. '.repeat(12)+'\n').repeat(9));const n=await p.locator('#pages canvas').count();ok('mehrere Seiten',n>1,n);
await mehr('gn');f=await g.lade('#pdf');ok('PDF hat gleich viele Seiten',(f.b.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)||[]).length===n,n);
ok('keine Fehler im Browser',!g.fehler.length,g.fehler);rmSync(d,{recursive:true});await s.zu();await ende();
