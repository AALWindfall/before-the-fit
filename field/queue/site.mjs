import assert from 'node:assert/strict';
import path from 'node:path';
import {base} from '../../spark.mjs';
import {getJSON,here} from '../batch.mjs';
import {loadDesk} from '../results.mjs';
import {companion} from './companion.mjs';
import {at} from './source.mjs';
import {replay} from './score.mjs';

export function supplement(desk,dir,file){
 const plan=companion(desk,dir,file);
 const lesson=desk.demo?null:loadDesk();
 const receipt=getJSON(path.join(here,'handoff/receipt.json'));
 const decisions=getJSON(path.join(here,'example/Decisions.json'));
 const {summary,runs,records,source,key}=replay();
 assert.deepEqual(summary,getJSON(at('summary.json')));
 const translations=getJSON(at('english.json'));
 assert.deepEqual(Object.keys(translations),source.map(r=>r.id));
 const items=source.map(({id,note},i)=>{
   assert(translations[id].trim());
   return {...records[0][i],note,en:translations[id],reference:key[i],first:runs[0].rows[i],second:runs[0].rows[i+source.length]};
 });
 return {plan,lesson,receipt,decisions,questionTest:{summary,items}};
}
