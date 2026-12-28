// From the repository root: node --test field/field.test.mjs  (Node 24.11+).
// Read-only. All mutations are in memory. No inference, Harness, browser or network.
// The last tests exercise the actual XLSX writer when the optional local fflate
// installation is present. Python's field/check_export.py also checks the example.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {header, template, manualDesk, repeatRows, repeatCsv, capacity} from './bench.mjs';
import {assign, calculate, checkDraft, exampleDraft, flipTest, plan, seal, start, verifyLedger} from './review.mjs';
import {ANCHOR, DAMPED, LONG1, LONG2, SHORT, crossings, equalSeries, groupFiles,
        observe, parseExport, traceReceipt, verifyTrace} from './trace.mjs';
import {answerFromTrace, inspectRequest} from './briefs.mjs';
import {cameraData} from './measure.mjs';
import {experiments, loadDesk} from './results.mjs';
import {compute} from './counting/count.mjs';
import {replay as replayCounts} from './counting/trial.mjs';

const bytes = file => readFileSync(new URL(file, import.meta.url));
const json = file => JSON.parse(bytes(file).toString('utf8'));
const sha = data => createHash('sha256').update(data).digest('hex');
const csv = (...lines) => Buffer.from([header, ...lines, ''].join('\r\n'));
const imported = (...lines) => manualDesk(csv(...lines));
const at = (rows, id) => rows.find(r => r.id === id);
const altered = (value, edit) => { const v = structuredClone(value); edit(v); return v; };
function near(value, expected, tolerance = 1e-10) {
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) <= tolerance, value + ' vs ' + expected);
}
let cachedDesk, cachedCamera;
const demo = () => cachedDesk ??= loadDesk();
const camera = () => cachedCamera ??= cameraData();
const ledger = () => json('./example/Decisions.json');

test('private CSV preserves the original bytes, literal text and blank decisions', async () => {
  const line = 'B3,350.0,20,24.50,"=1+2, ""原文"" <&>"';
  const source = Buffer.concat([Buffer.from('\uFEFF'), csv(line)]);
  const data = await manualDesk(source);
  const row = data.rows[0];
  assert.equal(data.csv, sha(source));
  assert.equal(data.source, (await manualDesk(source)).source);
  const plain = await imported(line);
  assert.notEqual(plain.source, data.source);
  assert.deepEqual(plain.rows, data.rows);
  assert.deepEqual([data.manual, data.demo, row.state, row.response, row.quote, row.candidate, row.propose],
    [true, false, 'manual', null, null, false, false]);
  assert.equal(row.note, '=1+2, "原文" <&>');
  near(row.t2, (24.5 / 20) ** 2);
  assert.deepEqual(start(data).items, [{id:'B3', choice:'open', reason:'pending'}]);
  assert.throws(() => start(data, true), /Example/);
  assert.throws(() => exampleDraft(data));
  const blank = await manualDesk(Buffer.from(template()));
  assert.equal(blank.rows.length, 6);
  assert.ok(start(blank).items.every(r => r.choice === 'block' && r.reason === 'incomplete'));
});

test('CSV limits, malformed quoting, invalid UTF-8, control characters and duplicate IDs', async () => {
  const lines = Array.from({length:500}, (_, i) => 'U' + i + ',100,20,15,');
  const data = await imported(...lines);
  assert.equal(data.rows.length, 500);
  assert.equal(capacity(data), 8);
  assert.equal(capacity(demo()), 100);
  const max = await imported('X' + '1'.repeat(19) + ',1,1,1,' + '摆'.repeat(240));
  assert.equal(max.rows[0].note.length, 240);
  for (const bad of [
    new Uint8Array(1_500_001), Buffer.from([0xc3, 0x28]), Buffer.from('wrong\nX,1,1,1,\n'),
    csv(), csv(...lines, 'Z,1,1,1,'), csv('A,1,1,1,', 'a,1,1,1,'),
    csv('7A,1,1,1,'), csv('a'.repeat(21) + ',1,1,1,'), csv('A,1,1,1,' + '摆'.repeat(241)),
    csv('A,1,1,1'), csv('A,1,1,1,,extra'), csv('A,1,1,1,a"b'), csv('A,1,1,1,"a"b'),
    csv('A,1,1,1,"unfinished'), csv('A,1,1,1,"a\nb"'), csv('A,1,1,1,a\0b'), csv('A,1,1,1,\t'),
    csv('A,' + '0'.repeat(21) + ',1,1,'), csv('A,1234567890123456,1,1,'),
  ]) await assert.rejects(manualDesk(bad));
});

