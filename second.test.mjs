// Run via node --test tests.mjs second.test.mjs. All evidence is local.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axes, classify, contrasts, narrowRequest, secondLook } from './questions.mjs';
import { applyBatch, doc, inspectExperiment, shippedExperiment } from './compare.mjs';
import { checkSaved, decision, intervals, replayLog, sheetSelection } from './decisions.mjs';
import { audit, fit } from './audit.mjs';
import { sheetData } from './plan.mjs';

const primary = audit(),
  record = doc('challenge.json'),
  frozen = doc('challenge-lock.json');
const { groups, summary } = inspectExperiment(frozen, record);
const [original, hard, pairs] = groups;
const find = (g, id) => g.looked.find((r) => r.id === id);
const row = (g, id) => g.rows.find((r) => r.id === id);
const look = new Map(pairs.looked.map((x) => [x.id, x]));

test('replay all 183 new local requests, one note at a time', () => {
  assert.deepEqual(summary, doc('challenge-summary.json'));
  assert.equal(summary.first.requests, 48);
  assert.equal(summary.extra.requests, 135);
  assert.deepEqual(
    groups.map((g) => g.looked.length),
    [14, 4, 27]
  );
  assert.deepEqual(shippedExperiment(primary.rows).active, original.looked);
  for (const g of groups)
    for (const x of g.looked)
      for (const a of axes) {
        const note = row(g, x.id).note;
        const req = narrowRequest(note, a);
        assert.equal(req.messages.length, 2);
        assert.deepEqual(req.messages[1], { role: 'user', content: JSON.stringify({ note }) });
        assert.equal(req.temperature, 0);
      }
});
test('changed manifest, first request, incomplete lease, missing or wrong-axis replies stop replay', () => {
  const bad = structuredClone(frozen);
  bad.files['pairs-key.json'] = 'different';
  assert.throws(() => inspectExperiment(bad, record));
  const wrong = structuredClone(record);
  wrong.first.rows[0].request = 'old';
  assert.throws(() => inspectExperiment(frozen, wrong));
  for (const f of [
    (z) => z.released--,
    (z) => z.rows.pop(),
    (z) => z.rows.reverse(),
    (z) => (z.rows[0].name = 'pairs'),
    (z) => (z.rows[0].axis = 'count'),
    (z) => (z.rows[0].id = 'old'),
    (z) => (z.rows[0].request = 'other'),
  ]) {
    const z = structuredClone(record.extra);
    f(z);
    assert.throws(() => applyBatch(groups, z));
  }
});
test('the two arms catch different misses and retain the counterexample', () => {
  const clamp = find(hard, 'S10'),
    bar = find(pairs, 'P10'),
    late = find(pairs, 'P17');
  assert.deepEqual(clamp.reasons, []);
  assert.equal(clamp.cues[0].signal, '擦着的是夹子');
  assert.equal(clamp.cues[0].other, '摆球没擦着尺');
  assert.deepEqual(bar.reasons, ['contact']);
  assert.deepEqual(bar.cues, []);
  assert.equal(late.hold, false);
  assert.deepEqual(hard.holds, ['S3', 'S7', 'S10']);
  assert.deepEqual(pairs.holds, ['P02', 'P03', 'P10', 'P22']);
  assert.deepEqual(summary.datasets.pairs.first.falsePass, ['P02', 'P03', 'P10', 'P17', 'P22']);
  assert.deepEqual(summary.datasets.pairs.combined.falsePass, ['P17']);
  assert.deepEqual(summary.datasets.pairs.combined.falseHold, ['P19', 'P25']);
  assert.equal(summary.datasets.pairs.firstExact, 40);
  assert.equal(summary.datasets.pairs.byAxis.count.missedFirst, 0);
});
test('unusable model text never clears a proposal and held rows cannot be promoted', () => {
  const r = row(pairs, 'P17'),
    found = find(pairs, r.id);
  for (const bad of [
    { raw: '{' },
    { raw: '[]' },
    { raw: '{"state":"none","extra":1,"quote":""}' },
    { raw: '{"state":"none","quote":"no such source"}' },
    { raw: '{"state":"flag","quote":""}' },
    { finish: 'length' },
  ]) {
    const batch = found.checks.map((x) => ({ ...x.reply }));
    Object.assign(batch[0], bad);
    assert.equal(classify(r.note, batch[0]).state, 'invalid');
    assert.equal(secondLook(r, batch).hold, true);
  }
  assert.throws(() => secondLook(row(pairs, 'P19'), []));
  assert.throws(() =>
    secondLook(
      { ...r, block: 'time' },
      found.checks.map((x) => x.reply)
    )
  );
  assert.throws(() =>
    secondLook(
      { ...r, note: 'changed' },
      found.checks.map((x) => x.reply)
    )
  );
});
test('the clause screen points to exact source spans and has a cost', () => {
  for (const g of groups)
    for (const r of g.rows)
      for (const cue of contrasts(r.note)) {
        assert.ok(r.note.includes(cue.other) && r.note.includes(cue.signal));
        assert.notEqual(cue.signal, cue.other);
      }
  assert.deepEqual(contrasts('上次碰了墙，本轮正常。'), []);
  assert.equal(contrasts('没有碰墙，撞到的是纸盒，计时正常。')[0].axis, 'contact');
  assert.equal(contrasts('摆动正常，时钟中断了。')[0].axis, 'clock');
  assert.equal(contrasts('按表正确，少记一个。')[0].axis, 'count');
  assert.deepEqual(summary.datasets.hard.combined.falseHold, ['S3', 'S5', 'S7', 'S9', 'S11', 'S13', 'S15']);
});
test('a miss can change the working fit but cannot enter the checked set by itself', () => {
  const late = row(pairs, 'P17'),
    bar = row(pairs, 'P10'),
    edits = new Map();
  assert.equal(decision(late, look, edits), true);
  assert.equal(decision(late, look, edits, true), false);
  assert.equal(decision(bar, look, edits), false);
  edits.set('P17', 'hold');
  edits.set('P10', 'use');
  assert.equal(decision(late, look, edits), false);
  assert.equal(decision(bar, look, edits, true), true);
  for (const r of primary.rows.filter((x) => x.block)) {
    assert.equal(decision(r, look, new Map([[r.id, 'use']]), true), false);
    assert.throws(() => replayLog(primary.rows, [{ id: r.id, action: 'use' }]));
  }
});
test('the checked workbook cannot fall back to Use after clearing a choice', () => {
  const data = { ...primary, rows: pairs.rows, all: fit(pairs.rows, () => true), pairSet: true };
  const edits = new Map([
    ['P17', 'hold'],
    ['P18', 'use'],
  ]);
  const checked = sheetSelection(data, look, edits, 3, true, fit),
    working = sheetSelection(data, look, edits, 3, false, fit);
  assert.equal(checked.proposed.count, 1);
  assert.equal(working.proposed.count, 22);
  const c = sheetData(checked),
    w = sheetData(working);
  assert.ok(c.trials.slice(4).every((r) => r[7] === 'Hold'));
  assert.equal(c.trials[21][8], 'Use');
  assert.equal(c.trials[21][9].cache, 'Use');
  assert.equal(w.trials[13][7], 'Hold');
  assert.equal(w.trials[13][8], null);
  assert.equal(w.trials[20][7], 'Use');
  assert.equal(w.trials[20][9].cache, 'Hold');
  assert.equal(c.plan[8][7].cache, 23);
  edits.delete('P18');
  const clear = sheetData(sheetSelection(data, look, edits, 3, true, fit));
  assert.equal(clear.trials[21][9].cache, 'Hold');
  assert.equal(clear.plan[8][1].cache, 0);
  assert.equal(clear.plan[8][5].cache, '');
});
test('repeat bounds agree with enumerating every disposition of four open rows', () => {
  const chosen = ['A1', 'A2', 'A3', 'B3', 'B4'].map((id) => row(original, id));
  for (const target of [1, 2, 3, 9, 10]) {
    const a = intervals(chosen, new Map(), target);
    const gaps = Array.from({ length: 16 }, (_, bits) =>
      fit(chosen, (r) => !!(bits & (1 << chosen.indexOf(r)))).groups.reduce(
        (s, x) => s + Math.max(0, target - x.n),
        0
      )
    );
    assert.equal(a.low, Math.min(...gaps));
    assert.equal(a.high, Math.max(...gaps));
  }
  assert.throws(() => intervals(chosen, new Map(), 0));
  const edits = new Map([
    ['A1', 'use'],
    ['B3', 'use'],
  ]);
  assert.equal(intervals(chosen, edits, 1).covered, true);
  const x = intervals([...chosen, { id: 'X', mm: null, block: 'length' }], edits, 1);
  assert.deepEqual(x.ungrouped, ['X']);
  assert.equal(x.covered, false);
  assert.equal(intervals([], new Map(), 1).covered, false);
});
test('saved decisions are bound to the workbook, screening evidence, log and recomputed fits', () => {
  const data = { rows: pairs.rows, receipt: { sha256: 'book' }, second: { id: 'run' } };
  const log = [
    { id: 'P01', action: 'use' },
    { id: 'P01', action: 'undo' },
    { id: 'P17', action: 'hold' },
    { id: 'P18', action: 'use' },
  ];
  const edits = replayLog(data.rows, log);
  const saved = {
    schema: 2,
    book: 'book',
    checks: 'run',
    target: 3,
    log,
    decisions: Object.fromEntries(edits),
    working: fit(data.rows, (r) => decision(r, look, edits)),
    checked: fit(data.rows, (r) => decision(r, look, edits, true)),
  };
  assert.deepEqual(checkSaved(saved, data, look, fit), edits);
  for (const change of [
    (o) => (o.checks = 'other'),
    (o) => (o.book = 'other'),
    (o) => (o.schema = 4),
    (o) => (o.target = 0),
    (o) => o.log.pop(),
    (o) => (o.log[0].action = 'other'),
    (o) => (o.log[0].id = 'missing'),
    (o) => (o.working.g = 9.81),
    (o) => (o.checked.count = 2),
    (o) => (o.decisions.P17 = 'use'),
  ]) {
    const z = structuredClone(saved);
    change(z);
    assert.throws(() => checkSaved(z, data, look, fit));
  }
});
test('a second local run produced the same requests, replies and scores', () => {
  const repeated = doc('challenge-repeat.json');
  const other = inspectExperiment(repeated.lock, repeated.record);
  assert.deepEqual(other.summary.datasets, summary.datasets);
  for (const name of ['first', 'extra']) {
    const visible = (r) =>
      r.rows.map(({ id, axis, request, raw, finish }) => ({ id, axis, request, raw, finish }));
    assert.deepEqual(visible(repeated.record[name]), visible(record[name]));
  }
});
