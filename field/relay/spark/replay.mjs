// No model or network. Default mode also checks the exact four archived files.
import assert from 'node:assert/strict';
import {roundMs} from '../../../spark.mjs';
import {readJSON,verify} from './capture.mjs';
import {publicRuns} from './evidence.mjs';

async function inputs(files) {
  if (!files.length) return publicRuns();
  if (files.length !== 3 && files.length !== 4) {
    console.error('Use node field/relay/spark/replay.mjs [Plan.json Reply.json RUN.json [RERUN.json]]');
    process.exit(1);
  }
  const [plan,packet,...reports] = files.map(f => readJSON(f,20_000_000));
  const cards = await Promise.all(reports.map(report => verify(plan,packet,report)));
  return {reports,cards};
}

const files = process.argv.slice(2);
const {reports,cards} = await inputs(files).catch(error => {
  // Keep local note fragments, paths and assertion diffs out of shared logs.
  if (!files.length) throw error;
  console.error('Replay failed. Check the plan, reply and capture files.');
  process.exit(1);
});
const first = reports[0].run.rows;
for (const [i,report] of reports.entries()) {
  const {env,rows} = report.run;
  const total = roundMs(rows.reduce((s,r) => s+r.ms,0));
  const copies = cards[i].rows.flatMap(r => [r.first,r.clarify]).filter(c => c?.copied).length;
  console.log('PASS',i+1,'| notes',report.order.length,'| skipped',report.skipped.length,
    '| exact excerpts',copies+'/'+rows.length,'| serial requests',total,'ms | startup',env?.startedMs ?? 0,'ms');
}
if (reports.length === 2) {
  const again = reports[1].run.rows;
  assert.equal(again.length,first.length);
  const same = again.filter((r,i) => r.request === first[i].request && r.finish === first[i].finish &&
    r.raw === first[i].raw).length;
  console.log('Matching requests, finish reasons and raw answers:',same+'/'+first.length);
}