test('invalid values remain blocked, missing length stays outside every group', async () => {
  const data = await imported('A,350,10,12,', 'B,350.0,10,13,', 'C,450,20,26,',
    'D,450,1.5,13,', 'E,,10,12,', 'F,-1,0,NaN,', 'G,450,10000000000000000,1e3,');
  assert.deepEqual(data.rows.map(r => r.block), ['', '', '', 'cycles', 'length', 'length, cycles, time', 'cycles, time']);
  assert.ok(data.rows.filter(r => r.block).every(r => r.t2 === null));
  const blank = start(data, false, 2);
  const draft = assign(assign(blank, 'A', 'use'), 'B', 'hold', 'timing');
  assert.equal(blank.items[0].choice, 'open');
  assert.throws(() => assign(draft, 'D', 'use'));
  assert.throws(() => assign(draft, 'unknown', 'use'));
  assert.throws(() => assign(draft, 'A', 'block'));
  const p = plan(data, draft);
  assert.deepEqual([p.accepted, p.open, p.examples, p.gap, p.low, p.missing], [1, 1, 0, 3, 2, ['E', 'F']]);
  assert.deepEqual(p.lengths, [
    {mm:350, use:['A'], hold:['B'], open:[], block:[], gap:1, low:1},
    {mm:450, use:[], hold:[], open:['C'], block:['D', 'G'], gap:2, low:1},
  ]);
});

test('repeat sheet avoids existing IDs, contains only new lengths and can be reopened', async () => {
  const data = await imported('r001,0.0000001,2,3,private', 'R003,350,20,21,=2+2');
  const rows = repeatRows(data, plan(data, start(data, false, 1)));
  assert.deepEqual(rows, [{id:'R002', mm:1e-7}, {id:'R004', mm:350}]);
  const text = repeatCsv(rows);
  assert.equal(text, header + '\r\nR002,0.0000001,,,\r\nR004,350,,,\r\n');
  const restored = await manualDesk(Buffer.from(text));
  assert.deepEqual(restored.rows.map(r => r.mm), [1e-7, 350]);
  assert.ok(restored.rows.every(r => !r.note && !r.seconds && !r.cycles && r.block === 'cycles, time'));
  const page = Array.from({length:500}, (_, i) => ({id:'R' + i, mm:350}));
  assert.equal((await manualDesk(Buffer.from(repeatCsv(page)))).rows.length, 500);
  for (const bad of [[], [...page, ...rows], [{id:'=1', mm:2}], [{id:'R1', mm:Infinity}], [{id:'R1', mm:0}]])
    assert.throws(() => repeatCsv(bad));
});

test('only complete ordered drafts with compatible reasons can be sealed', async () => {
  const data = await imported('X,300,10,11,', 'Y,400,12,12,', 'Z,500,,12,');
  const d = start(data);
  for (const target of [1, 10]) checkDraft(data, {...d, target});
  for (const target of [0, 11, 1.5, '3', NaN]) await assert.rejects(seal(data, [], {...d, target}));
  for (const edit of [
    x => x.extra = 1, x => x.items.pop(), x => x.items.reverse(), x => x.items[0].id = 'Y',
    x => x.items[0].extra = true, x => x.items[0].reason = 'example', x => x.items[2].choice = 'use',
    x => x.items[2].reason = 'pending', x => x.items[0].choice = 'unknown',
    x => Object.assign(x.items[0], {choice:'use', reason:'example'}),
    x => Object.assign(x.items[0], {choice:'hold', reason:'checked'}),
    x => Object.assign(x.items[0], {choice:'use', reason:'timing'}),
  ]) await assert.rejects(seal(data, [], altered(d, edit)));
});

