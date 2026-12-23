#!/usr/bin/env node
/* Geteilte Schriften ver- und entschlüsseln (gleiches Format wie in der App, siehe „Schriften mit Passwort“ in index.html).

   HS_PASSWORT='…' node tools/schrift-schutz.mjs sperren  klartext.json fonts/name.json
   HS_PASSWORT='…' node tools/schrift-schutz.mjs oeffnen  fonts/name.json klartext.json

   Beim Sperren über eine vorhandene gesperrte Datei mit demselben Passwort bleibt der Schlüssel gleich,
   Geräte, die schon freigeschaltet sind, brauchen das Passwort dann nicht noch einmal.
   Klartext-Schriften nie committen. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pbkdf2Sync,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {deflateRawSync,inflateRawSync} from 'node:zlib';
const [,,cmd,src,dst]=process.argv,pw=process.env.HS_PASSWORT||'',ITER=600000;
const die=t=>{console.error(t);process.exit(1)};
if(!['sperren','oeffnen'].includes(cmd)||!src||!dst)die('Aufruf: HS_PASSWORT=… node tools/schrift-schutz.mjs sperren|oeffnen QUELLE ZIEL');
if(!pw)die('HS_PASSWORT fehlt.');
const norm=p=>p.normalize('NFKC').trim().toLowerCase().replace(/[\s\-\u2010-\u2015]+/g,'-');
const key=(salt,iter)=>pbkdf2Sync(Buffer.from(norm(pw)),Buffer.from(salt,'base64'),iter,32,'sha256');
const verOf=t=>{let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+'.'+t.length};
function open(o){const d=Buffer.from(o.data,'base64'),c=createDecipheriv('aes-256-gcm',key(o.salt,o.iter),Buffer.from(o.iv,'base64'));c.setAuthTag(d.subarray(-16));
  try{return inflateRawSync(Buffer.concat([c.update(d.subarray(0,-16)),c.final()])).toString('utf8')}catch(e){return null}}
if(cmd==='oeffnen'){const o=JSON.parse(readFileSync(src,'utf8'));if(o.format!=='handschrift-locked')die('Diese Datei ist nicht gesperrt.');const t=open(o);if(t===null)die('Das Passwort stimmt nicht.');writeFileSync(dst,t);console.log('geöffnet:',o.name)}
else{const t=readFileSync(src,'utf8'),f=JSON.parse(t);if(f.format!=='handschrift-font')die('Das ist keine Schrift-Datei.');if(norm(pw).length<8)die('Mindestens 8 Zeichen.');
  let salt=randomBytes(16).toString('base64');if(existsSync(dst)){const o=JSON.parse(readFileSync(dst,'utf8'));if(o.format==='handschrift-locked'&&o.iter===ITER&&open(o)!==null)salt=o.salt}
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(salt,ITER),iv),d=Buffer.concat([c.update(deflateRawSync(Buffer.from(t),{level:9})),c.final(),c.getAuthTag()]);
  writeFileSync(dst,JSON.stringify({format:'handschrift-locked',version:1,name:f.name,ver:verOf(t),iter:ITER,salt,iv:iv.toString('base64'),data:d.toString('base64')}));console.log('gesperrt:',f.name,verOf(t))}
