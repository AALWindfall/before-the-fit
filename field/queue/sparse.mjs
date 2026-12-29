// Post hoc top-three experiment. No reference labels enter this module.
// Default: replay the public sparse capture. "run" needs the existing local
// Spark setup and a new file. The archived full replies are read only after
// the sparse selection has been made, recorded, and checked.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.env.SPARK_HARNESS ||= fileURLToPath(new URL('../../.harness', import.meta.url));
const {requestBody, roundMs} = await import('../../spark.mjs');
const {assess} = await import('../../audit.mjs');
const {collect} = await import('../local-router.mjs');
const {dataRows, getJSON, checkRuntime, rawHash, save} = await import('../batch.mjs');
const {scope, at, digest, replayOne, checkItem} = await import('./source.mjs');
const {follow} = await import('./ask.mjs');
const {ordered, priority} = await import('./priority.mjs');

const size = 12, seats = 3, bonus = 3;
const policy = 'b229bdd176a415f0dfb382681d15f2b9402072364530c1d89e576ddd62f6cd1e';
const original = '0210ab763dadc980c4ad72f8088668642f5c304698f96c0dd8f2570139f63011';
const inputs = at('inputs.json');

function spec() {
  // Explicit null excludes even the key's digest from the read set.
  assert.equal(digest(scope(inputs, null)), policy, 'Frozen rules or inputs changed');
  return {format: 'btf/sparse-1', policy, input: rawHash(inputs), original,
    script: rawHash(fileURLToPath(import.meta.url)), size, seats, bonus};
}

// The callback can return only zero or three. Unasked rows have no invented
// second answer. Original indices break ties even when query order differs.
export async function selectPage(rows, askBonus) {
  assert.equal(rows.length, size, 'Expected twelve rows');
  assert.equal(new Set(rows.map(r => r.id)).size, size, 'Duplicate ID');
  const waiting = rows.map(({id, base}, position) => {
    assert(typeof id === 'string' && id.trim(), 'Invalid ID');
    assert([0, 1, 2, 4, 5, 6, 8].includes(base), 'Invalid base');
    return {id, base, position};
  }).sort((a, b) => b.base - a.base || a.position - b.position);
  const asked = [], evaluated = [];
  for (const row of waiting) {
    if (evaluated.length >= seats && row.base + bonus < evaluated[seats-1].score) break;
    const extra = await askBonus(row.position);
    assert(extra === 0 || extra === bonus, 'Unexpected clarification bonus');
    asked.push(row.id);
    evaluated.push({...row, score: row.base + extra});
    evaluated.sort((a, b) => b.score - a.score || a.position - b.position);
  }
  const cutoff = evaluated[seats-1].score, rest = waiting.slice(asked.length);
  const maxUnasked = rest.length ? rest[0].base + bonus : null;
  assert(maxUnasked === null || maxUnasked < cutoff, 'Unsettled cutoff');
  return {asked, maxUnasked, cutoff, top: evaluated.slice(0, seats).map(r => r.id),
    tied: evaluated.filter(r => r.score === cutoff).map(r => r.id)};
}

// The same sequential scheduler drives real inference and strict replay.
// query sees one ID, one task name and the unchanged original request body.
export async function schedule(notes, query) {
  assert.equal(notes.length, 120);
  const rows = [], pages = [];
  for (const [i, note] of notes.entries()) {
    assert.equal(note.id, 'Q' + String(i+1).padStart(3, '0'));
    const answer = await query(note.id, 'first', requestBody(note.note));
    checkItem(note, answer, 'first', requestBody);
    rows.push(assess(note, answer));
  }
  for (let start = 0; start < rows.length; start += size) {
    const list = rows.slice(start, start+size);
    const pending = list.map(r => ({id: r.id, base: priority(r, null).scores.stack}));
    const result = await selectPage(pending, async i => {
      const row = list[i];
      const reply = await query(row.id, 'clarify', follow(row.note));
      checkItem(row, reply, 'clarify', follow);
      return priority(row, reply).scores.stack - pending[i].base;
    });
    pages.push({batch: 'L' + String(pages.length+1).padStart(2, '0'), ...result});
  }
  return pages;
}

