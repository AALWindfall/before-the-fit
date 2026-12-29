import assert from 'node:assert/strict';
import test from 'node:test';
import {selectPage, schedule, verifySparse, compare} from './sparse.mjs';
import {at, digest} from './source.mjs';
import {dataRows, getJSON} from '../batch.mjs';
import {priority} from './priority.mjs';

const page = scores => Array.from({length: 12}, (_, i) => ({id: 'N'+i, base: scores[i] ?? 0}));
const zero = () => 0;

test('strict inequality can save nine calls, equality still needs a call', async () => {
  const onlyThree = await selectPage(page([8, 8, 8, 4]), zero);
  assert.equal(onlyThree.asked.length, 3);
  assert.equal(onlyThree.maxUnasked, 7);
  assert.equal(onlyThree.cutoff, 8);
  // The first row is queried fourth. At 5+3 it wins the original-order tie.
  const edge = await selectPage(page([5, 8, 8, 8, 4]), i => i === 0 ? 3 : 0);
  assert.deepEqual(edge.asked, ['N1','N2','N3','N0']);
  assert.deepEqual(edge.top, ['N0','N1','N2']);
  assert.deepEqual(edge.tied, ['N0','N1','N2','N3']);
  const noGain = await selectPage(page([8, 8, 8, 5, 5]), zero);
  assert.equal(noGain.asked.length, 5);
  assert.equal(noGain.tied.length, 3);
});

test('every row at the cutoff must be retained, even with a full page of ties', async () => {
  for (const extra of [0,3]) {
    const rows = page(Array(12).fill(4));
    const all = await selectPage(rows, () => extra);
    assert.deepEqual(all.asked, rows.map(r => r.id));
    assert.deepEqual(all.tied, all.asked);
    assert.equal(all.maxUnasked, null);
  }
});

test('10,000 seeded pages match exhaustive scoring with the shortest safe prefix', async () => {
  let seed = 0x5bf2026;
  const next = n => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % n;
  };
  const values = [0, 1, 2, 4, 5, 6, 8];
  for (let trial = 0; trial < 10000; trial++) {
    const rows = page(Array.from({length: 12}, () => values[next(values.length)]));
    const extras = rows.map(() => next(2)*3);
    const calls = [];
    const result = await selectPage(rows, i => {calls.push(i); return extras[i]});
    const full = rows.map((r,i) => ({...r, i, score: r.base + extras[i]}))
      .sort((a,b) => b.score - a.score || a.i - b.i);
    const threshold = full[2].score;
    const required = full.filter(r => r.base + 3 >= threshold)
      .sort((a,b) => b.base - a.base || a.i - b.i);
    const leftover = full.filter(r => r.base + 3 < threshold);
    assert.deepEqual(calls, required.map(r => r.i));
    assert.deepEqual(result.asked, required.map(r => r.id));
    assert.deepEqual(result.top, full.slice(0, 3).map(r => r.id));
    assert.deepEqual(result.tied, full.filter(r => r.score === threshold).map(r => r.id));
    assert.equal(result.cutoff, threshold);
    assert.equal(result.maxUnasked, leftover.length ? Math.max(...leftover.map(r => r.base+3)) : null);
  }
});

test('reject malformed pages, unsupported scores and unavailable answers', async () => {
  for (const rows of [[], page([]).slice(1), [...page([]), {id:'N12', base:8}]])
    await assert.rejects(selectPage(rows, zero), /twelve/);
  for (const id of ['', ' ', null, 0, 'N1']) {
    const rows = page([]); rows[0].id = id;
    await assert.rejects(selectPage(rows, zero), /ID/);
  }
  for (const base of [3, 7, 9, 1.5, NaN, -1, '8'])
    await assert.rejects(selectPage(page([base]), zero), /Invalid base/);
  for (const extra of [-1, 1, 2, 4, NaN, null, false, '3'])
    await assert.rejects(selectPage(page([]), () => extra), /bonus/);
  await assert.rejects(selectPage(page([]), () => {throw Error('offline')}), /offline/);
});

test('only a supported, completed clarification can add three', () => {
  const row = {id:'N', note:'可能记错次数。'};
  const base = priority(row, null).scores.stack;
  const gain = (raw, finish='stop') => priority(row, {raw,finish}).scores.stack - base;
  const valid = '{"原文":"可能记错","判定":"待问"}';
  assert.equal(gain(valid), 3);
  assert.equal(gain(valid,'length'), 0);
  for (const raw of ['{', valid.replace('可能','也许'), valid.replace('可能记错',' '),
    valid.replace('待问','明确'), valid.replace('待问','待查'), valid.replace('}',',"extra":0}')])
    assert.equal(gain(raw), 0);
});

