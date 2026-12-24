// Workbook semantics shared by the layout template and the portable exporter.
// Formula cells carry an independently calculated initial value for offline previewers.
export const fn = (formula, cache) => ({ formula, cache });
export const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function sheetData({
  rows,
  all,
  proposed,
  demo,
  lock,
  decisions = new Map(),
  target = 3,
  selection = '',
  pairSet = false,
}) {
  const last = rows.length + 4,
    end = Math.max(12, 11 + all.groups.length);
  const rr = (c) => "'Trials'!$" + c + '$5:$' + c + '$' + last;
  const rec = (r, i) => {
    const t = i + 5,
      chosen = r.block ? null : decisions.get(r.id),
      manual = chosen === 'use' ? 'Use' : chosen === 'hold' ? 'Hold' : null;
    return [
      r.id,
      r.mm ?? (r.length || null),
      r.n ?? (r.cycles || null),
      r.sec ?? (r.seconds || null),
      r.note || null,
      r.state,
      r.copy ? 'yes' : 'no',
      r.block ? 'Block' : r.propose ? 'Use' : 'Hold',
      manual,
      fn(
        'IF(OR(H' +
          t +
          '="Block",NOT(ISNUMBER(K' +
          t +
          '))),"Block",IF(I' +
          t +
          '="",H' +
          t +
          ',IF(I' +
          t +
          '="Use","Use","Hold")))',
        r.block ? 'Block' : manual || (r.propose ? 'Use' : 'Hold')
      ),
      fn(
        'IF(AND(COUNT(B' +
          t +
          ':D' +
          t +
          ')=3,MIN(B' +
          t +
          ':D' +
          t +
          ')>0),IF(INT(C' +
          t +
          ')=C' +
          t +
          ',(D' +
          t +
          '/C' +
          t +
          ')^2,""),"")',
        r.t2 ?? ''
      ),
      r.quote || null,
      r.reason,
    ];
  };
  const trials = [
    ['Trials', null, null, null, demo ? 'Synthetic pendulum trials' : 'Local pendulum trials'],
    [
      null,
      null,
      null,
      null,
      (pairSet ? 'Source   pairs.csv and challenge.json' : 'Source   trials.csv and run.json') +
        '     /     ' +
        lock.locked['trials.csv'].slice(0, 12),
    ],
    [
      null,
      null,
      null,
      null,
      selection === 'checked'
        ? 'Only explicit Use in I counts. Clear to hold. Missing data stay blocked.'
        : selection === 'working'
          ? 'H includes second-look holds. Clear I to restore H. Missing data stay blocked.'
          : 'Review in column I. Clear to undo. Missing data stay blocked.',
    ],
    [
      'ID',
      'L (mm)',
      'Cycles',
      'Time (s)',
      'Original note',
      'Spark',
      'Copied?',
      selection === 'checked' ? 'Default' : selection === 'working' ? 'Screened' : 'Proposed',
      'Review',
      'Working',
      'T² (s²)',
      'Quoted text',
      'Reason',
    ],
    ...rows.map(rec),
  ];
  const metric = (name, r, c, y, fit) => [
    name,
    fn('SUM(' + c + '12:' + c + end + ')', fit.count),
    fn('COUNT(' + y + '12:' + y + end + ')', fit.k),
    fn('IF(C' + r + '>=3,SLOPE(' + y + '12:' + y + end + ',B12:B' + end + '),"")', fit.slope ?? ''),
    fn('IF(C' + r + '>=3,INTERCEPT(' + y + '12:' + y + end + ',B12:B' + end + '),"")', fit.intercept ?? ''),
    fn('IF(AND(ISNUMBER(D' + r + '),D' + r + '>0),4*PI()^2/D' + r + ',"")', fit.g ?? ''),
  ];
  const atLength = (b, i) => {
    const w = proposed.groups[i],
      r = i + 12,
      a = '$A' + r;
    const count = rr('B') + ',' + a + ',' + rr('K') + ',">0"';
    const inc = rr('B') + ',' + a + ',' + rr('J') + ',"Use"';
    return [
      b.mm,
      fn(a + '/1000', b.x),
      fn('COUNTIFS(' + count + ')', b.n),
      fn('IF(C' + r + '>0,SUMIFS(' + rr('K') + ',' + rr('B') + ',' + a + ')/C' + r + ',"")', b.y ?? ''),
      fn('COUNTIFS(' + inc + ')', w.n),
      fn('IF(E' + r + '>0,SUMIFS(' + rr('K') + ',' + inc + ')/E' + r + ',"")', w.y ?? ''),
      fn('COUNTIFS(' + rr('B') + ',' + a + ')-E' + r, b.total - w.n),
      fn(
        'IF(AND(ISNUMBER($B$5),$B$5>0,$B$5<=10),IF(INT($B$5)=$B$5,MAX(0,$B$5-E' + r + '),""),"")',
        Math.max(0, target - w.n)
      ),
    ];
  };
  const plan = [
    [],
    [
      'Before the Fit',
      null,
      null,
      pairSet ? '48 synthetic trials' : demo ? 'Synthetic data' : 'Local data',
      null,
      selection === 'checked' ? 'Checked only' : 'Provisional fit',
    ],
    [
      selection === 'checked'
        ? 'Only trials with an explicit Use in column I count. Open decisions default to Hold.'
        : 'Review the notes before dismantling the pendulum. Edit the target and review decisions in yellow.',
    ],
    [],
    [
      'Target per length',
      target,
      'Held or blocked',
      fn('COUNTA(' + rr('A') + ')-B9', rows.length - proposed.count),
      'Reviewed',
      fn(
        'COUNTIFS(' +
          rr('I') +
          ',"Use",' +
          rr('J') +
          ',"Use")+COUNTIFS(' +
          rr('I') +
          ',"Hold",' +
          rr('J') +
          ',"Hold")',
        decisions.size
      ),
      'Blocked',
      fn('COUNTIFS(' + rr('J') + ',"Block")', rows.length - all.count),
    ],
    [],
    ['Selection', 'Trials', 'Lengths', 'Slope (s²/m)', 'Intercept (s²)', 'g (m/s²)', 'Held at L', 'Shortfall'],
    metric('Numbers only', 8, 'C', 'D', all),
    [
      ...metric(selection === 'checked' ? 'Checked only' : 'Working set', 9, 'E', 'F', proposed),
      fn('SUM(G12:G' + end + ')', all.groups.reduce((s, b) => s + b.total, 0) - proposed.count),
      fn(
        'IF(COUNT(H12:H' + end + ')>0,SUM(H12:H' + end + '),"")',
        proposed.groups.length ? proposed.groups.reduce((s, b) => s + Math.max(0, target - b.n), 0) : ''
      ),
    ],
    [],
    [
      'Length (mm)',
      'L (m)',
      'Numeric n',
      'All avg T² (s²)',
      'Working n',
      'Set avg T² (s²)',
      'Held at L',
      'Shortfall',
    ],
    ...all.groups.map(atLength),
  ];
  if (!all.groups.length) plan.push(['No valid lengths']);
  plan.push(
    [],
    ['Use / Hold in Trials changes the working set. Block means a source value is missing or invalid.'],
    [
      'Shortfall is the gap to your target (1–10) after review. Recheck notes first. Rows without a valid length are ungrouped.',
    ],
    [
      'Each length has one vote. Fit mean T² against length in metres with a free intercept. Require three lengths and a positive slope for g.',
    ],
    [
      'Small angles (≤5°) assumed. Length runs to the bob centre. The comparison shows sensitivity to selection.',
    ]
  );
  return { plan, trials, last, end };
}
