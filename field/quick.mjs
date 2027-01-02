// One-command review. Node 24.11+, standard library only. No network or writes.
// Read the embedded data as bytes. Never execute scripts from the generated page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {relayStudy} from './relay/site.mjs';
import {gunzipSync} from 'node:zlib';
import {getJSON,here,rawHash} from './batch.mjs';
import {loadDesk,experiments} from './results.mjs';
import {cameraData} from './measure.mjs';
import {calculate,assign,flipTest,seal,exampleDraft,verifyLedger} from './review.mjs';
import {supplement} from './queue/site.mjs';
import {compare} from './queue/sparse.mjs';
import {replay} from './counting/trial.mjs';
import {verifyReturn} from './return.mjs';
import {sampleWindows} from './camera/intervals.mjs';
import {archiveCycles} from './camera/identity.mjs';
import {manualDesk} from './bench.mjs';
const p=(...f)=>path.resolve(here,...f);
const json=f=>getJSON(p(f));
const digest=f=>rawHash(p(f));
const ok=(name,detail)=>console.log('PASS  '+name.padEnd(12)+' '+detail);
const same=(a,b)=>assert.deepEqual(a,b);
const subject=process.argv[2]||p('../docs/index.html');
const src=fs.readFileSync(subject,'utf8');
const b64=src.match(/<script type="application\/octet-stream" id="pack">([a-z0-9+/=]+)<\/script>/i)?.[1];
assert(b64,'Expected the embedded public pack.');
const page=JSON.parse(gunzipSync(Buffer.from(b64,'base64'),{maxOutputLength:25e6}).toString('utf8'));
const desk=loadDesk(),studies=experiments(),camera=cameraData(),extra=supplement(desk),counting=replay();
const {receipt,decisions,questionTest:{summary:q}}=extra;
const original=json('example/Delivery.json'),layout=json('../layout.json');
const expected={desk,studies,camera,layout,original,counting,...await relayStudy(),...extra};
// Compare JSON data after removing in-memory undefined fields.
assert(JSON.stringify(page)===JSON.stringify(expected),'Rebuild the public page. The recorded data no longer match.');
ok('Offline page','Embedded notebook, replies, signals, experiments and source exports match the repository.');
const plan=fs.readFileSync(p('QUEUE-PLAN.md'),'utf8');
const listed=Array.from(plan.matchAll(/^([0-9a-f]{64})  (\S+)$/gm));
same(listed.length,16);
for(const [,hash,file] of listed)assert.equal(digest('../'+file),hash,file);
same([q.checked,q.counts.uncertain,q.passed,q.repeat.changed.length,q.repeat.identicalRankings],[120,30,true,0,true]);
same([q.totals.order.found,q.totals.words.found,q.totals.stack.found,q.totals.stack.missed],[6,16,21,9]);
ok('Questions','16 file digests, 2 × 240 requests. Of 30 unresolved notes, order found 6, cues 16, combined 21.');
const later=await compare(json('queue/sparse.json'));
same([later.sparse.requests,later.sameOrderedTopThree,later.sameCutoffSets,later.sameCutoffScores],[161,10,10,10]);
same(later.differences,[]);same(later.changedEnvironment,[]);
ok('Cost test','Post hoc. 161 requests matched. Ordered top three and ties reproduced on all 10 pages.');
same(studies.report,json('data/summary.json'));same(studies.results,json('data/decisions.json'));
same(counting.summary,json('counting/summary.json'));
same([studies.report.unseen.target,studies.report.holdout.target,counting.summary.met],[false,false,false]);
ok('Earlier work','Reproduced recorded outcomes for 132 + 201 screening notes and 72 counting notes.');
const verified=await verifyLedger(desk,decisions);
same(verified[0],await seal(desk,[],exampleDraft(desk)));
const {draft,result,seal:stamp}=verified[0];
same([result.accepted,result.gap,result.g],[15,3,9.8280141173]);
same(original.valid.seal,stamp);
const other=calculate(desk,assign(draft,'F3','use'));
same([other.g,other.gap],[9.8065019543,2]);
same(flipTest(desk).changes.filter(x=>x.closer).length,13);
ok('Notebook','15 kept, 3 repeats. Accepting the unexplained F3 shifts g from 9.828014 to 9.806502.');
const paths={'trials.csv':'../trials.csv','first.json':'data/desk/base/first.json','alternative.json':'data/desk/alternative.json',
 'Decisions.json':'example/Decisions.json','Before-the-Fit.xlsx':'example/Before-the-Fit.xlsx'};