export async function verifySparse(packet) {
  const {seal, ...body} = packet;
  assert.equal(digest(body), seal, 'Sparse capture digest');
  assert.deepEqual(body.spec, spec(), 'Runner or experiment version');
  const {run, elapsedMs, startUTC, endUTC} = body;
  checkRuntime(run);
  assert(Number.isFinite(run.env?.startedMs) && run.env.startedMs >= 0, 'Startup time');
  assert(Number.isFinite(elapsedMs) && elapsedMs > 0, 'Elapsed time');
  // Serial durations and total elapsed time are rounded to 0.1 ms each.
  const total = run.rows.reduce((sum, r) => sum + r.ms, run.env.startedMs);
  assert(total <= elapsedMs + 0.05 * (run.rows.length + 2), 'Serial time exceeds elapsed time');
  for (const t of [startUTC, run.endUTC, endUTC]) assert.equal(new Date(t).toISOString(), t);
  assert(startUTC <= run.endUTC && run.endUTC <= endUTC, 'Capture chronology');
  let index = 0;
  const pages = await schedule(dataRows(inputs), async () => {
    assert(index < run.rows.length, 'Missing request');
    return run.rows[index++];
  });
  assert.equal(index, run.rows.length, 'Unexpected request after stopping');
  assert.deepEqual(pages, body.pages, 'Sparse decisions or bounds differ');
  return pages;
}

function timing(run) {
  const group = task => run.rows.filter(r => r.task === task);
  const sumMs = rows => roundMs(rows.reduce((s, r) => s + r.ms, 0));
  return {requests: run.rows.length, acquired: run.acquired, released: run.released,
    first: group('first').length, clarify: group('clarify').length, startedMs: run.env.startedMs,
    firstMs: sumMs(group('first')), clarifyMs: sumMs(group('clarify')), requestMs: sumMs(run.rows)};
}

export async function compare(packet) {
  const pages = await verifySparse(packet);
  // The independent full capture is a comparator, never an answer provider.
  const full = getJSON(at('first.json'));
  assert.equal(digest(full), original, 'Full comparator changed');
  const reference = replayOne(dataRows(inputs), full);
  const key = row => row.task + '/' + row.id;
  const byRequest = new Map(full.rows.map(r => [key(r), r]));
  const differences = [];
  for (const r of packet.run.rows) {
    const prior = byRequest.get(key(r));
    assert.equal(r.request, prior?.request, 'Unmatched request ' + key(r));
    const fields = ['raw', 'finish', 'inTokens', 'outTokens'].filter(field => r[field] !== prior[field]);
    if (fields.length) differences.push({request: key(r), fields});
  }
  const comparisons = pages.map((p, i) => {
    const ranked = ordered(reference.slice(i*size, (i+1)*size));
    const cutoff = ranked[seats-1].scores.stack;
    const top = ranked.slice(0, seats).map(r => r.id);
    const tied = ranked.filter(r => r.scores.stack === cutoff).map(r => r.id);
    return {batch: p.batch, asked: p.asked.length, maxUnasked: p.maxUnasked, cutoff: p.cutoff,
      sameTop: digest(top) === digest(p.top), sameTies: digest(tied) === digest(p.tied),
      sameScore: cutoff === p.cutoff, reference: {top, tied, cutoff}};
  });
  const changedEnvironment = Object.keys(full.env).filter(k => k !== 'startedMs' &&
    JSON.stringify(full.env[k]) !== JSON.stringify(packet.run.env[k]));
  return {postHoc: true, original: timing(full), sparse: {...timing(packet.run), elapsedMs: packet.elapsedMs},
    matchingRequestHashes: packet.run.rows.length, differences, changedEnvironment,
    sameOrderedTopThree: comparisons.filter(r => r.sameTop).length,
    sameCutoffSets: comparisons.filter(r => r.sameTies).length,
    sameCutoffScores: comparisons.filter(r => r.sameScore).length, comparisons};
}

async function record(destination) {
  assert(destination.endsWith('.json') && !fs.existsSync(destination), 'Choose a new .json path');
  const before = spec(), notes = dataRows(inputs);
  let pages;
  const startUTC = new Date().toISOString(), start = performance.now();
  const run = await collect(async query => { pages = await schedule(notes, query); });
  const elapsedMs = roundMs(performance.now() - start);
  const body = {spec: before, startUTC, run, pages, elapsedMs, endUTC: new Date().toISOString()};
  // Persist every reply and decision before comparing or loading full answers.
  save(destination, {...body, seal: digest(body)});
  console.log('Saved local sparse capture', destination);
}

if (import.meta.main) {
  const [mode = 'replay', file, ...extra] = process.argv.slice(2);
  assert(!extra.length && (mode === 'replay' || (mode === 'run' && file)),
    'Use node field/queue/sparse.mjs [replay [file.json] | run NEW.json]');
  if (mode === 'run') await record(file);
  const result = await compare(getJSON(file || at('sparse.json')));
  console.log(JSON.stringify(result, null, 2));
}
