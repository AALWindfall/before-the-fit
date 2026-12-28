// Offline | node field/replay.mjs   (Node 24, no model, no package install)
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {experiments,loadDesk} from './results.mjs';
import {cameraData} from './measure.mjs';
import {getJSON,here,inputsAt,rawHash} from './batch.mjs';
import {flipTest,verifyLedger,exampleDraft,seal} from './review.mjs';
const out=experiments();
assert.deepEqual(out.results,getJSON(inputsAt('decisions.json')));
assert.deepEqual(out.report,getJSON(inputsAt('summary.json')));
for (const name of ['unseen','holdout']){
  const study=out.report[name];
  console.log('\n'+name,study.n,'notes,',study.need,'require review. Two fresh captures:');
  console.table(Object.fromEntries(Object.entries(study.methods).map(([k,m])=>[k,{missed:m.missed,extra:m.extra,held:m.held,correct:m.correct}])));
  console.log('Target:',study.target?'met':'unmet','| repeat',study.repeat.requests,'requests compared,',
    study.repeat.changes.length,'different reply or request,',study.repeat.decisionFlips.length,'queue changes');
}
const desk=loadDesk(),trap=flipTest(desk);
const ref=getJSON(inputsAt('reference-trap.json'));
assert.equal(trap.changes.length,28);
for (const r of trap.changes){
  const v=ref.all_single_changes.find(x=>x.id===r.id);
  assert.equal(v.closer_to_conventional_g,r.closer);
  assert.equal(v.gap,r.gap);
  assert.ok(Math.abs(v.g_m_s2-r.g)<1e-8);
}
const example=n=>path.join(here,'example',n);
const sample=await verifyLedger(desk,getJSON(example('Decisions.json')));
assert.deepEqual(sample[0],await seal(desk,[],exampleDraft(desk)));
const delivery=getJSON(example('Delivery.json'));
assert.equal(sample[0].seal,delivery.valid.seal);
assert.equal(delivery.book,rawHash(example('Before-the-Fit.xlsx')));
assert.equal(delivery.receipt,rawHash(example('Decisions.json')));
assert.ok(delivery.empty.continue&&!delivery.fresh.continue&&delivery.altered.domain.includes('sheet2'));
console.log('\nTrial changes closer to the conventional value:',trap.changes.filter(x=>x.closer).length,'of 28');
console.log('Checked example',sample[0].result.g,'m/s²,',sample[0].result.gap,'repeats. Ledger and workbook hash match.');
const cam=cameraData();
console.log('Measured exports',Object.keys(cam.raw).length,'distinct series',cam.groups.length,'T01',cam.rows[0].received.status,'T02',cam.rows[1].received.seconds,'seconds');
console.log('Correct Spark routes',cam.summary.n-cam.summary.wrongModel.length,'of',cam.summary.n,'| auto-routed',cam.summary.automatic,'| measured intervals returned',cam.summary.answered);
console.log('PASS · reconstructed from recorded answers. No live inference or new Harness gate in this command.');
