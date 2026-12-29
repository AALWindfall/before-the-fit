// Validate before bringing up the local runtime. No implicit model downloads.
// Usage: node field/local-desk.mjs my-trials.csv NEW_DIRECTORY
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readNotes,readText} from '../records.mjs';
import {positive} from '../audit.mjs';
const [input,target,...rest]=process.argv.slice(2);
if(!input||!input.endsWith('.csv')||!target||rest.length)throw Error('Use node field/local-desk.mjs my-trials.csv NEW_DIRECTORY');
const rows=readNotes(readText(input));
for(const row of rows){
  if(!row.note.trim())throw Error('A note is required for Spark on '+row.id+'. For a manual review, open the CSV directly in the browser.');
  for(const value of [row.length,row.cycles,row.seconds])positive(value);
}
const dir=path.dirname(fileURLToPath(import.meta.url));
const capture=path.join(target,'capture');
const page=path.join(target,'review.html');
const run=(f,...args)=>execFileSync(process.execPath,[path.join(dir,f),...args],{stdio:'inherit',windowsHide:true});
console.log('Validated',rows.length,'rows. The output files will contain the original notes.');
fs.mkdirSync(target);
run('final-run.mjs',capture,input);
run('queue/desk.mjs',path.join(capture,'clarify.json'),capture,input);
run('tooling/build.mjs',page,capture,input);
console.log('Open review.html. Export your decision log before closing. Keep all files local.');