test('fit averages squared periods, gives each length one vote and leaves invalid g blank', async () => {
  const data = await imported('A,1000,1,1,', 'B,1000,1,3,', 'C,2000,1,2,', 'D,3000,1,4,');
  const all = desk => desk.rows.reduce((d, r) => assign(d, r.id, 'use'), start(desk));
  const fit = calculate(data, all(data));
  assert.deepEqual(fit.points.map(p => [p.n, p.meanT2]), [[2,5], [1,4], [1,16]]);
  near(fit.slope, 5.5);
  near(fit.intercept, -8/3);
  near(fit.g, 4 * Math.PI ** 2 / 5.5);
  const two = calculate(data, assign(all(data), 'D', 'open'));
  assert.deepEqual([two.k, two.slope, two.intercept, two.g], [2, null, null, null]);
  for (const seconds of [[3,2,1], [1,1,1]]) {
    const down = await imported(...seconds.map((s, i) => 'G' + i + ',' + ((i+1)*1000) + ',1,' + s + ','));
    const out = calculate(down, all(down));
    assert.ok(out.slope <= 0);
    assert.equal(out.g, null);
  }
});

test('ledger replays all revisions, binds history to the source and recalculates derived values', async () => {
  const data = await imported('A,250,10,10,', 'B,500,10,14,', 'C,750,10,17,');
  const d = assign(start(data), 'A', 'use');
  const first = await seal(data, [], d);
  d.items[0].choice = 'hold';
  assert.equal(first.draft.items[0].choice, 'use');
  const next = await seal(data, [first], assign(first.draft, 'B', 'hold', 'count'));
  assert.deepEqual([first.revision, first.parent, next.revision, next.parent], [1, null, 2, first.seal]);
  const history = [first, next];
  const replay = await verifyLedger(data, history);
  assert.deepEqual(replay, history);
  assert.notEqual(replay[0].draft, history[0].draft);
  const other = await imported('A,250,10,10,changed', 'B,500,10,14,', 'C,750,10,17,');
  await assert.rejects(verifyLedger(other, history), /another source/);
  await assert.rejects(seal(other, history, next.draft));
  for (const edit of [
    a => a.shift(), a => a.reverse(), a => a[0].seal = '0'.repeat(64),
    a => a[0].result.g = 9.8, a => a[1].result.lengths[0].gap++,
    a => a[1].revision++, a => a[1].parent = null, a => a[0].untrusted = true,
    a => a[1].draft.items[1].reason = 'timing', a => a[0].draft.target = 4,
  ]) await assert.rejects(verifyLedger(data, altered(history, edit)));
  await assert.rejects(verifyLedger(data, []), /1 to 100/);
  const full = [first];
  while (full.length < 100) full.push(await seal(data, full, first.draft));
  assert.equal((await verifyLedger(data, full)).length, 100);
  await assert.rejects(verifyLedger(data, [...full, first]), /1 to 100/);
});

