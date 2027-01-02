// This browser-safe reader never contacts a model. Node replay additionally
// reconstructs each exact request with the original two prompt functions.
import {canonical,sha} from '../../review.mjs';
import {parseFollow} from '../../queue/priority.mjs';
import {receive} from '../link.mjs';

export const format = 'before-the-fit/reply-spark-1';
export const runtimeBuild = 'f0a99aabf082d42a7eb5cb3a605e8909a60cb547';
const requireValue = ok => {
  if (!ok) throw Error('Spark capture does not match this repeat reply.');
};
const digest = text => typeof text === 'string' && /^[0-9a-f]{64}$/.test(text);
const exact = (obj,keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k));

function card(note,response) {
  const {task,raw,ms,finish} = response;
  requireValue(typeof raw === 'string' && typeof finish === 'string' && digest(response.request) &&
    Number.isFinite(ms) && ms >= 0);
  if (task === 'clarify') {
    const parsed = parseFollow(note,response);
    return {label:parsed.label,quote:parsed.copied ? parsed.quote : '',copied:parsed.copied,ms};
  }
  let value;
  try { value = JSON.parse(raw) } catch { /* Keep invalid output in the capture only. */ }
  const valid = finish === 'stop' && exact(value,['state','quote']) &&
    ['incident','clear','uncertain'].includes(value.state) && typeof value.quote === 'string';
  const copied = !!(valid && value.quote.trim() && note.includes(value.quote));
  return {label:valid ? value.state : 'invalid',quote:copied ? value.quote : '',copied,ms};
}

export async function readCards(plan,packet,report) {
  const incoming = await receive(plan,packet);
  requireValue(exact(report,['schema','plan','reply','order','skipped','run','seal']));
  const {seal,...body} = report;
  requireValue(body.schema === format && body.plan === plan.key && body.reply === packet.digest);
  requireValue(digest(seal) && seal === await sha(canonical(body)));
  const ids = incoming.map(r => r.id);
  const skipped = incoming.filter(r => !r.note.trim()).map(r => r.id);
  requireValue(canonical(body.order) === canonical(ids) && canonical(body.skipped) === canonical(skipped));
  const {rows,env,acquired,released} = body.run;
  const n = ids.length - skipped.length;
  requireValue(Array.isArray(rows) && rows.length === 2*n && acquired === rows.length && released === rows.length);
  requireValue(n === 0 ? env === null : env?.harness === '45b8d5fa06f744e035667becd115bef1b1b212e1' &&
    env.build === runtimeBuild && env.weights?.id === 'XHToken/Spark-X2.6-1.7B-GGUF' &&
    env.weights.revision === '547ea7e236a6021ff027eab8e393f1bc38b6de81' &&
    env.weights.sha256 === '7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7');
  let i = 0;
  const cards = incoming.map(({id,note}) => {
    if (!note.trim()) return {id,first:null,clarify:null};
    const first = rows[i], clarify = rows[n+i];
    ++i;
    requireValue(first.id === id && clarify.id === id && first.task === 'first' && clarify.task === 'clarify');
    return {id,first:card(note,first),clarify:card(note,clarify)};
  });
  return {plan:body.plan,reply:body.reply,rows:cards};
}
