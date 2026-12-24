// Supplemental evidence and explicit review. All actions stay in this document.
const sessions = new Map();
const second = sourceData.second;
const studies = !!sourceData.paired;
let blindID = '',
  blindReveal = false,
  exampleSet = studies ? 'hard' : 'active',
  exampleId = studies ? 'S10' : '';
const showName = (v) =>
  ({
    primary: t('Original 30', '原始 30 条'),
    hard: t('Hard 16', '压力 16 条'),
    pairs: t('New 48', '新增 48 条'),
    active: t('Your trials', '当前记录'),
  })[v];
const axisName = (k) =>
  ({ contact: t('Contact', '碰撞与干预'), clock: t('Timing', '计时'), count: t('Counting', '计次') })[k];
const qName = (k) =>
  ({
    none: t('No flag', '未标记'),
    doubt: t('Unsure', '有疑问'),
    flag: t('Flagged', '发现问题'),
    invalid: t('Invalid', '无效'),
  })[k];
const opt = (a, k) =>
  a
    .map(([v, label]) => `<option value="${esc(v)}" ${v === k ? 'selected' : ''}>${esc(label)}</option>`)
    .join('');
function batchBar() {
  const modeName = data.pairSet ? 'pairs' : 'primary';
  const select = studies
    ? `<label>${t('Workbook', '工作簿')} <select id="activeBook">${opt(
        ['primary', 'pairs'].map((k) => [k, showName(k)]),
        modeName
      )}</select></label>`
    : `<strong>${t('Active workbook', '当前工作簿')} · ${rows.length}</strong>`;
  return `<div>${select}<span>${t('Save each workbook’s decisions before closing the tab.', '关闭页面前，请分别保存各工作簿的复核记录。')}</span></div>
     <div>${button('save', t('Save review', '保存复核'), 'flat')}${button('restore', t('Load', '读取'), 'flat')}</div>`;
}
function switchBook(k) {
  if (!studies || !['primary', 'pairs'].includes(k)) return;
  const current = data.pairSet ? 'pairs' : 'primary';
  if (k === current) return;
  sessions.set(current, { edits, log, target, revision, pick, blindID });
  data = k === 'pairs' ? sourceData.paired : sourceData;
  ({ rows, stats, env, all, proposed, demo, edge, receipt } = data);
  look = new Map(data.second.active.map((x) => [x.id, x]));
  const s = sessions.get(k);
  edits = s?.edits || new Map();
  log = s?.log || [];
  target = s?.target ?? 3;
  revision = s?.revision ?? 0;
  pick = s?.pick || rows[0].id;
  blindID = s?.blindID || '';
  blindReveal = false;
  length = '';
  filter = 'all';
  query = '';
  pair = 'input';
  mode = 'work';
  edgeId = edge?.score.spark.falsePass[0] || edge?.rows[0].id;
}
function recordChoice(r, action) {
  if (!r || r.block || !['use', 'hold', 'undo'].includes(action)) return false;
  if (
    action === 'use' &&
    look.get(r.id)?.hold &&
    !confirm(
      t(
        'The second look flagged this row. Include it after checking the source?',
        '二次核验对这条记录提出了疑问。确认已经检查原文，仍要采纳吗？'
      )
    )
  )
    return false;
  if (action === 'undo') edits.delete(r.id);
  else edits.set(r.id, action);
  revision++;
  log.push({ id: r.id, action });
  return true;
}
function reviewWarning(r) {
  const x = look.get(r.id);
  if (!x) return '';
  const label = x.hold ? t('Held on second look', '二次核验建议暂缓') : t('No additional flag', '未追加标记');
  const cue = x.cues[0];
  const quote = cue ? `<span lang="zh-CN">${esc(cue.other)} · ${esc(cue.signal)}</span>` : '';
  return `<div class="reviewTip ${x.hold ? 'stop' : ''}"><b>${label}</b> ${quote}
     ${button('seeLook', t('Inspect checks', '查看依据'), 'flat', `data-value="${esc(r.id)}"`)}</div>`;
}
function planStatus() {
  const summary = intervals(rows, edits, target);
  const held = data.second.active.filter((x) => x.hold).length;
  return `<section class="planStatus"><div>
    <b>${summary.complete} / ${summary.groups.length} ${t('lengths have enough confirmed trials', '种摆长已有足够的确认记录')}</b>
    <p>${t('Extra holds after screening', '筛查新增暂缓')} · ${held} &nbsp; <a href="#checks">${t('See what changed', '查看差异')} ↗</a></p>
    </div>${button('openBench', t('Review before packing up →', '拆台前核对 →'), 'primary')}</section>`;
}
function pairComparison() {
  if (!data.pairSet || mode !== 'work') return '';
  const noEdits = new Map();
  const variants = [
    [t('First pass', '初筛'), proposed],
    [t('After checks', '二次筛查'), fit(rows, (r) => decision(r, look, noEdits))],
    [t('With your choices', '应用你的决定'), fit(rows, accept)],
  ];
  return `<article class="compareFit">
    <div class="cap"><h2>${t('Can the fit hide a bad run?', '拟合能看出有问题的记录吗？')}</h2><small>${t('Target', '目标')} · ${target}</small></div>
    <p class="smallcopy">${t('These synthetic runs deliberately repeat the same time at each length. The fitted value cannot distinguish a late start from a clean run.', '这些合成记录在同一摆长下刻意使用相同读数。拟合值无法区分起表晚的记录和正常记录。')}</p>
    <table><thead><tr><th>${t('Selection', '选择')}</th><th>${t('Used', '采纳')}</th><th>${t('Gap', '缺口')}</th><th>g (m/s²)</th></tr></thead>
    <tbody>${variants.map(([label, w]) => `<tr><td>${label}</td><td>${w.count}</td><td>${w.groups.reduce((s, b) => s + Math.max(0, target - b.n), 0)}</td><td>${num(w.g, 5)}</td></tr>`).join('')}</tbody></table>
  </article>`;
}
function resultLink() {
  return `<section class="strip resultLink"><div><h2>${t('Would another question help?', '再问一次，有用吗？')}</h2>
    <p>${
      studies
        ? t(
            'One error needed a local rule. A second needed Spark. Both checks missed a late start.',
            '一条靠本地规则拦截，一条靠追加提问。两种方法都漏掉了起表晚的那一条。'
          )
        : t('Look at each proposed inclusion before relying on it.', '请核对每条建议采纳的原始记录。')
    }</p>
    </div><a href="#checks">${t('Second look', '二次核验')} →</a></section>`;
}
function selectedExample() {
  const label = data.pairSet ? 'pairs' : 'primary';
  const list =
    exampleSet === 'active'
      ? { name: studies ? label : 'active', rows, key: data.key, looked: data.second.active }
      : second.examples.find((g) => g.name === exampleSet);
  const x = list.looked.find((q) => q.id === exampleId) || list.looked.find((q) => q.hold) || list.looked[0];
  const r = x && list.rows.find((row) => row.id === x.id);
  return { list, x, r };
}
function checkTable(name) {
  const set = second.summary?.datasets?.[name];
  if (!set) return '';
  const methods = [
    ['keywords', t('Keywords', '关键词')],
    ['first', t('First pass', '初筛')],
    ['clauses', t('First + clauses', '初筛 + 分句')],
    ['questions', t('First + questions', '初筛 + 追问')],
    ['combined', t('First + both', '初筛 + 两项')],
  ];
  return `<table class="compare"><thead><tr><th>${showName(name)}</th><th>${t('Held', '暂缓')}</th><th>${t('Missed', '漏放')}</th><th>${t('Extra', '多拦')}</th></tr></thead>
    <tbody>${methods
      .map(([key, title]) => {
        const a = set[key];
        return `<tr><td>${title}</td><td>${a.held}</td><td>${a.falsePass.length}</td><td>${a.falseHold.length}</td></tr>`;
      })
      .join('')}</tbody></table>
    <p class="fine">${t('After both checks', '两项均启用后')} · ${t('missed', '漏放')} ${set.combined.falsePass.join(', ') || '0'} · ${t('extra holds', '多拦')} ${set.combined.falseHold.join(', ') || '0'}</p>`;
}
function checks() {
  const { list, x, r } = selectedExample();
  const nav = studies
    ? `<div class="seg story">${[
        ['S10', t('S10 · Clamp', 'S10 · 夹子')],
        ['P10', t('P10 · Crossbar', 'P10 · 横档')],
        ['P17', t('P17 · Late start', 'P17 · 起表晚')],
      ]
        .map(([id, label]) =>
          button('caseStudy', label, '', `data-value="${id}" aria-pressed="${r?.id === id}"`)
        )
        .join('')}</div>`
    : '';
  const head = header(
    t('06   /   SECOND LOOK', '06   /   二次核验'),
    t('What slipped through?', '初筛漏掉了什么？'),
    second.summary
      ? t(
          'Three separate questions go to Spark. A local rule also looks for conflicting clauses. Either can hold a proposal for review.',
          '分别询问 Spark 碰撞、计时和计次，再用本地规则查找可能相互矛盾的分句。任一项有疑问就暂缓。'
        )
      : t(
          'This run has the local clause screen only. Use the second command to record three additional model calls per proposed inclusion.',
          '本次仅使用本地分句筛查。可用 second 命令为每条建议纳入的记录追加三次本地推理。'
        ),
    nav
  );
  if (!x)
    return (
      head +
      `<article>${t('No provisional inclusions to check.', '没有需要二次核验的建议纳入记录。')}</article>`
    );
  const controls = `<div class="bar lookBar">${
    studies
      ? `<label>${t('Evidence', '证据集')} <select id="sampleGroup">${opt(
          [
            ['active', t('Active book', '当前工作簿')],
            ['hard', showName('hard')],
            ['pairs', showName('pairs')],
          ],
          exampleSet
        )}</select></label>`
      : ''
  }
    <label>${t('Proposed row', '原建议采纳')} <select id="sampleID">${opt(
      list.looked.map((q) => [q.id, q.id]),
      x.id
    )}</select></label></div>`;
  const cues = x.cues.length
    ? x.cues
        .slice(0, 4)
        .map(
          (c) =>
            `<div class="cues"><span lang="zh-CN">${esc(c.other)}</span> <span aria-hidden="true">↔</span> <b lang="zh-CN">${esc(c.signal)}</b></div>`
        )
        .join('')
    : `<p class="fine">${t('No opposing clauses matched the local rule.', '本地规则未找到相对的分句。')}</p>`;
  const answers = x.checks
    .map(
      (
        c
      ) => `<div class="answerRow"><div><b>${axisName(c.axis)}</b>${tag(qName(c.state), c.state === 'none' ? '' : 'orange')}</div>
     <details><summary>${c.reply.ms} ms · ${t('raw reply', '原始回答')}</summary><pre>${esc(c.reply.raw)}</pre></details></div>`
    )
    .join('');
  const verdict = x.hold ? t('Hold for review', '送回核对') : t('Still proposed', '仍建议纳入');
  const miss = list.key && (list.key[x.id] === 'clear') === x.hold;
  const label = miss
    ? x.hold
      ? t('Extra hold', '多拦')
      : t('Missed problem', '漏放')
    : t('Matches review key', '符合复核标签');
  const story = studies
    ? {
        S10: t(
          'The contact question still missed the clamp. The two clauses caused a hold. The same rule also held two usable records, S3 and S7.',
          '追问仍没看出擦到夹子。分句规则拦下这条，同时也多拦了 S3、S7 两条可用记录。'
        ),
        P10: t(
          'The local screen missed this wording. Spark flagged the crossbar on the contact question.',
          '分句规则没识别这种说法。专门追问碰撞时，Spark 标出了横档。'
        ),
        P17: t(
          'Both checks let this late start through. A checked-only workbook holds it until someone explicitly includes it.',
          '两种检查都漏放了起表晚的记录。仅已确认工作簿会暂缓它，除非有人明确选择采纳。'
        ),
      }[x.id]
    : '';
  return (
    head +
    `<section class="grid checkGrid"><article>
     ${controls}<div class="cap exampleHead"><h2>${esc(x.id)} · ${esc(r.length)} mm</h2>${tag(t('First pass · Include', '初筛 · 采纳'), 'green')}</div>
     ${note(r, true)}${trace(r)}<h3>${t('Clause check', '分句检查')}</h3>${cues}
     <div class="outcome ${miss ? 'wrong' : ''}"><b>${verdict}</b>${list.key ? `<span>${label} · ${esc(list.key[x.id])}</span>` : ''}</div>
     ${story ? `<p class="explainer">${story}</p>` : ''}
     ${list.name !== 'hard' ? button('tryBlind', t('Review from the original note →', '从原始备注开始核对 →'), 'outline') : ''}
    </article><article><div class="cap"><h2>${t('Local follow-up', '本地追问')}</h2><small>${x.checks.length} ${t('calls', '次请求')}</small></div>
    ${answers || `<p>${t('No extra model calls.', '本次没有追加模型请求。')}</p>`}
    ${checkTable(list.name)}
    <p class="fine">${studies ? t('All figures precede human review. The first two sets informed development. The new 48 are synthetic and self-labeled.', '分数都在人工复核前统计。前两组用于开发，新增 48 条由同一作者合成并标注。') : t('Only source excerpts are checked. Read the complete note.', '引用校验只检查文字是否存在，仍需阅读完整原文。')}</p>
    </article></section>`
  );
}