test('public F3 counterfactual gets closer to standard gravity without changing the evidence', async () => {
  const data = demo(), f = at(data.rows, 'F3'), b = at(data.rows, 'B3');
  assert.deepEqual([f.state, f.candidate, f.copy, b.state, b.appeal, b.candidate],
    ['uncertain', false, true, 'incident', true, true]);
  assert.deepEqual(start(data).items.filter(i => i.choice === 'open').map(i => i.id), ['B3', 'F3']);
  assert.deepEqual(start(data).items.filter(i => i.choice === 'block').map(i => i.id), ['B4', 'E2']);
  const first = await seal(data, [], exampleDraft(data));
  assert.deepEqual([first], ledger());
  assert.deepEqual(await verifyLedger(data, ledger()), [first]);
  const {base, changes, standard} = flipTest(data);
  assert.deepEqual(first.result, base);
  assert.deepEqual([base.accepted, base.k, base.gap, base.examples, base.g], [15, 6, 3, 26, 9.8280141173]);
  assert.equal(standard, 9.80665);
  assert.deepEqual(changes.map(c => c.id), data.rows.filter(r => !r.block).map(r => r.id));
  const second = await seal(data, [first], assign(first.draft, 'F3', 'use'));
  assert.deepEqual([second.result.g, second.result.gap, second.result.accepted], [9.8065019543, 2, 16]);
  assert.deepEqual(at(changes, 'F3'), {id:'F3', change:'use', g:second.result.g, gap:2, closer:true});
  assert.ok(Math.abs(second.result.g - standard) < Math.abs(base.g - standard));
  assert.equal(at(first.draft.items, 'F3').choice, 'hold');
  assert.deepEqual(repeatRows(data, base).map(r => r.mm), [450, 750, 850]);
  assert.deepEqual(repeatRows(data, second.result).map(r => r.mm), [450, 750]);
});

const title = 'Time Angle omega x y\ns degrees degrees/s\n';
const txt = (...lines) => title + lines.join('\n') + '\n';
test('tracker reader accepts original decimal commas, rejects invalid times, formats and sizes', () => {
  const simple = txt('0.0000 -1.0000 0.0000', '0.1000 1.0000 0.0000');
  const localized = '\uFEFFTempo;Ângulo;omega;x;y\r\ns;graus;graus/s;;\r\n' +
    '"0,0000";"-1,0000";"0,0000";;\r\n"0,1000";"1,0000";"0,0000";;\r\n';
  assert.deepEqual(parseExport(localized), parseExport(simple));
  for (const bad of [
    '', 'x'.repeat(3_000_001), simple + '\0', simple.replace('Time', 'Row'), simple.replace('degrees', 'radian'),
    simple.replace('0.1000', '0.0000'), simple.replace('0.0000', '0.2000'), simple.replace('0.0000', '-0.1000'),
    simple.replace('0.1000', '0.100'), simple.replace('0.1000', '1e-1'), simple.replace('-1.0000', 'NaN'),
    simple.replace('-1.0000', '-1.0000 3.0000'), localized.replace('"-1,0000"', '"-1,0000";"2,0000"'),
    txt('0.0000 1.0000 0.0000'),
  ]) assert.throws(() => parseExport(bad));
  const max = title + Array.from({length:50_000}, (_, i) => i + '.0000 0.0000 0.0000\n').join('');
  assert.equal(parseExport(max).at(-1).line, 50_002);
  assert.throws(() => parseExport(max + '50000.0000 0.0000 0.0000'), /50,000/);
});

function pulses(indices) {
  const peaks = new Set(indices);
  return Array.from({length:indices.at(-1) + 2}, (_, i) =>
    ({time:i / 10, angle:peaks.has(i) ? 1 : -1, omega:0, line:i + 3}));
}
test('crossings use adjacent timestamps, preserve source lines and respect window boundaries', () => {
  const series = pulses([1,11,21,31]);
  const r = observe(series, {cycles:'all', from:0.5, to:3.1});
  assert.deepEqual([r.eligible, r.n, r.head.left, r.head.right, r.foot.left, r.foot.right], [true, 2, 13, 14, 33, 34]);
  near(r.head.time, 1.05);
  near(r.period, 1);
  assert.equal(observe(series, {cycles:2, offset:1}).head.left, 13);
  assert.equal(observe(series, {cycles:3, offset:1}).period, null);
  assert.deepEqual(observe(series, {cycles:1, from:3.1}).warnings, ['no-crossing']);
  const zero = [-1, 0, 0, 1, 0, -1].map((angle, i) => ({angle, time:i, line:i+3}));
  assert.deepEqual(crossings(zero, 1).map(e => e.time), [1]);
  assert.deepEqual(crossings(zero, -1).map(e => e.time), [4]);
  for (const options of [{dir:0}, {offset:-1}, {offset:50001}, {offset:0.5}, {cycles:0}, {cycles:'10'},
    {cycles:50001}, {cycles:1.5}, {from:-1}, {from:1, to:1}, {to:Infinity}, {from:NaN}])
    assert.throws(() => observe(series, options));
});

