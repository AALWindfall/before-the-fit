// Shared by the static page and the offline tests. A held or blocked row
// cannot move into the checked set without an explicit reviewer action.
export function decision(r, look, edits, only = false) {
  if (r.block) return false;
  const picked = edits.get(r.id);
  if (picked) return picked === 'use';
  return !only && !!r.propose && !look.get(r.id)?.hold;
}
export function intervals(rows, edits, target) {
  if (!Number.isInteger(target) || target < 1 || target > 10) throw Error('Invalid target');
  const bins = new Map(),
    ungrouped = [];
  for (const r of rows) {
    if (!r.mm) {
      ungrouped.push(r.id);
      continue;
    }
    if (!bins.has(r.mm)) bins.set(r.mm, { mm: r.mm, use: [], open: [], held: [], blocked: [] });
    const item = bins.get(r.mm);
    if (r.block) item.blocked.push(r.id);
    else if (edits.has(r.id)) item[edits.get(r.id) === 'use' ? 'use' : 'held'].push(r.id);
    else item.open.push(r.id);
  }
  const groups = [...bins.values()].sort((a, b) => a.mm - b.mm);
  let low = 0,
    high = 0,
    complete = 0;
  for (const g of groups) {
    g.high = Math.max(0, target - g.use.length);
    g.low = Math.max(0, g.high - g.open.length);
    if (!g.high) complete++;
    low += g.low;
    high += g.high;
  }
  return {
    groups,
    ungrouped,
    low,
    high,
    complete,
    covered: groups.length > 0 && !ungrouped.length && complete === groups.length,
  };
}
export function sheetSelection(data, look, edits, target, only, fitFn) {
  const checked = (r) => decision(r, look, edits, only);
  // Column H is the automatic fallback if the human decision in I is blank.
  // Keeping the two columns separate preserves the meaning of "reviewed".
  const rows = data.rows.map((r) => {
    const warnings = look.get(r.id);
    if (r.block) return r;
    const reason = warnings?.hold
      ? 'Recheck ' + [...new Set([...(warnings.reasons || []), ...warnings.cues.map((x) => x.axis)])].join(', ')
      : r.reason;
    return {
      ...r,
      propose: !only && !!r.propose && !warnings?.hold,
      reason: only ? 'Check first · ' + reason : reason,
    };
  });
  return {
    ...data,
    rows,
    proposed: fitFn(data.rows, checked),
    target,
    decisions: edits,
    selection: only ? 'checked' : 'working',
  };
}
export function replayLog(rows, events) {
  const eligible = new Set(rows.filter((r) => !r.block).map((r) => r.id));
  if (!Array.isArray(events)) throw Error('Invalid review history');
  const actions = new Map();
  for (const entry of events) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      Object.keys(entry).length !== 2 ||
      !eligible.has(entry.id) ||
      !['use', 'hold', 'undo'].includes(entry.action)
    )
      throw Error('Invalid review choice');
    if (entry.action === 'undo') actions.delete(entry.id);
    else actions.set(entry.id, entry.action);
  }
  return actions;
}
export function checkSaved(value, data, look, fitFn) {
  if (
    !value ||
    value.schema !== 2 ||
    value.book !== data.receipt.sha256 ||
    value.checks !== data.second.id ||
    !Number.isInteger(value.target) ||
    value.target < 1 ||
    value.target > 10
  )
    throw Error('Wrong batch, run or target');
  const next = replayLog(data.rows, value.log);
  const same = (a, b) => {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
      return false;
    return (
      Object.keys(a).length === Object.keys(b).length &&
      Object.keys(a).every((k) => Object.hasOwn(b, k) && same(a[k], b[k]))
    );
  };
  if (
    !same(value.decisions, Object.fromEntries(next)) ||
    !same(
      value.working,
      fitFn(data.rows, (r) => decision(r, look, next))
    ) ||
    !same(
      value.checked,
      fitFn(data.rows, (r) => decision(r, look, next, true))
    )
  )
    throw Error('Inconsistent review');
  return next;
}
