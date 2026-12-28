import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {base,hash,pin,checkpoint,settings,generation} from '../spark.mjs';
import {readText,readNotes,checkChain,digest} from '../records.mjs';
import {assess} from '../audit.mjs';
import {applyBatch,coreFiles} from '../compare.mjs';
import {candidateRows,decisions} from './lens.mjs';

export const here=path.dirname(fileURLToPath(import.meta.url));
export const getJSON=p=>JSON.parse(readText(p));
export const save=(file,obj)=>fs.writeFileSync(file,JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
export const inputsAt=(name)=>path.join(here,'data',name);
export const policyFiles=[...coreFiles,'field/lens.mjs','field/batch.mjs','field/grade.mjs','field/run.mjs','field/PROTOCOL.md'];
export const policy=()=>Object.fromEntries(policyFiles.map(f=>[f,digest(path.join(base,f))]));
export const rawHash=file=>hash(fs.readFileSync(file));

export function dataRows(filename){
  if(filename.endsWith('.csv'))return readNotes(readText(filename));
  const input=getJSON(filename);
  assert(Array.isArray(input)&&input.length>0&&input.length<=500,'Expected 1 to 500 notes');
  const seen=new Set();
  return input.map(r=>{
    assert.deepEqual(Object.keys(r).sort(),['id','note']);
    assert(/^[a-zA-Z][a-zA-Z0-9_-]{0,19}$/.test(r.id)&&!seen.has(r.id.toUpperCase()));
    assert(typeof r.note==='string'&&r.note.trim()&&r.note.length<=240&&!/[\0-\x1f]/.test(r.note));
    seen.add(r.id.toUpperCase());
    // Neutral numeric placeholders enable the unchanged syntax test. They are
    // never put into a prompt, presented as measurements, fitted or scored.
    return {...r,length:'1',cycles:'1',seconds:'1'};
  });
}

export function groupFor(name,source,first){
  checkChain(source,first);
  const rows=source.map((r,i)=>assess(r,first.rows[i]));
  return {name,rows};
}
export function emptyCapture(){return {env:null,rows:[],acquired:0,released:0}}
export function checkRuntime(batch,initial=null) {
  const count=batch.rows.length;
  assert.equal(batch.acquired,count);
  assert.equal(batch.released,count);
  if(!count) {assert.equal(batch.env,null);return}
  assert.equal(batch.env.harness,pin);
  assert.deepEqual(batch.env.weights,checkpoint);
  assert.deepEqual(batch.env.generation,generation);
  if(initial)for(const k of ['platform','os','arch','cpu','ramGiB','gpu','node','harness','build','weights','settings','generation'])
    assert.deepEqual(batch.env[k],initial.env[k],k);
  for(const r of batch.rows){
    assert(typeof r.raw==='string'&&typeof r.finish==='string');
    assert(Number.isFinite(r.ms)&&r.ms>=0);
    assert(/^[a-f0-9]{64}$/.test(r.request));
    for(const k of ['inTokens','outTokens']) assert(r[k]===null||Number.isSafeInteger(r[k])&&r[k]>=0);
  }
}
export function evaluate(name,source,record) {
  const {first,extra,focus}=record;
  checkRuntime(first);
  checkRuntime(extra,first);
  checkRuntime(focus,first);
  const [g]=applyBatch([groupFor(name,source,first)],extra);
  checkChain(candidateRows(g),focus);
  return {...g,decisions:decisions(g,focus)};
}
export function readRecords(dir){
  return Object.fromEntries(['first','extra','focus'].map(f=>[f,getJSON(path.join(dir,f+'.json'))]));
}
export function manifest(name,input,answer){
  return {format:'btf/field-1',name,files:policy(),input:rawHash(input),key:answer?rawHash(answer):null};
}
export function recheck(dir,input,answer=null,locked=true){
  const lock=getJSON(path.join(dir,'lock.json'));
  const {utc,...rest}=lock;
  assert.equal(new Date(utc).toISOString(),utc);
  if(locked)assert.deepEqual(rest,manifest(rest.name,input,answer));
  const record=readRecords(dir);
  const g=evaluate(rest.name,dataRows(input),record);
  const receipt=getJSON(path.join(dir,'sealed.json'));
  const {end,...restSeal}=receipt;
  assert.equal(new Date(end).toISOString(),end);
  assert.deepEqual(restSeal,seal(dir,g));
  return {lock,record,g,receipt};
}
export function seal(dir,g){
  const files=Object.fromEntries(['lock','first','extra','focus'].map(n=>[n,digest(path.join(dir,n+'.json'))]));
  return {files,decisions:hash(JSON.stringify(g.decisions))};
}
export function confirmHarness(folder){
  const needed=getJSON(path.join(base,'upstream.json'));
  for(const [file,expect] of Object.entries(needed))assert.equal(rawHash(path.join(folder,file)),expect,file);
}
