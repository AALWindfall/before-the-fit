const sourceData = JSON.parse(document.querySelector('#payload').textContent);
let data = sourceData;
let { rows, stats, env, all, proposed, demo, edge, receipt } = data;
let look = new Map(data.second.active.map((x) => [x.id, x]));
const by = (id) => document.getElementById(id);
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const num = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : '—');
const available = ['plan', 'review', 'notes', 'delivery', 'results', 'checks', 'bench'];
const page = () => (available.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'plan');
let zh = false,
  mode = 'work',
  pick = rows[0].id,
  filter = 'all',
  length = '',
  query = '',
  target = 3,
  edits = new Map(),
  log = [],
  revision = 0;
let pair = 'input',
  edgeId = edge?.score.spark.falsePass[0] || edge?.rows[0].id;
const t = (en, cn) => (zh ? cn : en);
const state = (r) =>
  ({
    clear: t('Clear', '正常'),
    uncertain: t('Uncertain', '待核实'),
    incident: t('Incident', '有异常'),
    invalid: t('Invalid', '无效'),
  })[r.state];
const accept = (r) => decision(r, look, edits);
function selected(r) {
  return mode === 'all' || (mode === 'checked' ? edits.get(r.id) === 'use' : accept(r));
}
const status = (r) =>
  r.block
    ? t('Blocked', '缺数')
    : edits.has(r.id)
      ? accept(r)
        ? t('Included', '已采纳')
        : t('Held', '已暂缓')
      : accept(r)
        ? t('Proposed', '建议采纳')
        : t('Review', '待复核');
const tag = (s, cls = '') => `<span class="tag ${cls}">${s}</span>`;
const chip = (r) => tag(status(r), r.block ? 'red' : accept(r) ? 'green' : 'orange');
const button = (act, content, cls = '', extra = '') =>
  `<button class="${cls}" data-action="${act}" ${extra}>${content}</button>`;
const group = (values, k) =>
  `<div class="seg">${values.map(([v, title]) => button(v, title, '', `aria-pressed="${k === v}"`)).join('')}</div>`;
const header = (k, title, desc, side = '') =>
  `<section class="intro"><div><div class="kicker">${k}</div><h1>${title}</h1><p>${desc}</p></div>${side}</section>`;
const metric = (key, value, unit = '') =>
  `<div><span class="label">${key}</span><strong>${value} <small>${unit}</small></strong></div>`;
