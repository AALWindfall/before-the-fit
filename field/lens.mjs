// A second view may veto a suggestion, never approve an old hold.
// Keep the exact spans. Turning a clause into its own prompt drops context.
// Never use the answer to replace the full note or the human's decision.
import {assess} from '../audit.mjs';

const positive = /无误|正确|都对|正常|没(?:有)?(?:出)?(?:问题|错|差错|碰|蹭|擦|撞|动|漏|断|中断|停|影响)|平稳|顺利|一致|无异常|没事|准确|没毛病|稳当|不错|(?:记|数|计|报|按|踩)(?:得|的)?(?:对|准)|没.*?(?:错|异常|问题)|准时|完整|相同/u;
const scope = /(?:上|前)(?:一|两)?(?:组|轮|回|次|把|遍|趟|次的)|昨|练习|试摆|试跑|之前|事先|别组|旁边的?组|邻桌|隔壁|别人|预印|印着|假如|如果|若是|还没开始|开始前|计时前|开表前|起摆前|(?:录像|回放|视频|复查|回看|核实|核过|核对|回查|复核|确认|检查|查过|证明|查清|证实|澄清|误会|虚惊|看错|原来|其实|幸好|差点|差些|差一点|险些|几乎)/u;
const concern = /慢|快|抢|提早|提前|过早|迟|早(?:了|按|停|开)|晚|拖|滞|落后|耽搁|跟不上|愣|没跟|落下|延|误按|黑屏|漏|跳|停(?:过|了|顿)|暂停|断|补按|等到|过.{0,5}才|才(?:按|停表|开表|动手)|按.*才|才.*按|过了|过后|后才.{0,4}(?:停表|开表|打表|启表|反应)|(?:[多漏少重错].?[报记数算计写喊]|[报记数算计写喊].?错)|重复|单程|半程|碰|撞|擦|蹭|夹住|夹到|挪|移|抖|掉|扶|滑|松|带到|打到|刮|动了|卡|推|敲|扫到|说不准|不知|不确定|没看清|没看见|看不清|好像|似乎|怀疑|可能|也许|不敢|没把握|存疑|[?？]/u;
const negated = /(?:没(?:有)?|并未|未曾|并无|不曾|也没|不会|无|避免|排除).{0,6}(?:碰|撞|擦|蹭|挪|移|推|动|干扰|中断|漏|提前|按错|按晚|按早|误|打到|影响|错|滑|晚|慢|快|迟|断|松|抢|早)|没问题|正常|无误|完整|计时准确|没异常|平稳|正确|顺利|一致|没出错/u;
const clauses = s => [...s.matchAll(/[^，。！？；,;!?\n]+[？?]?/gu)].map(m=>m[0].trim()).filter(Boolean);

export function lens(note) {
  if(typeof note!=='string' || !note.trim() || scope.test(note))return null;
  const parts=clauses(note);
  if(parts.length<2) return null;
  // Only with a distinct reassuring clause. Don't make a separate note
  // out of pronouns, a reply to someone, or a scoped/negated fragment.
  const focus=parts.filter(p=>p.length>=4 && concern.test(p) && !negated.test(p)
    && !/^(?:也没|没有|并非|没再|并未|没事|不是|并不是|并无|不曾|未曾|那是|指的|这里|我以为|我担心|有人担心)/u.test(p));
  const kept=focus.find(f=>parts.some(p=>p!==f && positive.test(p)));
  if(!kept)return null;
  return {excerpt:kept, companion:parts.find(p=>p!==kept && positive.test(p)), note:kept + (/[？?]$/u.test(kept)?'':'。')};
}

// Detect a delayed or early physical action attributed to the current timekeeper.
// A timing word alone (or a fast pendulum) is insufficient.
export function timingCue(note) {
  if(scope.test(note))return null;
  for(const p of clauses(note)) {
    if(negated.test(p) || /并非|不是|没再|没抢|没晚|不早|不慢|不迟|不晚|不快|不抢|快慢|忽快忽慢|走时|摆动|摆速|慢动作|手没抖|速度/u.test(p)) continue;
    const action=/按|开表|停表|收表|启表|开始键|结束键|计时员|打表|掐表|起表|启停|计时|开钟|关钟|秒表/u;
    const error=/(?:慢|快|迟|晚|早|抢|拖|延迟|滞后|落后|跟不上|提前|抢先|漏按|忘(?:了)?按|误按|过线.{0,5}才|过了.{0,5}才|后.{0,3}才.{0,3}按|按.{0,3}之后才)/u;
    if(action.test(p)&&error.test(p))return p;
  }
  return null;
}

export function candidateRows(group) {
  return group.rows.flatMap(r=>{
    if(!r.propose||group.holds.includes(r.id)) return [];
    const l=lens(r.note);
    return l?[{...r,note:l.note}]:[];
  });
}

export function decisions(group, focused) {
  const answers=new Map(focused.rows.map(x=>[x.id,x]));
  const checked=new Map(group.looked.map(x=>[x.id,x]));
  return group.rows.map(r=>{
    const look=checked.get(r.id);
    const eligible=r.propose&&!look?.hold;
    const excerpt=eligible?lens(r.note):null;
    const cue=eligible?timingCue(r.note):null;
    const response=excerpt?answers.get(r.id):null;
    if(excerpt&&!response)throw Error('Missing focused response for '+r.id);
    const sub=excerpt?assess({...r,note:excerpt.note},response):null;
    const dissent=!!sub&&!sub.propose;
    const held=!eligible||!!cue||dissent;
    return {id:r.id,firstHold:!r.propose,v2Hold:!eligible,
      cue,excerpt,focus:sub?{state:sub.state,copy:sub.copy,quote:sub.quote,raw:response.raw,finish:response.finish}:null,
      dissent,held};
  });
}
