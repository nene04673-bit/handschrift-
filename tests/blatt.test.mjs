/* Arbeitsblatt als PDF ausfüllen: Original bleibt scharf, die Schrift sitzt genau dort, wo sie in der App steht */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
import {PDFDocument,StandardFonts,degrees} from '../vendor/pdf-lib/pdf-lib.min.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const d=mkdtempSync(join(tmpdir(),'hs-')),s=await dateien();
/* Vier Seiten: normal, gedreht, beschnitten, mit verstelltem Maßstab im Inhalt */
const D=await PDFDocument.create(),F=await D.embedFont(StandardFonts.Helvetica);
const seite=(g,t)=>{const p=D.addPage(g);p.drawText(t,{x:60,y:g[1]-80,size:18,font:F});for(let i=0;i<8;i++)p.drawLine({start:{x:60,y:g[1]-150-i*40},end:{x:g[0]-60,y:g[1]-150-i*40},thickness:.7});return p};
seite([595,842],'Normale Seite');seite([595,842],'Gedrehte Seite').setRotation(degrees(90));const c=seite([700,900],'Beschnittene Seite');c.setCropBox(40,50,600,800);
const m=seite([595,842],'Seite mit Feld');const feld=D.getForm().createTextField('name');feld.setText('Lena');feld.addToPage(m,{x:60,y:120,width:200,height:24});
const roh=await D.save(),blatt=join(d,'Blatt.pdf');writeFileSync(blatt,roh);
for(const art of['tablet','handy']){const g=await geraet({url:s.url,geraet:art}),{p}=g,n=art+': ';
  const auf=async x=>{await p.evaluate(()=>tab('ws'));await p.setInputFiles('#wsfile',x);await p.waitForFunction(()=>document.querySelectorAll('.wspg').length===4&&document.querySelector('.wspg canvas').width>100);await p.waitForTimeout(300)};
  const bild=async i=>{await p.locator('.wspg').nth(i).evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(500);return p.evaluate(i=>{const[a,b]=document.querySelectorAll('.wspg')[i].querySelectorAll('canvas'),c=document.createElement('canvas');c.width=500;c.height=Math.round(500*a.height/a.width);const x=c.getContext('2d');x.drawImage(a,0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);const q=x.getImageData(0,0,c.width,c.height).data;let r=[1e9,1e9,-1,-1],k=0;for(let j=0;j<q.length;j+=4)if(q[j+2]>q[j]+45){const X=j/4%c.width,Y=Math.floor(j/4/c.width);k++;r=[Math.min(r[0],X),Math.min(r[1],Y),Math.max(r[2],X),Math.max(r[3],Y)]}return{r,k}},i)};
  await auf(blatt);
  for(let i=0;i<4;i++){const e=p.locator('.wspg').nth(i);await e.evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(450);const b=await e.boundingBox(),v=p.viewportSize();const y=Math.min(Math.max(b.y+b.height*.45,160),v.height-160);await p.mouse.click(b.x+b.width*.2,y);await p.waitForSelector('#wsta:visible');await p.fill('#wsta','Antwort '+(i+1));await p.click('#wsok');await p.waitForTimeout(150)}
  const vor=[];for(let i=0;i<4;i++)vor.push(await bild(i));ok(n+'auf jeder Seite steht etwas',vor.every(x=>x.k>60),vor);
  const f=await g.lade('#wspdf');writeFileSync(join(d,'neu.pdf'),f.b);ok(n+'klein, weil kein Bild',f.b.length<roh.length+60000,f.b.length);
  const N=await PDFDocument.load(f.b);ok(n+'gleiche Seiten, gleiche Drehung',N.getPageCount()===4&&N.getPage(1).getRotation().angle===90&&N.getPage(2).getCropBox().width===600);ok(n+'Formularfeld bleibt',N.getForm().getTextField('name').getText()==='Lena');
  await auf(join(d,'neu.pdf'));for(let i=0;i<4;i++){const a=vor[i],b=await bild(i);ok(n+'Seite '+(i+1)+': gleiche Stelle',a.r.every((x,j)=>Math.abs(x-b.r[j])<=2),[a,b])}
  ok(n+'Text im PDF bleibt Text',await p.evaluate(async u=>{const M=await import('./vendor/pdfjs/pdf.min.mjs'),doc=await M.getDocument({data:Uint8Array.from(atob(u),c=>c.charCodeAt(0))}).promise,t=await(await doc.getPage(3)).getTextContent();return t.items.map(x=>x.str).join(' ').includes('Beschnittene Seite')},f.b.toString('base64')));
  ok(n+'keine Fehler im Browser',!g.fehler.length,g.fehler);await g.zu()}
rmSync(d,{recursive:true});await s.zu();await ende();