test('gaps and uneven intervals withhold a timed answer even with enough crossings', async () => {
  const peaks = Array.from({length:11}, (_, i) => i*10+1);
  const gap = pulses(peaks).filter((_, i) => i < 4 || i > 8);
  const uneven = pulses([...peaks.slice(0, -1), 106]);
  for (const [series, flag] of [[gap, 'gap'], [uneven, 'uneven']]) {
    const r = observe(series, {cycles:10});
    assert.deepEqual([r.valid, r.eligible, r.warnings], [true, false, [flag]]);
    assert.deepEqual(answerFromTrace(series, 'ten', {}), {
      status:flag, amount:10, actual:11, seconds:null, period:null, lines:[],
    });
  }
  const text = txt(...gap.map(p => p.time.toFixed(4) + ' ' + p.angle.toFixed(4) + ' 0.0000'));
  const receipt = await traceReceipt('local.txt', text, {cycles:10});
  assert.deepEqual(receipt.review, ['gap']);
  assert.equal(receipt.credit, 'local input');
  await assert.rejects(verifyTrace({...receipt, review:[]}, 'local.txt', text, 'private'));
});

test('T01 and T02 request different counts on the same real 715-sample series', () => {
  const {rows, raw, summary} = camera();
  const a = at(rows, 'T01'), b = at(rows, 'T02');
  assert.deepEqual([a.file, b.file, a.routed, b.routed], [SHORT, SHORT, 'twenty', 'ten']);
  assert.deepEqual(a.received, {status:'short', amount:20, actual:19, seconds:null, period:null, lines:[]});
  assert.deepEqual(b.received, {status:'available', amount:10, actual:19, seconds:12.318836811,
    period:1.231883681, lines:[35,36,400,401]});
  const series = parseExport(raw[SHORT]);
  assert.equal(series.length, 715);
  assert.equal(observe(series, {cycles:'all'}).n, 18);
  assert.equal(observe(series, {cycles:10, offset:8}).eligible, true);
  assert.equal(observe(series, {cycles:10, offset:9}).eligible, false);
  // Recompute directly from the two one-based brackets, without the trace parser.
  const rawLines = raw[SHORT].split(/\r?\n/);
  const pair = line => rawLines[line-1].trim().split(/\s+/).map(Number);
  const rise = (left, right) => {
    const [t0, a0] = pair(left), [t1, a1] = pair(right);
    assert.ok(right === left + 1 && a0 < 0 && a1 >= 0 && t1 > t0);
    return (t0*a1 - t1*a0) / (a1-a0);
  };
  const elapsed = rise(400,401) - rise(35,36);
  near(b.received.seconds, elapsed, 5e-10);
  near(b.received.period, elapsed/10, 5e-10);
  assert.deepEqual([summary.n, summary.automatic, summary.answered, summary.wrongAuto], [12,4,2,[]]);
  assert.deepEqual(summary.unresolved, ['T03','T04','T06','T07','T08']);
});

