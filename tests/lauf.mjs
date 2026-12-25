/* Alle Tests, drei nebeneinander: node tests/lauf.mjs   Ein einzelner: node tests/export.test.mjs */
import {readdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const D=dirname(fileURLToPath(import.meta.url)),L=readdirSync(D).filter(f=>f.endsWith('.test.mjs')).map(f=>['node',join(D,f)]);L.push(['python3',join(D,'../server/test_server.py')]);
let schlecht=0;const einer=async()=>{for(let a;(a=L.shift());){const t=Date.now();let o='';const code=await new Promise(r=>{const k=spawn(a[0],[a[1]],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});k.stdout.on('data',x=>o+=x);k.stderr.on('data',x=>o+=x);k.on('close',r)});
  if(code)schlecht++;const ok=(o.match(/^ok /gm)||[]).length;console.log(`${code?'FEHLER':'ok    '} ${a[1].split('/').pop()}  ${ok} Prüfungen, ${((Date.now()-t)/1000).toFixed(0)} s`);if(code)console.log(o.split('\n').filter(z=>z&&!/^ok /.test(z)).join('\n'))}};
await Promise.all([einer(),einer(),einer()]);console.log(schlecht?schlecht+' Dateien mit Fehlern':'ALLES OK');process.exit(schlecht?1:0);
