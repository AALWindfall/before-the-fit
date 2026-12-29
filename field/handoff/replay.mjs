// Only the host stages, swaps and restores files, all in one new temporary directory.
// The official executor calls our read-only operation once per stage.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {here, root, harness, pin, files, runtime, sha} from './runtime.mjs';

const args = process.argv.slice(2);
const prepare = args[0] === '--prepare';
if (prepare) args.shift();
if (args.length && !(args.length === 2 && args[0] === '--save' && args[1]))
  throw Error('Usage: node field/handoff/replay.mjs [--prepare] [--save NEW_FILE.json]');
const output = args[1];
if (output && fs.existsSync(output)) throw Error('Choose a new output file.');
const load = file => fs.readFileSync(file);
const parameters = {
  trials: 'trials.csv', first: 'first.json', second: 'alternative.json',
  decisions: 'Decisions.json', workbook: 'Before-the-Fit.xlsx',
};
const sources = [
  ['trials.csv', '5d3dc896dec313b645d2d8de33109ab174fed7b55e2db9f1754a0f8c48f54366'],
  ['field/data/desk/base/first.json', 'badf84c0845c36c680c06d7bf28e71f09fea98f3f90f6326c6ca1f0cff13c1cf'],
  ['field/data/desk/alternative.json', '0cb403f36c57d3c2f30cded7085031512dd2b0a64d5d93f106acc5849f9d5725'],
  ['field/example/Decisions.json', 'd04dd96368511d01a1447e79fba98249510523f237647624bae9bc4ad9077f32'],
  ['field/example/Before-the-Fit.xlsx', '8a1df3d34200d8cf2a50003777706cc609d3488e17d01b6cf786fb9aa5bf3c93'],
];
const sourceFiles = new Map(sources.map(([name, expected]) => {
  const bytes = load(path.join(root, name));
  assert.equal(sha(bytes), expected, 'Unexpected public example: ' + name);
  return [path.basename(name), bytes];
}));
assert.deepEqual([...sourceFiles.keys()], Object.values(parameters));
const {runner, python} = await runtime(prepare);
const pristine = sourceFiles.get(parameters.workbook);
const change = spawnSync(python.exe, ['-I', '-B', '-X', 'utf8', path.join(here, 'swap.py')],
  {input: pristine, windowsHide: true, timeout: 15000});
assert.equal(change.status, 0, 'Could not create the local two-cell test copy');
const swapped = change.stdout;
assert.notEqual(sha(pristine), sha(swapped));

const operation = 'check_handoff';
const skill = {id: 'before-the-fit', executor: 'operations.json'};
const scripts = [
  path.join(here, skill.executor), path.join(here, 'readback.py'),
  path.join(harness, 'resources/python/execute.py'), path.join(harness, 'resources/python/tabular.py'),
].map(file => fs.realpathSync(file));
const scriptHashes = scripts.map(file => sha(load(file)));
const scratch = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'before-fit-handoff-'));
const inScratch = name => path.join(scratch, name);
const environment = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(path|systemroot|windir|temp|tmp|tmpdir|lang|lc_all)$/i.test(key)));

// Retain every receipt field. Replace only absolute paths after checking each
// actual target and byte digest against the file approved in this invocation.
function redact(entries, paths, digests) {
  assert.equal(entries.length, paths.length);
  return entries.map(({path: file, sha256, ...unknown}, i) => {
    assert.deepEqual(unknown, {});
    assert.equal(file, paths[i]);
    assert.equal(sha256, digests[i]);
    assert.equal(sha(load(file)), sha256);
    return {path: path.basename(file), sha256};
  });
}

async function invoke(stage) {
  const expected = [...sourceFiles.keys()].map(name => fs.realpathSync(inScratch(name)));
  const hashes = [...sourceFiles.values()].map(sha);
  const authorizations = [];
  async function authorize({tool, targets, skill: id, operation: action}) {
    assert.equal(id, skill.id);
    assert.equal(action, operation);
    if (tool === 'read') {
      assert(authorizations.length < expected.length);
      assert.deepEqual(targets, [expected[authorizations.length]], 'Unexpected read request');
    } else {
      assert.equal(tool, 'write');
      assert.equal(authorizations.length, expected.length);
      assert.deepEqual(targets, [], 'No writes or mutations are authorized');
    }
    authorizations.push({tool, targets: targets.map(name => path.basename(name))});
  }
  const {result, receipt} = await runner.execute({
    skill, baseDirectory: here, operation, parameters, directory: scratch, authorize,
    python: python.exe, signal: AbortSignal.timeout(60000), environment,
  });
  assert.equal(authorizations.length, 6);
  assert.deepEqual(Object.keys(receipt).sort(),
    ['executor', 'inputs', 'mutations', 'operation', 'outputs', 'parameters', 'version']);
  assert.equal(receipt.version, 1);
  assert.equal(receipt.operation, operation);
  assert.deepEqual(receipt.parameters, parameters);
  assert.deepEqual(receipt.outputs, []);
  assert.deepEqual(receipt.mutations, []);
  const inputs = redact(receipt.inputs, expected, hashes);
  const executor = redact(receipt.executor, scripts, scriptHashes);
  return {stage, result, authorizations, receipt: {...receipt, inputs, executor}};
}

