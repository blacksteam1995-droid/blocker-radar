# Blocker Radar

**Find the Jira work that is quietly stuck, and know what to do about it.**

Sprints rarely fail loudly. They fail because one ticket waits on legal, another has been "In Progress" for nine days, a third is overdue with nobody assigned, and each of them quietly holds up two more. Jira has all of these facts, scattered across links, flags, dates and fields. Blocker Radar reads them together and gives the team one ranked list with a reason and a next step for each item.

Built on Atlassian Forge for **Codegeist 2026**, category *Apps for Software Teams*.

## What it does

| Where | What you get |
|---|---|
| **Project page** (Jira project → *Blocker Radar*) | Every open issue scanned; the stuck ones ranked by risk score with plain-language reasons, a suggested next step, and a one-click **Nudge** that posts a check-in comment. Adjustable "quiet after N days" threshold. |
| **Issue panel** (any issue) | The risk level for this issue, why, what to do, and a button to post a check-in. |
| **Rovo agent** *Blocker Radar* | Ask "What is stuck in CHK?" or "Why is CHK-2 at risk?". The agent calls two reusable Forge actions, so other Rovo agents can use them as tools too. |

### Signals it reads

| Signal | From Jira |
|---|---|
| Blocked by an issue that is not done | `issuelinks` (*is blocked by*) + the blocker's status |
| Flagged as an impediment | the *Flagged* field |
| In progress but untouched for N days | `status` category + `updated` |
| Overdue / due soon and not started | `duedate` |
| High priority or in progress with no owner | `priority`, `assignee` |
| Holding up other work (impact multiplier) | `issuelinks` (*blocks*) |

Each signal adds to a 0–100 score: **high** ≥ 50, **medium** ≥ 25, **low** > 0. Scoring lives in [`src/risk.js`](src/risk.js) as pure functions with unit tests in [`test/risk.test.mjs`](test/risk.test.mjs).

## Forge modules

- `jira:projectPage` and `jira:issuePanel`, UI Kit (`render: native`)
- `rovo:agent` with two `action` modules: `get-project-risks`, `get-issue-risk`
- Resolver functions using `requestJira` **as the user** (`/rest/api/3/search/jql`, `/rest/api/3/issue`, `/rest/api/3/issue/{key}/comment`)
- Scopes: `read:jira-work`, `write:jira-work`, `read:jira-user`. No egress, no storage: runs fully on Atlassian.

## Try it

1. Install with the installation link from the Devpost submission and pick a Jira site.
2. Open any Jira project → **Blocker Radar** in the project navigation (or *Apps*).
3. Open any issue → the Blocker Radar panel button under the title.
4. With Rovo enabled: open Rovo chat → Agents → **Blocker Radar** → "What is stuck in &lt;KEY&gt;?"

To see every signal at once, create a few issues: one *To Do*, Highest priority, unassigned, due date in the past, that **blocks** two others; one *In Progress* flagged as an impediment; one *In Progress* with no assignee.

## Develop

```bash
npm install
npm test               # risk engine unit tests
forge register         # once, creates your own app id
forge deploy
forge install --site <your-site>.atlassian.net --product jira
```

## License

MIT. See [LICENSE](LICENSE), [PRIVACY.md](PRIVACY.md), [TERMS.md](TERMS.md).