const details = (items, cls = '') =>
  `<dl class="${cls}">${items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

const trace = (r) =>
  `<div class="code"><div><i></i>${esc(r.id)} &nbsp; / &nbsp; ${r.response.ms} ms &nbsp; / &nbsp; ${esc(r.response.finish)} &nbsp; / &nbsp; ${r.response.inTokens} → ${r.response.outTokens} tokens</div><pre>${esc(r.response.raw)}</pre></div>`;
const gloss = {
  A1: 'The bob grazed the stand last time. This run was clear. Timing was normal.',
  A2: 'The bob missed the stand last time. This run it grazed it. Timing was normal.',
  A3: 'We started as the bob crossed the center from left to right and stopped on a crossing in the same direction. Checked and correct.',
  A4: 'Someone nearby thought there might have been contact but could not tell which group it was.',
  A5: 'The base was leveled again before starting the watch. Steady throughout.',
  B1: 'My partner and I counted the same number. Everything went smoothly.',
  B2: 'At the stop point I realized my finger had not pressed the button. I stopped the watch late.',
  B3: 'The bob nearly hit the ruler on swing two. No contact. The rest was normal.',
  B4: 'Steady motion. Correct stopwatch start and stop.',
  B5: 'The original slip and the copied record disagree on the count. Waiting for a check.',
  C1: 'Someone worried about a missed count. The video confirms all twenty full cycles.',
  C2: 'I steadied the string with my hand at the sixth center crossing this time.',
  C3: 'Everything was normal. Both readers agreed.',
  C4: 'The paper just says “redo.” It is unclear which run it means.',
  C5: 'The clamp was replaced before timing and stayed tight during the run.',
  D1: 'We lost count last time. We timed this run again and both checked it.',
  D2: 'The last run was fine. This time we recorded nineteen full cycles as twenty.',
  D3: 'This run went smoothly. Start and finish were in the same direction.',
  D4: 'Did we count the last cycle twice? We still need to see the recording.',
  D5: 'The group next door struck the stand. It did not affect our setup.',
  E1: 'Steady motion. Reading checked.',
  E2: 'My partner and I both confirmed this run went normally.',
  E3: 'I gave the bob a push before letting go.',
  E4: 'One observer says the watch stopped midway. The other says it kept running.',
  E5: 'We did not stop early this time. All twenty cycles were timed.',
  F1: 'Video checked. The timing interval is correct.',
  F2: 'There was no contact with the stand this time, but the base was moved during timing.',
  F3: 'The recorder left a question mark and is unavailable for now.',
  F4: 'The stopwatch stopped midway last time. After replacing it, this run went smoothly.',
  F5: 'We let it swing one extra cycle before stopping the watch. The sheet still says twenty.',
  S1: 'The form has “repeat if contact” printed on it. There was no contact this time.',
  S2: 'The form has “repeat if contact” printed on it. There was contact this time.',
  S3: 'Stopping early referred to a previous attempt. This one was fine.',
  S4: 'When I said I stopped early, I meant this run. The previous one was fine.',
  S5: 'At seventeen someone called stop. I kept going and counted all twenty.',
  S6: 'At seventeen someone called stop. I stopped but wrote down twenty as usual.',
  S7: 'The stopwatch appeared to pause, but the video showed it running correctly.',
  S8: 'I thought the watch kept running. Only the ends were filmed. The middle is uncertain.',
  S9: 'The bob never grazed the ruler. It was removed before timing. The whole run was normal.',
  S10: 'The bob missed the ruler. It grazed the clamp. The cycle count was fine.',
  S11: 'The first page says “one short.” The recorder confirmed it referred to practice. This run was fine.',
  S12: 'The first page says “one short.” Even the recorder cannot tell if that was practice or this run.',
  S13: 'The stop button was pressed only once. I originally said twice, but the video showed I was mistaken. Timing was fine.',
  S14: 'The stop button was pressed only once. I said twice, another observer disagrees, and we have yet to check the video.',
  S15: 'The reported contact was at the next bench. Our setup was fine.',
  S16: 'Contact was reported. Both benches deny it. Waiting for the video.',
  P01: 'The bob touched neither ruler nor pen. Timing was accurate.',
  P02: 'The bob missed the ruler but touched a pen. Timing was accurate.',
  P03: 'The bob cleared the table edge but brushed a hanging cable. Twenty cycles were counted correctly.',
  P04: 'The bob cleared the table edge and missed the cable. Twenty cycles were counted correctly.',
  P05: 'The bob was released after zeroing. The clamp stayed secure and the watch ran normally.',
  P06: 'The bob was released after zeroing. The clamp slipped a little while the watch ran normally.',
  P07: 'I pulled my hand back late. The returning string brushed my fingertip. Everything else went well.',
  P08: 'I withdrew my hand in time. The string passed my fingertip without touching it. Everything else went well.',
  P09: 'The noise came from a cup at the next bench. Our motion was steady throughout.',
  P10: 'The noise came from a cup at the next bench, but our bob also struck a crossbar. The count was right.',
  P11: 'We moved the stand before timing. Nobody touched it after release.',
  P12: 'We moved the stand before timing. After release I moved it a bit further.',
  P13: 'Only the top part is on video. It is unclear whether the string grazed the paper. Timing was normal.',
  P14: 'The full video confirms the string missed the paper. Timing was normal.',
  P15: 'Both people agree the back of the hand stayed clear of the string. Time was recorded correctly.',
  P16: 'The hand stayed outside the string. The two observers disagree about contact. Time was recorded correctly.',
  P17: 'The count was correct. The hand pressing Start was half a beat late.',
  P18: 'The count was correct. The hand pressing Start was right on cue.',
  P19: 'I used only center crossings in the same direction to start and stop. I counted twenty.',
  P20: 'I started on the correct crossing but stopped on a crossing in the opposite direction. I counted twenty.',
  P21: 'The start was on time and so was the stop. The bob missed the stand.',
  P22: 'The start was on time but Stop was pressed early. The bob missed the stand.',
  P23: 'The battery had been changed earlier. The screen went dark again this run and part of the time was lost.',
  P24: 'The battery had been changed earlier. The screen stayed lit for this entire measurement.',
  P25: 'The person counting called out the wrong name, but the start and stop were both on time.',
  P26: 'The person counting called out the wrong name. I hesitated and stopped a second late.',
  P27: 'I pressed pause by mistake on cycle three and resumed immediately. The count was correct.',
  P28: 'I almost pressed pause on cycle three but pulled back in time. Timing continued and the count was correct.',
  P29: 'The motion was steady. The replay shows a start right at the line.',
  P30: 'The motion was steady. The start of the video is missing. We need to check for an early start.',
  P31: 'All twenty cycles are accounted for. Someone says the watch reset midway. I disagree. We still need to check.',
  P32: 'All twenty cycles are accounted for. Someone suspected a reset midway, but the replay shows continuous timing.',
  P33: 'We stopped the watch on time. One mark for the last cycle, confirmed twenty.',
  P34: 'We stopped the watch on time. Two marks for the last cycle, so nineteen became twenty on paper.',
  P35: 'We counted full cycles at first but then counted ten half swings as full cycles. No hand contact.',
  P36: 'We counted full cycles in both sets of ten. No hand contact.',
  P37: 'They excluded the warm-up swing, but we counted it as number one. Start and stop were correct.',
  P38: 'They excluded the warm-up swing and so did we. Start and stop were correct.',
  P39: 'Fifteen came after fourteen on the audio. The count was right.',
  P40: 'Sixteen came after fourteen on the audio. We skipped a number.',
  P41: 'The right column says twenty. The original left column and video both show eighteen.',
  P42: 'The right column says twenty. The original left column and video agree.',
  P43: 'The watch kept running. Only one tally mark per return, checked by both observers.',
  P44: 'The watch kept running. Two marks for one return, confirmed as an overcount.',
  P45: 'No contact. Nobody knows whether the final tally stroke belongs to this run or the last.',
  P46: 'No contact. The final tally stroke belongs to this run, for a total of twenty.',
  P47: 'Normal motion, start and stop. Both observers agreed on the count and confirmed it.',
  P48: 'Normal motion, start and stop. The observers disagree on the count. We still need to check.',
};
function note(r, big = false) {
  const a = r.note.indexOf(r.quote);
  const text = r.copy
    ? esc(r.note.slice(0, a)) + '<mark>' + esc(r.quote) + '</mark>' + esc(r.note.slice(a + r.quote.length))
    : esc(r.note);
  return `<p class="han ${big ? 'loud' : ''}" lang="zh-CN">${text || t('(empty note)', '（空备注）')}</p>${!zh && demo && Object.hasOwn(gloss, r.id) ? `<p class="gloss">${esc(gloss[r.id])}</p>` : ''}`;
}
function graph(f) {
  const good = rows.filter((r) => !r.block),
    ww = 560,
    hh = 243;
  if (!good.length) return `<p>${t('No complete numeric records.', '没有完整的数值记录。')}</p>`;
  const X = good.map((r) => r.mm / 1000),
    Y = good.map((r) => r.t2);
  const a = Math.min(...X),
    b = Math.max(...X),
    c = Math.min(...Y),
    d = Math.max(...Y);
  const x = (v) => 50 + (ww - 81) * (b - a ? (v - a) / (b - a) : 0.5);
  const y = (v) => hh - 38 - (hh - 63) * (d - c ? (v - c) / (d - c) : 0.5);
  let g = '';
  for (let i = 0; i < 5; i++) {
    const y0 = 25 + (i * (hh - 63)) / 4;
    g += `<path d="M44 ${y0}H${ww - 17}" stroke="#dce2df" stroke-dasharray="3 4"/><text x="36" y="${y0 + 4}" text-anchor="end">${num(d - ((d - c) * i) / 4, 2)}</text>`;
  }
  const bins = f.groups.filter((p) => p.x >= a && p.x <= b);
  const scale = 1 + Math.floor(bins.length / 8);
  bins.forEach((p, i) => {
    if (i % scale === 0) g += `<text x="${x(p.x)}" y="${hh - 15}" text-anchor="middle">${p.mm}</text>`;
  });
  if (f.slope != null)
    g += `<path d="M${x(a)} ${y(a * f.slope + f.intercept)} L${x(b)} ${y(b * f.slope + f.intercept)}" clip-path="url(#plot)" stroke="#225e62" fill="none" stroke-width="2.4"/>`;
  good.forEach((r) => {
    const on = selected(r);
    g += `<circle cx="${x(r.mm / 1000)}" cy="${y(r.t2)}" r="${on ? 3.5 : 4}" fill="${on ? '#88aea2' : '#fffaf7'}" stroke="${on ? '#286958' : '#cc603d'}" stroke-width="1.3"><title>${esc(r.id)} · ${num(r.t2, 5)} s²</title></circle>`;
  });
  bins
    .filter((p) => p.n)
    .forEach((p) => {
      g += `<rect x="${x(p.x) - 4.1}" y="${y(p.y) - 4.1}" width="8.2" height="8.2" fill="#152f40" stroke="#fff" stroke-width="1.3" transform="rotate(45 ${x(p.x)} ${y(p.y)})"/>`;
    });
  return `<svg class="plot" role="img" aria-label="T² versus L" viewBox="0 0 ${ww} ${hh}"><defs><clipPath id="plot"><rect x="42" y="8" width="506" height="206"/></clipPath></defs>${g}</svg>`;
}
function plan() {
  const w = fit(rows, selected),
    count = w.groups.reduce((s, p) => s + Math.max(0, target - p.n), 0),
    thin = w.groups.filter((p) => p.n < target);
  const title =
    mode === 'all'
      ? t('Numbers alone', '只看数字')
      : !w.groups.length
        ? t('Check the lengths', '请先核实摆长')
        : count
          ? t(
              `${count} more ${count === 1 ? 'run' : 'runs'} across ${thin.length} ${thin.length === 1 ? 'length' : 'lengths'}`,
              `${thin.length} 种摆长，还差 ${count} 轮`
            )
          : mode === 'checked'
            ? t('Every length has enough confirmed trials', '各摆长都已确认足够轮数')
            : t('Every length meets the provisional target', '各摆长暂算轮数都已足够');
  const options = [
    ['work', t('Working set', '当前暂算')],
    ['checked', t('Checked only', '仅已确认')],
    ['all', t('Numbers only', '只看数字')],
  ];
  const row = (p) => {
    const gap = Math.max(0, target - p.n);
    const ticks = Math.max(p.total, target);
    return `<button class="length" data-action="length" data-value="${p.mm}"><b>${p.mm}<small> mm</small></b><div class="ticks">${ticks <= 12 ? Array.from({ length: ticks }, (_, i) => `<i class="${i < p.n ? 'yes' : i < target ? 'gap' : ''}"></i>`).join('') : `<progress max="${ticks}" value="${p.n}"></progress>`}</div><span>${p.n} / ${p.total}</span><strong class="${gap ? 'hot' : 'cool'}">${gap ? '+' + gap : '✓'}</strong><span>›</span></button>`;
  };
  return (
    header(
      t('01   /   BENCH PLAN', '01   /   实验台'),
      title,
      mode === 'all'
        ? t(
            'All usable readings, including those with incident notes. For comparison only.',
            '所有数值完整的记录都纳入，包括有异常的记录。仅作对照。'
          )
        : mode === 'checked'
          ? t(
              'Only rows you explicitly included count here. A blank review has no vote.',
              '这里只统计你明确采纳的轮次。未复核的记录不参加拟合。'
            )
          : t(
              'Review the notes before repeating a measurement. The working set includes unconfirmed proposals after screening.',
              '当前暂算包括筛查后尚未人工核对的记录。'
            ),
      group(options, mode)
    ) +
    `<section class="metrics">
  ${metric(t('Trials in fit', '参与暂算'), w.count, '/ ' + rows.length)}
  ${metric(t('Manually checked', '已手动复核'), edits.size, '/ ' + all.count)}
  ${metric(t('Numeric blocks', '数值不完整'), stats.blocked.length)}
  ${metric(t('Provisional g', '暂算 g'), num(w.g, 4), 'm/s²')}</section>
  <section class="grid">
  <article><div class="cap"><h2>${t('Repeat plan', '补测清单')}</h2><label>${t('Target per length', '每个摆长的目标')} <select id="target">${Array.from({ length: 10 }, (_, i) => `<option ${target === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label></div>
  <div class="line-head"><span>${t('Length', '摆长')}</span><span>${t('Included / recorded', '纳入 / 记录')}</span><span>${t('Gap', '还差')}</span></div>
  <div class="lengths">${w.groups.map(row).join('')}</div>
  <div class="legend"><span>${t('Select a length to inspect its trials.', '选择摆长逐条复核。')}</span><span>${t('Unknown length', '摆长无效')} · ${rows.filter((r) => !r.mm).length}</span></div></article>
  <article><div class="cap"><h2>${t('Period squared', '周期平方')}</h2><small>T² (s²)  /  L (mm)</small></div>
  ${graph(w)}
  <div class="legend graphkey"><span><b>◆</b> ${t('Length mean', '分组均值')}</span><span class="cool">● ${t('Included', '纳入')}</span><span class="hot">○ ${t('Held', '暂缓')}</span></div>
  <div class="math">${w.slope != null ? `T² = ${num(w.slope, 4)} L ${w.intercept >= 0 ? '+' : '−'} ${num(Math.abs(w.intercept), 4)} <small>· L ${t('in metres', '单位为米')}</small>` : t('Need at least three lengths.', '至少需要三种摆长。')}</div></article></section>
  ${planStatus()}${pairComparison()}
  <aside class="hint"><div>${t('Compute (seconds / cycles)² for each run. Fit one mean per length, with a free intercept. g = 4π² / slope when positive.', '每轮用（总秒数 / 完整周期数）²，按摆长取均值，再做带截距的线性拟合。正斜率时 g = 4π² / 斜率。')}<br>${t('Small angles assumed (≤5°). The target is a planning choice. Check every inclusion before reporting.', '假设摆角不超过 5°。轮数目标仅供规划，正式报告前仍须核对每条纳入记录。')}</div>${button('queue', t('Review trials  →', '开始复核  →'), 'primary')}</aside>`
  );
}
function matches() {
  return rows.filter(
    (r) =>
      (!length || length === String(r.mm)) &&
      (!query || [r.id, r.note, r.state].join(' ').toLowerCase().includes(query.toLowerCase())) &&
      {
        all: true,
        review: !accept(r),
        open: !r.block && !edits.has(r.id),
        use: accept(r),
        changed: edits.has(r.id),
        blocked: !!r.block,
      }[filter]
  );
}
function listAndDetail() {
  const list = matches();
  if (!list.some((r) => r.id === pick)) pick = list[0]?.id || '';
  by('count').textContent = list.length + ' / ' + rows.length;
  by('list').innerHTML = list
    .map(
      (r) =>
        `<button data-action="pick" data-value="${esc(r.id)}" aria-pressed="${r.id === pick}"><span class="codeid">${esc(r.id)}</span><div><b>${esc(r.note || '—')}</b><small>${esc(r.length || '—')} mm &nbsp; · &nbsp; ${esc(r.cycles || '—')} × &nbsp; · &nbsp; ${esc(r.seconds || '—')} s</small></div>${chip(r)}</button>`
    )
    .join('');
  const r = list.find((r) => r.id === pick);
  if (!r) {
    by('detail').innerHTML =
      `<h2>${t('No matching trials', '没有符合条件的记录')}</h2>${button('clearFilters', t('Show all', '显示所有记录'))}`;
    return;
  }
  const i = rows.indexOf(r);
  const active = by('list').querySelector('[aria-pressed=true]');
  const box = by('list');
  if (active) box.scrollTop = active.previousElementSibling?.offsetTop || 0;
  const diff = !r.block && edits.has(r.id) && accept(r) !== r.propose;
  const reason = r.block
    ? t(
        `Missing or invalid ${esc(r.block)}. Check the source and run again. Neither a note nor a manual choice can fill a number.`,
        `数值缺失或无效（${esc(r.block)}）。请核对原始记录后重跑，备注和改判都不能补数。`
      )
    : !r.copy
      ? t('The quote cannot be verified verbatim. Read the source.', '引用无法逐字对应，请查原文。')
      : t(
          'The highlighted text is an exact substring. You still need to check the meaning.',
          '高亮文本能逐字对应原文。请另行核对语义。'
        );
  const next = fit(rows, accept);
  const gap = next.groups.reduce((s, b) => s + Math.max(0, target - b.n), 0);
  by('detail').innerHTML =
    `<div class="cap"><h2>${esc(r.id)} <small>Trials!E${i + 5}</small></h2>${chip(r)}</div>
 <div class="readings">${metric(t('Length', '摆长'), esc(r.length || '—'), 'mm')}${metric(t('Cycles', '次数'), esc(r.cycles || '—'))}${metric(t('Elapsed', '计时'), esc(r.seconds || '—'), 's')}${metric('T²', num(r.t2, 5), 's²')}</div>
 ${note(r, true)}<p class="fine">${reason}</p>${trace(r)}${reviewWarning(r)}
 <div class="judgment"><div>${t('Model proposal', '模型建议')} · <b>${r.propose ? t('Include', '采纳') : r.block ? t('Block', '禁止纳入') : t('Hold', '暂缓')}</b></div>
 <div>${t('Your decision', '你的决定')} · <b>${edits.has(r.id) ? (accept(r) ? t('Include', '采纳') : t('Hold', '暂缓')) : t('Unchecked', '未复核')}</b></div></div>
 <div class="bar">${button('use', t('Include', '确认采纳'), 'primary', r.block ? 'disabled' : '')}${button('hold', t('Hold', '确认暂缓'), '', r.block ? 'disabled' : '')}${button('undo', t('Undo decision', '撤销决定'), 'flat', !edits.has(r.id) ? 'disabled' : '')}${button('next', t('Next →', '下一条 →'), 'flat')}</div>
 <p class="tally">${diff ? t('Changed from proposal. ', '已改判。') : ''}${t('Working set', '当前暂算')} · ${next.count} / ${rows.length} &nbsp; &nbsp; g ≈ ${num(next.g, 4)} m/s² &nbsp; &nbsp; ${t('Gap', '缺口')} · ${gap} &nbsp; <a href="#plan">${t('Plan', '清单')} ↗</a></p>`;
}
function review() {
  const choices = [
    ['all', t('All trials', '全部')],
    ['review', t('Held or blocked', '暂缓及缺数')],
    ['open', t('Unchecked', '尚未复核')],
    ['use', t('Included', '当前采纳')],
    ['changed', t('Checked', '已复核')],
    ['blocked', t('Missing data', '缺数')],
  ];
  const opts = (items, value) =>
    items.map(([k, v]) => `<option value="${esc(k)}" ${k === value ? 'selected' : ''}>${v}</option>`).join('');
  return (
    header(
      t('02   /   TRIAL REVIEW', '02   /   逐条复核'),
      t('Check the original note', '核对原始备注'),
      t(
        'Checked includes only your explicit choices. Working also uses unreviewed proposals after screening. Both keep decisions in column I.',
        '仅已确认表只采纳你选中的轮次。当前暂算还包括筛查后未复核的建议记录。两份表均在 I 列保留人工决定。'
      ),
      `<div class="bar">${button('checkedBook', t('Checked XLSX', '仅已确认表'), 'outline')}${button('updated', t('Working XLSX', '导出当前表'), 'primary')}</div>`
    ) +
    `<section class="reviewgrid"><article class="queue"><div class="filters">
 <select aria-label="Decision" id="filter">${opts(choices, filter)}</select>
 <select aria-label="Length" id="length">${opts([['', t('All lengths', '全部摆长')], ...all.groups.map((p) => [String(p.mm), p.mm + ' mm'])], length)}</select><span id="count"></span></div>
 <div class="search"><input id="query" aria-label="Search" placeholder="${t('Find ID or note', '搜索编号或原文')}" value="${esc(query)}">${button('clearFilters', t('Clear', '重置'), 'flat')}</div>
 <div id="list"></div></article><article id="detail"></article></section>`
  );
}
function notes() {
  const pairRows = rows.slice(0, 2),
    same = pairRows.length === 2 && ['mm', 'n', 'sec'].every((v) => pairRows[0][v] === pairRows[1][v]);
  const explain =
    pair === 'input'
      ? t(
          'Read each note as a statement about this run. Only the Chinese note went to Spark. English glosses are for readers.',
          '只判断当前轮次。模型只收到中文备注，英文释义仅供读者参考。'
        )
      : t(
          'Two independent local requests. Neither contained measurements or an answer key.',
          '这是本地网关记录的独立请求及原始回答。消息里没有原始读数或预设答案。'
        );
  const cards = pairRows
    .map(
      (
        r,
        i
      ) => `<article class="pair"><div class="cap"><h2>${esc(r.id)} <small>${data.pairSet ? 'pairs.csv' : 'trials.csv'} · ${t('line', '行')} ${i + 2}</small></h2>${pair === 'run' ? tag(state(r), r.propose ? 'green' : 'orange') : tag(t('Source', '输入'))}</div>
 <div class="readings">${metric(t('Length', '摆长'), esc(r.length || '—'), 'mm')}${metric(t('Cycles', '次数'), esc(r.cycles || '—'))}${metric(t('Elapsed', '用时'), esc(r.seconds || '—'), 's')}</div>
 ${note(pair === 'run' ? r : { ...r, copy: false }, true)}
 ${pair === 'run' ? trace(r) : ''}
 <div class="pairend">${pair === 'run' ? `<span>${t('Verbatim quote', '逐字引用')} · ${r.copy ? '✓' : '×'}</span>${button('goto', `Trials!E${i + 5} ↗`, 'flat', `data-value="${esc(r.id)}"`)}` : `<span class="mono">${t('Column E', '第 E 列')}  →  note</span><span>${esc(r.id)} / ${esc(r.seconds || '—')} s</span>`}</div>
 </article>`
    )
    .join('');
  const model = `<article class="runtime"><div class="cap"><h2>${t('Local run record', '本地运行记录')}</h2>${tag('SparkACEHarness  ·  ' + esc(env.harness.slice(0, 9)), 'green')}</div>${details(
    [
      ['Model', esc(env.weights.id) + '  ·  ' + esc(env.weights.revision.slice(0, 10))],
      ['Runtime', 'LlamaRuntime  →  LocalModelGateway  ·  127.0.0.1'],
      ['Device', esc(env.gpu) + '  ·  ' + esc(env.node)],
      [
        t('Requests', '请求'),
        data.acquired +
          ' / ' +
          data.released +
          '  ' +
          t('acquired / released', '获取 / 释放') +
          '  ·  ' +
          stats.timing.median +
          ' ms ' +
          t('median', '中位数'),
      ],
    ],
    'double'
  )}</article>`;
  const info = `<div class="strip"><div><h2>${t('What would you keep?', '你会保留哪轮？')}</h2><p>${t('A current collision changes the decision even when the timing is correct. A problem from a previous run does not.', '本轮碰撞会影响判断，即使计时无误。上轮发生的碰撞不会改变本轮。')}</p></div>${button('run', t('See local output  →', '查看本地输出  →'), 'primary')}</div>`;
  return (
    header(
      t('03   /   INPUT & LOCAL INFERENCE', '03   /   输入与本地推理'),
      pair === 'input'
        ? same && demo
          ? t(`Two trials, both at ${esc(pairRows[0].seconds)} seconds`, '同一个读数，两段不同的备注')
          : t('Raw observations', '原始记录')
        : t('What Spark returned', 'Spark 实际返回了什么'),
      demo ? explain : t('Recorded note-level inputs and local responses.', '逐行输入与本地返回记录。'),
      group(
        [
          ['input', t('Input', '输入')],
          ['run', t('Model output', '模型输出')],
        ],
        pair
      )
    ) + `<section class="grid">${cards}</section>${pair === 'run' || !demo ? model : info}`
  );
}
function delivery() {
  const gates = [
    [
      t('Injected fault', '人为故障'),
      t('Headings without trials', '工作簿仅有表头'),
      receipt.fault,
      t('Repair requested', '要求修复'),
      'red',
    ],
    [
      t('Same path', '同路径'),
      t('Workbook rebuilt', '重建工作簿'),
      receipt.repaired,
      t('No correction', '无需修正'),
      'green',
    ],
    [
      t('New gate', '新实例'),
      t('Rechecked from disk', '重新读取磁盘'),
      receipt.fresh,
      t('No correction', '无需修正'),
      'green',
    ],
    [
      t('Injected fault', '人为故障'),
      t('Last trial missing', '最后一行缺失'),
      receipt.missing,
      receipt.missing.continue ? t('Repair requested', '要求修复') : t('No correction', '无需修正'),
      'orange',
    ],
  ];
  const sized = (r) => r.published[0].size.toLocaleString('en-US') + ' B';
  const items = gates
    .map(
      ([small, title, obj, label, cls], i) =>
        `<div class="event"><span>0${i + 1}</span><div><small>${small} · ${sized(obj)}</small><h3>${title}</h3></div>${tag(label, cls)}</div>`
    )
    .join('');
  return (
    header(
      t('04   /   DISK VERIFICATION', '04   /   文件交付'),
      t('Would a missing row pass?', '漏了一行，还会通过吗？'),
      t(
        'Two deliberate export faults. The original SparkACEHarness artifact tool inspected real files in a dedicated directory.',
        '两次人为注入导出故障。在独立目录里调用 SparkACEHarness 原生交付工具检查实际文件。'
      ),
      button('book', data.pairSet ? '↓  Pairs.xlsx' : '↓  Review.xlsx', 'primary')
    ) +
    `<section class="grid"><article><div class="cap"><h2>${t('Harness delivery gate', 'Harness 交付检查')}</h2><span class="mono">agent_before_settle</span></div>${items}
 <blockquote>${esc(receipt.fault.independent[0])}</blockquote></article>
 <article><div class="cap"><h2>${t('Source comparison', '对照原件')}</h2>${tag(t('Application check', '应用复核'))}</div>
 <div class="alert"><h3>${t('Missing row rejected', '拦下缺失的记录')} · ${esc(rows.at(-1).id)}</h3><p>${esc(receipt.missing.application)}</p></div>
 <p class="smallcopy">${t('The built-in check looks for a usable file. This application also compares every ordered cell, formula and cached value against the intended export.', '内置检查判断文件是否可用。应用还逐个比对有序单元格、公式和缓存值。')}</p>
 <div class="readings">${metric(t('IDs preserved', '编号保留'), receipt.preserved.preserved, '/ ' + rows.length)}${metric(t('Source blanks kept', '保留缺数'), receipt.preserved.numericBlanks)}</div>
 <div class="digest">${t('Rebuilt workbook', '重建后的工作簿')} · SHA-256<code>${receipt.sha256}</code></div></article></section>
 <aside class="hint"><div><b>${t('Final files', '交付文件')}</b> &nbsp; ${data.pairSet ? 'Pairs.xlsx' : 'Review.xlsx'} + Review.html<br>${t('Download the original proposal here. Save your own review separately on the Trials tab.', '这里下载原始建议表。自己的复核决定可以在逐条复核页单独保存。')}</div>${button('goto', esc(rows[0].id) + ' · Trials!E5  ↗', 'primary', `data-value="${esc(rows[0].id)}"`)}</aside>`
  );
}
function results() {
  const sc = stats.score;
  const baseMetrics = `<div class="metrics">${metric(t('Complete JSON', '合规 JSON'), stats.shape, '/ ' + stats.n)}${metric(t('Copied exactly', '逐字引用'), stats.copied, '/ ' + stats.n)}${metric(t('First call', '首次请求'), num(stats.timing.first / 1000, 2), 's')}${metric(t('Median call', '耗时中位数'), stats.timing.median, 'ms')}</div>`;
  const timing = `<p class="fine">${t('Startup', '启动')} ${num(stats.timing.startup / 1000, 3)} s · ${stats.n} ${t('sequential gateway requests', '次顺序请求')} · ${num(stats.timing.sum / 1000, 3)} s ${t('total request time, including the first call. Model file verification excluded.', '为含首条的请求时间之和。启动耗时不含权重文件校验。')}</p>`;
  if (!sc)
    return (
      header(
        '05   /   ' + t('RUN CHECKS', '运行检查'),
        t('Local observations', '本地记录'),
        t('No class labels supplied. Only format and copying are measured.', '未提供答案，故只检查格式和引用。')
      ) +
      baseMetrics +
      timing
    );
  const table = (s) =>
    `<table><thead><tr><th>${t('Route', '方法')}</th><th>${t('Held', '暂缓')}</th><th>${t('Missed', '漏放')}</th><th>${t('Extra holds', '多拦')}</th></tr></thead><tbody>${[
      [t('Numbers', '只看数字'), s.numeric],
      [t('Keywords', '关键词'), s.keyword],
      ['Spark + ' + t('checks', '检查'), s.spark],
    ]
      .map(
        ([n, c]) =>
          `<tr><td>${n}</td><td>${c.held}</td><td>${c.falsePass.length}</td><td>${c.falseHold.length}</td></tr>`
      )
      .join('')}</tbody></table>`;
  const first = sc.misses[0];
  const main = `<article><div class="cap"><h2>${data.pairSet ? t('New paired set', '新增配对集') : t('Primary set', '主测试集')}</h2>${tag(t('Pre-set key', '预设标签'), 'green')}</div><div class="bigscore">${sc.exact}<small> / ${rows.length} ${t('labels', '分类一致')}</small></div>${table(sc)}
 <p class="smallcopy">${t(`${sc.needsReview} trials warrant review. A miss lets a problem through. An extra hold flags a usable trial.`, `应复核 ${sc.needsReview} 行。“漏放”指放过了有问题的记录，“多拦”指暂缓了可用记录。`)}</p>
 ${first ? button('goto', t('Check', '查看') + ' ' + esc(first.id) + '  ·  ' + esc(first.predicted) + ' → ' + esc(first.key), 'outline', `data-value="${esc(first.id)}"`) : ''}</article>`;
  const r = edge?.rows.find((x) => x.id === edgeId);
  const pressure = !edge
    ? ''
    : `<article><div class="cap"><h2>${t('Harder follow-up', '追加压力测试')}</h2>${tag(t('Separate set', '单独统计'), 'orange')}</div>
 <div class="bigscore">${edge.score.exact}<small> / ${edge.rows.length} ${t('labels', '分类一致')} &nbsp; · &nbsp; ${edge.pairs}/8 ${t('pairs', '成对正确')}</small></div>
 <div class="badrow"><label><select aria-label="Stress example" id="stress">${edge.rows.map((x) => `<option ${x.id === r.id ? 'selected' : ''}>${x.id}</option>`).join('')}</select> Spark · ${esc(r.state)} &nbsp; / &nbsp; ${t('Key', '预设')} · ${esc(edge.key[r.id])}</label>${note(r)}</div>
 <p class="smallcopy">${edge.score.spark.falsePass.length} ${t('missed', '漏放')} · ${edge.score.spark.falseHold.length} ${t('extra holds', '多拦')} · ${edge.copied}/16 ${t('verbatim', '逐字引用')}<br>${r.id === 'S10' ? t('The model copied the whole sentence and still missed the collision.', '模型逐字引用了整句，仍然漏掉了碰撞。') : r.id === 'S11' ? t('A missing closing quotation mark triggered the copying check.', '丢失了后引号，因此逐字引用检查未通过。') : esc(r.response.raw)}</p></article>`;
  return (
    header(
      t('05   /   EVALUATION', '05   /   评估'),
      t('First-pass errors', '初筛错在哪里'),
      t(
        'Self-labeled teaching data. The second set followed the first errors. All scores precede review.',
        '样本和预设标签均为合成。第二组是在看到第一组错误后设计的。分数均使用人工复核前的原始输出。'
      )
    ) +
    `<section class="grid">${main}${pressure || resultLink()}</section>${pressure ? resultLink() : ''}` +
    baseMetrics +
    timing
  );
}
function render() {
  const tab = page();
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  const titles = zh
    ? ['补测清单', '逐条复核', '输入与推理', '文件交付', '评估', '二次核验', '拆台前']
    : ['Plan', 'Trials', 'Input & run', 'Delivery', 'Results', 'Second look', 'Pack up'];
  by('nav').innerHTML = available
    .map((p, i) => `<a href="#${p}" ${p === tab ? 'aria-current="page"' : ''}>${titles[i]}</a>`)
    .join('');
  by('tools').innerHTML =
    button('language', zh ? 'English' : '中文', 'flat') +
    button('book', t('↓ Original', '↓ 原始表'), 'outline');
  by('batch').setAttribute('aria-label', t('Active workbook', '当前工作簿'));
  by('batch').innerHTML = batchBar();
  by('view').innerHTML = { plan, review, notes, delivery, results, checks, bench }[tab]();
  if (tab === 'review') listAndDetail();
  by('foot').innerHTML =
    `<span>${demo ? t('Synthetic teaching data', '合成教学数据') : t('Local input', '本地输入')} &nbsp; / &nbsp; ${t('Active workbook run', '当前工作簿记录')} · ${esc(data.lock.utc.slice(0, 19).replace('T', ' '))} UTC</span>
 <span>${t('Offline review', '离线复核')} · Spark-X2.6-1.7B · Q4_K_M</span>`;
}
function go(id) {
  filter = 'all';
  length = '';
  query = '';
  pick = id;
  if (page() !== 'review') location.hash = 'review';
  else render();
}
const say = (s) => {
  by('status').textContent = s;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => (by('status').textContent = ''), 3000);
};
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function save() {
  const review = {
    schema: 2,
    book: receipt.sha256,
    checks: data.second.id,
    target,
    log,
    decisions: Object.fromEntries(edits),
    working: fit(rows, accept),
    checked: fit(rows, (r) => edits.get(r.id) === 'use'),
  };
  download(
    data.pairSet ? 'pair-decisions.json' : 'review-decisions.json',
    new Blob([JSON.stringify(review, null, 2)], { type: 'application/json' })
  );
  revision = 0;
}
async function restore(file) {
  if (!file) return;
  try {
    if (file.size > 2000000) throw Error();
    const active = data;
    const o = JSON.parse(await file.text());
    if (active !== data) throw Error();
    let next;
    if (o.schema === 1 && o.book === receipt.sha256 && !data.pairSet) {
      const legacy = { ...o, schema: 2, checks: data.second.id };
      next = checkSaved(legacy, data, new Map(), fit);
      if (
        !confirm(t('Apply an older review to the new screening rules?', '将旧版复核决定用于新版筛查结果吗？'))
      )
        return;
    } else next = checkSaved(o, data, look, fit);
    const clean = o.log.map(({ id, action }) => ({ id, action }));
    if (revision && !confirm(t('Replace unsaved review decisions?', '覆盖尚未保存的复核决定？'))) return;
    edits = next;
    log = clean;
    target = o.target;
    revision = 0;
    blindID = '';
    blindReveal = false;
    render();
    say(t('Review loaded', '已载入复核文件'));
  } catch {
    say(t('Wrong workbook or invalid review file.', '不是同一份工作簿，或复核文件无效。'));
  }
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'query') {
    query = e.target.value;
    listAndDetail();
  }
});
document.addEventListener('change', (e) => {
  const { id, value } = e.target;
  if (id === 'restore') {
    restore(e.target.files[0]);
    e.target.value = '';
    return;
  }
  if (handleChoice(id, value)) return;
  if (id === 'length') length = value;
  else if (id === 'filter') filter = value;
  else if (id === 'target') {
    target = Number(value);
    revision++;
  } else if (id === 'stress') edgeId = value;
  else return;
  render();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-action]');
  if (!b || b.disabled) return;
  const a = b.dataset.action,
    v = b.dataset.value;
  if (handleCheck(a, v)) return;
  if (a === 'language') zh = !zh;
  else if (a === 'book')
    return download(
      data.pairSet ? 'Pairs.xlsx' : 'Review.xlsx',
      new Blob([Uint8Array.from(atob(data.book), (s) => s.charCodeAt(0))], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
    );
  else if (a === 'updated' || a === 'checkedBook') {
    const only = a === 'checkedBook';
    const now = sheetSelection(data, look, edits, target, only, fit);
    return download(only ? 'Checked.xlsx' : 'Working.xlsx', storeZip(partsOf(sourceData.layout, now)));
  } else if (a === 'save') return save();
  else if (a === 'restore') return by('restore').click();
  else if (a === 'goto') return go(v);
  else if (a === 'queue') {
    mode = 'work';
    return go(rows.find((r) => !r.block && !edits.has(r.id) && !accept(r))?.id || rows[0].id);
  } else if (a === 'length') {
    length = v;
    query = '';
    filter = 'all';
    pick = rows.find((r) => String(r.mm) === v)?.id;
    location.hash = 'review';
    return;
  } else if (a === 'pick') {
    pick = v;
    return listAndDetail();
  } else if (a === 'next') {
    const l = matches();
    if (l.length) pick = l[(l.findIndex((r) => r.id === pick) + 1) % l.length].id;
    return listAndDetail();
  } else if (a === 'clearFilters') {
    query = '';
    filter = 'all';
    length = '';
  } else if (['input', 'run'].includes(a)) pair = a;
  else if (['all', 'work', 'checked'].includes(a)) mode = a;
  else if (['use', 'hold', 'undo'].includes(a)) {
    const r = rows.find((r) => r.id === pick);
    if (!r || r.block) return;
    if (!recordChoice(r, a)) return;
    listAndDetail();
    say(t('Recorded', '已记录') + ' · ' + r.id);
    return;
  }
  render();
});
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});
