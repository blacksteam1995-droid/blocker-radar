import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Inline, Lozenge, SectionMessage, Spinner, Stack, Strong, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

const LEVEL = { high: 'removed', medium: 'moved', low: 'default' };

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
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance={LEVEL[r.level]} isBold>{`${r.level} risk`}</Lozenge>
        <Text>{`score ${r.score}/100`}</Text>
      </Inline>
      <Stack space="space.050">
        <Strong>Why</Strong>
        {r.signals.map((s) => <Text key={s}>{`• ${s}`}</Text>)}
      </Stack>
      <Stack space="space.050">
        <Strong>What to do</Strong>
        {r.actions.map((a) => <Text key={a}>{`• ${a}`}</Text>)}
      </Stack>
      {nudge === 'done' ? (
        <Lozenge appearance="success">Check-in comment posted</Lozenge>
      ) : (
        <Button isDisabled={nudge === 'sending'} onClick={send}>{nudge === 'failed' ? 'Retry' : 'Post a check-in comment'}</Button>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
