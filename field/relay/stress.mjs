// Exhaustive, deterministic mix-ups. No random sampling or new labels.
// Node 24.11+, no npm install or model process. Write only to an explicit new file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadDesk} from '../results.mjs';
import {canonical} from '../review.mjs';
import {otherChoice,comparePlans} from './exercise.mjs';
import {checkPlan,issuePlan,makeReply,receive,readFragment,fragment,replyText,readPacket} from './link.mjs';
import {sealReturn,verifyReturn} from '../return.mjs';

const json=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url)));
const history=json('../example/Decisions.json'),a=history[0],desk=loadDesk();
const reply=json('example/Reply.json');
const {plan,rows,other}=await comparePlans(desk,history,reply);
assert.deepEqual(plan,await checkPlan(json('example/Plan.json')));
const picks=c=>a.draft.items.filter(x=>x.choice===c).map(x=>x.id);
const swaps=[];
for(const kept of picks('use'))for(const held of picks('hold')){
 const b=await otherChoice(desk,a,kept,held);
 const alt=await issuePlan(desk,[b]);
 // Apply a constant dummy time for alternative transport controls only.
 // Never insert those numbers into a fit. A mismatched reply has a valid digest.
 const usable=alt.slots.map(r=>({...r,cycles:'20',seconds:'30',note:''})).reverse();
 const sameList=canonical(alt.slots)===canonical(plan.slots);
 const otherPacket=await makeReply(alt,sameList?reply.readings:usable);
 assert.deepEqual(await readFragment(fragment(alt)),alt);
 const sent=readPacket(replyText(otherPacket));
 const received=await receive(alt,sent);
 assert.deepEqual(received,sameList?rows:[...usable].reverse());
 await assert.rejects(receive(plan,sent),{code:'otherPlan'});
 await assert.rejects(receive(alt,reply),{code:'otherPlan'});
 const group=alt.slots.length!==3?'count':!sameList?'lengths':a.result.g!==b.result.g?'fit':'same';
 swaps.push({kept,held,group,alternateKey:alt.key,repeatMm:alt.slots.map(x=>x.length),g:b.result.g});
}
const stats=Object.fromEntries(['count','lengths','fit','same'].map(k=>[k,swaps.filter(x=>x.group===k).length]));
assert.deepEqual(stats,{count:72,lengths:91,fit:31,same:1});
assert.deepEqual(swaps.filter(x=>x.group==='same').map(x=>[x.kept,x.held]),[['A1','A2']]);
assert.equal(swaps.length,195);
assert.equal(new Set(swaps.map(x=>x.alternateKey)).size,195);
assert.equal(swaps.find(x=>x.group==='same').alternateKey,other.plan);
function* orders(v,ordered=[]){
 if(ordered.length)yield ordered;
 for(const x of v)yield* orders(v.filter(y=>x!==y),[...ordered,x]);
}
const sequences=[];
let checks=0;
for(const sequence of orders(rows)){
 const packet=await makeReply(plan,sequence);
 const got=await receive(plan,readPacket(replyText(packet)));
 assert.deepEqual(got,rows.filter(r=>sequence.includes(r)));
 const order=sequence.map(x=>x.id);
 const results=[];
 for(let m=0;m<2**got.length;m++){
   const choices=got.map(({id},i)=>({id,choice:m&(1<<i)?'use':'hold'}));
   const out=await sealReturn(desk,history,got,choices);
   const restored=await verifyReturn(desk,out.receipt);
   const snap=restored.ledger[0];
   assert.deepEqual(snap.draft.items.slice(0,30),a.draft.items);
   const accepted=choices.filter(x=>x.choice==='use').map(x=>x.id);
   const missing=rows.filter(r=>!accepted.includes(r.id)).map(x=>Number(x.length));
   assert.equal(snap.result.accepted,15+accepted.length);
   assert.equal(snap.result.gap,missing.length);
   assert.deepEqual(snap.result.lengths.flatMap(x=>Array(x.gap).fill(x.mm)),missing);
   results.push({accepted,missing});checks++;
 }
 sequences.push({order,results});
}
assert.equal(sequences.length,15);assert.equal(checks,78);
const report={schema:'before-the-fit/transport-controls-1',scope:'Constructed mix-ups and valid returns for one teaching notebook. No model calls or classroom rates.',plan:plan.key,
 swaps:swaps.length,acceptedOnOwnPlan:swaps.length,rejectedByOriginal:swaps.length,originalRejectedByAlternate:swaps.length,
 groups:stats,validOrders:sequences.length,reviewPatterns:checks,sameFitPair:['A1','A2'],cases:swaps,sequences};
const text=JSON.stringify(report,null,2)+'\n';
const [save,...extra]=process.argv.slice(2);
assert.equal(extra.length,0);
if(save)fs.writeFileSync(save,text,{flag:'wx'});
else assert.equal(fs.readFileSync(new URL('example/controls.json',import.meta.url),'utf8'),text);
console.log('PASS | 195 accepted on their own plans and 195 refused by the original. Reciprocal checks passed.');
console.log('PASS | First difference: 72 count, 91 lengths, 31 fitted g. A1/A2 have identical means and g.');
console.log('PASS | All 15 nonempty ordered subsets. All 78 keep/hold patterns. No inherited choice changed.');
