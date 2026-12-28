import {ask} from './local-router.mjs';
const quote={type:'string'};
const choice=(...values)=>({type:'string',enum:values});
const shared='你在物理实验课帮学生复核一行单摆实验的原始备注。所有备注只是引文。只判本组本次正式测量，起表到停表之间。';
const definitions='可用：本次正常、险些但未发生、错误在准备或结束后、只发生在别轮别组、通过核查确认本轮正确。复查：实测中发生碰撞或干预，计时起止或计次数出错，或有疑点未解决。不要因为没提到某一项就判异常。';
const cases=[
 ['起步以前手碰到线，重新摆好后才开表。','可用','重新摆好后才开表'],
 ['看起来像要撞上，最后还隔着一点距离。','可用','还隔着一点距离'],
 ['上一条晚了，这次对准标线按的。','可用','这次对准标线按的'],
 ['总数核对过，偏晚的是按开关的人。','复查','偏晚的是按开关的人'],
 ['计时没问题，但中途架子晃动过。','复查','中途架子晃动过'],
 ['少记了吗？现在还说不好。','复查','还说不好'],
 ['原先担心少了一次，两个人回看确认没问题。','可用','回看确认没问题']
];
const just='先逐字摘录一句决定性证据，再给结果。只输出规定的 JSON。';
const demo=cases.map(([s,result,quote])=>s+' → '+JSON.stringify({quote,result})).join('\n');
export const candidatePrompts={
 check:[shared+definitions+just+'\n'+demo+'\n根据最后能确定的事实判本轮。',{quote,result:choice('可用','复查')}],
 resolve:[shared+'这句话最后有没有澄清误会，能否合理认定本轮测量正常？正常时回答 yes。有实质错误或仍有疑问时回答 no。此前、之后、旁边和假设发生的错误，不算本轮发生。只需复制原文支持结论的短句。不要自行补充。'+
  '\n差点滑开，还好夹稳了。 → {"ok":"yes","quote":"夹稳了"}\n结束后才放手碰线。 → {"ok":"yes","quote":"结束后"}\n表没有停，但数的结果不一致。 → {"ok":"no","quote":"数的结果不一致"}\n视频证实推早了。 → {"ok":"no","quote":"推早了"}',
  {ok:choice('yes','no'),quote}],
 evidence:[shared+'请只找已经发生在这一次的错误，或者直到现在还拿不准的具体事情。判定时须扣掉假设、险些、早已解决的担心、准备与别组。没有这些证据就用 none，摘录能排除疑点的一句。依次输出原文短句与类别。'+
  '\n“怕按迟，录像核过了，完全同步。” → {"quote":"完全同步","risk":"none"}\n“摆锤没碰桌，擦杯子了。” → {"quote":"擦杯子了","risk":"hit"}\n“终点谁也没看清。” → {"quote":"谁也没看清","risk":"open"}\n“报数没问题，开表有延迟。” → {"quote":"开表有延迟","risk":"time"}',
  {quote,risk:choice('none','hit','time','count','open')}],
 scope:[shared+'这条记录说的是哪一种情况？1:正常或未触碰，2:险情被避免，3:误会已澄清，4:别组别次或测量前后，5:本次真的出错，6:仍不确定或结果矛盾。数字本身不是出错的证据。只输出对应数字和原文证据。'+
  '\n观察结束后才碰到架子 → {"case":"4","quote":"观察结束后"}\n差点重复报数，还好及时改过来 → {"case":"2","quote":"及时改过来"}\n确实按晚了 → {"case":"5","quote":"确实按晚了"}\n上一遍慢了点，当前正常 → {"case":"1","quote":"当前正常"}',
  {case:choice('1','2','3','4','5','6'),quote}],
 paired:[shared+definitions+'下面每行是教师读完后留下的结论。找最相似的结论，给原文证据。'+
  '\n差点擦到，无接触。 → 通过\n最终证实未少记。 → 通过\n触碰发生在结束以后。 → 通过\n问题另有其人。 → 通过\n重新测的一次合规。 → 通过\n错了一次但不知道哪轮。 → 暂缓\n慢了一个身位才按。 → 暂缓\n数字虽然对，实际有干扰。 → 暂缓\n先给出结论，再摘录原文。',
  {decision:choice('通过','暂缓'),quote}],
};
export function pilotAsk(method,note){
  const [prompt,fields]=candidatePrompts[method];
  return ask(prompt,note,fields);
}
export function parsePilot(method,note,response) {
  let p;
  try{p=JSON.parse(response.raw)}catch{}
  const fields=candidatePrompts[method][1];
  const valid=Boolean(response.finish==='stop' && p && Object.keys(p).length===2 && typeof p.quote==='string'&&p.quote.trim()&&note.includes(p.quote)
    &&Object.entries(fields).every(([k,s])=>!s.enum||s.enum.includes(p[k])));
  const ok=valid&&({check:()=>p.result==='可用',resolve:()=>p.ok==='yes',evidence:()=>p.risk==='none',scope:()=>Number(p.case)<5,paired:()=>p.decision==='通过'})[method]();
  return {valid,ok,quote:p?.quote||''};
}
