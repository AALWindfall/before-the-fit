import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {header, manualDesk} from './bench.mjs';
import {start, assign, seal, verifyLedger, exampleDraft} from './review.mjs';
import {loadDesk} from './results.mjs';

const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));

async function sample(lines, omit = []) {
  const csv = [header, ...lines.map(([mm, seconds, cycles = 20], i) =>
    ['T' + i, mm, cycles, seconds, ''].join(','))].join('\n');
  const data = await manualDesk(new TextEncoder().encode(csv));
  const draft = data.rows.reduce((d, row, i) =>
    assign(d, row.id, omit.includes(i) ? 'hold' : 'use'), start(data));
  const entry = await seal(data, [], draft);
  assert.deepEqual(await verifyLedger(data, [entry]), [entry]);
  return {data, entry, result: entry.result};
}

const flat = [[300, 23.1], [400, 23.1], [500, 23.1]];
const fixtures = [
  ['flat decimal values', flat],
  ['flat means from different counts', [[300, 11.55, 10], [400, 23.1], [500, 46.2, 40]]],
  ['repeated decimal values', [...flat, ...flat.slice(1), flat[2]]],
  ['negative slope', [[300, 28], [400, 25], [500, 22]]],
  ['nonconstant means with zero covariance', [[300, 23.1], [400, 26], [500, 23.1]]],
  ['slope smaller than one receipt step', [[300, 23.1], [400, 23.10000000001], [500, 23.10000000002]]],
  ['unresolved trend on a short length range', [[300, 23.1], [301, 23.1000000001], [302, 23.1000000002]]],
  ['large common time offset', [[300, 1e9], [400, 1000000000.0001], [500, 1000000000.0002]]],
  ['nearly coincident lengths', [[300, 23], [300.0000000001, 24], [300.0000000002, 25]]],
  ['g smaller than one receipt step', [[300, 10000000], [400, 20000000], [500, 30000000]]],
  ['fewer than three lengths', flat.slice(0, 2)],
];

test('a flat decimal series cannot seal a zero slope and a nonempty gravity', async () => {
  const {result} = await sample(flat);
  assert.deepEqual(result.points.map(p => p.meanT2), [1.334025, 1.334025, 1.334025]);
  assert.deepEqual([result.slope, result.intercept, result.g], [0, 1.334025, null]);
});

test('unresolved and nonpositive trends withhold only the gravity estimate', async () => {
  for (const [label, rows] of fixtures) {
    const {result} = await sample(rows);
    assert.equal(result.accepted, rows.length, label);
    assert.equal(result.g, null, label);
  }
  // The rule uses the measured spread, never distance from standard gravity.
  const {result} = await sample([[300, 23], [400, 23.01], [500, 23.02]]);
  assert.ok(result.g > 1000);
  const masked = await sample([...flat, [1000, 30]], [3]);
  assert.equal(masked.result.g, null);
});

test('the original public decision chain still replays exactly', async () => {
  const data = loadDesk();
  const [entry] = json('./example/Decisions.json');
  assert.deepEqual(await seal(data, [], exampleDraft(data)), entry);
  const next = await seal(data, [entry], exampleDraft(data, 'use', 'use'));
  assert.deepEqual([entry.result.g, next.result.g], [9.8280141173, 9.8065019543]);
});

let skip = false;
try { import.meta.resolve('fflate'); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  skip = 'Workbook tests need the existing fflate dependency.';
}

test('both workbook fits use the precision check and match each cached decision', {skip}, async () => {
  const {makeParts, viewForBook} = await import('./booklet.mjs');
  const layout = json('../layout.json');
  for (const [label, rows, omit = []] of [
    ...fixtures,
    ['selected flat only', [...flat, [1000, 30]], [3]],
    ['ordinary fit with one held length', [[300, 22], [350, 28], [400, 25], [500, 28]], [1]],
  ]) {
    const {data, entry, result} = await sample(rows, omit);
    const {all, proposed} = viewForBook(data, entry);
    const parts = makeParts(layout, data, [entry], null);
    const xml = new TextDecoder().decode(parts['xl/worksheets/sheet1.xml']);
    assert.equal(result.g, proposed.g === null ? null : Number(proposed.g.toFixed(10)), label);
    if (label === 'selected flat only') assert.ok(all.g > 0);
    if (label.startsWith('ordinary')) assert.ok(proposed.g > 0);
    for (const [i, fit, col] of [[8, all, 'C'], [9, proposed, 'E']]) {
      const match = xml.match(new RegExp('<c r="F' + i + '" s="\\d+" t="(n|str)"><f>([^<]*)</f><v>([^<]*)</v>'));
      assert.ok(match, label);
      assert.ok(match[2].includes(col + '12:' + col + (11 + result.lengths.length)), label);
      assert.ok(match[2].includes('4*PI()^2/D' + i), label);
      assert.deepEqual([match[1], match[3]], fit.g === null ? ['str', ''] : ['n', String(fit.g)], label);
    }
  }
});
