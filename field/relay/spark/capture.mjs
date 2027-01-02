// Shared host for one fresh process or offline replay. No prompt sees a
// numeric worksheet cell, a decision, a neighboring note or an answer key.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import path from 'node:path';
import {engine,requestBody,settings,hash} from '../../../spark.mjs';
import {follow} from '../../queue/ask.mjs';
import {checkRuntime,emptyCapture} from '../../batch.mjs';
import {collect} from '../../local-router.mjs';
import {canonical,sha} from '../../review.mjs';
import {checkPlan,receive} from '../link.mjs';
import {format,runtimeBuild,readCards} from './cards.mjs';

export function readJSON(file,limit=2_000_000) {
  const info = statSync(file);
  if (!info.isFile() || !info.size || info.size > limit) throw Error('Unexpected JSON input size.');
  return JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(readFileSync(file)));
}

const tasks = [['first',requestBody],['clarify',follow]];
function liveRuntime() {
  // The official LlamaRuntime verifies all files against the supplied
  // manifest. Also pin the manifest from this Windows x64 runtime-v1 asset.
  const manifest = readFileSync(path.join(engine,'runtime-manifest.json'));
  assert.equal(hash(manifest),'8eef593880f6fd7b18523e2bbd5d7c1b2e99c20fb0157a3a51df0dec6d053304',
    'Use the documented Windows x64 runtime-v1 release.');
  assert.equal(JSON.parse(manifest).commit,runtimeBuild);
  return collect;
}

export async function capture(plan,packet) {
  const approved = await checkPlan(plan);
  const aligned = await receive(approved,packet);
  const notes = aligned.filter(row => row.note.trim());
  const order = aligned.map(row => row.id);
  const skipped = aligned.filter(row => !row.note.trim()).map(row => row.id);
  const body = {schema:format,plan:approved.key,reply:packet.digest,order,skipped};
  // All validation, including row order and reply integrity, precedes
  // opening the runtime, hashing the weights, or acquiring a model lease.
  const run = !notes.length ? emptyCapture() : await liveRuntime()(async query => {
    for (const [task,make] of tasks) {
      for (const {id,note} of notes) await query(id,task,make(note));
    }
  });
  const report = {...body,run};
  report.seal = await sha(canonical(report));
  await verify(plan,packet,report);
  return report;
}

export async function verify(plan,packet,report) {
  const cards = await readCards(plan,packet,report);
  const {run} = report;
  checkRuntime(run);
  if (!run.rows.length) return cards;
  const {env} = run;
  assert.equal(env.platform,'win32');
  assert.equal(env.arch,'x64');
  assert.equal(env.build,runtimeBuild);
  assert(Number.isFinite(env.startedMs) && env.startedMs >= 0);
  assert.equal(new Date(run.endUTC).toISOString(),run.endUTC);
  const device = env.settings.device;
  assert(typeof device === 'string' && device.length);
  assert.deepEqual(env.settings,{...settings,device,gpuLayers:device === 'none' ? 0 : 99});
  const notes = (await receive(plan,packet)).filter(r => r.note.trim());
  let index = 0;
  for (const [task,make] of tasks) {
    for (const {id,note} of notes) {
      const response = run.rows[index++];
      assert.equal(response.id,id);
      assert.equal(response.task,task);
      assert.equal(response.request,hash(JSON.stringify(make(note))),'Request differs from source note.');
    }
  }
  assert.equal(run.rows.length,index);
  return cards;
}
