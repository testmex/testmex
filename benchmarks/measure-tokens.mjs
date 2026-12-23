/**
 * Token usage of a run, from the events of its transcript.
 *
 * Totals come from the final result, which includes subagents. The context is
 * the input of a single request: what the agent has to carry around.
 */
export function measureTokens(events) {
  const { modelUsage } = events.filter(({ type }) => type === 'result').at(-1);
  const sum = (key) =>
    Object.values(modelUsage).reduce(
      (total, usage) => total + (usage[key] ?? 0),
      0,
    );

  /* A message is split in many events with the same usage. */
  const requests = new Map(
    events
      .filter(({ type }) => type === 'assistant')
      .map(({ message }) => [message.id, message.usage]),
  );
  const contexts = [...requests.values()].map(
    (usage) =>
      usage.input_tokens +
      usage.cache_creation_input_tokens +
      usage.cache_read_input_tokens,
  );

  const tokens = {
    output: sum('outputTokens'),
    thinking: sum('thinkingTokens'),
    input: sum('inputTokens'),
    cacheWrite: sum('cacheCreationInputTokens'),
    cacheRead: sum('cacheReadInputTokens'),
  };
  return {
    ...tokens,
    /* Output already includes thinking. */
    total: tokens.output + tokens.input + tokens.cacheWrite + tokens.cacheRead,
    requests: requests.size,
    peakContext: Math.max(...contexts),
  };
}
