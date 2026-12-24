// Recompute the review from a recorded capture. No model calls or downloads here.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {base,hash,fileHash} from './spark.mjs';
import {readText,digest,readNotes,checkChain} from './records.mjs';
import {audit,assess,fit,score} from './audit.mjs';
import {exercises,makeGate} from './gate.mjs';
import {checkBook} from './book.mjs';
const [out,dir,...extra]=process.argv.slice(2);
if(!out||extra.length)throw Error('Usage: node build.mjs NEW_OUTPUT_DIR [CAPTURE_DIR]');
const dest=path.resolve(out),p=name=>path.join(dest,name);
const src=name=>readText(path.join(base,name)),doc=name=>JSON.parse(src(name));
const data=audit(dir||base);
const receipt=await exercises(data,dest);
const getEdge=()=>{
 const run=doc('edge-run.json'),key=doc('edge-key.json'),lock=doc('edge-lock.json'),pre=doc('edge-pre.json');
 for(const [f,k] of [['edge.csv','input'],['edge-key.json','key'],['audit.mjs','scorer'],['PROTOCOL.md','protocol']]){
  assert.equal(digest(path.join(base,f)),pre[k]);
 }
 assert.equal(lock.locked['trials.csv'],pre.input);
 for(const f of ['spark.mjs','capture.mjs','records.mjs'])assert.equal(lock.locked[f],data.lock.locked[f]);
 assert.equal(run.env.weights.sha256,data.env.weights.sha256);
 assert.deepEqual(run.env.generation,data.env.generation);
 const source=readNotes(src('edge.csv'));
 checkChain(source,run);
 const rows=source.map((s,i)=>assess(s,run.rows[i]));
 const pairs=rows.filter((r,i)=>i%2===0&&r.state===key[r.id]&&rows[i+1].state===key[rows[i+1].id]).length;
 return {rows,key,score:score(rows,key),pairs,copied:rows.filter(r=>r.copy).length};
};
// The harder follow-up is displayed only alongside the original recorded teaching run.
const edge=data.demo && digest(path.join(dir||base,'run.json'))===hash(src('run.json'))?getEdge():null;
const payload={...data,layout:doc("layout.json"),receipt,edge,book:fs.readFileSync(p('Review.xlsx')).toString('base64')};
const serialized=JSON.stringify(payload).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
const exporter=['plan.mjs','pack.mjs','store.js'].map(f=>src(f).replace(/^import .*?;$/gm,'').replace(/^export /gm,'')).join('\n');
const html=src('shell.html').replace('/*STYLE*/',()=>src('bench.css')).replace('/*DATA*/',()=>serialized)
 .replace('/*FIT*/',()=>fit.toString()).replace('/*APP*/',()=>exporter+'\n'+src('desk.js'));
fs.writeFileSync(p('Review.html'),html,{flag:'wx'});
const settled=await (await makeGate(dest))('final-publication',['Review.xlsx','Review.html']);
if(settled.continue||settled.independent.some(Boolean))throw Error('Output not accepted');
checkBook(p('Review.xlsx'),data);
const book=await fileHash(p('Review.xlsx'));
assert.equal(book,receipt.sha256);
const readback=readText(p('Review.html')).split('<script id="payload" type="application/json">')[1].split('</script>')[0];
assert.deepEqual(JSON.parse(readback),JSON.parse(JSON.stringify(payload)));
const record={cohort:data.lock.cohort,stats:data.stats,all:data.all,proposed:data.proposed,
 edge:edge?{pairs:edge.pairs,...edge.score,copied:edge.copied}:null,receipt,settled,html:await fileHash(p('Review.html'))};
fs.writeFileSync(p('delivery.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
console.log('Review.xlsx',book,'\nReview.html',record.html);