test('duplicate exports count once, measured timestamps differ from 30 Hz, T11 has no crossing', () => {
  const {raw, groups, rows} = camera();
  const series = Object.fromEntries(Object.entries(raw).map(([k,v]) => [k, parseExport(v)]));
  assert.deepEqual(groupFiles(series), groups);
  assert.equal(Object.keys(series).length, 19);
  assert.equal(groups.length, 16);
  assert.equal(Object.values(series).reduce((s,v) => s+v.length, 0), 37349);
  assert.equal(groups.reduce((s,[k]) => s+series[k].length, 0), 35312);
  assert.ok(equalSeries(series[SHORT], series[SHORT.replace('.txt', '.csv')]));
  assert.ok(!equalSeries(series[LONG1], series[LONG2]));
  assert.ok(!equalSeries(series[SHORT], altered(series[SHORT], s => s[0].omega++)));
  const up = observe(series[ANCHOR], {cycles:'all', to:60});
  assert.deepEqual([up.n, up.subset.length], [43,1776]);
  near(up.period, 1.3676603327018317);
  near(up.assumed, 1.3490109068869804);
  near(observe(series[ANCHOR], {cycles:'all', to:60, dir:-1}).period, 1.3676716585389912);
  const tail = observe(series[DAMPED], {from:300, cycles:'all'});
  assert.equal(tail.subset.length, 1451);
  assert.ok(tail.subset.every(p => p.angle < 0));
  assert.deepEqual(at(rows, 'T11').received, {
    status:'no-crossing', amount:10, actual:0, seconds:null, period:null, lines:[],
  });
});

test('camera receipt replay checks text digest, credit, endpoints and every crossing', async () => {
  const text = camera().raw[SHORT];
  const r = await traceReceipt(SHORT, text, {cycles:10, from:0, to:null, offset:0, dir:1}, 'archive');
  assert.deepEqual([r.rows, r.cycles, r.risesOrFalls, r.evidence.length], [715,10,19,19]);
  assert.equal(r.decodedTextSha256, sha(text));
  assert.match(r.credit, /CC BY 4\.0.*15569631/);
  assert.deepEqual(r.evidence[0], [35,36,1.097,1.13,-0.8661,1.729,1.108013564]);
  assert.deepEqual(r.evidence[10], [400,401,13.398,13.432,-2.0813,0.3715,13.426850375]);
  const verify = x => verifyTrace(x, SHORT, text, 'archive');
  assert.deepEqual(await verify(JSON.parse(JSON.stringify(r))), r);
  for (const edit of [
    x => x.evidence[18][6] += 0.01, x => x.start++, x => x.end--, x => x.period = 1.23,
    x => x.options.cycles = 20, x => x.options.dir = -1, x => x.rows--,
    x => x.name = 'other.txt', x => x.credit = 'local input', x => x.review.push('gap'),
  ]) await assert.rejects(verify(altered(r, edit)));
  await assert.rejects(verifyTrace(r, SHORT, text + '\n', 'archive'));
  await assert.rejects(verifyTrace(r, SHORT, text, 'private'));
  const short = await traceReceipt(SHORT, text, {cycles:20}, 'archive');
  assert.deepEqual([short.review, short.cycles, short.elapsed, short.period, short.end], [['short'],null,null,null,null]);
});

test('a copied count must be unambiguous before routing to the trace', () => {
  const reply = (quote, intent='ten') => ({finish:'stop', raw:JSON.stringify({quote, intent})});
  const note = '只查前十个来回。';
  const good = reply('前十个');
  assert.equal(inspectRequest(note, good).routed, 'ten');
  for (const [text, row] of [
    [note, {...good, finish:'length'}], [note, {...good, raw:'{'}], [note, reply('前十个周期')],
    [note, reply('只查')], [note, reply('前十个', 'twenty')], [note, reply('前十个', 'ask')],
    ['前十个还是二十个', good], ['先别查前十个', good], ['前二十个', reply('十个')],
    ['核对第110个', reply('10个')], ['前十一个', reply('前十')],
  ]) assert.equal(inspectRequest(text, row).routed, 'ask', text);
  assert.equal(answerFromTrace([], 'ask', {}).status, 'confirm');
  assert.throws(() => answerFromTrace([], 'eleven', {}));
});