test('offline scheduler uses the frozen request payloads and no skipped replies', async () => {
  const notes = dataRows(at('inputs.json'));
  const full = getJSON(at('first.json'));
  const byId = new Map(full.rows.map(r => [r.task+'/'+r.id, r]));
  const seen = [];
  const pages = await schedule(notes, async (id, task, request) => {
    const r = byId.get(task+'/'+id);
    assert.equal(digest(request), r.request);
    assert.deepEqual(JSON.parse(request.messages[1].content), {note: notes[+id.slice(1)-1].note});
    seen.push(r);
    return r;
  });
  assert.deepEqual(seen.slice(0,120), full.rows.slice(0,120));
  assert.deepEqual(seen.slice(120).map(r => r.id), pages.flatMap(p => p.asked));
  assert.equal(new Set(seen).size, seen.length);
  await assert.rejects(schedule(notes.reverse(), () => assert.fail('Wrong order')));
});

const capture = () => getJSON(at('sparse.json'));
function reseal(packet) {
  const {seal, ...body} = packet;
  return {...body, seal: digest(body)};
}

test('saved capture verifies and reports actual differences without grading', async () => {
  const packet = capture();
  const report = await compare(packet);
  assert.equal(report.sparse.requests, packet.run.rows.length);
  assert.equal(report.matchingRequestHashes, packet.run.rows.length);
  assert.equal(report.comparisons.length, 10);
  // Even a changed reply that leaves the order intact must appear in the report.
  packet.run.rows[0].raw += ' ';
  await assert.rejects(verifySparse(packet), /digest/);
  const changed = await compare(reseal(packet));
  assert(changed.differences.some(d => d.request === 'first/Q001' && d.fields.includes('raw')));
});

test('a different response path retains its own call count, decisions and mismatches', async () => {
  // Synthetic in-memory faults, never saved as model evidence.
  const packet = capture(), rows = [];
  const index = new Map(getJSON(at('first.json')).rows.map(r => [r.task+'/'+r.id, r]));
  packet.pages = await schedule(dataRows(at('inputs.json')), async (id, task) => {
    const r = {...index.get(task+'/'+id), raw:'{}', finish:'length', ms:0};
    rows.push(r);
    return r;
  });
  Object.assign(packet.run, {rows, acquired:rows.length, released:rows.length});
  const report = await compare(reseal(packet));
  assert.equal(report.sparse.requests, rows.length);
  assert.equal(report.differences.length, rows.length);
  assert(report.sameOrderedTopThree < 10);
  assert(report.sameCutoffSets < 10);
  assert(report.sameCutoffScores < 10);
});

test('reject 21 corruptions even when the outer digest has been recomputed', async () => {
  const mutations = [
    p => p.spec.bonus++,
    p => p.spec.script = '0'.repeat(64),
    p => p.spec.original = '0'.repeat(64),
    p => p.startUTC = '2999-01-01T00:00:00.000Z',
    p => p.elapsedMs = 1,
    p => p.run.acquired++,
    p => p.run.released--,
    p => p.run.env.weights.sha256 = '',
    p => p.run.env.startedMs = -1,
    p => p.run.rows[0].ms = -1,
    p => p.run.rows[1].outTokens = 0.5,
    p => p.run.rows[0].request = '0'.repeat(64),
    p => p.run.rows[120].task = 'first',
    p => p.run.rows[120].request = '0'.repeat(64),
    p => p.run.rows.splice(120,2,...p.run.rows.slice(120,122).reverse()),
    p => {p.run.rows.pop(); p.run.acquired--; p.run.released--},
    p => {p.run.rows.push({...p.run.rows.at(-1),ms:0}); p.run.acquired++; p.run.released++},
    p => p.pages[0].asked.pop(),
    p => p.pages[0].top.reverse(),
    p => p.pages[0].tied.push('bad'),
    p => p.pages[0].maxUnasked = p.pages[0].cutoff,
  ];
  assert.equal(mutations.length, 21);
  for (const mutate of mutations) {
    const packet = capture();
    mutate(packet);
    await assert.rejects(verifySparse(reseal(packet)), {name:'AssertionError'}, String(mutate));
  }
});
