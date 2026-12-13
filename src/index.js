import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { assessIssue, assessProject, summarize, ISSUE_FIELDS } from './risk';

const MAX_ISSUES = 200;

async function jira(asUser, path, init) {
  const client = asUser ? api.asUser() : api.asApp();
  const res = await client.requestJira(path, { headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, ...init });
  if (!res.ok) throw new Error(`Jira ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.status === 204 ? null : res.json();
}

async function openIssues(projectKey, asUser) {
  if (!/^[A-Z][A-Z0-9_]{0,19}$/.test(projectKey || '')) throw new Error(`Not a project key: ${projectKey}`);
  const issues = [];
  let nextPageToken;
  do {
    const body = {
      jql: `project = "${projectKey}" AND statusCategory != Done ORDER BY updated ASC`,
      fields: ISSUE_FIELDS,
      maxResults: 100,
      ...(nextPageToken ? { nextPageToken } : {}),
    };
    const page = await jira(asUser, route`/rest/api/3/search/jql`, { method: 'POST', body: JSON.stringify(body) });
    issues.push(...(page.issues || []));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken && issues.length < MAX_ISSUES);
  return issues;
}

async function oneIssue(issueKey, asUser) {
  if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey || '')) throw new Error(`Not an issue key: ${issueKey}`);
  return jira(asUser, route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS.join(',')}`);
}

const opts = (p) => (p && Number(p.staleDays) > 0 ? { staleDays: Number(p.staleDays) } : {});

// ---------- UI resolvers ----------
const resolver = new Resolver();

resolver.define('getProjectRisks', async ({ payload, context }) => {
  const projectKey = context.extension?.project?.key;
  const issues = await openIssues(projectKey, true);
  return { projectKey, ...assessProject(issues, Date.now(), opts(payload)) };
});

resolver.define('getIssueRisk', async ({ context }) => {
  const issueKey = context.extension?.issue?.key;
  return assessIssue(await oneIssue(issueKey, true));
});

resolver.define('nudge', async ({ payload }) => {
  const { issueKey, signals = [], action } = payload || {};
  const text = `Blocker Radar check-in: this looks stuck (${signals.join('; ')}). Suggested next step: ${action || 'please post a quick status update'}.`;
  const body = { body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } };
  await jira(true, route`/rest/api/3/issue/${issueKey}/comment`, { method: 'POST', body: JSON.stringify(body) });
  return { ok: true };
});

export const handler = resolver.getDefinitions();

// ---------- Rovo actions (reusable by any agent) ----------
export async function projectRisksAction(payload) {
  const projectKey = String(payload?.projectKey || payload?.context?.jira?.projectKey || '').trim().toUpperCase();
  const result = assessProject(await openIssues(projectKey, true), Date.now(), opts(payload));
  return summarize(result, projectKey);
}

export async function issueRiskAction(payload) {
  const issueKey = String(payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
  const r = assessIssue(await oneIssue(issueKey, true));
  if (r.level === 'none') return `${issueKey} (${r.status}) shows no stuck signals.`;
  return `${issueKey} [${r.level.toUpperCase()} risk, score ${r.score}] ${r.summary}\nWhy: ${r.signals.join('; ')}\nNext steps: ${r.actions.join('; ')}`;
}
