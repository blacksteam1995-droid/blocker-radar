import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, xcss, Button, Heading, Inline, Link, Lozenge, ProgressBar, SectionMessage, Select, Spinner, Stack, Strong, Text, Tooltip,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const LEVEL = { high: 'removed', medium: 'moved', low: 'default' };
const STALE_OPTIONS = [3, 5, 7, 10, 14].map((d) => ({ label: `Quiet after ${d} days`, value: d }));

const TONE = {
  high: { bg: 'color.background.danger', border: 'color.border.danger', text: 'High risk' },
  medium: { bg: 'color.background.warning', border: 'color.border.warning', text: 'Medium' },
  low: { bg: 'color.background.neutral', border: 'color.border', text: 'Low' },
  scanned: { bg: 'color.background.information', border: 'color.border.information', text: 'Open issues scanned' },
};

const tileStyle = (tone) => xcss({
  backgroundColor: TONE[tone].bg,
  borderColor: TONE[tone].border,
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  padding: 'space.200',
  minWidth: '150px',
});

const cardStyle = (level) => xcss({
  backgroundColor: 'elevation.surface.raised',
  boxShadow: 'elevation.shadow.raised',
  borderRadius: 'border.radius.200',
  borderLeftWidth: 'border.width.outline',
  borderLeftStyle: 'solid',
  borderLeftColor: TONE[level].border,
  padding: 'space.200',
});

const nextStyle = xcss({
  backgroundColor: 'color.background.accent.green.subtlest',
  borderRadius: 'border.radius',
  padding: 'space.100',
});

const heroStyle = xcss({
  backgroundColor: 'color.background.accent.blue.subtlest',
  borderRadius: 'border.radius.200',
  padding: 'space.250',
});

const Tile = ({ tone, value }) => (
  <Box xcss={tileStyle(tone)}>
    <Stack space="space.050">
      <Heading size="large">{String(value)}</Heading>
      <Text size="small">{TONE[tone].text}</Text>
    </Stack>
  </Box>
);

const IssueCard = ({ r, state, onNudge }) => (
  <Box xcss={cardStyle(r.level)}>
    <Stack space="space.150">
      <Inline spread="space-between" alignBlock="start">
        <Stack space="space.050">
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance={LEVEL[r.level]} isBold>{r.level}</Lozenge>
            <Link href={`/browse/${r.key}`}>{r.key}</Link>
            <Text size="small">{`${r.status} · ${r.assignee || 'unassigned'}${r.priority ? ' · ' + r.priority : ''}`}</Text>
          </Inline>
          <Heading size="small">{r.summary}</Heading>
        </Stack>
        <Box xcss={xcss({ width: '160px' })}>
          <Stack space="space.050">
            <Text size="small">{`Risk score ${r.score}/100`}</Text>
            <ProgressBar value={Math.min(1, r.score / 100)} ariaLabel={`Risk score ${r.score} of 100`} />
          </Stack>
        </Box>
      </Inline>
      <Stack space="space.050">
        <Strong>Why it looks stuck</Strong>
        {r.signals.map((s) => <Text key={s}>{`⚠ ${s}`}</Text>)}
      </Stack>
      <Box xcss={nextStyle}>
        <Inline spread="space-between" alignBlock="center" space="space.200">
          <Text>{`💡 Next step: ${r.actions[0] || 'post a quick status update'}`}</Text>
          {state === 'done' ? <Lozenge appearance="success">Nudged</Lozenge> : (
            <Tooltip content="Posts a short check-in comment on the issue">
              <Button appearance="primary" isDisabled={state === 'sending'} onClick={onNudge}>
                {state === 'failed' ? 'Retry nudge' : state === 'sending' ? 'Posting…' : 'Nudge'}
              </Button>
            </Tooltip>
          )}
        </Inline>
      </Box>
    </Stack>
  </Box>
);

const App = () => {
  const [staleDays, setStaleDays] = useState(5);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [nudged, setNudged] = useState({});

  const load = () => {
    setData(null);
    setError(null);
    invoke('getProjectRisks', { staleDays }).then(setData).catch((e) => setError(e.message || String(e)));
  };
  useEffect(load, [staleDays]);

  const nudge = async (row) => {
    setNudged((n) => ({ ...n, [row.key]: 'sending' }));
    try {
      await invoke('nudge', { issueKey: row.key, signals: row.signals, action: row.actions[0] });
      setNudged((n) => ({ ...n, [row.key]: 'done' }));
    } catch (e) {
      setNudged((n) => ({ ...n, [row.key]: 'failed' }));
    }
  };

  const healthy = data ? data.scanned - data.atRisk : 0;
  const healthPct = data && data.scanned ? Math.round((healthy / data.scanned) * 100) : 100;

  return (
    <Stack space="space.300">
      <Box xcss={heroStyle}>
        <Inline spread="space-between" alignBlock="center" space="space.200">
          <Stack space="space.075">
            <Heading size="medium">📡 Blocker Radar</Heading>
            <Text>Work that is quietly stuck: blocked, flagged, overdue, ownerless, or untouched while "in progress". Worst first, with the next step.</Text>
          </Stack>
          <Inline space="space.100" alignBlock="center">
            <Box xcss={xcss({ width: '200px' })}>
              <Select
                options={STALE_OPTIONS}
                value={STALE_OPTIONS.find((o) => o.value === staleDays)}
                onChange={(o) => setStaleDays(o.value)}
              />
            </Box>
            <Button onClick={load}>Rescan</Button>
          </Inline>
        </Inline>
      </Box>

      {error && <SectionMessage appearance="error" title="Could not scan this project"><Text>{error}</Text></SectionMessage>}
      {!data && !error && <Inline space="space.100" alignBlock="center"><Spinner /><Text>Scanning open issues…</Text></Inline>}

      {data && (
        <Stack space="space.300">
          <Inline space="space.200" shouldWrap>
            <Tile tone="scanned" value={data.scanned} />
            <Tile tone="high" value={data.counts.high} />
            <Tile tone="medium" value={data.counts.medium} />
            <Tile tone="low" value={data.counts.low} />
          </Inline>
          <Stack space="space.075">
            <Text>{`Flow health: ${healthPct}% of open issues are moving (${healthy} of ${data.scanned})`}</Text>
            <ProgressBar appearance={healthPct >= 70 ? 'success' : 'default'} value={healthPct / 100} ariaLabel="Share of open issues that are moving" />
          </Stack>
          {data.atRisk === 0 ? (
            <SectionMessage appearance="success" title="Nothing looks stuck">
              <Text>Every open issue is moving, owned and on time.</Text>
            </SectionMessage>
          ) : (
            <Stack space="space.200">
              {data.issues.slice(0, 25).map((r) => (
                <IssueCard key={r.key} r={r} state={nudged[r.key]} onNudge={() => nudge(r)} />
              ))}
            </Stack>
          )}
          <Text size="small">{`Tip: ask the Blocker Radar agent in Rovo "What is stuck in ${data.projectKey}?"`}</Text>
        </Stack>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
