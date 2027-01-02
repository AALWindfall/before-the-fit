// A sealed alternative of the same teaching notebook. No visitor data enters here.
import {assign,seal,canonical} from '../review.mjs';
import {issuePlan,receive,makeReply} from './link.mjs';
export async function otherChoice(desk,snapshot,kept='A1',held='A2'){
 if(!desk.demo||!snapshot.draft.items.some(x=>x.id===kept&&x.choice==='use')||
   !snapshot.draft.items.some(x=>x.id===held&&x.choice==='hold'))throw Error('Invalid pair');
 return seal(desk,[],assign(assign(snapshot.draft,kept,'hold'),held,'use'));
}
export async function comparePlans(desk,history,packet){
 const a=history.at(-1);
 const b=await otherChoice(desk,a);
 const plan=await issuePlan(desk,history),alternate=await issuePlan(desk,[b]);
 if(canonical(plan.slots)!==canonical(alternate.slots)||a.result.g!==b.result.g||
  canonical(a.result.points)!==canonical(b.result.points)||a.seal===b.seal)throw Error('Check example');
 const other=await makeReply(alternate,packet.readings);
 const rows=await receive(plan,packet);
 const second=await receive(alternate,other);
 if(canonical(rows)!==canonical(second))throw Error('The two answers differ.');
 let refused=false;
 try{await receive(plan,other)}catch(e){if(e.code!=='otherPlan')throw e;refused=true}
 if(!refused)throw Error('Different review passed');
 return {plan,alternate,original:a,changed:b,other,refused,rows};
}