async function exercise() {
  const runs = [];
  for (const [stage, bytes] of [['original', pristine], ['swapped', swapped], ['restored', pristine]]) {
    sourceFiles.set(parameters.workbook, bytes);
    if (stage === 'original') {
      for (const [name, content] of sourceFiles) fs.writeFileSync(inScratch(name), content, {flag: 'wx'});
    } else {
      fs.writeFileSync(inScratch(parameters.workbook), bytes);
    }
    const run = await invoke(stage);
    const {matchesSeal, notesChecked, quotesChecked, changes, fromSeal, fromColumnI, cachedPlan,
      cacheMatchesColumnI} = run.result;
    const altered = stage === 'swapped';
    assert.equal(matchesSeal, !altered);
    assert.equal(cacheMatchesColumnI, !altered);
    assert.equal(notesChecked, 30);
    assert.equal(quotesChecked, 60);
    assert.deepEqual(cachedPlan, fromSeal);
    assert.equal(fromColumnI.used, 15);
    assert.equal(fromColumnI.repeats, 3);
    assert.deepEqual(fromColumnI.repeatMm, altered ? [450, 450, 750] : [450, 750, 850]);
    assert.equal(fromColumnI.g, altered ? 9.8135316628 : 9.8280141173);
    assert.deepEqual(changes, altered ? [
      {id:'B3', cell:'Trials!I12', sealed:'Use', read:'Hold', cachedCell:'Trials!J12', cached:'Use'},
      {id:'F3', cell:'Trials!I32', sealed:'Hold', read:'Use', cachedCell:'Trials!J32', cached:'Hold'},
    ] : []);
    runs.push(run);
    console.log(stage, matchesSeal ? 'MATCH' : 'MISMATCH', '· 15 kept · repeat',
      fromColumnI.repeatMm.join(', '), 'mm · g', fromColumnI.g);
    for (const c of changes) console.log(' ', c.id, c.cell, 'read', c.read, '| sealed', c.sealed,
      '| old', c.cachedCell, c.cached);
    if (altered) console.log('  Old Plan cache still says', cachedPlan.repeatMm.join(', '), 'mm · g', cachedPlan.g);
  }
  assert.deepEqual(runs[0].result, runs[2].result);
  assert.deepEqual(runs[0].receipt, runs[2].receipt);
  for (const [name, digest] of sources) assert.equal(sha(load(path.join(root, name))), digest);
  return runs;
}

let runs;
try {
  runs = await exercise();
} finally {
  // Only remove the five named staging copies, never the source directory.
  for (const name of sourceFiles.keys()) if (fs.existsSync(inScratch(name))) fs.unlinkSync(inScratch(name));
  fs.rmdirSync(scratch);
}
const report = {
  schema: 'before-the-fit/handoff-1',
  harness: pin, executor: 'StructuredSkillExecutor', operation: 'project-owned check_handoff',
  software: {node: process.version, python: python.python, packages: python.versions},
  runs, upstream: files,
};
const body = JSON.stringify(report, null, 2) + '\n';
assert(!/(?:[a-z]:\\\\|\/Users\/|\/home\/|\/tmp\/|before-fit-handoff-)/i.test(body), 'Unexpected local path');
if (output) {
  fs.writeFileSync(output, body, {flag: 'wx'});
  console.log('Saved a new report with path-free receipt filenames.');
} else {
  const stored = JSON.parse(load(path.join(here, 'receipt.json')));
  const {software: previous, ...saved} = stored;
  const {software: current, ...actual} = report;
  assert.deepEqual(actual, saved, 'Replay differs from the published evidence');
  console.log('All three results, authorizations and receipts match. Five read targets and zero writes per call.');
}