test('the two language studies preserve failures, including the new miss U066', () => {
  const {example, report, results} = experiments();
  assert.deepEqual([example.id, example.first, example.second, example.third], ['P17',false,false,true]);
  assert.deepEqual(results, json('./data/decisions.json'));
  const {unseen, holdout} = report;
  assert.deepEqual([unseen.n, unseen.methods.final.missed, unseen.methods.final.extra, unseen.target],
    [132,1,41,false]);
  assert.deepEqual([holdout.n, holdout.methods.third.missed, holdout.methods.final.missed,
    holdout.methods.third.extra, holdout.methods.final.extra, holdout.target], [201,3,4,41,30,false]);
  assert.deepEqual(holdout.change.newMisses, ['U066']);
});

test('the same slot reply can fix C006 or falsely clear C029, and the target stays unmet', () => {
  assert.deepEqual(compute({start:1,stride:2,stop:20,written:10}), {cycles:9.5,label:'mismatch'});
  assert.deepEqual(compute({start:0,stride:null,stop:20,written:10}), {cycles:null,label:'ask'});
  const {records, summary} = replayCounts();
  assert.deepEqual(summary, json('./counting/summary.json'));
  const a = at(records, 'C006'), b = at(records, 'C029');
  assert.deepEqual([a.labels.model, a.labels.arithmetic, a.labels.screened, a.key.label],
    ['mismatch','match','match','match']);
  assert.deepEqual([b.labels.model, b.labels.arithmetic, b.labels.screened, b.key.label],
    ['ask','match','match','mismatch']);
  assert.deepEqual([b.fields.written, b.key.written], [16,32]);
  assert.ok(summary.other.includes('C029') && !summary.regressed.includes('C029'));
  assert.deepEqual([summary.methods.screened.correctDefinite, summary.met], [21,false]);
});

test('published workbook and log match the recorded delivery hashes and the F3 fault report', () => {
  const d = json('./example/Delivery.json');
  assert.equal(sha(bytes('./example/Before-the-Fit.xlsx')), d.book);
  assert.equal(sha(bytes('./example/Decisions.json')), d.receipt);
  assert.deepEqual([d.empty.continue, d.repaired.continue, d.fresh.continue], [true,false,false]);
  assert.equal(d.altered.continue, false);
  assert.match(d.altered.domain, /sheet2\.xml/);
  assert.deepEqual(d.valid, {parts:12, rows:30, version:1, seal:ledger()[0].seal});
});

// Skip only on a missing optional package. A damaged writer or a broken import
// after resolution must still fail the suite.
let skip = false;
try { import.meta.resolve('fflate'); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  skip = 'No local fflate. XLSX writer tests require the existing project dependency.';
}

test('XLSX writer reproduces the five-sheet public workbook and detects changed content', {skip}, async () => {
  const {encodeReceiptBook, checkReceiptBook, makeParts, compressBook} = await import('./booklet.mjs');
  const layout = json('../layout.json'), data = demo(), history = ledger(), measures = camera().rows;
  const args = [layout, data, history, measures];
  const check = buf => checkReceiptBook(buf, ...args);
  const published = bytes('./example/Before-the-Fit.xlsx');
  const fresh = await encodeReceiptBook(...args);
  assert.deepEqual(await check(published), json('./example/Delivery.json').valid);
  assert.equal(sha(fresh), sha(published));
  assert.deepEqual(await check(fresh), await check(published));
  const original = makeParts(...args);
  for (const [sheet, pattern, replacement] of [
    [2, /(<c r="I32" [^>]*><is><t[^>]*>)Hold(<\/t>)/, '$1Use$2'],
    [5, /35, 36, 400, 401/, '35, 36, 400, 402'],
    [1, /4\*PI\(\)\^2\/D9/, '4*PI()^2/D8'],
  ]) {
    const key = 'xl/worksheets/sheet' + sheet + '.xml';
    const before = new TextDecoder().decode(original[key]);
    const after = before.replace(pattern, replacement);
    assert.notEqual(before, after, 'Expected cell in ' + key);
    const changed = {...original, [key]:new TextEncoder().encode(after)};
    await assert.rejects(check(compressBook(changed)), e => e.message.includes(key));
  }
  const missing = {...original};
  delete missing['xl/worksheets/sheet5.xml'];
  await assert.rejects(check(compressBook(missing)), /Part count/);
  await assert.rejects(check(compressBook({...original, 'unwanted.xml':new Uint8Array([1])})), /Unexpected part/);
  await assert.rejects(check(new Uint8Array(15_000_001)), /Oversized/);
  await assert.rejects(encodeReceiptBook(layout, data, altered(history, h => h[0].result.g = 10), measures));
});

