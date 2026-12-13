# Codegeist 2026 — Devpost submission texts (Blocker Radar)

Category: Apps for Software Teams
Bonus prize: Best Rovo Agents (optional)
Video: <YouTube link, public>
Installation link: <copy from developer console → Distribution → Installation link>
Code: https://github.com/blacksteam1995-droid/blocker-radar

## Tagline (short)
Find the Jira work that is quietly stuck — and know exactly what to do about it.

## Inspiration
Sprints rarely fail loudly. They fail because a handful of tickets get quietly stuck: blocked by something nobody is chasing, flagged and forgotten, overdue with no owner, or "in progress" for a week with no movement. The board looks fine until the sprint review. We wanted a radar that surfaces that work early, explains why it is risky in plain language, and suggests a concrete next step.

## What it does
- **Project page (Blocker Radar tab):** scans every open issue in the project and ranks the ones that look stuck, with a 0–100 risk score, the reasons, and a suggested next step. A "Quiet after N days" control tunes sensitivity.
- **Nudge:** one click posts a check-in comment on the issue (as the user) with the reason and the suggested action, so the owner sees it in their notifications.
- **Issue panel:** inside every issue, the same check explains the risk and lets you post a check-in without leaving the page.
- **Rovo agent + reusable actions:** a Blocker Radar agent answers "What is stuck in CHK?" or "Why is CHK-2 at risk?", and its two actions (get-project-risks, get-issue-risk) can be used by other Rovo agents as tools.

## How we built it
- Atlassian Forge, runtime nodejs22.x. UI Kit (`@forge/react`) for the project page and issue panel, `@forge/bridge` invoke to a resolver.
- Data comes from the Jira REST API via `requestJira` **as the user**, so people only see what they already have access to. Enhanced JQL search (`/rest/api/3/search/jql`) with pagination.
- A pure, unit-tested risk engine (`src/risk.js`) scores six signals Jira already has:
  1. blocked by an issue that is not done (issue links + the blocker's status category),
  2. flagged as an impediment,
  3. in progress but untouched for N days,
  4. overdue, or due soon and not started,
  5. important or in progress with no assignee,
  6. holding up other work (multiplier).
- Rovo: `rovo:agent` with a focused prompt and conversation starters, plus two `action` modules backed by the same engine.
- No storage, no external egress, no secrets. Scopes: read:jira-work, write:jira-work (only for the Nudge comment), read:jira-user.

## Challenges we ran into
- Getting issue-link direction right ("is blocked by" vs "blocks") and ignoring blockers that are already done.
- Making due-date math use calendar days so "overdue by 3 days" matches what people see on the board.
- Keeping the output explainable: every point in the score maps to a sentence a team lead would actually say at stand-up.

## Accomplishments we're proud of
- It works on a real Jira project out of the box, with zero configuration.
- Every score is explainable and paired with a next step, not just a red badge.
- The same logic powers the UI, the issue panel and the Rovo actions, so agents and humans see the same answer.

## What we learned
Forge UI Kit plus `requestJira` as the user is a fast, safe way to ship a useful Jira app, and exposing logic as Rovo actions makes it reusable by other agents for free.

## What's next
- Slack/Teams digest of new high-risk items each morning.
- Sprint-level forecast ("3 items will likely miss the sprint").
- Per-project thresholds saved in Forge storage.
- Confluence macro that embeds the radar in sprint-review pages.

## Testing instructions for judges
1. Open the installation link and install on a Jira Cloud site.
2. Open any Jira project → tab **Blocker Radar**. Issues that are blocked, flagged, overdue, ownerless or untouched while in progress appear with reasons.
3. Click **Nudge** on a row → a check-in comment is posted on that issue.
4. Open an issue → apps icon → **Blocker Radar** panel.
5. If Rovo is enabled on your site, open Rovo chat and pick the **Blocker Radar** agent; ask "What is stuck in <PROJECT KEY>?".

Note: our dev site did not have Rovo enabled, so the agent and its actions were deployed and lint-checked but could not be exercised end to end there. The UI, panel and Nudge were tested live.
