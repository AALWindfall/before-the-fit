// Offline evidence for the public three-row exercise. Pin the exact files
// independently of their self-checks, including unmodified model text.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hash} from '../../../spark.mjs';
import {checkRuntime} from '../../batch.mjs';
import {verify} from './capture.mjs';

const expected = {
  '../example/Plan.json':'d512d5f98024c628e9811629c09fda64c600295cfc3b890b83e25457bb1ee532',
  '../example/Reply.json':'c8d1265582de02c238efaa3f5a2d00445cca7e3dadbc0fa378c035e72f470287',
  'first.json':'74da971df96df51af02a45a789e8d42d30e8f9040892533b1783876380f9345a',
  'repeat.json':'615d29f5c483a4effc12fa98187385d8b7390dce37cfe9e561e141dce74786ec'
};
export function archived(file,bytes) {
  assert(Object.hasOwn(expected,file));
  assert.equal(hash(bytes),expected[file],'Changed exercise file: '+file);
  return JSON.parse(bytes);
}
const load = file => archived(file,readFileSync(new URL(file,import.meta.url)));

export async function publicRuns() {
  const plan = load('../example/Plan.json'), packet = load('../example/Reply.json');
  const reports = [load('first.json'),load('repeat.json')];
  const cards = await Promise.all(reports.map(r => verify(plan,packet,r)));
  checkRuntime(reports[1].run,reports[0].run);
  return {plan,packet,reports,cards};
}

// Embed only the first run in the optional demonstration. Both stay replayable.
export async function publicCards() {
  return (await publicRuns()).cards[0];
}
