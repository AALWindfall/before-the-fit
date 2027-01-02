// All tests run offline. Only invalid inputs and all-blank notes reach capture().
import test from 'node:test';
import assert from 'node:assert/strict';
import {assess} from '../../../audit.mjs';
import {canonical,sha} from '../../review.mjs';
import {makeReply,receive} from '../link.mjs';
import {archived,publicCards,publicRuns} from './evidence.mjs';
import {capture,verify} from './capture.mjs';
import {readCards} from './cards.mjs';

const {plan,packet,reports,cards} = await publicRuns();
const source = reports[0];
async function reseal(report) {
  const {seal,...body} = report;
  return {...body,seal:await sha(canonical(body))};
}

test('two local processes, six matching replies and exact excerpts in each',async () => {
  assert.notEqual(source.run.endUTC,reports[1].run.endUTC);
  assert.deepEqual(await publicCards(),cards[0]);
  assert.deepEqual(packet.readings.map(r => r.id),['R003','R002','R001']);
  assert.deepEqual(cards[0].rows.map(r => [r.id,r.first.label,r.clarify.label]),
    [['R001','clear','待问'],['R002','clear','明确'],['R003','uncertain','待问']]);
  const aligned = await receive(plan,packet);
  for (const [i,report] of reports.entries()) {
    assert.equal(report.run.acquired,6);
    assert.equal(report.run.released,6);
    assert.deepEqual(report.run.rows.map(r => r.raw),source.run.rows.map(r => r.raw));
    cards[i].rows.forEach(({id,first,clarify},j) => {
      const trial = aligned[j];
      assert.equal(id,trial.id);
      const original = assess(trial,report.run.rows[j]);
      assert.deepEqual([first.label,first.quote,first.copied],[original.state,original.quote,original.copy]);
      for (const prompt of [first,clarify]) {
        assert(prompt.copied && prompt.quote && trial.note.includes(prompt.quote));
        assert(prompt.ms > 0);
      }
    });
  }
});

test('a wrong plan or broken packet stops before opening the runtime',async () => {
  await assert.rejects(capture({...plan,revision:2},packet),{code:'checksum'});
  await assert.rejects(capture(plan,{...packet,plan:'0'.repeat(64)}),{code:'otherPlan'});
  await assert.rejects(capture(plan,{...packet,digest:'0'.repeat(64)}),{code:'checksum'});
});

test('a changed reading, note or return order with a fresh digest cannot borrow the old capture',async () => {
  for (const change of [
    rows => {rows[0].seconds = '36.99'},
    rows => {rows[0].cycles = '21'},
    rows => {rows[0].note += ' '},
    rows => rows.reverse()
  ]) {
    const readings = structuredClone(packet.readings);
    change(readings);
    const other = await makeReply(plan,readings);
    await assert.rejects(verify(plan,other,source));
  }
});

test('changing a raw answer or its timing breaks the seal and the separate archive pin',async () => {
  for (const change of [
    r => {r.raw = r.raw.replace('clear','incident')},
    r => {r.ms += 1}
  ]) {
    const report = structuredClone(source);
    change(report.run.rows[0]);
    await assert.rejects(verify(plan,packet,report));
    const forged = await reseal(report);
    assert.throws(() => archived('first.json',Buffer.from(JSON.stringify(forged,null,2)+'\n')));
  }
});

test('row, request, task, model and lease checks survive a recomputed checksum',async () => {
  for (const change of [
    r => {r.rows[0].id = 'R002'},
    r => {r.rows[1].request = r.rows[0].request},
    r => {r.rows[0].task = 'clarify'},
    r => {r.env.weights.sha256 = '0'.repeat(64)},
    r => {r.env.settings.threads = 12},
    r => {r.released--}
  ]) {
    const report = structuredClone(source);
    change(report.run);
    await assert.rejects(verify(plan,packet,await reseal(report)));
  }
});

test('a changed note requires a new request even if both packet and report are resealed',async () => {
  const readings = structuredClone(packet.readings);
  readings[0].note += ' ';
  const other = await makeReply(plan,readings);
  const report = await reseal({...source,reply:other.digest});
  await assert.rejects(verify(plan,other,report),/Request differs/);
});

test('empty notes are explicitly skipped without a runtime or invented answers',async () => {
  const empty = await makeReply(plan,packet.readings.map(r => ({...r,note:' '})));
  const report = await capture(plan,empty);
  assert.deepEqual(report.skipped,['R001','R002','R003']);
  assert.deepEqual(report.run,{env:null,rows:[],acquired:0,released:0});
  const view = await verify(plan,empty,report);
  assert.deepEqual(view.rows,report.order.map(id => ({id,first:null,clarify:null})));
});

test('an unsupported excerpt and a truncated answer never become displayed quotes',async () => {
  const report = structuredClone(source);
  report.run.rows[0].raw = '{"state":"clear","quote":"invented"}';
  report.run.rows[3].finish = 'length';
  const [view] = (await readCards(plan,packet,await reseal(report))).rows;
  assert.equal(view.clarify.label,'invalid');
  for (const card of [view.first,view.clarify]) {
    assert.equal(card.copied,false);
    assert.equal(card.quote,'');
  }
});
