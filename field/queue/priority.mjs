// Sorting asks a different question from the inclusion decision. This module
// cannot accept or reject a measurement. It has no access to reference labels.
import {cue,askTopic} from './signals.mjs';

export function parseFollow(note,response){
 let value;
 try{value=JSON.parse(response?.raw)}catch{}
 const valid=!!(response?.finish==='stop'&&value&&typeof value==='object'&&Object.keys(value).length===2
   &&typeof value.原文==='string'&&value.原文.trim()&&['待问','明确'].includes(value.判定));
 const copied=!!(valid&&note.includes(value.原文));
 return {valid,copied,quote:valid?value.原文:'',flag:copied&&value.判定==='待问',label:valid?value.判定:'invalid'};
}
export const methods=['order','keyword','screen','words','first','question','stack'];
export function priority(row,second){
 const hints=cue(row.note),q=second?parseFollow(row.note,second):null;
 const ok=!!(row.copy&&row.shape&&row.response?.finish==='stop');
 const flagged=ok&&row.state==='uncertain';
 const usable=!!q?.copied;
 const scores={order:0,keyword:+!!row.keyword,screen:+hints.ruleHold,words:hints.rank,
   first:Number(flagged),question:Number(!!q?.flag),
   stack:4*Number(flagged)+3*Number(!!q?.flag)+hints.rank};
 // Manual CSV imports have no Spark outputs. They can only use the cue rank.
 return {id:row.id,hints,topic:askTopic(row.note),ok,flagged,q,usable,scores};
}
export function ordered(rows,method='stack'){
 if(!methods.includes(method))throw Error('Unknown ordering');
 // Stable sort is part of ES2019. Use the original notebook order for ties.
 return rows.slice().sort((a,b)=>b.scores[method]-a.scores[method]);
}