test('private XLSX keeps literal notes, four sheets, latest choices and previous revisions', {skip}, async () => {
  const {encodeReceiptBook, checkReceiptBook, makeParts, viewForBook} = await import('./booklet.mjs');
  const layout = json('../layout.json');
  const data = await imported('A,250,10,10,=SUM(1+1) <&> _x0041_', 'B,500,10,14,', 'C,750,,17,');
  const first = await seal(data, [], start(data));
  const second = await seal(data, [first], assign(first.draft, 'A', 'use'));
  const history = [first, second];
  assert.deepEqual([...viewForBook(data, second).decisions], [['A', 'use']]);
  const parts = makeParts(layout, data, history, null);
  assert.ok(!Object.hasOwn(parts, 'xl/worksheets/sheet5.xml'));
  const sheet = n => new TextDecoder().decode(parts['xl/worksheets/sheet' + n + '.xml']);
  assert.match(sheet(2), /<c r="E5" [^>]*t="inlineStr"><is><t[^>]*>=SUM\(1\+1\) &lt;&amp;&gt; _x005F_x0041_/);
  assert.match(sheet(2), /Manual review only/);
  assert.match(sheet(2), /<c r="I5" [^>]*><is><t[^>]*>Use<\/t>/);
  assert.match(sheet(2), /<c r="J6" [^>]*><f>[^<]*<\/f><v>Hold<\/v>/);
  assert.match(sheet(2), /<c r="J7" [^>]*><f>[^<]*<\/f><v>Block<\/v>/);
  assert.match(sheet(3), /autoFilter ref="A1:J7"/);
  assert.match(sheet(4), /autoFilter ref="A1:I3"/);
  for (const snap of history) assert.ok(sheet(4).includes(snap.seal));
  const file = await encodeReceiptBook(layout, data, history, null);
  assert.deepEqual(await checkReceiptBook(file, layout, data, history, null),
    {parts:11, rows:3, version:2, seal:second.seal});
  await assert.rejects(checkReceiptBook(file, layout, data, [first], null));
});

test('invalid cycle counts stay text so COUNT cannot re-enable them on recalculation', {skip}, async () => {
  const {makeParts, viewForBook} = await import('./booklet.mjs');
  const data = await imported('A,300,10000000000000000,5,', 'B,300,20,21,', 'C,300,01.500,4,', 'D,300,,7,');
  const first = await seal(data, [], assign(start(data), 'B', 'use'));
  const book = viewForBook(data, first);
  assert.equal(book.all.count, 1);
  assert.equal(book.proposed.count, 1);
  const parts = makeParts(json('../layout.json'), data, [first], null);
  const sheet = new TextDecoder().decode(parts['xl/worksheets/sheet2.xml']);
  assert.match(sheet, /<c r="C5" [^>]*t="inlineStr"><is><t[^>]*>10000000000000000<\/t>/);
  assert.match(sheet, /<c r="C6" [^>]*t="n"><v>20<\/v>/);
  assert.match(sheet, /<c r="C7" [^>]*t="inlineStr"><is><t[^>]*>01\.500<\/t>/);
  assert.match(sheet, /<c r="C8" s="\d+"\/>/);
  assert.match(sheet, /<c r="K5" [^>]*><f>IF\(AND\(COUNT\(B5:D5\)=3,[^<]+<\/f><v><\/v>/);
  assert.match(sheet, /<c r="J5" [^>]*><f>[^<]*<\/f><v>Block<\/v>/);
});
