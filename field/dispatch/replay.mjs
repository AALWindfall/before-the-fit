// The host generates control replies with the shipping web app's logic. The
// independent operation receives exactly five public files from the Harness.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {root, harness, pin, files, runtime, sha} from '../handoff/runtime.mjs';
import {loadDesk} from '../results.mjs';
import {assign, seal} from '../review.mjs';
import {verifyReturn} from '../return.mjs';
import {issuePlan, makeReply, receive} from '../relay/link.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const evidenceOnly = args.length === 1 && args[0] === '--evidence';
const prepare = args[0] === '--prepare';
if (prepare || evidenceOnly) args.shift();
if (args.length && !(args.length === 2 && args[0] === '--save' && args[1]))
  throw Error('Use node field/dispatch/replay.mjs [--prepare] [--save NEW.json] or --evidence');
const output = args[1];
if (output && fs.existsSync(output)) throw Error('Choose a new output file.');

const operation = 'check_dispatch';
const skill = {id:'before-the-fit', executor:'operations.json'};
const sources = {
  decisions:['field/example/Decisions.json', 'd04dd96368511d01a1447e79fba98249510523f237647624bae9bc4ad9077f32'],
  plan:['field/relay/example/Plan.json', 'd512d5f98024c628e9811629c09fda64c600295cfc3b890b83e25457bb1ee532'],
  reply:['field/relay/example/Reply.json', 'c8d1265582de02c238efaa3f5a2d00445cca7e3dadbc0fa378c035e72f470287'],
  receipt:['field/example/Repeat-receipt.json', '6df49bd662e1721b64d4f1f352978c11c6bf549c262a173a562bdd159b4e0284'],
  workbook:['field/example/After-repeats.xlsx', '13b9bc17324bbb7d9b6ddb3e18b67b144a617619dcc8837219acbd22b9cfc5a2'],
};
const read = fs.readFileSync;
const parameters = Object.fromEntries(Object.entries(sources).map(([k,[f]]) => [k,path.basename(f)]));
const inputs = Object.values(sources).map(([f,expected]) => {
  const bytes = read(path.join(root,f));
  assert.equal(sha(bytes),expected,'Expected the published ' + f);
  return bytes;
});
const [history,plan,reply,receipt] = inputs.slice(0,4).map(bytes => JSON.parse(bytes));
const desk = loadDesk();
assert.deepEqual(await issuePlan(desk,history),plan);
assert.deepEqual(await receive(plan,reply),receipt.readings);
const returned = await verifyReturn(desk,receipt);
assert.deepEqual(returned.receipt.history,history);
const original = history.at(-1);
const child = returned.ledger[0];

// An alternate V1 changes only A2's reason. The length list, number of trials,
// actual choices and fit all stay the same. Both replies are valid in isolation.
const previous = original.draft.items.find(row => row.id === 'A2');
assert.deepEqual(previous,{id:'A2',choice:'hold',reason:'example'});
const alternate = await seal(desk,[],assign(original.draft,'A2','hold','interference'));
const otherPlan = await issuePlan(desk,[alternate]);
assert.deepEqual(otherPlan.slots,plan.slots);
assert.equal(alternate.result.g,original.result.g);
assert.notEqual(otherPlan.key,plan.key);
const wrong = await makeReply(otherPlan,reply.readings);
assert.deepEqual(await receive(otherPlan,wrong),receipt.readings);
await assert.rejects(receive(plan,wrong),{code:'otherPlan'});

// A right-plan control is also internally valid. Compare with the reviewed
// export to detect that two times have transposed while their sum stays fixed.
const swapped = structuredClone(reply.readings);
assert.deepEqual(swapped.map(r => r.id),['R003','R002','R001']);
[swapped[2].seconds,swapped[0].seconds] = [swapped[0].seconds,swapped[2].seconds];
const changed = await makeReply(plan,swapped);
assert.notDeepEqual(await receive(plan,changed),receipt.readings);
const cases = [
  ['reverse',reply,'MATCH'], ['other-plan',wrong,'WRONG_PLAN'],
  ['times-swapped',changed,'READING_DIFFERS'], ['restored',reply,'MATCH'],
];
const scripts = [path.join(here,skill.executor), path.join(here,'check.py'),
  path.join(harness,'resources/python/execute.py'), path.join(harness,'resources/python/tabular.py')];
