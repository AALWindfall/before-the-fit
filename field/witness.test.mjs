// Run with node --test field/witness.test.mjs. All readings are synthetic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {manualDesk,header} from './bench.mjs';
import {loadDesk} from './results.mjs';
import {assign,exampleDraft,seal,start} from './review.mjs';
import {priority,ordered} from './queue/priority.mjs';
import {replyFile,verifyReplies,mergeReplies,replyLimit,fileLimit} from './witness.mjs';

const demo=loadDesk();
const reply=(id,text='First run only.',status='answered')=>({id,status,text});
const answered=reply('A4','隔壁组碰到了支架，我们这轮没碰。');
const open=reply('B5','','unconfirmed');
const saved=await replyFile(demo,[open,answered]);
const sample=[header,'X,350,20,23.74,本次原始备注未公开','B4,450,,26.92,计时正常','E2,750,20,,等待核实',''].join('\r\n');
const personal=await manualDesk(Buffer.from(sample));
const code=expected=>err=>err.code===expected;
const rank=d=>ordered(d.rows.map(row=>priority(row,null))).map(c=>[c.id,c.scores.stack]);

test('reply status, order and exact words survive a JSON round trip',async()=>{
  assert.deepEqual(await verifyReplies(demo,JSON.parse(JSON.stringify(saved))),[answered,open]);
  assert.deepEqual(await replyFile(demo,[answered,open]),saved);
  const literal=reply('X','  引号 "一", 单行 <b>&\n第二行 =1+2 🌙  ','unconfirmed');
  const file=await replyFile(personal,[literal]);
  assert.deepEqual(await verifyReplies(personal,file),[literal]);
  const raw=JSON.stringify(file);
  assert.ok(!raw.includes('本次原始备注未公开')&&!raw.includes('23.74'));
  assert.deepEqual(Object.keys(file).sort(),['csv','entries','schema','seal','source']);
});

test('asking about a blank cannot fill a measurement or change a decision or rank',async()=>{
  const before=JSON.stringify(personal);
  const decision=assign(start(personal),'X','use');
  const original=await seal(personal,[],decision);
  const oldRanking=rank(personal);
  const restored=await verifyReplies(personal,await replyFile(personal,[reply('B4','20'),reply('E2','34.8')]));
  assert.equal(restored.length,2);
  assert.deepEqual(original.draft.items.map(i=>i.choice),['use','block','block']);
  assert.deepEqual(await seal(personal,[],decision),original);
  assert.deepEqual(rank(personal),oldRanking);
  assert.equal(JSON.stringify(personal),before);
  assert.deepEqual(await seal(demo,[],exampleDraft(demo)),JSON.parse(readFileSync(new URL('./example/Decisions.json',import.meta.url)))[0]);
});

test('same IDs, different note, bytes or capture mode cannot inherit a reply',async()=>{
  const file=await replyFile(personal,[reply('X')]);
  for(const csv of [sample.replace('原始','另一'),sample.replaceAll('\r\n','\n'),'\uFEFF'+sample]){
    await assert.rejects(verifyReplies(await manualDesk(Buffer.from(csv)),file),code('source'));
  }
  const byHand=await manualDesk(readFileSync(new URL('../trials.csv',import.meta.url)));
  assert.equal(byHand.csv,demo.csv);
  await assert.rejects(verifyReplies(byHand,saved),code('source'));
  await assert.rejects(verifyReplies(demo,{...saved,csv:personal.csv}),code('source'));
});

test('reject unknown IDs, duplicate rows, extra keys and edits to saved text',async()=>{
  const read=patch=>verifyReplies(demo,{...saved,...patch});
  await assert.rejects(read({entries:[answered,answered]}),code('duplicate'));
  await assert.rejects(read({entries:[reply('a4')]}),code('unknown'));
  await assert.rejects(read({entries:[{...answered,choice:'use'}]}),code('format'));
  await assert.rejects(read({decisions:[]}),code('format'));
  await assert.rejects(read({entries:[]}),code('format'));
  await assert.rejects(read({entries:[reply('A4','Changed'),open]}),code('changed'));
  await assert.rejects(read({schema:'other'}),code('format'));
  await assert.rejects(read({seal:null}),code('changed'));
  await assert.rejects(read({entries:[reply('A4','x','verified')]}),code('format'));
});

test('a blank can only be unconfirmed, control characters and overflow stop the save',async()=>{
  await assert.rejects(replyFile(demo,[reply('A4','  \n ')]),code('empty'));
  for(const text of [1,null,'a\u0000b','a\u202eb','\ud800','一'.repeat(replyLimit+1)]){
    await assert.rejects(replyFile(demo,[reply('A4',text)]),code('text'));
  }
  const desk=await manualDesk(Buffer.from([header,...Array.from({length:500},(_,i)=>'N'+i+',350,20,23,')].join('\n')));
  const entries=desk.rows.map(r=>reply(r.id,'原'.repeat(replyLimit)));
  const file=await replyFile(desk,entries);
  assert.ok(Buffer.byteLength(JSON.stringify(file,null,2))<fileLimit);
  assert.deepEqual(await verifyReplies(desk,file),entries);
});

test('combine distinct replies, ignore identical copies and stop on a conflict without partial changes',()=>{
  const existing=[answered];
  const incoming=[open,answered];
  const merged=mergeReplies(demo,existing,incoming);
  assert.deepEqual(merged,[answered,open]);
  assert.deepEqual(mergeReplies(demo,merged,incoming),merged);
  assert.throws(()=>mergeReplies(demo,existing,[open,reply('A4','Different')]),code('conflict'));
  assert.throws(()=>mergeReplies(demo,existing,[open,{...answered,status:'unconfirmed'}]),code('conflict'));
  assert.deepEqual(existing,[answered]);
  assert.deepEqual(incoming,[open,answered]);
  merged[0].text='new';
  assert.notEqual(existing[0].text,merged[0].text);
})
