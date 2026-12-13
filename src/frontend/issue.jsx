import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, xcss, Button, Heading, Inline, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Strong, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const LEVEL = { high: 'removed', medium: 'moved', low: 'default' };
const BORDER = { high: 'color.border.danger', medium: 'color.border.warning', low: 'color.border' };

const panelStyle = (level) => xcss({
  borderLeftWidth: 'border.width.outline',
  borderLeftStyle: 'solid',
  borderLeftColor: BORDER[level],
  paddingLeft: 'space.150',
});
const nextStyle = xcss({
  backgroundColor: 'color.background.accent.green.subtlest',
  borderRadius: 'border.radius',
  padding: 'space.100',
});

const App = () => {
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const [nudge, setNudge] = useState(null);

  useEffect(() => {
    invoke('getIssueRisk').then(setR).catch((e) => setError(e.message || String(e)));
  }, []);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!r) return <Inline space="space.100"><Spinner size="small" /><Text>Checking…</Text></Inline>;
  if (r.level === 'none') {
    return <SectionMessage appearance="success" title="Not stuck"><Text>No blockers, not overdue, owned and moving.</Text></SectionMessage>;
  }

  const send = async () => {
    setNudge('sending');
    try {
      await invoke('nudge', { issueKey: r.key, signals: r.signals, action: r.actions[0] });
      setNudge('done');
    } catch {
      setNudge('failed');
    }
  };

  return (
    <Box xcss={panelStyle(r.level)}>
      <Stack space="space.200">
        <Stack space="space.075">
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance={LEVEL[r.level]} isBold>{`${r.level} risk`}</Lozenge>
            <Heading size="small">{`${r.score}/100`}</Heading>
          </Inline>
          <ProgressBar value={Math.min(1, r.score / 100)} ariaLabel={`Risk score ${r.score} of 100`} />
        </Stack>
        <Stack space="space.050">
          <Strong>Why it looks stuck</Strong>
          {r.signals.map((s) => <Text key={s}>{`⚠ ${s}`}</Text>)}
        </Stack>
        <Box xcss={nextStyle}>
          <Stack space="space.050">
            <Strong>💡 What to do</Strong>
            {r.actions.map((a) => <Text key={a}>{`• ${a}`}</Text>)}
          </Stack>
        </Box>
        {nudge === 'done' ? (
          <Lozenge appearance="success">Check-in comment posted</Lozenge>
        ) : (
          <Button appearance="primary" isDisabled={nudge === 'sending'} onClick={send}>
            {nudge === 'failed' ? 'Retry' : nudge === 'sending' ? 'Posting…' : 'Post a check-in comment'}
          </Button>
        )}
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
