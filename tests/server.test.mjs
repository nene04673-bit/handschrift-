/* Schriften teilen über den eigenen Server: hochladen, übernehmen, ersetzen, löschen */
import {ok,eigenerServer,geraet,ende} from './hilfe.mjs';
import {readFileSync,readdirSync} from 'node:fs';
const HAT=()=>document.querySelector('#font').selectedOptions[0].textContent;
const CODE='Tinte & Feder ß',PW='kreide-besen-lampe-42',s=await eigenerServer({UPLOAD_CODE:CODE});
const karte=(p,t)=>p.locator('.gcard',{hasText:t});
const A=await geraet({url:s.url}),B=await geraet({url:s.url,geraet:'handy',leer:true});
const teilen=async(g,name,pw,code)=>{await g.p.click('#t-gal');if(!await g.p.isVisible('#sname'))await g.p.click('#shareopen');await g.p.waitForTimeout(300);await g.p.fill('#sname',name);await g.p.fill('#spw',pw);await g.p.fill('#scode',code);await g.p.click('#smake')};
await A.p.click('#t-gal');await A.p.click('#shareopen');await A.p.waitForSelector('#scode');
ok('kein GitHub-Hinweis',!(await A.p.locator('#gal').innerText()).includes('GitHub'));
ok('Knopf heißt Hochladen',(await A.p.textContent('#smake'))==='Hochladen');
await teilen(A,'Lenas Schrift','',CODE);ok('ohne Passwort geht es nicht',/nur mit Passwort/.test(await A.p.textContent('#spwh')));
await teilen(A,'Lenas Schrift',PW,'');ok('ohne Code geht es nicht',/Upload-Code/.test(await A.p.textContent('#spwh')));
await teilen(A,'Lenas Schrift',PW,'falscher Code');await A.p.waitForFunction(()=>/Code stimmt nicht/.test(document.querySelector('#spwh').textContent));ok('falscher Code wird erklärt',true);
await teilen(A,'Lenas Schrift',PW,CODE);await A.p.waitForFunction(()=>/^Hochgeladen/.test(document.querySelector('#spwh').textContent));ok('hochgeladen',true);
const datei=readFileSync(s.daten+'/fonts/lenas-schrift.json','utf8');ok('auf dem Server liegt nur Verschlüsseltes',datei.includes('handschrift-locked')&&!datei.includes('"glyphs"')&&!datei.includes(PW));
await karte(A.p,'Lenas Schrift').waitFor();ok('eigene Karte hat Löschen',await karte(A.p,'Lenas Schrift').getByText('Vom Server löschen').isVisible());
/* Freund: sieht sie, entsperrt, übernimmt, schreibt damit */
await B.p.evaluate(()=>tab('gal'));await karte(B.p,'Lenas Schrift').waitFor();ok('Freund sieht kein Löschen',await B.p.getByText('Vom Server löschen').count()===0);
await karte(B.p,'Lenas Schrift').getByText('Entsperren').click();await B.p.fill('#pwi',PW);await B.p.click('#pwgo');await karte(B.p,'Lenas Schrift').getByText('Übernehmen').click();await B.p.waitForTimeout(500);
ok('Freund hat die Schrift',(await B.p.evaluate(HAT))==='Lenas Schrift');
/* Freund will unter demselben Namen hochladen */
await teilen(B,'Lenas Schrift',PW,CODE);await B.p.waitForFunction(()=>/gibt es schon/.test(document.querySelector('#spwh').textContent));ok('fremder Name ist geschützt',true);
/* Neue Fassung von A, B bekommt den Hinweis */
await teilen(A,'Lenas Schrift',PW,CODE);await A.p.waitForFunction(()=>!document.querySelector('#smake').disabled&&/^Hochgeladen/.test(document.querySelector('#spwh').textContent));
ok('ersetzt statt verdoppelt',readdirSync(s.daten+'/fonts').length===1&&readFileSync(s.daten+'/fonts/lenas-schrift.json','utf8')!==datei);
/* Liste mehrmals schnell hintereinander laden, die erste Antwort kommt zuletzt */
{let n=0;await A.p.route('**/api/fonts',async r=>{await new Promise(z=>setTimeout(z,[500,250,50][n++]||0));await r.continue()});await A.p.evaluate(()=>{const b=document.querySelector('#galre');b.click();b.click();b.click()});await A.p.waitForTimeout(1100);
  ok('schnelles Neuladen zeigt nichts doppelt',await karte(A.p,'Lenas Schrift').count()===1&&await A.p.locator('.gcard .quiet').count()===1,await A.p.locator('.gcard').allInnerTexts());await A.p.unroute('**/api/fonts')}
/* Löschen */
await A.p.click('#galre');await karte(A.p,'Lenas Schrift').getByText('Vom Server löschen').click();await A.p.waitForFunction(()=>/Noch keine geteilten|\d Schrift/.test(document.querySelector('#galstat').textContent)&&!document.querySelector('.gcard .quiet'));
ok('gelöscht',readdirSync(s.daten+'/fonts').length===0);ok('auf dem Gerät noch da',await A.p.evaluate(HAT)==='Kunstschrift');
ok('Sicherung enthält den Geräteschlüssel, nicht den Code',await A.p.evaluate(()=>{const o=JSON.parse(fullBackup());return/^[0-9a-f]{64}$/.test(o.srv.k)&&!JSON.stringify(o.srv).includes('Tinte')}));
ok('keine Fehler im Browser',!A.fehler.length&&!B.fehler.length,[...A.fehler,...B.fehler]);
await s.zu();
const SPERRE=readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/H='([0-9a-f]{64})'/)[1];
/* Ohne Upload-Code: Datei weitergeben. Mit SPERRE: neue Geräte sehen zuerst die Sperrseite */
const s2=await eigenerServer({UPLOAD_CODE:'',SPERRE:'1'});
const C=await geraet({url:s2.url,leer:true,vorher:c=>c.addInitScript(h=>localStorage.setItem('hs-unlock',h),SPERRE)});
await C.p.click('#t-gal');await C.p.click('#shareopen');await C.p.waitForTimeout(400);ok('Hochladen aus: Anleitung zum Verschicken',/Schick die Datei/.test(await C.p.locator('#sharep').innerText())&&!(await C.p.isVisible('#scode')));
const D=await C.c.browser().newContext(),q=await D.newPage();await q.goto(s2.url);await q.waitForTimeout(500);ok('neues Gerät sieht die Sperrseite',await q.isVisible('#gate')&&!(await q.isVisible('#ta')));
await s2.zu();await ende();