same([original.book,original.receipt],[digest(paths['Before-the-Fit.xlsx']),digest(paths['Decisions.json'])]);
assert(original.empty.continue&&!original.fresh.continue&&original.altered.domain.includes('sheet2'));
same(receipt.runs.map(x=>x.stage),['original','swapped','restored']);
for(const {stage,authorizations,receipt:r,result:report} of receipt.runs){
 const swap=stage==='swapped';
 same(authorizations,[...Object.keys(paths).map(file=>({tool:'read',targets:[file]})),{tool:'write',targets:[]}]);
 same(r.outputs,[]);same(r.mutations,[]);
 same(r.inputs.map(x=>x.path),Object.keys(paths));
 for(const it of r.inputs){
  const expect=swap&&it.path==='Before-the-Fit.xlsx'?'572104791243be4a03d34ce034dde5333ac245fd571199bbf0a77396d88cfd2b':digest(paths[it.path]);
  same(it.sha256,expect);
 }
 const v=calculate(desk,swap?assign(assign(draft,'B3','hold'),'F3','use'):draft);
 same(report.matchesSeal,!swap);same(report.cacheMatchesColumnI,!swap);
 same([report.fromColumnI.g,report.fromColumnI.used,report.fromColumnI.repeats],[v.g,15,3]);
 same(report.fromColumnI.repeatMm,v.lengths.flatMap(x=>Array(x.gap).fill(x.mm)));
 same(report.cachedPlan.repeatMm,[450,750,850]);
}
ok('Handoff','Recorded Harness inputs and recomputed choices. MATCH → MISMATCH → MATCH. The gap total stays 3.');
const ret=await verifyReturn(desk,json('example/Repeat-receipt.json'));
const after=ret.ledger[0].result;
same([after.accepted,after.gap,after.g],[18,0,9.8245121127]);
// Run the full transport controls, saved Harness receipts and local replies.
for(const [file,...args] of [['relay/stress.mjs'],['dispatch/replay.mjs','--evidence'],['relay/spark/replay.mjs']]){
 const lines=execFileSync(process.execPath,[p(file),...args],{encoding:'utf8',windowsHide:true}).trim();
 assert(lines.includes('PASS'),file);
 if(file.includes('spark/'))assert(lines.includes('raw answers: 6/6'));
}
ok('Partner','195 swapped pairs, 15 reply orders, 78 reviews, four saved Harness runs and two Spark captures.');
const excel=json('example/native-excel.json');
assert(excel.isolatedProcessExited&&excel.sourceFilesUnchanged);
same([excel.sourceCsv,excel.decisions,excel.returns],[desk.csv,original.receipt,digest('example/Repeat-receipt.json')]);
same(excel.books.map(b=>b.formulaCount),[117,123]);
for(const b of excel.books){
 same(b.sha256,digest('example/'+b.file));assert(b.maxExcelVsReference<1e-9);
}
for(const f of ['Before-the-Fit.xlsx','Decisions.json','Delivery.json','After-repeats.xlsx','Repeat-receipt.json'])
 same(digest('../docs/'+f),digest('example/'+f));
ok('Repeats','Simulated return. 15 → 18 kept, 3 → 0 gaps. Two workbooks match the recorded Excel run.');
for(const n of [10,20]){
 const {rows,csv}=sampleWindows(camera.raw,n);
 const bytes=Buffer.from(csv),data=await manualDesk(bytes);
 assert(bytes.equals(fs.readFileSync(p('example/camera-'+n+'.csv'))));
 same(archiveCycles(data),n);
 same(rows.filter(x=>x.peak>5).length,n===10?12:11);
 same(data.rows.filter(x=>x.block).map(x=>x.id),n===10?[]:['C04']);
}
ok('Camera','19 public exports, 16 distinct traces. In the 12-trace subset, 20 cycles leave C04 blank.');
console.log('All checks used saved files. This did not start Spark, Harness, Excel or a browser.');
