// Re-evaluate both runs. A custom directory here is for a repeat on the public input.
import {replay,trialFile} from './trial.mjs';
import {getJSON} from '../batch.mjs';
import assert from 'node:assert/strict';
const {summary:s}=replay(process.argv[2]);
if(!process.argv[2])assert.deepEqual(s,getJSON(trialFile('summary.json')));
console.table(Object.fromEntries(Object.entries(s.methods).map(([k,v])=>[k,{right:v.correct,correctDefinite:v.correctDefinite,unsupportedMatches:v.badMatch.length,definiteErrors:v.wrong.length,extraAsks:v.missed.length,ask:v.ask,intact:v.intact}])));
console.log('Exact fields',s.fieldExact,'/ 56 | improved',s.improved,'regressed',s.regressed,'other changes',s.other);
console.log('Predefined target',s.met,'| repeat',s.repeat);
