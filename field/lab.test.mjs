// node --test field/lab.test.mjs. All edits stay in memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cameraData} from './measure.mjs';
import {sampleWindows} from './camera/intervals.mjs';
import {archiveCycles} from './camera/identity.mjs';
import {manualDesk} from './bench.mjs';
import {assign, seal, sha, start} from './review.mjs';
import {returnPlan, sealReturn, verifyReturn} from './return.mjs';
import {loadDesk} from './results.mjs';

const file = name => readFileSync(new URL(name, import.meta.url));
const json = name => JSON.parse(file(name).toString('utf8'));
const camera = cameraData();
async function notebook(n) {
  const {rows, csv} = sampleWindows(camera.raw, n);
  const data = await manualDesk(Buffer.from(csv));
  // Exercise the arithmetic at a target of one per length. Keep each window set separate.
  const draft = data.rows.reduce((d, r) => r.block ? d : assign(d, r.id, 'use'), start(data, false, 1));
  return {rows, csv, data, ledger:[await seal(data, [], draft)]};
}
const ten = await notebook(10), twenty = await notebook(20);

test('one duplicate export, two distinct 633 mm traces, one short trace', () => {
  for (const [n, book] of [[10, ten], [20, twenty]]) {
    const {rows, csv, data, ledger:[{result}]} = book;
    assert.deepEqual(Buffer.from(csv), file('./example/camera-' + n + '.csv'));
    assert.equal(archiveCycles(data), n);
    assert.equal(rows.length, 12);
    assert.ok(data.rows.every(r => r.state === 'manual' && !r.response));
    assert.ok(rows.every(r => r.seconds ? r.peak > 5 : r.id === 'C04'));
    assert.deepEqual(result.lengths.find(b => b.mm === 633).use, ['C10', 'C11']);
    assert.deepEqual([result.accepted, result.k, result.gap], n === 10 ? [12,11,0] : [11,10,1]);
  }
  const a = ten.rows[3], b = twenty.rows[3];
  assert.deepEqual([a.id, a.names.length, a.head.left, a.foot.right, a.seconds], ['C04',2,35,401,'12.318836811']);
  assert.deepEqual([b.id, b.crossings, b.available, b.cycles, b.seconds, b.foot], ['C04',19,18,'','',null]);
  assert.throws(() => assign(twenty.ledger[0].draft, 'C04', 'use'), /blocked/);
  assert.deepEqual(twenty.ledger[0].result.points.find(x => x.mm === 373), {mm:373, n:0, meanT2:null});
});

test('a missing or relabelled copy cannot silently change the timing sample', () => {
  const raw = {...camera.raw}, copy = ten.rows[3].names.find(name => name.endsWith('.csv'));
  delete raw[copy];
  assert.throws(() => sampleWindows(raw, 10), /13 public exports/);
  raw[copy.replace('37.3', '37.4')] = camera.raw[copy];
  assert.throws(() => sampleWindows(raw, 20), /Conflicting lengths/);
});

async function repeat() {
  const {data, ledger} = twenty;
  const [slot] = returnPlan(data, ledger[0]);
  assert.deepEqual([slot.id, slot.length], ['R001','373']);
  const row = {...slot, cycles:'20', seconds:'24.65', note:'Synthetic test reading'};
  return sealReturn(data, ledger, [row], [{id:row.id, choice:'use'}]);
}

test('a new reading closes the gap without repairing the source or borrowing the shorter window', async () => {
  const child = await repeat();
  assert.deepEqual(await verifyReturn(twenty.data, child.receipt), child);
  assert.equal(archiveCycles(child.data), 20);
  assert.notEqual(child.data.csv, twenty.data.csv);
  const bin = child.ledger[0].result.lengths.find(x => x.mm === 373);
  assert.deepEqual([bin.use, bin.block, bin.gap], [['R001'], ['C04'], 0]);
  const noBom = await manualDesk(Buffer.from(twenty.csv.slice(1)));
  assert.deepEqual(noBom.rows, twenty.data.rows);
  assert.equal(archiveCycles(noBom), 0);
  for (const other of [noBom, ten.data]) {
    await assert.rejects(verifyReturn(other, child.receipt), {code:'source'});
  }
});

let skip = false;
try { import.meta.resolve('fflate'); }
catch (e) {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  skip = 'Install fflate with npm ci for workbook checks.';
}
const layout = json('../layout.json');

test('timing warnings travel into the original and returned workbooks', {skip}, async () => {
  const {encodeReceiptBook, checkReceiptBook} = await import('./booklet.mjs');
  const {strFromU8, unzipSync} = await import('fflate');
  for (const {data, ledger} of [ten, twenty, await repeat()]) {
    const args = [layout, data, ledger, null];
    const bytes = await encodeReceiptBook(...args);
    const parts = unzipSync(bytes);
    const sheet = n => strFromU8(parts['xl/worksheets/sheet' + n + '.xml']);
    assert.equal((await checkReceiptBook(bytes, ...args)).seal, ledger[0].seal);
    assert.match(sheet(1), /Timing study only\. Nominal lengths\. Archive amplitudes exceed 5°/);
    assert.match(sheet(1), /Illustrative g only\.[^<]+Zenodo 15569631, CC BY 4\.0/);
    if (archiveCycles(data) === 20) {
      assert.match(sheet(2), /<c r="C8" s="\d+"\/><c r="D8" s="\d+"\/>/);
      assert.match(sheet(2), /<c r="J8" [^>]*><f>[^<]+<\/f><v>Block<\/v>/);
      assert.match(sheet(2), /<c r="K8" [^>]*><f>[^<]+<\/f><v><\/v>/);
    }
  }
});

test('handoff rebuilds all three captured books and rejects conflicting evidence', {skip}, async () => {
  const {rehearse} = await import('./exchange.mjs');
  const data = loadDesk(), log = json('./example/Decisions.json'), trace = json('./handoff/receipt.json');
  const run = (stage, evidence = trace) => rehearse(layout, data, camera.rows, log, evidence, stage);
  const before = await run('original'), swap = await run('changed'), after = await run('restored');
  assert.deepEqual(after, {...before, stage:'restored'});
  assert.equal(before.digest, await sha(file('./example/Before-the-Fit.xlsx')));
  assert.deepEqual([before.accepted, before.lengths, before.g, before.blocked], [15,[450,750,850],9.8280141173,false]);
  assert.deepEqual([swap.accepted, swap.lengths, swap.g, swap.blocked], [15,[450,450,750],9.8135316628,true]);
  assert.deepEqual(swap.reads.map(r => [r.id,r.addr,r.value]), [['B3','I12','Hold'],['F3','I32','Use']]);
  assert.match(swap.error, /sheet2\.xml/);
  const wrong = structuredClone(trace);
  wrong.runs[1].result.fromColumnI.repeatMm = before.lengths;
  await assert.rejects(run('changed', wrong), /differs/);
  wrong.runs[1] = trace.runs[0];
  await assert.rejects(run('changed', wrong), /captured Harness input/);
  await assert.rejects(rehearse(layout, ten.data, camera.rows, ten.ledger, trace, 'changed'));
  assert.deepEqual(log, json('./example/Decisions.json'));
});