function nextBlind() {
  const start = rows.findIndex((r) => r.id === blindID);
  const order = [...rows.slice(start + 1), ...rows.slice(0, start + 1)];
  blindID = order.find((r) => !r.block && !edits.has(r.id))?.id || order.find((r) => !r.block)?.id || '';
  blindReveal = false;
}
function bench() {
  const info = intervals(rows, edits, target);
  const eligible = rows.filter((r) => !r.block);
  if (!eligible.some((r) => r.id === blindID)) nextBlind();
  const r = eligible.find((r) => r.id === blindID);
  const claimed = r && edits.get(r.id);
  const current = info.groups.find((g) => g.mm === r?.mm);
  const goal = t('Target', '目标');
  const caption = !info.groups.length
    ? t('Check the source lengths', '请核实原始摆长')
    : info.covered
      ? t('All lengths have enough checked trials', '每个摆长的已确认记录都够了')
      : info.ungrouped.length
        ? t('Some trials have no valid length', '有记录缺少有效摆长')
        : info.low
          ? t('More runs needed with current decisions', '按当前决定需要补测')
          : t('Check the notes before repeating', '补测之前，先核对备注');
  const main = header(
    t('07   /   BEFORE PACKING UP', '07   /   拆台前'),
    caption,
    t(
      'The range assumes all open trials are accepted or none are. Only trials you include count toward the confirmed target.',
      '区间两端分别假设未复核的完整记录都能采纳，或都不能采纳。只有明确采纳的轮次计入已确认目标。'
    ),
    `<div class="bar"><label>${goal} <select id="target">${opt(
      Array.from({ length: 10 }, (_, i) => [i + 1, i + 1]),
      target
    )}</select></label>
    ${button('checkedBook', t('↓ Checked XLSX', '↓ 仅已确认表'), 'primary')}</div>`
  );
  const facts = `<section class="metrics">${metric(t('Lengths covered', '达标摆长'), info.complete, ' / ' + info.groups.length)}
     ${metric(
       t('Explicitly included', '明确采纳'),
       info.groups.reduce((a, b) => a + b.use.length, 0)
     )}
     ${metric(t('Awaiting review', '待复核'), eligible.length - edits.size)}
     ${metric(t('Possible repeats', '可能需补测'), info.groups.length ? (info.low === info.high ? info.low : info.low + '–' + info.high) : '—', t('runs', '轮'))}</section>`;
  const lines = info.groups
    .map(
      (
        g
      ) => `<button class="rangeRow" data-action="chooseLength" data-value="${g.mm}" aria-pressed="${g === current}" ${!g.use.length && !g.open.length && !g.held.length ? 'disabled' : ''}>
    <span>${g.mm} <small>mm</small></span><span>${g.use.length} / ${target}</span><span>${g.open.length}</span>
    <b class="${g.high ? 'hot' : 'cool'}">${g.low === g.high ? g.low : g.low + '–' + g.high}</b></button>`
    )
    .join('');
  const panel = `<article><div class="cap"><h2>${t('Repeat range', '补测范围')}</h2>${button('slip', t('↓ Field note', '↓ 核对单'), 'flat')}</div>
   <div class="rangeHead"><span>${t('Length', '摆长')}</span><span>${t('Used', '采纳')}</span><span>${t('Open', '未查')}</span><span>${t('Gap', '缺口')}</span></div>
   <div class="bins">${lines}</div>
   <p class="fine">${t('Choose a length to read its notes. Blocked', '选择摆长即可查看对应备注。缺数')} · ${stats.blocked.length} &nbsp; ${t('Ungrouped', '未分组')} · ${info.ungrouped.length}</p></article>`;
  const action = !r
    ? `<article>${t('No complete readings. Check the original numbers.', '没有完整读数，请核实原始数值。')}</article>`
    : `<article class="noHint"><div class="cap"><h2>${t('Read the note first', '先看原始记录')}</h2>
     <label>${t('Trial', '轮次')} <select id="blindTrial">${opt(
       eligible.map((z) => [z.id, z.id]),
       blindID
     )}</select></label></div>
     <div class="readings">${metric(t('Length', '摆长'), r.mm, 'mm')}${metric(t('Cycles', '次数'), r.n)}${metric(t('Elapsed', '计时'), r.sec, 's')}</div>
     ${note({ ...r, copy: false }, true)}
     <p class="fine">${t('Check contact, timing and count. The first-pass answer stays hidden until you choose.', '核对碰撞、计时和计次。做出决定后才会显示此前的模型建议。')}</p>
     <div class="bar">${button('blindUse', t('Include', '采纳'), 'primary')}${button('blindHold', t('Hold', '暂缓'), 'outline')}
     ${button('blindUndo', t('Undo', '撤销'), 'flat', claimed ? '' : 'disabled')}${button('blindNext', t('Next →', '下一条 →'), 'flat')}</div>
     <div class="readBack" aria-live="polite">
       ${claimed ? `<b>${claimed === 'use' ? t('You included this trial', '你已采纳此轮') : t('You held this trial', '你已暂缓此轮')}</b>` : t('No decision yet', '尚未决定')}
       ${
         claimed && blindReveal
           ? `<p>${t('First pass', '初筛')} · ${r.propose ? t('Include', '采纳') : t('Hold', '暂缓')} ·
       ${look.get(r.id)?.hold ? t('Flagged on second look', '二次筛查拦截') : r.propose ? t('No extra flag', '未追加拦截') : t('No second pass', '未执行二次筛查')}
       ${data.key ? ' · ' + t('Key', '预设') + ' ' + esc(data.key[r.id]) : ''}</p>${button('goto', t('Compare responses →', '对照原始回答 →'), 'flat', `data-value="${esc(r.id)}"`)}`
           : ''
       }
     </div></article>`;
  return (
    main +
    facts +
    `<section class="grid checkGrid">${panel}${action}</section>
     <aside class="hint">${t('Checked.xlsx defaults every undecided row to Hold. The Original button preserves the untouched first pass. The working set is on Trials.', '仅已确认表内，未决定的行默认暂缓。原始表保留初筛结果，当前暂算表在逐条复核页。')}</aside>`
  );
}
function saveSlip() {
  const x = intervals(rows, edits, target);
  const line = [
    t('Pendulum · before packing up', '单摆 · 拆台前核对'),
    (demo ? t('Synthetic', '合成数据') : t('Local', '本地数据')) + ' · ' + rows.length,
    t('Target', '目标') + '  ' + target,
    t('Workbook', '原始表') + '  ' + receipt.sha256,
    '',
    t(
      'mm | confirmed | possible repeats | still to read | blocked',
      '摆长 mm | 已采纳 | 可能补测 | 待读 | 缺数'
    ),
  ];
  for (const g of x.groups)
    line.push(
      [
        g.mm,
        g.use.join(', ') || '–',
        g.low === g.high ? g.low : g.low + '–' + g.high,
        g.open.join(', ') || '–',
        g.blocked.join(', ') || '–',
      ].join(' | ')
    );
  line.push(
    '',
    t('Ungrouped', '未分组') + '  ' + (x.ungrouped.join(', ') || '–'),
    t(
      'Range for known lengths if all or none of the open readings are accepted.',
      '仅统计有效摆长。两端分别假设未复核读数全部采纳或全部暂缓。'
    )
  );
  download('bench-note.txt', new Blob([line.join('\r\n') + '\r\n'], { type: 'text/plain;charset=utf-8' }));
}
function refresh(name) {
  render();
  if (name) by(name)?.focus({ preventScroll: true });
}
function jump(where) {
  if (page() !== where) location.hash = where;
  else {
    refresh();
    window.scrollTo(0, 0);
  }
}
function handleChoice(id, value) {
  if (id === 'activeBook') {
    switchBook(value);
    exampleSet = 'active';
    exampleId = '';
  } else if (id === 'blindTrial') {
    blindID = value;
    blindReveal = false;
  } else if (id === 'sampleID') exampleId = value;
  else if (id === 'sampleGroup') {
    exampleSet = value;
    exampleId = '';
  } else return false;
  refresh(id);
  return true;
}
function handleCheck(a, v) {
  if (a === 'openBench') {
    jump('bench');
    return true;
  }
  if (a === 'caseStudy') {
    exampleSet = v === 'S10' ? 'hard' : 'pairs';
    exampleId = v;
  } else if (a === 'seeLook') {
    exampleSet = 'active';
    exampleId = v;
    jump('checks');
    return true;
  } else if (a === 'tryBlind') {
    const { list, x } = selectedExample();
    if (studies) switchBook(list.name);
    blindID = x.id;
    blindReveal = false;
    jump('bench');
    return true;
  } else if (a === 'slip') {
    saveSlip();
    return true;
  } else if (a === 'chooseLength') {
    const options = rows.filter((r) => !r.block && String(r.mm) === v);
    blindID = (options.find((r) => !edits.has(r.id)) || options[0])?.id || '';
    blindReveal = false;
  } else if (a === 'blindNext') nextBlind();
  else if (['blindUse', 'blindHold', 'blindUndo'].includes(a)) {
    const r = rows.find((r) => r.id === blindID);
    if (!recordChoice(r, a.slice(5).toLowerCase())) return true;
    blindReveal = a !== 'blindUndo';
  } else return false;
  refresh();
  if (a.startsWith('blind'))
    document.querySelector('[data-action="blindNext"]')?.focus({ preventScroll: true });
  return true;
}
render();
