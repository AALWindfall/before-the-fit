// Include the evidence alongside the example only. No paths from a private notebook.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {hash} from '../../spark.mjs';
import {publicCards} from './spark/evidence.mjs';
function load(file,digest){
 const bytes=readFileSync(new URL(file,import.meta.url));
 assert.equal(hash(bytes),digest,'Recorded check changed: '+file);
 return JSON.parse(bytes);
}
export async function relayStudy(){
 const replySpark=await publicCards();
 const dispatch=load('../dispatch/receipt.json','ac71a920aa9191d027c0151e60fa8b4a969dd29d74b86f7f825431c026f1e2f3');
 const {cases,sequences,...controls}=load('example/controls.json','f37c86d29a44ecf21318964655f9df386d35f8071f3b88ef9c0ac61e7c88f8e9');
 assert.equal(controls.plan,replySpark.plan);
 assert.equal(dispatch.runs[0].result.replyDigest,replySpark.reply);
 assert.equal(cases.length,controls.swaps);
 assert.equal(sequences.length,controls.validOrders);
 controls.pairs=cases.map(({kept,held,group})=>[kept,held,group]);
 const partnerHTML=readFileSync(new URL('../../docs/partner.html',import.meta.url),'utf8');
 assert(partnerHTML.startsWith('<!doctype html>')&&partnerHTML.includes("connect-src 'none'"));
 return {replySpark,dispatch,controls,partnerHTML};
}
