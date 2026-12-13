// Blocker Radar risk engine. Pure functions: no Forge imports, so it can be unit tested with plain Node.

const DAY = 24 * 60 * 60 * 1000;

export const DEFAULTS = {
  staleDays: 5, // in-progress work with no update for this long is "quiet"
  dueSoonDays: 2,
};

const HIGH_PRIORITIES = new Set(['highest', 'high', 'critical', 'blocker', 'urgent']);

const daysBetween = (from, to) => Math.floor((to - from) / DAY);

const isDone = (status) => status?.statusCategory?.key === 'done';
const isInProgress = (status) => status?.statusCategory?.key === 'indeterminate';

// Jira's "Flagged" field is a custom field whose id differs per site; detect it by value.
function isFlagged(fields) {
  for (const [key, value] of Object.entries(fields || {})) {
    if (!key.startsWith('customfield_') || !Array.isArray(value)) continue;
    if (value.some((v) => v && typeof v === 'object' && /impediment/i.test(v.value || ''))) return true;
  }
  return false;
}

function linkSets(fields) {
  const blockers = [];
  const blocking = [];
  for (const link of fields?.issuelinks || []) {
    const t = link.type || {};
    const inward = (t.inward || '').toLowerCase();
    const outward = (t.outward || '').toLowerCase();
    if (link.inwardIssue && /blocked by/.test(inward) && !isDone(link.inwardIssue.fields?.status)) {
      blockers.push({ key: link.inwardIssue.key, status: link.inwardIssue.fields?.status?.name || '' });
    }
    if (link.outwardIssue && /^blocks/.test(outward) && !isDone(link.outwardIssue.fields?.status)) {
      blocking.push({ key: link.outwardIssue.key, status: link.outwardIssue.fields?.status?.name || '' });
    }
  }
  return { blockers, blocking };
}

/**
 * Score one Jira issue. Returns { key, summary, score, level, signals[], actions[] }.
 * signals are plain-language reasons; actions are concrete next steps.
 */
export function assessIssue(issue, now = Date.now(), opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const f = issue.fields || {};
  const signals = [];
  const actions = [];
  let score = 0;

  const status = f.status || {};
  if (isDone(status)) {
    return { key: issue.key, summary: f.summary || '', status: status.name || '', assignee: null, score: 0, level: 'none', signals, actions };
  }

  const assignee = f.assignee?.displayName || null;
  const priority = (f.priority?.name || '').toLowerCase();
  const highPriority = HIGH_PRIORITIES.has(priority);
  const updated = f.updated ? Date.parse(f.updated) : null;
  const quietDays = updated ? daysBetween(updated, now) : 0;

  const { blockers, blocking } = linkSets(f);

  if (blockers.length) {
    score += Math.min(60, 35 * blockers.length);
    signals.push(`Blocked by ${blockers.map((b) => `${b.key} (${b.status || 'open'})`).join(', ')}`);
    actions.push(`Ask the owner of ${blockers[0].key} for an ETA, or split the work so ${issue.key} can move without it`);
  }

  if (isFlagged(f)) {
    score += 30;
    signals.push('Flagged as an impediment');
    actions.push('Raise it at the next stand-up and name one person to clear it');
  }

  if (isInProgress(status) && quietDays >= o.staleDays) {
    score += 20 + Math.min(20, quietDays - o.staleDays);
    signals.push(`In progress but untouched for ${quietDays} days`);
    actions.push(assignee ? `Check in with ${assignee}: is this still moving?` : 'Find out who is actually working on it');
  } else if (!isInProgress(status) && highPriority && quietDays >= o.staleDays * 2) {
    score += 10;
    signals.push(`${f.priority?.name} priority, not started, quiet for ${quietDays} days`);
    actions.push('Either schedule it this sprint or lower the priority so the board tells the truth');
  }

  if (f.duedate) {
    // Due dates are calendar days: compare against today's date, not the current hour.
    const today = Date.parse(new Date(now).toISOString().slice(0, 10));
    const daysLeft = Math.round((Date.parse(f.duedate) - today) / DAY);
    if (daysLeft < 0) {
      score += 25 + Math.min(15, -daysLeft);
      signals.push(`Overdue by ${-daysLeft} day${daysLeft === -1 ? '' : 's'}`);
      actions.push('Agree a new date with the requester, or cut scope');
    } else if (daysLeft <= o.dueSoonDays && !isInProgress(status)) {
      score += 15;
      signals.push(`Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} and not started`);
      actions.push('Start it today or warn the requester now');
    }
  }

  if (!assignee) {
    if (highPriority) {
      score += 20;
      signals.push(`${f.priority?.name} priority with nobody assigned`);
      actions.push('Assign an owner');
    } else if (isInProgress(status)) {
      score += 15;
      signals.push('In progress with nobody assigned');
      actions.push('Assign an owner');
    }
  }

  // Impact multiplier: stuck work that blocks other work matters more.
  if (blocking.length && score > 0) {
    score += 10 * Math.min(4, blocking.length);
    signals.push(`Holding up ${blocking.length} other issue${blocking.length === 1 ? '' : 's'}: ${blocking.map((b) => b.key).join(', ')}`);
  }

  score = Math.min(100, Math.round(score));
  const level = score >= 50 ? 'high' : score >= 25 ? 'medium' : score > 0 ? 'low' : 'none';
  return { key: issue.key, summary: f.summary || '', status: status.name || '', assignee, priority: f.priority?.name || '', score, level, signals, actions: [...new Set(actions)] };
}

/** Assess many issues and return the at-risk ones, worst first, plus counts. */
export function assessProject(issues, now = Date.now(), opts = {}) {
  const rows = issues.map((i) => assessIssue(i, now, opts)).filter((r) => r.score > 0);
  rows.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const counts = { high: 0, medium: 0, low: 0 };
  for (const r of rows) counts[r.level] += 1;
  return { scanned: issues.length, atRisk: rows.length, counts, issues: rows };
}

/** Short plain-text summary, used by the Rovo actions. */
export function summarize(result, projectKey) {
  if (!result.atRisk) return `Scanned ${result.scanned} open issues in ${projectKey}: nothing looks stuck right now.`;
  const lines = [
    `Scanned ${result.scanned} open issues in ${projectKey}. ${result.atRisk} at risk: ${result.counts.high} high, ${result.counts.medium} medium, ${result.counts.low} low.`,
  ];
  for (const r of result.issues.slice(0, 10)) {
    lines.push(`- ${r.key} [${r.level.toUpperCase()} ${r.score}] ${r.summary} | ${r.signals.join('; ')} | Next: ${r.actions[0] || 'review'}`);
  }
  return lines.join('\n');
}

export const ISSUE_FIELDS = ['summary', 'status', 'assignee', 'priority', 'updated', 'created', 'duedate', 'issuelinks', '*navigable'];
