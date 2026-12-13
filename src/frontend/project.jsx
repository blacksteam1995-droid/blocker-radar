import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, xcss, Button, DynamicTable, Inline, Link, Lozenge, SectionMessage, Select, Spinner, Stack, Strong, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const LEVEL = { high: 'removed', medium: 'moved', low: 'default' };
const STALE_OPTIONS = [3, 5, 7, 10, 14].map((d) => ({ label: `Quiet after ${d} days`, value: d }));

const Stat = ({ label, value, appearance }) => (
  <Inline space="space.075" alignBlock="center">
    <Lozenge appearance={appearance} isBold>{String(value)}</Lozenge>
    <Text>{label}</Text>
  </Inline>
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

  const head = {
    cells: [
      { key: 'risk', content: 'Risk' },
      { key: 'issue', content: 'Issue' },
      { key: 'why', content: 'Why it looks stuck' },
      { key: 'next', content: 'Suggested next step' },
      { key: 'act', content: '' },
    ],
  };

  const rows = (data?.issues || []).map((r) => ({
    key: r.key,
    cells: [
      { key: 'risk', content: <Lozenge appearance={LEVEL[r.level]} isBold={r.level === 'high'}>{`${r.level} ${r.score}`}</Lozenge> },
      {
        key: 'issue',
        content: (
          <Stack space="space.025">
            <Link href={`/browse/${r.key}`}>{r.key}</Link>
            <Text>{r.summary}</Text>
            <Text size="small">{`${r.status}${r.assignee ? ' · ' + r.assignee : ' · unassigned'}`}</Text>
          </Stack>
        ),
      },
      { key: 'why', content: <Stack space="space.050">{r.signals.map((s) => <Text key={s}>{`• ${s}`}</Text>)}</Stack> },
      { key: 'next', content: <Text>{r.actions[0] || ''}</Text> },
      {
        key: 'act',
        content:
          nudged[r.key] === 'done' ? <Lozenge appearance="success">Nudged</Lozenge> :
          <Button appearance="subtle" isDisabled={nudged[r.key] === 'sending'} onClick={() => nudge(r)}>
            {nudged[r.key] === 'failed' ? 'Retry nudge' : 'Nudge'}
          </Button>,
      },
    ],
  }));

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center">
        <Text>Work that is quietly stuck: blocked, flagged, overdue, ownerless, or untouched while "in progress".</Text>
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

      {error && <SectionMessage appearance="error" title="Could not scan this project"><Text>{error}</Text></SectionMessage>}
      {!data && !error && <Inline space="space.100" alignBlock="center"><Spinner /><Text>Scanning open issues…</Text></Inline>}

      {data && (
        <Stack space="space.200">
          <Inline space="space.300" alignBlock="center">
            <Text><Strong>{`${data.scanned}`}</Strong>{` open issues scanned`}</Text>
            <Stat label="high risk" value={data.counts.high} appearance="removed" />
            <Stat label="medium" value={data.counts.medium} appearance="moved" />
            <Stat label="low" value={data.counts.low} appearance="default" />
          </Inline>
          {data.atRisk === 0 ? (
            <SectionMessage appearance="success" title="Nothing looks stuck">
              <Text>Every open issue is moving, owned and on time.</Text>
            </SectionMessage>
          ) : (
            <DynamicTable head={head} rows={rows} rowsPerPage={15} />
          )}
          <Text size="small">Tip: ask the Blocker Radar agent in Rovo "What is stuck in {data.projectKey}?"</Text>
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
