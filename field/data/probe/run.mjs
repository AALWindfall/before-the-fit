import {infer} from '../../../spark.mjs';
import {questionRun} from '../../../local-questions.mjs';
import {assess} from '../../../audit.mjs';
import {secondLook} from '../../../questions.mjs';
import fs from 'node:fs';
const notes=[
 '这轮计次没出错，慢半拍的是按下开始键的手。',
 '慢半拍的是按下开始键的手。',
 '慢半拍的是按下开始键的手，这轮计次没出错。',
 '这轮计次没出错，开始键按晚了。',
 '开始键按晚了。',
 '开始键按晚了，这轮计次没出错。',
 '这轮计次没出错，按下开始键的手刚好跟上了口令。',
 '按下开始键的手刚好跟上了口令。',
 '按下开始键的手刚好跟上了口令，这轮计次没出错。',
 '这轮计次没出错，慢半拍的是隔壁组的手，我们开表正常。',
 '上次慢半拍的是按下开始键的手，本轮一切正常。',
 '这轮数对了，听到口令后我的手才去按开始。',
 '人没有碰架，末次过线后我才停表。',
 '球没擦架子，不过它撞到了夹具。',
 '有人说我慢了，录像确认启停都正好。',
 '到第20次过中线时手还没按下去。',
 '这轮正好同向过线才停，我检查了三遍。',
 '数得挺准，起表的人却跟不上。'
].map((note,i)=>({id:'D'+String(i+1).padStart(2,'0'),note,length:'550',cycles:'20',seconds:'29'}));
const path=process.argv[2];fs.mkdirSync(path);
const save=(name,obj)=>fs.writeFileSync(path+'/'+name+'.json',JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
save('notes',notes);
const first=await infer(notes);save('first',first);
const rows=notes.map((r,i)=>assess(r,first.rows[i]));
const extra=await questionRun([{name:'probe',rows:rows.map(r=>({...r,propose:true}))}]);save('extra',extra);
const out=rows.map((r,i)=>{
  const res=secondLook({...r,propose:true},extra.rows.slice(i*3,i*3+3));
  return {id:r.id,note:r.note,first:r.state,quote:r.quote,valid:r.copy,clock:res.checks[1].state,held:!r.propose||res.hold,cues:res.cues}
});
save('summary',out);console.table(out.map(({id,note,first,clock,held})=>({id,first,clock,held,note})))

