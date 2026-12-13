import assert from 'node:assert/strict';
import { assessIssue, assessProject, summarize } from '../src/risk.js';

const now = Date.parse('2026-12-13T12:00:00Z');
const d = (days) => new Date(now - days * 864e5).toISOString();
const st = (name, key) => ({ name, statusCategory: { key } });
const prog = st('In Progress', 'indeterminate'), todo = st('To Do', 'new'), done = st('Done', 'done');

const issues = [
  { key: 'KAN-1', fields: { summary: 'Payment API', status: prog, assignee: { displayName: 'Ann' }, priority: { name: 'High' }, updated: d(9),
    issuelinks: [
      { type: { inward: 'is blocked by', outward: 'blocks' }, inwardIssue: { key: 'KAN-7', fields: { status: todo } } },
      { type: { inward: 'is blocked by', outward: 'blocks' }, outwardIssue: { key: 'KAN-3', fields: { status: todo } } },
    ] } },
  { key: 'KAN-2', fields: { summary: 'Fresh work', status: prog, assignee: { displayName: 'Bo' }, priority: { name: 'Medium' }, updated: d(1), issuelinks: [] } },
  { key: 'KAN-3', fields: { summary: 'Release notes', status: todo, assignee: null, priority: { name: 'Highest' }, updated: d(2), duedate: '2026-12-10', issuelinks: [] } },
  { key: 'KAN-4', fields: { summary: 'Done thing', status: done, updated: d(30) } },
  { key: 'KAN-5', fields: { summary: 'Flagged', status: prog, assignee: { displayName: 'Cy' }, priority: { name: 'Low' }, updated: d(0), customfield_10021: [{ value: 'Impediment' }], issuelinks: [] } },
  { key: 'KAN-6', fields: { summary: 'Resolved blocker', status: prog, assignee: { displayName: 'Di' }, updated: d(1),
    issuelinks: [{ type: { inward: 'is blocked by', outward: 'blocks' }, inwardIssue: { key: 'KAN-9', fields: { status: done } } }] } },
];

const a1 = assessIssue(issues[0], now);
assert.equal(a1.level, 'high');
assert.ok(a1.signals.some((s) => s.includes('Blocked by KAN-7')));
assert.ok(a1.signals.some((s) => s.includes('untouched for 9 days')));
assert.ok(a1.signals.some((s) => s.includes('Holding up 1 other issue: KAN-3')));

assert.equal(assessIssue(issues[1], now).level, 'none');
const a3 = assessIssue(issues[2], now);
assert.ok(a3.signals.some((s) => s.startsWith('Overdue by 3 days')), a3.signals.join('|'));
assert.ok(a3.signals.some((s) => s.includes('nobody assigned')));
assert.equal(assessIssue(issues[3], now).level, 'none');
assert.ok(assessIssue(issues[4], now).signals.includes('Flagged as an impediment'));
assert.equal(assessIssue(issues[5], now).level, 'none', 'done blocker should not count');

const p = assessProject(issues, now);
assert.equal(p.scanned, 6);
assert.deepEqual(p.issues.map((r) => r.key), ['KAN-1', 'KAN-3', 'KAN-5']);
assert.equal(p.counts.high, 1); assert.equal(p.counts.medium, 2);
assert.equal(assessIssue(issues[0], now, { staleDays: 14 }).signals.some((s) => s.includes('untouched')), false);
console.log(summarize(p, 'KAN'));
console.log('all risk tests passed');
