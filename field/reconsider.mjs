// Optional re-triage, evaluated on a separate set. No automatic acceptance.
// A numerical timing offset reported as an error is different from quoting a total time.
export function offset(note){
  const range=/(?:起表|开表|计时|停表|启表|按键|按表|按下|秒表|打表|起停|启动|掐表|按停|按开|启动键|收表|停止键)/u;
  const error=/(?:落后|提前|滞后|抢(?:先|了)?|早|慢|晚|迟|快|延误|延迟|延后)(?:了|约|大约|将近|近|差不多|大概|有|不到|超过|\s){0,6}(?:[0-9]+(?:\.[0-9]+)?|半|一|两|二|三|四|五|六|七|八|九|十)\s*(?:毫秒|秒|拍|秒钟|格|帧|ms|s\b)/iu;
  for(const s of note.split(/[,，。；;！？!?\n]/u)){
    if(!range.test(s)||!error.test(s))continue;
    if(/上[次轮回]|上一[次轮回]|练习|试做|隔壁|别组|险些|差点|不是|没有|并未|未曾|并非|不存在/u.test(s))continue;
    return s;
  }
  return null;
}

// Reopening requires a copied positive span and no unresolved warning.
// A reassuring statement about a different action is only a lead for a person.
export function positiveSpan(quote){
  const indicators=[
    ['near',/差(?:一)?点|险些|好在|幸亏|几乎|有惊无险|虚惊|避开|够不着|有空隙|还差.{0,4}(?:厘|毫|公)米/u],
    ['negative',/(?:并?没(?:有)?|并?未(?:曾)?|不曾|并?无)[^，,。；;]{0,4}(?:挨|接触|触碰|碰|撞|蹭|擦|敲|刮|贴|打到|扫|沾|扶|碰到|摸|移|松动|晃动|推|中断|漏|多记|少记|记错|迟|提前|问题|错|误|异常|干扰|影响)/u],
    ['aligned',/准时|顺利|正常|顺畅|没事|平稳|稳定|无误|全程顺|核过|已核实|准确|正确|合拍|刚好|一样|相同|同时|同步|对上|对齐|踩准|均匀|照常|按要求|同向|按.{0,3}准|按时|对得上|数对|起停都灵|总数对|齐了|合规|完整往返/u],
    ['outside',/(?:结束|停表|收表|做完|试做|练习|预备|清零|复位|准备好|测完|收摆|记录完|抄好).{0,10}(?:之后|以后|以前|[前后]|才|重新|正式)|(?:别组|邻桌|隔壁).{0,8}(?:我们|本组)/u],
  ];
  for(const [type,re] of indicators){const match=re.exec(quote);if(match)return {type,span:match[0]}}
  return null;
}
export function conflict(note) {
  const unresolved=/(?:尚未|还没|有待)(?:确定|确认|核|查|看|问|复)|不知|无法|没人|待查|有争议|怀疑.{0,5}[？?]$|[说分看]不[清准]|不确定|分歧|没把握|不敢|记不|存疑|不明|说不|相反|不一致|不同意|不一样|没对上|未明|问号|模糊|拿不准|也许|可能|说不上/u;
  const action=/误按暂停|耽搁|滞后|落后|慢.{0,2}拍|抢按|走了.{0,3}格|按迟|迟[了按]|晚[了按]|早[了按]|提前停|已[经过].*?越过|漏按|忘按|多算|少算|漏记|多记|少记|数错|误计|推回|扶正|碰[到过着了]|撞[到过着了]|刮[到过着了]|敲[响着到过了]|擦[到着过了]|蹭[到着过了]|扫[到着过了]|动了|移了|移动|松了|中断|反向|单程|半程|半周期/u;
  for(const p of note.split(/[，,。；;！!\n]/u)){
    if(unresolved.test(p))return p;
    if(!action.test(p))continue;
    if(/(?:上|前)(?:一)?[次回轮遍]|邻桌|隔壁|另[一组]|练习|[之以]前|预备|试做|结束后|停表后|准备|收摆|停表以后|已经改|差点|差一点|险些|好在|不然|假如|要是|如果|避免|不曾|不是|并非|没|未|担心|误以为|以为|怕/u.test(p))continue;
    return p;
  }
  return null;
}

export function adjudicate(row,old,review,unsupported=false) {
  const delay=offset(row.note);
  const proof=positiveSpan(review.quote);
  const veto=conflict(row.note);
  const fixed=!!(row.block||!row.shape||!row.copy||unsupported||delay||old.cue||old.dissent);
  const reopen=!!(old.held&&!fixed&&review.ok&&proof&&!veto);
  const candidate=!fixed&&(!old.held||reopen);
  return {id:row.id,delay,proof,veto,fixed,reopen,candidate};
}
