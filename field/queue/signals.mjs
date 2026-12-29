// Local, transparent baselines. No answer key, expected gravity or neighboring note is an input.
import {conflict,offset,positiveSpan} from '../reconsider.mjs';

const unknown=/(?:[？?]|问号|疑问|存疑|不知|不(?:太|大|敢)?确定|不详|不明|不清|好像|像是|仿佛|好似|似乎|疑似|可能|也许|大概|应该|没看|没听|没搞|没[有]?核|没法|不记得|忘了|忘记|记不|想不|说不|搞不|对不上|待[查核问确]|未[查核问确]|还没|等[查核问确]|没人|无人|一说|各说|争议|矛盾|说法|不一致|不同意|看不|分不|听不|拿不准|有无|是否|到底|究竟|算不算|哪个|哪[一次轮组遍回]|有没有|会不会|没写|没记|没说|没填|漏写|空白|带星|打星|模糊|两种|再[查问核实]|或是|还是|要[问查])/u;
const resolved=/(?:确认(?:了|是|没|无)|已[经]?(?:排除|澄清|确认|核实|核对|查明|查清)|核[实对]无误|确实|证实|查过|误会|虚惊|实际|实为|原来是|最终|结果是|后来发[现觉]|一切正常|确定是|全程正常)/u;
export function cue(note){
 const doubt=note.match(unknown)?.[0]||'';
 const closed=note.match(resolved)?.[0]||'';
 const signal=conflict(note)||offset(note);
 const positive=positiveSpan(note)?.span||'';
 const ruleHold=!!(signal||!positive);
 // An explicit unanswered question comes before an alarm with no indication of doubt.
 const rank=doubt?(closed?2:4):!signal&&!positive?1:0;
 return {doubt,closed,positive,signal:signal||'',rank,ruleHold};
}
export function askTopic(note){
 if(/哪[组轮次回遍]|上[次轮回]|别组|旁边|隔壁|他[们组]|我们组|前一|另[一组]|上一|哪一|本组|咱[组们]/u.test(note))return 'scope';
 if(/报数|计数|算[零一]|喊|过线|第.{1,2}次|起[号数]|周期|[多数漏少][记算喊数]|数.{0,2}[错岔乱]|次数|来回|往返|[0-9零一二三四五六七八九十]个|几[个次圈]/u.test(note))return 'count';
 if(/停表|计时|开表|时[间刻]|压下|秒|停[了键]|[早晚慢按迟]/u.test(note))return 'clock';
 if(/蹭|碰|撞|擦|底座|架|摆线|绳|推|干扰|松|滑|尺|扶|偏|敲|动|幅|挪|角度/u.test(note))return 'motion';
 return 'source';
}