const executor = scripts.map((file,i) => ({
  path:path.basename(file), sha256:i < 2 ? sha(read(file)) : files['resources/python/' + path.basename(file)],
}));
const names = Object.values(parameters);
const wire = data => Buffer.from(JSON.stringify(data,null,2) + '\n');
const target = (file,sha256) => ({path:path.basename(file),sha256});
const readRequests = names.map(name => ({tool:'read',targets:[name]}));
const expectedRequests = [...readRequests,{tool:'write',targets:[]}];
const expectedCells = [
  {id:'R001',field:'seconds',cell:'Trials!D35'},
  {id:'R003',field:'seconds',cell:'Trials!D37'},
];
function validate(runs) {
  assert.equal(runs.length,cases.length);
  for (const [i,[stage,packet,status]] of cases.entries()) {
    const run = runs[i], r = run.result;
    assert.equal(run.stage,stage);
    assert.deepEqual(run.authorizations,expectedRequests);
    const copies = inputs.with(2,wire(packet));
    assert.deepEqual(run.receipt,{version:1,operation,parameters,executor,outputs:[],mutations:[],
      inputs:names.map((name,j) => target(name,sha(copies[j])))});
    const order = packet.readings.map(row => row.id);
    assert.deepEqual(r,{
      expectedPlan:plan.key,receivedPlan:packet.plan,replyDigest:packet.digest,replyOrder:order,slots:plan.slots,
      verifiedExport:{
        before:{kept:15,repeats:[450,750,850],g:original.result.g},
        after:{kept:18,repeats:[],g:child.result.g},
        preservedDecisions:30,decision:child.seal,source:child.source,
      },
      matches:status==='MATCH',status,
      mapping:status==='WRONG_PLAN'?[]:plan.slots.map(({id},j) => ({
        id,replyPosition:order.indexOf(id)+1,cells:'Trials!A'+(35+j)+':I'+(35+j),decision:'Use',
      })),
      differences:status==='READING_DIFFERS'?expectedCells:[],
    });
    console.log(stage,status,status==='WRONG_PLAN'?'· same IDs, lengths and readings':
      status==='READING_DIFFERS'?'· Trials!D35 and D37':'· 15 → 18 kept · 3 → 0 repeats · g '+r.verifiedExport.after.g);
  }
  assert.deepEqual(runs.at(-1).result,runs[0].result);
  assert.deepEqual(runs.at(-1).receipt,runs[0].receipt);
  for (const [f,expected] of Object.values(sources)) assert.equal(sha(read(path.join(root,f))),expected);
}

const meta = {
  schema:'before-the-fit/dispatch-1',harness:pin,executor:'StructuredSkillExecutor',operation,
  control:{id:'A2',choice:'hold',originalReason:previous.reason,alternateReason:'interference',
    alternateSeal:alternate.seal,alternatePlan:otherPlan.key},
  upstream:files,
};
const reference = () => JSON.parse(read(path.join(here,'receipt.json')));

async function exercise() {
  const {runner,python} = await runtime(prepare);
  const directory = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'btf-dispatch-'));
  const local = name => path.join(directory,name);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(path|systemroot|windir|temp|tmp|tmpdir|lang|lc_all)$/i.test(key)));
  const runs = [];
  try {
    for (const [i,name] of names.entries()) fs.writeFileSync(local(name),inputs[i],{flag:'wx'});
    for (const [stage,packet] of cases) {
      // The host alone stages the controlled replies. The skill gets no writes.
      const bytes = wire(packet);
      if (stage==='reverse') assert.deepEqual(bytes,inputs[2]);
      else fs.writeFileSync(local(parameters.reply),bytes);
      const approved = names.map(name => fs.realpathSync(local(name)));
      const requests = [...approved.map(file => ({tool:'read',targets:[file]})),{tool:'write',targets:[]}];
      const authorizations = [];
      function authorize({tool,targets,skill:id,operation:op}) {
        assert.equal(id,skill.id);
        assert.equal(op,operation);
        assert.deepEqual({tool,targets},requests[authorizations.length]);
        authorizations.push({tool,targets:targets.map(file => path.basename(file))});
      }
      const {result,receipt:raw} = await runner.execute({
        skill,baseDirectory:here,operation,parameters,directory,authorize,python:python.exe,
        signal:AbortSignal.timeout(60000),environment:env,
      });
      assert.deepEqual(authorizations,expectedRequests);
      // Verify full paths and bytes first. Only the paths are abbreviated in the public receipt.
      function redact(items,paths) {
        assert.equal(items.length,paths.length);
        return items.map((item,i) => {
          const file = fs.realpathSync(paths[i]);
          assert.deepEqual(item,{path:file,sha256:sha(read(file))});
          return target(file,item.sha256);
        });
      }
      runs.push({stage,result,authorizations,receipt:{...raw,
        inputs:redact(raw.inputs,approved),executor:redact(raw.executor,scripts)}});
    }
  } finally {
    for (const name of names) if (fs.existsSync(local(name))) fs.unlinkSync(local(name));
    fs.rmdirSync(directory);
  }
  return {...meta,software:{node:process.version,python:python.python,packages:python.versions},runs};
}

const report = evidenceOnly ? reference() : await exercise();
const {runs,software,...identity} = report;
assert.deepEqual(identity,meta);
validate(runs);
const body = wire(report);
assert(!/(?:[a-z]:\\|\/Users\/|\/home\/|\/tmp\/|btf-dispatch-)/i.test(body.toString()),'Unexpected path');
if (evidenceOnly) {
  console.log('PASS · recorded evidence and controls verified with Node. No executor invoked.');
} else if (output) {
  fs.writeFileSync(output,body,{flag:'wx'});
  console.log('Saved four official executor receipts with filenames only.');
} else {
  const {software:prior,...saved} = reference();
  assert.deepEqual({...identity,runs},saved);
  console.log('PASS · four live executor calls match. Five authorized reads and no writes per call.');
}
