/* Umzug: alte Adresse zeigt den Hinweis, Umzugsdatei bringt alles auf die neue */
import {ok,dateien,geraet,ende} from './hilfe.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const d=mkdtempSync(join(tmpdir(),'hs-')),NEU='https://schrift.example/',alt=await dateien({'umzug.json':JSON.stringify({neu:NEU})}),neu=await dateien({'umzug.json':'{"neu":""}'});
const A=await geraet({url:alt.url,name:'Meine Testschrift'});await A.p.waitForSelector('#mvban:not([hidden])');ok('alte Adresse zeigt den Hinweis',true);
await A.text('# Biologie\nDieser Text zieht mit um.');await A.p.click('#mvgo2');ok('Link zur neuen Adresse',await A.p.getAttribute('#mvlink','href')===NEU);
const f=await A.lade('#mvsave');ok('Umzugsdatei',f.name.startsWith('Handschrift-Umzug')&&f.name.endsWith('.json'),f.name);const datei=join(d,f.name);writeFileSync(datei,f.b);
const B=await geraet({url:neu.url,geraet:'handy',leer:true});ok('neue Adresse ohne Hinweis',!(await B.p.isVisible('#mvban')));ok('Willkommen sichtbar',await B.p.isVisible('#welcome'));
await B.p.setInputFiles('#file',datei);await B.p.waitForTimeout(1500);await B.p.reload();await B.p.waitForTimeout(1200);
ok('Schrift ist da',(await B.p.evaluate(()=>[...document.querySelectorAll('#font option')].map(o=>o.textContent))).includes('Meine Testschrift'));
ok('Text ist da',await B.p.evaluate(()=>JSON.parse(fullBackup()).docs.some(x=>x.text.includes('zieht mit um'))));
ok('gleiche Buchstaben',await A.p.evaluate(()=>Object.keys(Object.values(JSON.parse(fullBackup()).glyphs).find(g=>g.a)).length)===await B.p.evaluate(()=>Object.keys(Object.values(JSON.parse(fullBackup()).glyphs).find(g=>g.a)).length));
/* Unsinn in umzug.json darf nichts kaputt machen */
for(const[n,t]of[['kein JSON','<html>'],['http statt https','{"neu":"http://x.example/"}'],['Skript','{"neu":"javascript:alert(1)"}'],['Datei fehlt',null]]){const s=await dateien(t===null?{}:{'umzug.json':t}),C=await geraet({url:s.url,leer:true,vorher:t===null?c=>c.route('**/umzug.json',r=>r.fulfill({status:404,body:''})):null});await C.p.waitForTimeout(300);ok('umzug.json: '+n+' → kein Hinweis',!(await C.p.isVisible('#mvban'))&&!C.fehler.length,C.fehler);await C.zu();await s.zu()}
ok('keine Fehler im Browser',!A.fehler.length&&!B.fehler.length,[...A.fehler,...B.fehler]);rmSync(d,{recursive:true});await alt.zu();await neu.zu();await ende();
